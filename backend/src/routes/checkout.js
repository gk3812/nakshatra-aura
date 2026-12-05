import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import {
  calculateReferralDiscountForCustomer,
  creditReferrerReward,
  getReferralConfig,
  redeemWalletBalance,
  revokeReferralRewardForOrder
} from '../services/referralService.js';
import {
  checkPhonePeStatus,
  createPhonePePayment,
  createRazorpayOrder,
  isPhonePeConfigured,
  isRazorpayConfigured,
  verifyPhonePeCallbackSignature,
  verifyRazorpaySignature
} from '../services/paymentGateway.js';

const router = express.Router();

const DURATION_DAYS = {
  weekly: 7,
  monthly: 30,
  quarterly: 90,
  yearly: 365
};

function getItemUnitPrice(item) {
  if (item.booking_duration && item.booking_duration !== 'one_time' && item.booking_durations_json) {
    const d =
      typeof item.booking_durations_json === 'string'
        ? JSON.parse(item.booking_durations_json)
        : item.booking_durations_json;
    if (d[item.booking_duration]?.price) return Number(d[item.booking_duration].price);
  }
  const base = Number(item.price);
  const disc = Number(item.discount_percent || 0);
  return Math.round(base * (1 - disc / 100) * 100) / 100;
}

async function computeCheckoutSummary({ userId, couponCode, useWalletAmount = 0 }) {
  const cartItems = await query(
    `SELECT ci.*, p.name, p.price, p.discount_percent, p.stock_quantity, p.booking_durations_json, p.image_url
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?`,
    [userId]
  );

  const items = cartItems.map((ci) => {
    const unitPrice = getItemUnitPrice(ci);
    return {
      ...ci,
      unit_price: unitPrice,
      line_total: Math.round(unitPrice * ci.quantity * 100) / 100
    };
  });

  const subtotal = Math.round(items.reduce((s, i) => s + i.line_total, 0) * 100) / 100;

  let couponDiscount = 0;
  let appliedCoupon = null;
  if (couponCode && couponCode.trim()) {
    const rows = await query(
      'SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())',
      [couponCode.trim().toUpperCase()]
    );
    if (rows.length && subtotal >= Number(rows[0].min_order_amount)) {
      const c = rows[0];
      couponDiscount =
        c.discount_type === 'percent'
          ? (subtotal * Number(c.discount_value)) / 100
          : Number(c.discount_value);
      if (c.max_discount_amount && couponDiscount > Number(c.max_discount_amount)) {
        couponDiscount = Number(c.max_discount_amount);
      }
      couponDiscount = Math.round(couponDiscount * 100) / 100;
      appliedCoupon = c.code;
    }
  }

  const refDiscount = await calculateReferralDiscountForCustomer({
    userId,
    subtotal,
    hasCoupon: Boolean(appliedCoupon)
  });

  const afterDiscounts = Math.max(0, subtotal - couponDiscount - refDiscount.discountAmount);

  const [wallet] = await query('SELECT available_balance FROM referral_wallets WHERE user_id = ?', [userId]);
  const refCfg = await getReferralConfig();
  const availableWallet = Number(wallet?.available_balance || 0);
  const minRedeem = Number(refCfg.min_wallet_redemption_amount || 100);

  let walletApplied = 0;
  const reqWallet = Number(useWalletAmount || 0);
  if (reqWallet > 0 && availableWallet >= minRedeem && reqWallet >= minRedeem) {
    walletApplied = Math.min(reqWallet, availableWallet, afterDiscounts);
    walletApplied = Math.round(walletApplied * 100) / 100;
  }

  const totalAmount = Math.round(Math.max(0, afterDiscounts - walletApplied) * 100) / 100;

  return {
    items,
    subtotal,
    couponDiscount,
    appliedCoupon,
    referralDiscount: refDiscount,
    availableWallet,
    minWalletRedemption: minRedeem,
    walletApplied,
    totalAmount
  };
}

export async function finalizeCapturedPayment({ payment, userId, gatewayPaymentId, paymentMethod = 'upi' }) {
  if (payment.status === 'captured') {
    return { alreadyCaptured: true, gatewayPaymentId: payment.gateway_payment_id };
  }

  const finalGatewayPayId = gatewayPaymentId || `pay_na_${crypto.randomBytes(5).toString('hex')}`;
  await query(
    "UPDATE payments SET status = 'captured', gateway_payment_id = ?, payment_method = ? WHERE id = ?",
    [finalGatewayPayId, paymentMethod, payment.id]
  );

  if (payment.reference_type === 'order') {
    const [order] = await query('SELECT * FROM orders WHERE id = ?', [payment.reference_id]);
    if (order) {
      if (Number(order.wallet_used_amount) > 0) {
        await redeemWalletBalance({
          userId,
          requestedAmount: Number(order.wallet_used_amount),
          orderId: order.id
        });
      }
      if (order.coupon_code) {
        await query('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?', [order.coupon_code]);
      }

      const trackingNum = `NA-TRK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      await query(
        "UPDATE orders SET order_status = 'confirmed', payment_status = 'paid', tracking_number = ? WHERE id = ?",
        [trackingNum, order.id]
      );

      const orderItems = await query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      for (const item of orderItems) {
        await query('UPDATE products SET stock_quantity = GREATEST(0, stock_quantity - ?) WHERE id = ?', [
          item.quantity,
          item.product_id
        ]);

        if (item.booking_duration && item.booking_duration !== 'one_time') {
          const days = DURATION_DAYS[item.booking_duration] || 30;
          const bNum = `BK-${Date.now().toString().slice(-5)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
          await query(
            `INSERT INTO bookings (booking_number, user_id, product_id, plan_duration, duration_days, amount, booking_type, status, starts_at, expires_at, payment_id)
             VALUES (?, ?, ?, ?, ?, ?, 'one_time', 'active', NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), ?)`,
            [bNum, userId, item.product_id, item.booking_duration, days, item.total_price, days, payment.id]
          );
        }
      }

      await query('DELETE FROM cart_items WHERE user_id = ?', [userId]);

      await creditReferrerReward({
        referredUserId: userId,
        orderId: order.id,
        paymentId: payment.id,
        netEligibleAmount: Number(order.total_amount),
        discountGivenToReferred: Number(order.referral_discount_amount)
      });

      await query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
        [
          userId,
          'Order Confirmed',
          `Your order ${order.order_number} (₹${Number(order.total_amount).toFixed(2)}) is confirmed. Tracking ID: ${trackingNum}`,
          'order'
        ]
      );
    }
  } else if (payment.reference_type === 'subscription') {
    const [sub] = await query(
      `SELECT us.*, sp.duration_days, sp.name AS plan_name
       FROM user_subscriptions us
       JOIN subscription_plans sp ON sp.id = us.plan_id
       WHERE us.id = ?`,
      [payment.reference_id]
    );
    if (sub) {
      await query(
        "UPDATE user_subscriptions SET status = 'expired' WHERE user_id = ? AND id != ? AND status = 'active'",
        [userId, sub.id]
      );
      await query(
        `UPDATE user_subscriptions
         SET status = 'active', starts_at = NOW(), expires_at = DATE_ADD(NOW(), INTERVAL ? DAY), payment_id = ?
         WHERE id = ?`,
        [sub.duration_days, payment.id, sub.id]
      );

      await creditReferrerReward({
        referredUserId: userId,
        paymentId: payment.id,
        netEligibleAmount: Number(payment.amount)
      });

      await query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
        [
          userId,
          'Subscription Activated',
          `Your ${sub.plan_name} is now active for ${sub.duration_days} days.`,
          'renewal'
        ]
      );
    }
  } else if (payment.reference_type === 'booking') {
    const [booking] = await query('SELECT * FROM bookings WHERE id = ?', [payment.reference_id]);
    if (booking) {
      await query(
        `UPDATE bookings
         SET status = 'active', starts_at = NOW(), expires_at = DATE_ADD(NOW(), INTERVAL ? DAY), payment_id = ?
         WHERE id = ?`,
        [booking.duration_days, payment.id, booking.id]
      );
      await creditReferrerReward({
        referredUserId: userId,
        paymentId: payment.id,
        netEligibleAmount: Number(payment.amount)
      });
    }
  }

  return { alreadyCaptured: false, gatewayPaymentId: finalGatewayPayId };
}

router.get('/gateways', (req, res) => {
  res.json({
    razorpay: { configured: isRazorpayConfigured(), keyId: process.env.RAZORPAY_KEY_ID || null },
    phonepe: { configured: isPhonePeConfigured(), env: process.env.PHONEPE_ENV || 'sandbox' }
  });
});

router.post('/preview', authenticate, async (req, res) => {
  try {
    const { couponCode, useWalletAmount } = req.body;
    const summary = await computeCheckoutSummary({
      userId: req.user.id,
      couponCode,
      useWalletAmount
    });
    res.json(summary);
  } catch (err) {
    console.error('Checkout preview error:', err);
    res.status(500).json({ error: 'Failed to compute checkout summary' });
  }
});

router.post('/create-order', authenticate, async (req, res) => {
  try {
    const { couponCode, useWalletAmount, shippingAddress } = req.body;
    const summary = await computeCheckoutSummary({
      userId: req.user.id,
      couponCode,
      useWalletAmount
    });

    if (!summary.items.length) {
      return res.status(400).json({ error: 'Your cart is empty' });
    }

    const orderNumber = `NA-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const orderRes = await query(
      `INSERT INTO orders
      (order_number, user_id, subtotal, discount_amount, referral_discount_amount, wallet_used_amount, total_amount, coupon_code, order_status, payment_status, shipping_address_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?)`,
      [
        orderNumber,
        req.user.id,
        summary.subtotal,
        summary.couponDiscount,
        summary.referralDiscount.discountAmount,
        summary.walletApplied,
        summary.totalAmount,
        summary.appliedCoupon,
        JSON.stringify(shippingAddress || {})
      ]
    );

    const orderId = orderRes.insertId;

    for (const item of summary.items) {
      await query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, booking_duration)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          item.name,
          item.quantity,
          item.unit_price,
          item.line_total,
          item.booking_duration
        ]
      );
    }

    const gatewayOrderId = `na_init_${crypto.randomBytes(6).toString('hex')}`;
    const paymentRes = await query(
      `INSERT INTO payments (user_id, reference_type, reference_id, gateway, gateway_order_id, amount, currency, status)
       VALUES (?, 'order', ?, 'razorpay', ?, ?, 'INR', 'created')`,
      [req.user.id, orderId, gatewayOrderId, summary.totalAmount]
    );

    res.status(201).json({
      orderId,
      orderNumber,
      paymentId: paymentRes.insertId,
      gatewayOrderId,
      amount: summary.totalAmount,
      currency: 'INR',
      summary
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// Initiate real Razorpay Order OR real PhonePe Pay Page for any pending paymentId
router.post('/initiate-gateway', authenticate, async (req, res) => {
  try {
    const { paymentId, gateway } = req.body;
    const rows = await query('SELECT * FROM payments WHERE id = ? AND user_id = ?', [paymentId, req.user.id]);
    if (!rows.length) return res.status(404).json({ error: 'Payment record not found' });
    const payment = rows[0];

    if (gateway === 'razorpay') {
      if (!isRazorpayConfigured()) {
        return res.status(400).json({
          error: 'Razorpay keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
        });
      }
      const rzpOrder = await createRazorpayOrder({
        amountInr: payment.amount,
        receipt: `na_pay_${payment.id}`,
        notes: { referenceType: payment.reference_type, referenceId: String(payment.reference_id) }
      });
      await query("UPDATE payments SET gateway = 'razorpay', gateway_order_id = ? WHERE id = ?", [
        rzpOrder.id,
        payment.id
      ]);
      return res.json({
        gateway: 'razorpay',
        keyId: process.env.RAZORPAY_KEY_ID,
        gatewayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency
      });
    }

    if (gateway === 'phonepe') {
      if (!isPhonePeConfigured()) {
        return res.status(400).json({
          error: 'PhonePe credentials are not configured. Set PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY in backend/.env.'
        });
      }
      const merchantTransactionId = `NA_PP_${payment.id}_${Date.now().toString().slice(-6)}`;
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`;

      const ppRes = await createPhonePePayment({
        merchantTransactionId,
        userId: req.user.id,
        amountInr: payment.amount,
        mobile: req.user.mobile,
        redirectUrl: `${frontendUrl}/payment-status?gateway=phonepe&txId=${merchantTransactionId}`,
        callbackUrl: `${backendUrl}/api/checkout/phonepe-callback`
      });

      await query("UPDATE payments SET gateway = 'phonepe', gateway_order_id = ? WHERE id = ?", [
        merchantTransactionId,
        payment.id
      ]);

      return res.json({
        gateway: 'phonepe',
        redirectUrl: ppRes.redirectUrl,
        merchantTransactionId
      });
    }

    return res.status(400).json({ error: 'Unsupported gateway. Choose razorpay or phonepe.' });
  } catch (err) {
    console.error('Initiate gateway error:', err);
    res.status(500).json({ error: err.message || 'Failed to initiate payment gateway' });
  }
});

router.post('/verify-payment', authenticate, async (req, res) => {
  try {
    const {
      paymentId,
      gatewayPaymentId,
      gatewayOrderId,
      razorpaySignature,
      paymentMethod = 'upi'
    } = req.body;

    const payments = await query('SELECT * FROM payments WHERE id = ? AND user_id = ?', [
      paymentId,
      req.user.id
    ]);
    if (!payments.length) {
      return res.status(404).json({ error: 'Payment record not found' });
    }
    const payment = payments[0];

    if (payment.gateway === 'razorpay' && isRazorpayConfigured()) {
      const valid = verifyRazorpaySignature({
        gatewayOrderId: gatewayOrderId || payment.gateway_order_id,
        gatewayPaymentId,
        razorpaySignature
      });
      if (!valid) {
        await query("UPDATE payments SET status = 'failed' WHERE id = ?", [payment.id]);
        return res.status(400).json({ error: 'Razorpay payment signature verification failed' });
      }
    }

    const result = await finalizeCapturedPayment({
      payment,
      userId: req.user.id,
      gatewayPaymentId,
      paymentMethod
    });

    res.json({
      verified: true,
      gatewayPaymentId: result.gatewayPaymentId,
      referenceType: payment.reference_type,
      referenceId: payment.reference_id
    });
  } catch (err) {
    console.error('Verify payment error:', err);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

// PhonePe Server-to-Server Callback
router.post('/phonepe-callback', async (req, res) => {
  try {
    const base64Response = req.body?.response;
    const xVerify = req.headers['x-verify'];
    if (isPhonePeConfigured() && !verifyPhonePeCallbackSignature(base64Response, xVerify)) {
      return res.status(401).json({ ok: false, error: 'Invalid PhonePe X-VERIFY signature' });
    }

    const decoded = base64Response
      ? JSON.parse(Buffer.from(base64Response, 'base64').toString('utf8'))
      : null;
    const txId = decoded?.data?.merchantTransactionId;
    if (txId && decoded?.code === 'PAYMENT_SUCCESS') {
      const rows = await query('SELECT * FROM payments WHERE gateway_order_id = ?', [txId]);
      if (rows.length) {
        await finalizeCapturedPayment({
          payment: rows[0],
          userId: rows[0].user_id,
          gatewayPaymentId: decoded.data.transactionId || txId,
          paymentMethod: 'upi'
        });
      }
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('PhonePe callback error:', err);
    res.status(500).json({ ok: false });
  }
});

// PhonePe Return Status Verification
router.get('/phonepe-status/:txId', authenticate, async (req, res) => {
  try {
    const rows = await query('SELECT * FROM payments WHERE gateway_order_id = ? AND user_id = ?', [
      req.params.txId,
      req.user.id
    ]);
    if (!rows.length) return res.status(404).json({ error: 'Payment not found' });
    const payment = rows[0];

    if (payment.status === 'captured') {
      return res.json({ verified: true, gatewayPaymentId: payment.gateway_payment_id, payment });
    }

    const ppStatus = await checkPhonePeStatus(req.params.txId);
    if (ppStatus.success && ppStatus.code === 'PAYMENT_SUCCESS') {
      const result = await finalizeCapturedPayment({
        payment,
        userId: req.user.id,
        gatewayPaymentId: ppStatus.data?.transactionId || req.params.txId,
        paymentMethod: 'upi'
      });
      return res.json({ verified: true, gatewayPaymentId: result.gatewayPaymentId, payment });
    }

    await query("UPDATE payments SET status = 'failed' WHERE id = ?", [payment.id]);
    res.status(400).json({ verified: false, error: ppStatus.message || 'PhonePe payment not completed' });
  } catch (err) {
    res.status(500).json({ verified: false, error: err.message });
  }
});

router.get('/orders', authenticate, async (req, res) => {
  try {
    const orders = await query('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [req.user.id]);
    for (const o of orders) {
      o.items = await query('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
    }
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load orders' });
  }
});

router.post('/orders/:id/cancel', authenticate, async (req, res) => {
  try {
    const rows = await query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!rows.length) return res.status(404).json({ error: 'Order not found' });
    const order = rows[0];
    if (['shipped', 'delivered', 'cancelled', 'refunded'].includes(order.order_status)) {
      return res.status(400).json({ error: `Cannot cancel order in status: ${order.order_status}` });
    }
    await query("UPDATE orders SET order_status = 'cancelled' WHERE id = ?", [order.id]);
    await revokeReferralRewardForOrder(order.id);
    res.json({ ok: true, message: 'Order cancelled and any pending referral reward revoked' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

export default router;
