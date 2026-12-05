import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable must be set in production.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'nakshatra_aura_dev_jwt_secret';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    const users = await query(
      'SELECT id, full_name, email, mobile, role, email_verified, mobile_verified, referral_code, referred_by_user_id, status FROM users WHERE id = ?',
      [decoded.id]
    );
    if (!users.length) {
      return res.status(401).json({ error: 'User not found' });
    }
    if (users[0].status !== 'active') {
      return res.status(403).json({ error: 'Account is suspended' });
    }
    req.user = users[0];
    // Update last_active_at asynchronously
    query('UPDATE users SET last_active_at = NOW() WHERE id = ?', [req.user.id]).catch(() => {});
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return next();
    const decoded = jwt.verify(token, JWT_SECRET);
    const users = await query(
      'SELECT id, full_name, email, mobile, role, referral_code, status FROM users WHERE id = ?',
      [decoded.id]
    );
    if (users.length && users[0].status === 'active') {
      req.user = users[0];
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}
