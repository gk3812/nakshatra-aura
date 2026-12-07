import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { signToken } from '../middleware/auth.js';
import { getActiveSubscriptionForUser } from '../services/subscriptionService.js';
import {
  createUser,
  findUserByEmailOrMobile,
  findUserById,
  findUserByReferralCode,
  getBirthProfiles,
  updateLastActive,
  upsertPrimaryBirthProfile
} from '../models/userModel.js';

function makeReferralCode(name) {
  const prefix = (name || 'AURA').replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'AURA';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

export async function register(req, res) {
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
      const refUser = await findUserByReferralCode(referralCode);
      if (!refUser) return res.status(400).json({ error: 'Invalid referral code' });
      if (refUser.email === email.trim() || refUser.mobile === mobile.trim()) {
        await query('INSERT INTO referral_fraud_logs (referral_code, reason, ip_address) VALUES (?, ?, ?)', [
          referralCode.trim(),
          'Self-referral attempt at registration',
          req.ip
        ]);
        return res.status(400).json({ error: 'Self-referral is not permitted' });
      }
      referredByUserId = refUser.id;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const ownReferralCode = makeReferralCode(fullName);
    const userId = await createUser({
      fullName,
      email,
      mobile,
      passwordHash,
      referralCode: ownReferralCode,
      referredByUserId
    });

    await query(
      'INSERT INTO referral_wallets (user_id, available_balance, total_earned, total_redeemed) VALUES (?, 0, 0, 0)',
      [userId]
    );
    await getActiveSubscriptionForUser(userId);

    if (dob && tob && pob) {
      await upsertPrimaryBirthProfile({ userId, fullName: fullName.trim(), dob, tob, pob: pob.trim() });
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    await query(
      `INSERT INTO otp_verifications (user_id, identifier, channel, purpose, otp_code, expires_at)
       VALUES (?, ?, 'mobile', 'verify', ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [userId, mobile.trim(), otpCode]
    );

    const user = await findUserById(userId);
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
}

export async function login(req, res) {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/mobile and password are required' });
    }

    const user = await findUserByEmailOrMobile(identifier);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    if (user.status !== 'active') return res.status(403).json({ error: 'Account is suspended' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    await updateLastActive(user.id);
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
}

export async function sendOtp(req, res) {
  try {
    const { identifier, channel = 'mobile', purpose = 'login' } = req.body;
    if (!identifier) return res.status(400).json({ error: 'Email or mobile number is required' });
    const clean = identifier.trim();
    const user = await findUserByEmailOrMobile(clean);
    if (purpose === 'login' && !user) {
      return res.status(404).json({ error: 'No account found with this email or mobile number' });
    }
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    await query(
      `INSERT INTO otp_verifications (user_id, identifier, channel, purpose, otp_code, expires_at)
       VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [user?.id || null, clean, channel === 'email' ? 'email' : 'mobile', purpose, otpCode]
    );
    res.json({
      message: `OTP dispatched to ${clean}`,
      ...(process.env.NODE_ENV !== 'production' ? { demoOtp: otpCode } : {})
    });
  } catch (err) {
    console.error('Send OTP error:', err);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
}

export async function verifyOtp(req, res) {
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
    if (!rows.length) return res.status(400).json({ error: 'Invalid or expired OTP' });

    await query('UPDATE otp_verifications SET verified_at = NOW() WHERE id = ?', [rows[0].id]);
    const user = (await findUserByEmailOrMobile(clean)) || (rows[0].user_id ? await findUserById(rows[0].user_id) : null);
    if (!user) return res.status(404).json({ error: 'User not found' });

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
}

export async function getMe(req, res) {
  try {
    const birthProfiles = await getBirthProfiles(req.user.id);
    const [wallet] = await query('SELECT * FROM referral_wallets WHERE user_id = ?', [req.user.id]);
    const subscription = await getActiveSubscriptionForUser(req.user.id);
    const notifications = await query('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 15', [
      req.user.id
    ]);
    const payments = await query('SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 20', [req.user.id]);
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
}

export async function updateProfile(req, res) {
  try {
    const { fullName, mobile, dob, tob, pob } = req.body;
    if (fullName || mobile) {
      await query(
        'UPDATE users SET full_name = COALESCE(?, full_name), mobile = COALESCE(?, mobile) WHERE id = ?',
        [fullName || null, mobile || null, req.user.id]
      );
    }
    if (dob && tob && pob) {
      await upsertPrimaryBirthProfile({
        userId: req.user.id,
        fullName: fullName || req.user.full_name,
        dob,
        tob,
        pob
      });
    }
    const updated = await findUserById(req.user.id);
    const birthProfiles = await getBirthProfiles(req.user.id);
    res.json({ user: updated, birthProfiles });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
}

export async function markNotificationsRead(req, res) {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ ok: true });
}
