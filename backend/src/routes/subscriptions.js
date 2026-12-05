import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { getActiveSubscriptionForUser } from '../services/subscriptionService.js';

const router = express.Router();

const DURATION_DAYS = {
  weekly: 7,
  monthly: 30,
  quarterly: 90,
  yearly: 365
};

router.get('/plans', async (req, res) => {
  try {
    const plans = await query(
      'SELECT * FROM subscription_plans WHERE is_active = 1 ORDER BY price ASC, duration_days ASC'
    );
    res.json({ plans });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load subscription plans' });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const active = await getActiveSubscriptionForUser(req.user.id);
    const history = await query(
      `SELECT us.*, sp.name AS plan_name, sp.plan_type, sp.price, sp.duration_days
       FROM user_subscriptions us
       JOIN subscription_plans sp ON sp.id = us.plan_id
       WHERE us.user_id = ?
       ORDER BY us.id DESC`,
      [req.user.id]
    );
    const bookings = await query(
      `SELECT b.*, p.name AS product_name, p.image_url, p.slug
       FROM bookings b
       JOIN products p ON p.id = b.product_id
       WHERE b.user_id = ?
       ORDER BY b.id DESC`,
      [req.user.id]
    );
    res.json({ active, history, bookings });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load subscriptions & bookings' });
  }
});

router.post('/purchase', authenticate, async (req, res) => {
  try {
    const { planId, autoRenew = false } = req.body;
    const plans = await query('SELECT * FROM subscription_plans WHERE id = ? AND is_active = 1', [planId]);
    if (!plans.length) return res.status(404).json({ error: 'Subscription plan not found' });
    const plan = plans[0];

    if (Number(plan.price) <= 0) {
      const active = await getActiveSubscriptionForUser(req.user.id);
      return res.json({ freeActivated: true, subscription: active });
    }

    const subRes = await query(
      `INSERT INTO user_subscriptions (user_id, plan_id, status, auto_renew)
       VALUES (?, ?, 'pending', ?)`,
      [req.user.id, plan.id, autoRenew ? 1 : 0]
    );

    const gatewayOrderId = `sub_rzp_${crypto.randomBytes(6).toString('hex')}`;
    const paymentRes = await query(
      `INSERT INTO payments (user_id, reference_type, reference_id, gateway, gateway_order_id, amount, currency, status)
       VALUES (?, 'subscription', ?, ?, ?, ?, 'INR', 'created')`,
      [
        req.user.id,
        subRes.insertId,
        'razorpay',
        gatewayOrderId,
        Number(plan.price)
      ]
    );

    res.status(201).json({
      subscriptionId: subRes.insertId,
      paymentId: paymentRes.insertId,
      gatewayOrderId,
      amount: Number(plan.price),
      currency: 'INR',
      plan
    });
  } catch (err) {
    console.error('Subscription purchase error:', err);
    res.status(500).json({ error: 'Failed to initiate subscription purchase' });
  }
});

router.post('/bookings/create', authenticate, async (req, res) => {
  try {
    const { productId, planDuration = 'weekly', bookingType = 'one_time' } = req.body;
    if (!DURATION_DAYS[planDuration]) {
      return res.status(400).json({ error: 'Invalid booking duration' });
    }

    const products = await query('SELECT * FROM products WHERE id = ? AND is_active = 1', [productId]);
    if (!products.length) return res.status(404).json({ error: 'Product/service not found' });
    const product = products[0];

    const durations = product.booking_durations_json
      ? typeof product.booking_durations_json === 'string'
        ? JSON.parse(product.booking_durations_json)
        : product.booking_durations_json
      : {};

    const amount = Number(durations[planDuration]?.price || product.price);
    const days = DURATION_DAYS[planDuration];
    const bookingNumber = `BK-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const bookingRes = await query(
      `INSERT INTO bookings (booking_number, user_id, product_id, plan_duration, duration_days, amount, booking_type, status, starts_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', NOW(), DATE_ADD(NOW(), INTERVAL ? DAY))`,
      [
        bookingNumber,
        req.user.id,
        product.id,
        planDuration,
        days,
        amount,
        bookingType === 'recurring' ? 'recurring' : 'one_time',
        days
      ]
    );

    const gatewayOrderId = `bk_rzp_${crypto.randomBytes(6).toString('hex')}`;
    const paymentRes = await query(
      `INSERT INTO payments (user_id, reference_type, reference_id, gateway, gateway_order_id, amount, currency, status)
       VALUES (?, 'booking', ?, ?, ?, ?, 'INR', 'created')`,
      [
        req.user.id,
        bookingRes.insertId,
        'razorpay',
        gatewayOrderId,
        amount
      ]
    );

    res.status(201).json({
      bookingId: bookingRes.insertId,
      bookingNumber,
      paymentId: paymentRes.insertId,
      gatewayOrderId,
      amount,
      currency: 'INR',
      productName: product.name,
      planDuration,
      durationDays: days
    });
  } catch (err) {
    console.error('Booking create error:', err);
    res.status(500).json({ error: 'Failed to create booking' });
  }
});

export default router;
