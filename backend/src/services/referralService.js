import { query } from '../config/db.js';

export async function getReferralConfig() {
  const rows = await query('SELECT setting_value_json FROM system_settings WHERE setting_key = ?', [
    'referral_config'
  ]);
  const defaults = {
    first_purchase_referred_discount_percent: 10,
    first_purchase_referrer_reward_percent: 10,
    subsequent_purchase_referrer_reward_percent: 5,
    reward_expiry_months: 12,
    min_wallet_redemption_amount: 100,
    max_reward_cap_per_transaction: 500,
    combinable_with_other_offers: false
  };
  if (!rows.length) return defaults;
  const parsed =
    typeof rows[0].setting_value_json === 'string'
      ? JSON.parse(rows[0].setting_value_json)
      : rows[0].setting_value_json;
  return { ...defaults, ...parsed };
}

export async function getPaidOrderCountForUser(userId) {
  const [orderCnt] = await query(
    "SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND payment_status = 'paid' AND order_status NOT IN ('cancelled', 'refunded')",
    [userId]
  );
  const [subCnt] = await query(
    "SELECT COUNT(*) AS cnt FROM payments WHERE user_id = ? AND reference_type = 'subscription' AND status = 'captured'",
    [userId]
  );
  return Number(orderCnt.cnt || 0) + Number(subCnt.cnt || 0);
}

export async function calculateReferralDiscountForCustomer({ userId, subtotal, hasCoupon }) {
  const cfg = await getReferralConfig();
  const [user] = await query('SELECT id, referred_by_user_id FROM users WHERE id = ?', [userId]);
  if (!user || !user.referred_by_user_id) {
    return { eligible: false, discountAmount: 0, discountPercent: 0, reason: null };
  }
  if (hasCoupon && !cfg.combinable_with_other_offers) {
    return {
      eligible: false,
      discountAmount: 0,
      discountPercent: 0,
      reason: 'Referral discount cannot be combined with coupon codes'
    };
  }
  const priorPurchases = await getPaidOrderCountForUser(userId);
  if (priorPurchases > 0) {
    return {
      eligible: false,
      discountAmount: 0,
      discountPercent: 0,
      reason: 'Welcome referral discount applies only to your first eligible purchase'
    };
  }
  const pct = Number(cfg.first_purchase_referred_discount_percent || 10);
  const discountAmount = Math.round(((subtotal * pct) / 100) * 100) / 100;
  return {
    eligible: true,
    discountAmount,
    discountPercent: pct,
    reason: `${pct}% First-Purchase Referral Welcome Discount`
  };
}

export async function creditReferrerReward({
  referredUserId,
  orderId = null,
  paymentId = null,
  netEligibleAmount,
  discountGivenToReferred = 0
}) {
  if (!netEligibleAmount || netEligibleAmount <= 0) return null;
  const [referredUser] = await query(
    'SELECT id, full_name, referred_by_user_id FROM users WHERE id = ?',
    [referredUserId]
  );
  if (!referredUser || !referredUser.referred_by_user_id) return null;

  const referrerId = referredUser.referred_by_user_id;
  if (referrerId === referredUserId) {
    await query(
      'INSERT INTO referral_fraud_logs (user_id, reason, metadata_json) VALUES (?, ?, ?)',
      [referredUserId, 'Self-referral attempt blocked during reward credit', JSON.stringify({ orderId, paymentId })]
    );
    return null;
  }

  const cfg = await getReferralConfig();
  const existingRewards = await query(
    "SELECT COUNT(*) AS cnt FROM referral_transactions WHERE referrer_user_id = ? AND referred_user_id = ? AND type = 'earned' AND status = 'credited'",
    [referrerId, referredUserId]
  );
  const purchaseNumber = Number(existingRewards[0]?.cnt || 0) + 1;
  const rewardPercent =
    purchaseNumber === 1
      ? Number(cfg.first_purchase_referrer_reward_percent || 10)
      : Number(cfg.subsequent_purchase_referrer_reward_percent || 5);

  let rewardAmount = Math.round(((netEligibleAmount * rewardPercent) / 100) * 100) / 100;
  const maxCap = Number(cfg.max_reward_cap_per_transaction || 500);
  if (rewardAmount > maxCap) rewardAmount = maxCap;
  if (rewardAmount <= 0) return null;

  const expiryMonths = Number(cfg.reward_expiry_months || 12);

  await query(
    `INSERT INTO referral_transactions
     (referrer_user_id, referred_user_id, order_id, payment_id, purchase_number, order_net_amount, reward_percent, reward_amount, discount_given_to_referred, type, status, expires_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'earned', 'credited', DATE_ADD(NOW(), INTERVAL ? MONTH), ?)`,
    [
      referrerId,
      referredUserId,
      orderId,
      paymentId,
      purchaseNumber,
      netEligibleAmount,
      rewardPercent,
      rewardAmount,
      discountGivenToReferred,
      expiryMonths,
      `Purchase #${purchaseNumber} reward (${rewardPercent}%) from ${referredUser.full_name}`
    ]
  );

  await query(
    `INSERT INTO referral_wallets (user_id, available_balance, total_earned, total_redeemed)
     VALUES (?, ?, ?, 0)
     ON DUPLICATE KEY UPDATE
       available_balance = available_balance + VALUES(available_balance),
       total_earned = total_earned + VALUES(total_earned)`,
    [referrerId, rewardAmount, rewardAmount]
  );

  await query(
    'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
    [
      referrerId,
      'Referral Reward Credited',
      `₹${rewardAmount.toFixed(2)} has been credited to your Nakshatra Aura wallet from ${referredUser.full_name}'s purchase #${purchaseNumber}.`,
      'referral'
    ]
  );

  return { referrerId, purchaseNumber, rewardPercent, rewardAmount };
}

export async function revokeReferralRewardForOrder(orderId) {
  const txs = await query(
    "SELECT * FROM referral_transactions WHERE order_id = ? AND type = 'earned' AND status = 'credited'",
    [orderId]
  );
  for (const tx of txs) {
    await query("UPDATE referral_transactions SET status = 'revoked' WHERE id = ?", [tx.id]);
    await query(
      `UPDATE referral_wallets
       SET available_balance = GREATEST(0, available_balance - ?),
           total_earned = GREATEST(0, total_earned - ?)
       WHERE user_id = ?`,
      [tx.reward_amount, tx.reward_amount, tx.referrer_user_id]
    );
  }
}

export async function redeemWalletBalance({ userId, requestedAmount, orderId = null }) {
  if (!requestedAmount || requestedAmount <= 0) return 0;
  const cfg = await getReferralConfig();
  const minRedeem = Number(cfg.min_wallet_redemption_amount || 100);
  const [wallet] = await query('SELECT * FROM referral_wallets WHERE user_id = ?', [userId]);
  const available = Number(wallet?.available_balance || 0);

  if (available < minRedeem) {
    throw new Error(`Minimum wallet balance of ₹${minRedeem} is required for redemption`);
  }
  if (requestedAmount < minRedeem) {
    throw new Error(`Minimum redemption amount is ₹${minRedeem}`);
  }
  if (requestedAmount > available) {
    throw new Error('Requested wallet amount exceeds available balance');
  }

  await query(
    `UPDATE referral_wallets
     SET available_balance = available_balance - ?, total_redeemed = total_redeemed + ?
     WHERE user_id = ?`,
    [requestedAmount, requestedAmount, userId]
  );

  await query(
    `INSERT INTO referral_transactions
     (referrer_user_id, order_id, reward_amount, type, status, notes)
     VALUES (?, ?, ?, 'redeemed', 'credited', ?)`,
    [userId, orderId, requestedAmount, `Redeemed ₹${requestedAmount.toFixed(2)} at checkout`]
  );

  return requestedAmount;
}

export async function expireOldReferralRewards(userId = null) {
  const params = [];
  let sql = `
    SELECT id, referrer_user_id, reward_amount
    FROM referral_transactions
    WHERE type = 'earned' AND status = 'credited' AND expires_at IS NOT NULL AND expires_at < NOW()
  `;
  if (userId) {
    sql += ' AND referrer_user_id = ?';
    params.push(userId);
  }
  const expiredRows = await query(sql, params);
  for (const row of expiredRows) {
    await query("UPDATE referral_transactions SET status = 'expired' WHERE id = ?", [row.id]);
    await query(
      'UPDATE referral_wallets SET available_balance = GREATEST(0, available_balance - ?) WHERE user_id = ?',
      [row.reward_amount, row.referrer_user_id]
    );
  }
  return expiredRows.length;
}
