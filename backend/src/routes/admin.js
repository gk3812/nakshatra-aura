import express from 'express';
import { query } from '../config/db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { revokeReferralRewardForOrder } from '../services/referralService.js';

const router = express.Router();

router.use(authenticate, requireAdmin);

// 1. Reports & Analytics
router.get('/analytics', async (req, res) => {
  try {
    const [totalCustomers] = await query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'");
    const [dau] = await query(
      "SELECT COUNT(*) AS cnt FROM users WHERE last_active_at >= DATE_SUB(NOW(), INTERVAL 1 DAY)"
    );
    const [mau] = await query(
      "SELECT COUNT(*) AS cnt FROM users WHERE last_active_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)"
    );
    const [subSales] = await query(
      "SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS revenue FROM payments WHERE reference_type = 'subscription' AND status = 'captured'"
    );
    const [prodSales] = await query(
      "SELECT COUNT(*) AS cnt, COALESCE(SUM(total_amount), 0) AS revenue FROM orders WHERE payment_status = 'paid' AND order_status NOT IN ('cancelled','refunded')"
    );
    const [bookings] = await query(
      "SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS revenue FROM bookings WHERE status IN ('active','expired')"
    );
    const [referrals] = await query(
      "SELECT COUNT(*) AS total_tx, COALESCE(SUM(reward_amount), 0) AS total_rewards FROM referral_transactions WHERE type = 'earned' AND status = 'credited'"
    );
    const [kundliCount] = await query('SELECT COUNT(*) AS cnt FROM kundli_reports');
    const [chatCount] = await query('SELECT COUNT(*) AS cnt FROM chat_messages WHERE sender = "user"');

    const recentPayments = await query(
      `SELECT p.*, u.full_name, u.email
       FROM payments p
       JOIN users u ON u.id = p.user_id
       ORDER BY p.id DESC LIMIT 15`
    );

    res.json({
      kpis: {
        totalCustomers: Number(totalCustomers.cnt),
        dailyActiveUsers: Number(dau.cnt),
        monthlyActiveUsers: Number(mau.cnt),
        subscriptionSalesCount: Number(subSales.cnt),
        subscriptionRevenue: Number(subSales.revenue),
        productOrdersCount: Number(prodSales.cnt),
        productRevenue: Number(prodSales.revenue),
        totalBookings: Number(bookings.cnt),
        bookingRevenue: Number(bookings.revenue),
        referralRewardCount: Number(referrals.total_tx),
        referralRewardsIssued: Number(referrals.total_rewards),
        totalKundlisGenerated: Number(kundliCount.cnt),
        totalAiConsultations: Number(chatCount.cnt),
        totalGrossRevenue:
          Number(subSales.revenue) + Number(prodSales.revenue) + Number(bookings.revenue)
      },
      recentPayments
    });
  } catch (err) {
    console.error('Admin analytics error:', err);
    res.status(500).json({ error: 'Failed to load analytics' });
  }
});

// 2. Customer Management
router.get('/customers', async (req, res) => {
  try {
    const customers = await query(
      `SELECT u.id, u.full_name, u.email, u.mobile, u.role, u.status, u.email_verified, u.mobile_verified, u.referral_code, u.created_at, u.last_active_at,
        bp.dob, bp.tob, bp.pob,
        rw.available_balance AS wallet_balance,
        sp.name AS active_plan_name,
        us.expires_at AS plan_expires_at
       FROM users u
       LEFT JOIN birth_profiles bp ON bp.user_id = u.id AND bp.is_primary = 1
       LEFT JOIN referral_wallets rw ON rw.user_id = u.id
       LEFT JOIN user_subscriptions us ON us.id = (
         SELECT id FROM user_subscriptions WHERE user_id = u.id AND status = 'active' ORDER BY id DESC LIMIT 1
       )
       LEFT JOIN subscription_plans sp ON sp.id = us.plan_id
       ORDER BY u.id DESC`
    );
    res.json({ customers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load customers' });
  }
});

router.put('/customers/:id', async (req, res) => {
  try {
    const { status, fullName, dob, tob, pob } = req.body;
    if (status || fullName) {
      await query(
        'UPDATE users SET status = COALESCE(?, status), full_name = COALESCE(?, full_name) WHERE id = ?',
        [status || null, fullName || null, req.params.id]
      );
    }
    if (dob && tob && pob) {
      const bp = await query('SELECT id FROM birth_profiles WHERE user_id = ? AND is_primary = 1', [
        req.params.id
      ]);
      if (bp.length) {
        await query('UPDATE birth_profiles SET dob = ?, tob = ?, pob = ? WHERE id = ?', [
          dob,
          tob,
          pob,
          bp[0].id
        ]);
      } else {
        await query(
          'INSERT INTO birth_profiles (user_id, full_name, dob, tob, pob, is_primary) VALUES (?, ?, ?, ?, ?, 1)',
          [req.params.id, fullName || 'Customer', dob, tob, pob]
        );
      }
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

// 3. Astrology & Consultation Records
router.get('/kundlis', async (req, res) => {
  const reports = await query(
    `SELECT kr.id, kr.subject_name, kr.dob, kr.tob, kr.pob, kr.ascendant_sign, kr.moon_sign, kr.nakshatra, kr.aura_shield_score, kr.vulnerability_label, kr.created_at,
      u.email AS user_email
     FROM kundli_reports kr
     LEFT JOIN users u ON u.id = kr.user_id
     ORDER BY kr.id DESC LIMIT 50`
  );
  const sessions = await query(
    `SELECT cs.*, u.full_name, u.email,
      (SELECT COUNT(*) FROM chat_messages cm WHERE cm.session_id = cs.id) AS msg_count
     FROM chat_sessions cs
     JOIN users u ON u.id = cs.user_id
     ORDER BY cs.updated_at DESC LIMIT 50`
  );
  res.json({ reports, sessions });
});

// 4. E-commerce Management
router.get('/products', async (req, res) => {
  const products = await query(
    `SELECT p.*, c.name AS category_name
     FROM products p
     JOIN categories c ON c.id = p.category_id
     ORDER BY p.id DESC`
  );
  res.json({ products });
});

router.post('/products', async (req, res) => {
  try {
    const {
      categoryId,
      name,
      shortTagline,
      description,
      price,
      discountPercent = 0,
      stockQuantity = 50,
      imageUrl = '/images/drishti-kavach.svg',
      isBookable = false,
      isFeatured = false,
      astroTags = []
    } = req.body;
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Date.now().toString().slice(-4);
    const resInsert = await query(
      `INSERT INTO products (category_id, name, slug, short_tagline, description, price, discount_percent, stock_quantity, image_url, is_bookable, is_featured, astro_tags_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        categoryId,
        name,
        slug,
        shortTagline || '',
        description || '',
        price,
        discountPercent,
        stockQuantity,
        imageUrl,
        isBookable ? 1 : 0,
        isFeatured ? 1 : 0,
        JSON.stringify(astroTags)
      ]
    );
    res.status(201).json({ id: resInsert.insertId, slug });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const { name, price, discountPercent, stockQuantity, isActive, isFeatured, shortTagline } = req.body;
    await query(
      `UPDATE products
       SET name = COALESCE(?, name),
           short_tagline = COALESCE(?, short_tagline),
           price = COALESCE(?, price),
           discount_percent = COALESCE(?, discount_percent),
           stock_quantity = COALESCE(?, stock_quantity),
           is_active = COALESCE(?, is_active),
           is_featured = COALESCE(?, is_featured)
       WHERE id = ?`,
      [
        name ?? null,
        shortTagline ?? null,
        price ?? null,
        discountPercent ?? null,
        stockQuantity ?? null,
        isActive === undefined ? null : isActive ? 1 : 0,
        isFeatured === undefined ? null : isFeatured ? 1 : 0,
        req.params.id
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update product' });
  }
});

router.get('/categories', async (req, res) => {
  const categories = await query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC');
  res.json({ categories });
});

router.post('/categories', async (req, res) => {
  const { name, description, iconKey = 'sparkles' } = req.body;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const r = await query(
    'INSERT INTO categories (name, slug, icon_key, description) VALUES (?, ?, ?, ?)',
    [name, slug, iconKey, description || '']
  );
  res.status(201).json({ id: r.insertId, slug });
});

router.get('/coupons', async (req, res) => {
  const coupons = await query('SELECT * FROM coupons ORDER BY id DESC');
  res.json({ coupons });
});

router.post('/coupons', async (req, res) => {
  try {
    const { code, description, discountType = 'percent', discountValue, minOrderAmount = 0, maxDiscountAmount = null, usageLimit = 500 } = req.body;
    if (!code || !discountValue) return res.status(400).json({ error: 'Code and discount value are required' });
    const r = await query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [code.trim().toUpperCase(), description || '', discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit]
    );
    res.status(201).json({ id: r.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create coupon' });
  }
});

router.put('/coupons/:id', async (req, res) => {
  const { isActive } = req.body;
  await query('UPDATE coupons SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, req.params.id]);
  res.json({ ok: true });
});

router.get('/orders', async (req, res) => {
  const orders = await query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ORDER BY o.id DESC`
  );
  res.json({ orders });
});

router.put('/orders/:id', async (req, res) => {
  try {
    const { orderStatus, trackingNumber } = req.body;
    await query(
      'UPDATE orders SET order_status = COALESCE(?, order_status), tracking_number = COALESCE(?, tracking_number) WHERE id = ?',
      [orderStatus || null, trackingNumber || null, req.params.id]
    );
    if (orderStatus === 'cancelled' || orderStatus === 'refunded') {
      await revokeReferralRewardForOrder(req.params.id);
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to update order' });
  }
});

// 5. Subscription & Booking Management
router.get('/plans', async (req, res) => {
  const plans = await query('SELECT * FROM subscription_plans ORDER BY price ASC');
  res.json({ plans });
});

router.put('/plans/:id', async (req, res) => {
  const { name, price, dailyQuestionLimit, totalQuestionLimit, durationDays, isActive } = req.body;
  await query(
    `UPDATE subscription_plans
     SET name = COALESCE(?, name),
         price = COALESCE(?, price),
         daily_question_limit = COALESCE(?, daily_question_limit),
         total_question_limit = COALESCE(?, total_question_limit),
         duration_days = COALESCE(?, duration_days),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      name ?? null,
      price ?? null,
      dailyQuestionLimit ?? null,
      totalQuestionLimit ?? null,
      durationDays ?? null,
      isActive === undefined ? null : isActive ? 1 : 0,
      req.params.id
    ]
  );
  res.json({ ok: true });
});

router.get('/subscriptions-bookings', async (req, res) => {
  const subscriptions = await query(
    `SELECT us.*, sp.name AS plan_name, sp.plan_type, sp.price, u.full_name, u.email
     FROM user_subscriptions us
     JOIN subscription_plans sp ON sp.id = us.plan_id
     JOIN users u ON u.id = us.user_id
     ORDER BY us.id DESC LIMIT 60`
  );
  const bookings = await query(
    `SELECT b.*, p.name AS product_name, u.full_name, u.email
     FROM bookings b
     JOIN products p ON p.id = b.product_id
     JOIN users u ON u.id = b.user_id
     ORDER BY b.id DESC LIMIT 60`
  );
  res.json({ subscriptions, bookings });
});

// 6. Referral Management
router.get('/referrals', async (req, res) => {
  const transactions = await query(
    `SELECT rt.*, ref.full_name AS referrer_name, ref.referral_code, rfd.full_name AS referred_name
     FROM referral_transactions rt
     JOIN users ref ON ref.id = rt.referrer_user_id
     LEFT JOIN users rfd ON rfd.id = rt.referred_user_id
     ORDER BY rt.id DESC LIMIT 60`
  );
  const fraudLogs = await query('SELECT * FROM referral_fraud_logs ORDER BY id DESC LIMIT 30');
  const wallets = await query(
    `SELECT rw.*, u.full_name, u.email, u.referral_code
     FROM referral_wallets rw
     JOIN users u ON u.id = rw.user_id
     ORDER BY rw.available_balance DESC`
  );
  res.json({ transactions, fraudLogs, wallets });
});

router.post('/referrals/wallet-adjust', async (req, res) => {
  try {
    const { userId, amount, notes } = req.body;
    const adj = Number(amount);
    if (!userId || !adj) return res.status(400).json({ error: 'userId and non-zero amount required' });

    await query(
      `INSERT INTO referral_wallets (user_id, available_balance, total_earned, total_redeemed)
       VALUES (?, GREATEST(0, ?), GREATEST(0, ?), 0)
       ON DUPLICATE KEY UPDATE
         available_balance = GREATEST(0, available_balance + ?),
         total_earned = total_earned + GREATEST(0, ?)`,
      [userId, adj, adj, adj, adj]
    );
    await query(
      `INSERT INTO referral_transactions (referrer_user_id, reward_amount, type, status, notes)
       VALUES (?, ?, 'admin_adjustment', 'credited', ?)`,
      [userId, adj, notes || 'Admin wallet adjustment']
    );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to adjust wallet' });
  }
});

// 7. Recommendation Rules & System Settings
router.get('/recommendation-rules', async (req, res) => {
  const rules = await query(
    `SELECT rr.*, p.name AS product_name
     FROM recommendation_rules rr
     JOIN products p ON p.id = rr.product_id
     ORDER BY rr.priority DESC`
  );
  res.json({ rules });
});

router.post('/recommendation-rules', async (req, res) => {
  const { name, planetOrDosha, houseNumber, topicKeyword, productId, priority = 50, diagnosisTemplate } = req.body;
  const r = await query(
    `INSERT INTO recommendation_rules (name, planet_or_dosha, house_number, topic_keyword, product_id, priority, diagnosis_template)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, planetOrDosha, houseNumber || null, topicKeyword || '', productId, priority, diagnosisTemplate || '']
  );
  res.status(201).json({ id: r.insertId });
});

router.put('/recommendation-rules/:id', async (req, res) => {
  const { isActive, priority, productId } = req.body;
  await query(
    `UPDATE recommendation_rules
     SET is_active = COALESCE(?, is_active),
         priority = COALESCE(?, priority),
         product_id = COALESCE(?, product_id)
     WHERE id = ?`,
    [isActive === undefined ? null : isActive ? 1 : 0, priority ?? null, productId ?? null, req.params.id]
  );
  res.json({ ok: true });
});

router.get('/settings', async (req, res) => {
  const rows = await query('SELECT * FROM system_settings');
  const settings = {};
  for (const r of rows) {
    settings[r.setting_key] =
      typeof r.setting_value_json === 'string' ? JSON.parse(r.setting_value_json) : r.setting_value_json;
  }
  res.json({ settings });
});

router.put('/settings/:key', async (req, res) => {
  try {
    await query(
      `INSERT INTO system_settings (setting_key, setting_value_json)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)`,
      [req.params.key, JSON.stringify(req.body.value)]
    );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to save setting' });
  }
});

export default router;
