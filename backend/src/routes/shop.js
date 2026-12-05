import express from 'express';
import { query } from '../config/db.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

function computeItemPrice(product, bookingDuration = 'one_time') {
  if (bookingDuration && bookingDuration !== 'one_time' && product.booking_durations_json) {
    const durations =
      typeof product.booking_durations_json === 'string'
        ? JSON.parse(product.booking_durations_json)
        : product.booking_durations_json;
    if (durations[bookingDuration]?.price) {
      return Number(durations[bookingDuration].price);
    }
  }
  const base = Number(product.price);
  const disc = Number(product.discount_percent || 0);
  return Math.round(base * (1 - disc / 100) * 100) / 100;
}

router.get('/categories', async (req, res) => {
  try {
    const categories = await query(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS product_count
       FROM categories c
       WHERE c.is_active = 1
       ORDER BY c.sort_order ASC, c.id ASC`
    );
    res.json({ categories });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load categories' });
  }
});

router.get('/products', async (req, res) => {
  try {
    const { category, search, featured, bookable } = req.query;
    let sql = `
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.is_active = 1
    `;
    const params = [];

    if (category && category !== 'all') {
      sql += ' AND c.slug = ?';
      params.push(category);
    }
    if (featured === 'true' || featured === '1') {
      sql += ' AND p.is_featured = 1';
    }
    if (bookable === 'true' || bookable === '1') {
      sql += ' AND p.is_bookable = 1';
    }
    if (search && search.trim()) {
      sql += ' AND (p.name LIKE ? OR p.short_tagline LIKE ? OR p.description LIKE ?)';
      const like = `%${search.trim()}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY p.is_featured DESC, p.id ASC';

    const products = await query(sql, params);
    res.json({
      products: products.map((p) => ({
        ...p,
        effective_price: computeItemPrice(p, 'one_time')
      }))
    });
  } catch (err) {
    console.error('Products error:', err);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

router.get('/products/:slugOrId', async (req, res) => {
  try {
    const val = req.params.slugOrId;
    const rows = await query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE (p.slug = ? OR p.id = ?) AND p.is_active = 1
       LIMIT 1`,
      [val, Number(val) || 0]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const product = rows[0];
    const reviews = await query(
      `SELECT r.*, u.full_name AS author_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ?
       ORDER BY r.id DESC`,
      [product.id]
    );
    res.json({
      product: { ...product, effective_price: computeItemPrice(product, 'one_time') },
      reviews
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load product' });
  }
});

router.post('/products/:id/reviews', authenticate, async (req, res) => {
  try {
    const { rating, title, comment } = req.body;
    const r = Number(rating);
    if (!r || r < 1 || r > 5 || !comment) {
      return res.status(400).json({ error: 'Rating (1-5) and comment are required' });
    }
    const [purchased] = await query(
      `SELECT COUNT(*) AS cnt FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.payment_status = 'paid'`,
      [req.user.id, req.params.id]
    );
    await query(
      `INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.params.id, req.user.id, r, title || '', comment, purchased.cnt > 0 ? 1 : 0]
    );

    const [stats] = await query(
      'SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE product_id = ?',
      [req.params.id]
    );
    await query('UPDATE products SET rating_avg = ?, rating_count = ? WHERE id = ?', [
      Number(stats.avg_r || 5).toFixed(2),
      stats.cnt,
      req.params.id
    ]);

    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

router.get('/cart', authenticate, async (req, res) => {
  try {
    const items = await query(
      `SELECT ci.*, p.name, p.slug, p.short_tagline, p.price, p.discount_percent, p.image_url, p.stock_quantity, p.booking_durations_json
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?
       ORDER BY ci.id DESC`,
      [req.user.id]
    );
    const enriched = items.map((item) => {
      const unitPrice = computeItemPrice(item, item.booking_duration);
      return {
        ...item,
        unit_price: unitPrice,
        line_total: Math.round(unitPrice * item.quantity * 100) / 100
      };
    });
    const subtotal = enriched.reduce((sum, i) => sum + i.line_total, 0);
    res.json({ items: enriched, subtotal: Math.round(subtotal * 100) / 100 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load cart' });
  }
});

router.post('/cart', authenticate, async (req, res) => {
  try {
    const { productId, quantity = 1, bookingDuration = 'one_time' } = req.body;
    const products = await query('SELECT id, stock_quantity FROM products WHERE id = ? AND is_active = 1', [
      productId
    ]);
    if (!products.length) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const qty = Math.max(1, Number(quantity) || 1);
    const duration = ['one_time', 'weekly', 'monthly', 'quarterly', 'yearly'].includes(bookingDuration)
      ? bookingDuration
      : 'one_time';

    await query(
      `INSERT INTO cart_items (user_id, product_id, quantity, booking_duration)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [req.user.id, productId, qty, duration]
    );

    res.json({ ok: true, message: 'Added to sacred cart' });
  } catch (err) {
    console.error('Add cart error:', err);
    res.status(500).json({ error: 'Failed to add item to cart' });
  }
});

router.put('/cart/:id', authenticate, async (req, res) => {
  try {
    const qty = Number(req.body.quantity);
    if (qty <= 0) {
      await query('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    } else {
      await query('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?', [
        qty,
        req.params.id,
        req.user.id
      ]);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update cart' });
  }
});

router.delete('/cart/:id', authenticate, async (req, res) => {
  await query('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

router.get('/wishlist', authenticate, async (req, res) => {
  const items = await query(
    `SELECT wi.id AS wishlist_id, p.*
     FROM wishlist_items wi
     JOIN products p ON p.id = wi.product_id
     WHERE wi.user_id = ?
     ORDER BY wi.id DESC`,
    [req.user.id]
  );
  res.json({ items });
});

router.post('/wishlist/toggle', authenticate, async (req, res) => {
  const { productId } = req.body;
  const existing = await query('SELECT id FROM wishlist_items WHERE user_id = ? AND product_id = ?', [
    req.user.id,
    productId
  ]);
  if (existing.length) {
    await query('DELETE FROM wishlist_items WHERE id = ?', [existing[0].id]);
    return res.json({ wishlisted: false });
  }
  await query('INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)', [req.user.id, productId]);
  res.json({ wishlisted: true });
});

router.post('/coupons/validate', authenticate, async (req, res) => {
  try {
    const { code, subtotal } = req.body;
    if (!code) return res.status(400).json({ error: 'Coupon code is required' });
    const rows = await query(
      'SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())',
      [code.trim().toUpperCase()]
    );
    if (!rows.length) return res.status(404).json({ error: 'Invalid or expired coupon code' });
    const c = rows[0];
    if (c.usage_limit && c.used_count >= c.usage_limit) {
      return res.status(400).json({ error: 'Coupon usage limit exceeded' });
    }
    if (Number(subtotal) < Number(c.min_order_amount)) {
      return res.status(400).json({ error: `Minimum order of ₹${c.min_order_amount} required for this coupon` });
    }
    let discount =
      c.discount_type === 'percent'
        ? (Number(subtotal) * Number(c.discount_value)) / 100
        : Number(c.discount_value);
    if (c.max_discount_amount && discount > Number(c.max_discount_amount)) {
      discount = Number(c.max_discount_amount);
    }
    discount = Math.round(discount * 100) / 100;
    res.json({ valid: true, coupon: c, discount });
  } catch (err) {
    res.status(500).json({ error: 'Failed to validate coupon' });
  }
});

router.post('/track-recommendation', optionalAuth, async (req, res) => {
  try {
    const { productId, kundliId = null, source = 'kundli', action = 'clicked' } = req.body;
    await query(
      'INSERT INTO recommended_product_logs (user_id, kundli_id, product_id, source, action) VALUES (?, ?, ?, ?, ?)',
      [req.user?.id || null, kundliId, productId, source, action]
    );
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

export default router;
