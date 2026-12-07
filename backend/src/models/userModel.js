import { query } from '../config/db.js';

export async function findUserByEmailOrMobile(identifier) {
  const rows = await query('SELECT * FROM users WHERE email = ? OR mobile = ?', [
    identifier.trim().toLowerCase(),
    identifier.trim()
  ]);
  return rows[0] || null;
}

export async function findUserById(id) {
  const rows = await query(
    'SELECT id, full_name, email, mobile, role, email_verified, mobile_verified, referral_code, referred_by_user_id, status FROM users WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

export async function findUserByReferralCode(code) {
  const rows = await query('SELECT id, email, mobile, full_name, referral_code FROM users WHERE referral_code = ?', [
    code.trim().toUpperCase()
  ]);
  return rows[0] || null;
}

export async function createUser({ fullName, email, mobile, passwordHash, referralCode, referredByUserId }) {
  const res = await query(
    `INSERT INTO users (full_name, email, mobile, password_hash, role, referral_code, referred_by_user_id)
     VALUES (?, ?, ?, ?, 'customer', ?, ?)`,
    [fullName.trim(), email.trim().toLowerCase(), mobile.trim(), passwordHash, referralCode, referredByUserId]
  );
  return res.insertId;
}

export async function updateLastActive(userId) {
  return query('UPDATE users SET last_active_at = NOW() WHERE id = ?', [userId]);
}

export async function getBirthProfiles(userId) {
  return query('SELECT * FROM birth_profiles WHERE user_id = ? ORDER BY is_primary DESC, id DESC', [userId]);
}

export async function upsertPrimaryBirthProfile({ userId, fullName, dob, tob, pob }) {
  const existing = await query('SELECT id FROM birth_profiles WHERE user_id = ? AND is_primary = 1', [userId]);
  if (existing.length) {
    await query('UPDATE birth_profiles SET full_name = ?, dob = ?, tob = ?, pob = ? WHERE id = ?', [
      fullName,
      dob,
      tob,
      pob,
      existing[0].id
    ]);
    return existing[0].id;
  }
  const res = await query(
    'INSERT INTO birth_profiles (user_id, full_name, dob, tob, pob, is_primary) VALUES (?, ?, ?, ?, ?, 1)',
    [userId, fullName, dob, tob, pob]
  );
  return res.insertId;
}
