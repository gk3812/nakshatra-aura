import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { getActiveSubscriptionForUser } from '../services/subscriptionService.js';

const router = express.Router();

function makeReferralCode(name) {
  const prefix = (name || 'AURA').replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'AURA';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

router.post('/register', async (req, res) => {
  try {
    const { fullName, email, mobile, password, referralCode, dob, tob, pob } = req.body;
    if (!fullName || !email || !mobile || !password) {
      return res.status(400).json({ error: 'Full name, email, mobile, and password are required' });
    }

    const existing = await query('SELECT id FROM users WHERE email = ? OR mobile = ?', [email.trim(), mobile.trim()]);
    if (existing.length) {
      return res.status(409).json({ error: 'An account with this email or mobile number already exists' });
    }

    let referredByUserId = null;
    if (referralCode && referralCode.trim()) {
      const refUsers = await query('SELECT id, email, mobile FROM users WHERE referral_code = ?', [
        referralCode.trim().toUpperCase()
      ]);
      if (refUsers.length) {
        const refUser = refUsers[0];
        if (refUser.email === email.trim() || refUser.mobile === mobile.trim()) {
          await query(
            'INSERT INTO referral_fraud_logs (referral_code, reason, ip_address) VALUES (?, ?, ?)',
            [referralCode.trim(), 'Self-referral attempt at registration', req.ip]
          );
          return res.status(400).json({ error: 'Self-referral is not permitted' });
        }
        referredByUserId = refUser.id;
      } else {
        return res.status(400).json({ error: 'Invalid referral code' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const ownReferralCode = makeReferralCode(fullName);

    const result = await query(
      `INSERT INTO users (full_name, email, mobile, password_hash, role, referral_code, referred_by_user_id)
       VALUES (?, ?, ?, ?, 'customer', ?, ?)`,
      [fullName.trim(), email.trim().toLowerCase(), mobile.trim(), passwordHash, ownReferralCode, referredByUserId]
    );

    const userId = result.insertId;

    await query(
      'INSERT INTO referral_wallets (user_id, available_balance, total_earned, total_redeemed) VALUES (?, 0, 0, 0)',
      [userId]
    );

    // Assign Free Plan
    await getActiveSubscriptionForUser(userId);

    // Save initial birth details if provided
    if (dob && tob && pob) {
      await query(
        'INSERT INTO birth_profiles (user_id, full_name, dob, tob, pob, is_primary) VALUES (?, ?, ?, ?, ?, 1)',
        [userId, fullName.trim(), dob, tob, pob.trim()]
      );
    }

    // Generate OTP for mobile/email verification
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    await query(
      `INSERT INTO otp_verifications (user_id, identifier, channel, purpose, otp_code, expires_at)
       VALUES (?, ?, 'mobile', 'verify', ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [userId, mobile.trim(), otpCode]
    );

    const [user] = await query(
      'SELECT id, full_name, email, mobile, role, email_verified, mobile_verified, referral_code, referred_by_user_id FROM users WHERE id = ?',
      [userId]
    );
    const token = signToken(user);

    res.status(201).json({
      token,
      user,
      verificationRequired: true,
      ...(process.env.NODE_ENV !== 'production' ? { demoOtp: otpCode } : {}),
      message: 'Account created. Please verify your OTP to unlock full verification badge.'
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/mobile and password are required' });
    }

    const users = await query(
      'SELECT * FROM users WHERE email = ? OR mobile = ?',
      [identifier.trim().toLowerCase(), identifier.trim()]
    );
    if (!users.length) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const user = users[0];
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Account is suspended' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await query('UPDATE users SET last_active_at = NOW() WHERE id = ?', [user.id]);
    const token = signToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        email_verified: Boolean(user.email_verified),
        mobile_verified: Boolean(user.mobile_verified),
        referral_code: user.referral_code
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/otp/send', async (req, res) => {
  try {
    const { identifier, channel = 'mobile', purpose = 'login' } = req.body;
    if (!identifier) {
      return res.status(400).json({ error: 'Email or mobile number is required' });
    }
    const clean = identifier.trim();
    const users = await query('SELECT id FROM users WHERE email = ? OR mobile = ?', [clean.toLowerCase(), clean]);
    const userId = users[0]?.id || null;

    if (purpose === 'login' && !userId) {
      return res.status(404).json({ error: 'No account found with this email or mobile number' });
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    await query(
      `INSERT INTO otp_verifications (user_id, identifier, channel, purpose, otp_code, expires_at)
       VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [userId, clean, channel === 'email' ? 'email' : 'mobile', purpose, otpCode]
    );

    res.json({
      message: `OTP dispatched to ${clean}`,
      ...(process.env.NODE_ENV !== 'production' ? { demoOtp: otpCode } : {})
    });
  } catch (err) {
    console.error('Send OTP error:', err);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

router.post('/otp/verify', async (req, res) => {
  try {
    const { identifier, otpCode, purpose = 'login' } = req.body;
    if (!identifier || !otpCode) {
      return res.status(400).json({ error: 'Identifier and OTP code are required' });
    }

    const clean = identifier.trim();
    const rows = await query(
      `SELECT * FROM otp_verifications
       WHERE identifier = ? AND otp_code = ? AND verified_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [clean, otpCode.trim()]
    );

    if (!rows.length) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    await query('UPDATE otp_verifications SET verified_at = NOW() WHERE id = ?', [rows[0].id]);

    const users = await query('SELECT * FROM users WHERE email = ? OR mobile = ? OR id = ?', [
      clean.toLowerCase(),
      clean,
      rows[0].user_id || 0
    ]);
    if (!users.length) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = users[0];

    if (rows[0].channel === 'email' || clean.includes('@')) {
      await query('UPDATE users SET email_verified = 1 WHERE id = ?', [user.id]);
      user.email_verified = 1;
    } else {
      await query('UPDATE users SET mobile_verified = 1 WHERE id = ?', [user.id]);
      user.mobile_verified = 1;
    }

    const token = signToken(user);
    res.json({
      verified: true,
      purpose,
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        email_verified: Boolean(user.email_verified),
        mobile_verified: Boolean(user.mobile_verified),
        referral_code: user.referral_code
      }
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    res.status(500).json({ error: 'OTP verification failed' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const birthProfiles = await query(
      'SELECT * FROM birth_profiles WHERE user_id = ? ORDER BY is_primary DESC, id DESC',
      [req.user.id]
    );
    const [wallet] = await query('SELECT * FROM referral_wallets WHERE user_id = ?', [req.user.id]);
    const subscription = await getActiveSubscriptionForUser(req.user.id);
    const notifications = await query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 15',
      [req.user.id]
    );
    const payments = await query(
      'SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 20',
      [req.user.id]
    );

    res.json({
      user: req.user,
      birthProfiles,
      wallet: wallet || { available_balance: 0, total_earned: 0, total_redeemed: 0 },
      subscription,
      notifications,
      payments
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

router.put('/profile', authenticate, async (req, res) => {
  try {
    const { fullName, mobile, dob, tob, pob } = req.body;
    if (fullName || mobile) {
      await query(
        'UPDATE users SET full_name = COALESCE(?, full_name), mobile = COALESCE(?, mobile) WHERE id = ?',
        [fullName || null, mobile || null, req.user.id]
      );
    }

    if (dob && tob && pob) {
      const existing = await query('SELECT id FROM birth_profiles WHERE user_id = ? AND is_primary = 1', [
        req.user.id
      ]);
      if (existing.length) {
        await query(
          'UPDATE birth_profiles SET full_name = ?, dob = ?, tob = ?, pob = ? WHERE id = ?',
          [fullName || req.user.full_name, dob, tob, pob, existing[0].id]
        );
      } else {
        await query(
          'INSERT INTO birth_profiles (user_id, full_name, dob, tob, pob, is_primary) VALUES (?, ?, ?, ?, ?, 1)',
          [req.user.id, fullName || req.user.full_name, dob, tob, pob]
        );
      }
    }

    const [updated] = await query(
      'SELECT id, full_name, email, mobile, role, email_verified, mobile_verified, referral_code FROM users WHERE id = ?',
      [req.user.id]
    );
    const birthProfiles = await query('SELECT * FROM birth_profiles WHERE user_id = ? ORDER BY is_primary DESC', [
      req.user.id
    ]);

    res.json({ user: updated, birthProfiles });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

router.post('/notifications/read', authenticate, async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ ok: true });
});

export default router;
