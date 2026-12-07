import { query } from '../config/db.js';
import { expireOldReferralRewards, getReferralConfig } from '../services/referralService.js';
import { findUserByReferralCode } from '../models/userModel.js';

export async function getWallet(req, res) {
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
}

export async function validateReferralCode(req, res) {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ valid: false });
    const user = await findUserByReferralCode(code);
    if (!user) return res.json({ valid: false });
    res.json({ valid: true, referrerName: user.full_name, code: user.referral_code });
  } catch {
    res.status(500).json({ valid: false });
  }
}
