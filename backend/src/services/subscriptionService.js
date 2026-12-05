import { query } from '../config/db.js';

export async function getActiveSubscriptionForUser(userId) {
  // Automatically mark expired subscriptions
  await query(
    "UPDATE user_subscriptions SET status = 'expired' WHERE user_id = ? AND status = 'active' AND expires_at IS NOT NULL AND expires_at < NOW()",
    [userId]
  );

  const subs = await query(
    `SELECT us.*, sp.slug, sp.name AS plan_name, sp.plan_type, sp.daily_question_limit, sp.total_question_limit, sp.benefits_json, sp.price
     FROM user_subscriptions us
     JOIN subscription_plans sp ON sp.id = us.plan_id
     WHERE us.user_id = ? AND us.status = 'active'
     ORDER BY sp.price DESC, us.id DESC
     LIMIT 1`,
    [userId]
  );

  if (subs.length) {
    const sub = subs[0];
    // Reset daily counter if calendar day changed
    const today = new Date().toISOString().slice(0, 10);
    const lastDate = sub.last_question_date ? new Date(sub.last_question_date).toISOString().slice(0, 10) : null;
    if (lastDate !== today) {
      await query(
        'UPDATE user_subscriptions SET questions_used_today = 0, last_question_date = ? WHERE id = ?',
        [today, sub.id]
      );
      sub.questions_used_today = 0;
      sub.last_question_date = today;
    }

    // Check renewal notification if expiring within 5 days
    if (sub.plan_type !== 'free' && sub.expires_at && !sub.renewal_notified) {
      const msLeft = new Date(sub.expires_at).getTime() - Date.now();
      if (msLeft > 0 && msLeft < 5 * 24 * 60 * 60 * 1000) {
        await query(
          'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
          [
            userId,
            'Subscription Expiring Soon',
            `Your ${sub.plan_name} expires on ${new Date(sub.expires_at).toLocaleDateString()}. Renew now to keep uninterrupted AI astrology access.`,
            'renewal'
          ]
        );
        await query('UPDATE user_subscriptions SET renewal_notified = 1 WHERE id = ?', [sub.id]);
      }
    }

    return sub;
  }

  // Fallback: assign Free Plan if user has no active subscription
  const freePlans = await query("SELECT * FROM subscription_plans WHERE plan_type = 'free' LIMIT 1");
  if (!freePlans.length) return null;
  const freePlan = freePlans[0];
  const res = await query(
    `INSERT INTO user_subscriptions (user_id, plan_id, status, starts_at, expires_at, last_question_date)
     VALUES (?, ?, 'active', NOW(), DATE_ADD(NOW(), INTERVAL 3650 DAY), CURDATE())`,
    [userId, freePlan.id]
  );
  return {
    id: res.insertId,
    user_id: userId,
    plan_id: freePlan.id,
    slug: freePlan.slug,
    plan_name: freePlan.name,
    plan_type: freePlan.plan_type,
    daily_question_limit: freePlan.daily_question_limit,
    total_question_limit: freePlan.total_question_limit,
    benefits_json: freePlan.benefits_json,
    price: freePlan.price,
    questions_used_today: 0,
    total_questions_used: 0,
    status: 'active'
  };
}

export async function consumeQuestionQuota(userId) {
  const sub = await getActiveSubscriptionForUser(userId);
  if (!sub) {
    return { allowed: false, reason: 'No active plan available' };
  }

  // Override free daily limit from system_settings if free plan
  let dailyLimit = Number(sub.daily_question_limit || 1);
  if (sub.plan_type === 'free') {
    const rows = await query('SELECT setting_value_json FROM system_settings WHERE setting_key = ?', [
      'free_daily_question_limit'
    ]);
    if (rows.length) {
      const val =
        typeof rows[0].setting_value_json === 'string'
          ? JSON.parse(rows[0].setting_value_json)
          : rows[0].setting_value_json;
      dailyLimit = Number(val.limit || 1);
    }
  }

  if (sub.questions_used_today >= dailyLimit) {
    return {
      allowed: false,
      sub,
      dailyLimit,
      remaining: 0,
      reason:
        sub.plan_type === 'free'
          ? `You have used your ${dailyLimit} free daily consultation question. Upgrade to a Monthly, Quarterly, Half-Yearly, or Yearly plan for continued AI guidance.`
          : `Daily limit of ${dailyLimit} questions reached on your ${sub.plan_name}. Resets tomorrow.`
    };
  }

  if (sub.total_question_limit && sub.total_questions_used >= sub.total_question_limit) {
    return {
      allowed: false,
      sub,
      dailyLimit,
      remaining: 0,
      reason: `Total consultation quota reached for ${sub.plan_name}. Please renew or upgrade your plan.`
    };
  }

  await query(
    `UPDATE user_subscriptions
     SET questions_used_today = questions_used_today + 1,
         total_questions_used = total_questions_used + 1,
         last_question_date = CURDATE()
     WHERE id = ?`,
    [sub.id]
  );

  return {
    allowed: true,
    sub,
    dailyLimit,
    remaining: dailyLimit - (sub.questions_used_today + 1),
    isFreeDaily: sub.plan_type === 'free'
  };
}
