import express from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { expireOldReferralRewards, getReferralConfig } from '../services/referralService.js';

const router = express.Router();

router.get('/wallet', authenticate, async (req, res) => {
  try {
    await expireOldReferralRewards(req.user.id);
    const [wallet] = await query('SELECT * FROM referral_wallets WHERE user_id = ?', [req.user.id]);
    const transactions = await query(
      `SELECT rt.*, u.full_name AS referred_name, u.email AS referred_email
       FROM referral_transactions rt
       LEFT JOIN users u ON u.id = rt.referred_user_id
       WHERE rt.referrer_user_id = ?
       ORDER BY rt.id DESC`,
      [req.user.id]
    );
    const referredCustomers = await query(
      `SELECT id, full_name, email, created_at,
        (SELECT COUNT(*) FROM orders o WHERE o.user_id = users.id AND o.payment_status = 'paid') AS completed_orders
       FROM users
       WHERE referred_by_user_id = ?
       ORDER BY id DESC`,
      [req.user.id]
    );
    const config = await getReferralConfig();
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const referralLink = `${frontendUrl}/auth?ref=${req.user.referral_code}`;

    res.json({
      referralCode: req.user.referral_code,
      referralLink,
      wallet: wallet || { available_balance: 0, total_earned: 0, total_redeemed: 0 },
      transactions,
      referredCustomers,
      config
    });
  } catch (err) {
    console.error('Referral wallet error:', err);
    res.status(500).json({ error: 'Failed to load referral wallet' });
  }
});

router.post('/validate-code', async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ valid: false });
    const rows = await query('SELECT id, full_name, referral_code FROM users WHERE referral_code = ?', [
      code.trim().toUpperCase()
    ]);
    if (!rows.length) return res.json({ valid: false });
    res.json({ valid: true, referrerName: rows[0].full_name, code: rows[0].referral_code });
  } catch {
    res.status(500).json({ valid: false });
  }
});

export default router;
