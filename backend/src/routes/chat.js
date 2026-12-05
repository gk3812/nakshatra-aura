import express from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { generateAstrologyChatReply } from '../services/aiAstrologer.js';
import { consumeQuestionQuota, getActiveSubscriptionForUser } from '../services/subscriptionService.js';

const router = express.Router();

router.get('/quota', authenticate, async (req, res) => {
  try {
    const sub = await getActiveSubscriptionForUser(req.user.id);
    let dailyLimit = Number(sub?.daily_question_limit || 1);
    if (sub?.plan_type === 'free') {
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
    const used = Number(sub?.questions_used_today || 0);
    res.json({
      planName: sub?.plan_name || 'Free Plan',
      planType: sub?.plan_type || 'free',
      dailyLimit,
      usedToday: used,
      remainingToday: Math.max(0, dailyLimit - used),
      expiresAt: sub?.expires_at || null
    });
  } catch (err) {
    console.error('Quota error:', err);
    res.status(500).json({ error: 'Failed to check consultation quota' });
  }
});

router.get('/sessions', authenticate, async (req, res) => {
  try {
    const sessions = await query(
      `SELECT cs.*,
        (SELECT COUNT(*) FROM chat_messages cm WHERE cm.session_id = cs.id) AS message_count,
        (SELECT cm.message FROM chat_messages cm WHERE cm.session_id = cs.id ORDER BY cm.id DESC LIMIT 1) AS last_message
       FROM chat_sessions cs
       WHERE cs.user_id = ?
       ORDER BY cs.updated_at DESC`,
      [req.user.id]
    );
    res.json({ sessions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load chat sessions' });
  }
});

router.get('/sessions/:id', authenticate, async (req, res) => {
  try {
    const sessions = await query('SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);
    if (!sessions.length) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    const messages = await query(
      'SELECT * FROM chat_messages WHERE session_id = ? ORDER BY id ASC',
      [req.params.id]
    );
    const productIds = new Set();
    for (const m of messages) {
      const ids = Array.isArray(m.recommended_product_ids_json)
        ? m.recommended_product_ids_json
        : JSON.parse(m.recommended_product_ids_json || '[]');
      ids.forEach((id) => productIds.add(id));
    }
    let products = [];
    if (productIds.size > 0) {
      const idList = [...productIds];
      products = await query(
        `SELECT id, name, slug, short_tagline, price, discount_percent, image_url FROM products WHERE id IN (${idList.map(() => '?').join(',')})`,
        idList
      );
    }
    res.json({ session: sessions[0], messages, products });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load conversation' });
  }
});

router.post('/ask', authenticate, async (req, res) => {
  try {
    const { question, sessionId, kundliId } = req.body;
    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'Please enter an astrology question' });
    }

    const quota = await consumeQuestionQuota(req.user.id);
    if (!quota.allowed) {
      return res.status(403).json({
        error: quota.reason,
        quotaExceeded: true,
        planType: quota.sub?.plan_type || 'free'
      });
    }

    // Fetch user's latest or specified Kundli
    let kundli = null;
    if (kundliId) {
      const rows = await query('SELECT * FROM kundli_reports WHERE id = ? AND user_id = ?', [
        kundliId,
        req.user.id
      ]);
      kundli = rows[0] || null;
    }
    if (!kundli) {
      const rows = await query('SELECT * FROM kundli_reports WHERE user_id = ? ORDER BY id DESC LIMIT 1', [
        req.user.id
      ]);
      kundli = rows[0] || null;
    }

    // Resolve or create session
    let activeSessionId = sessionId ? Number(sessionId) : null;
    if (activeSessionId) {
      const existing = await query('SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?', [
        activeSessionId,
        req.user.id
      ]);
      if (!existing.length) activeSessionId = null;
    }

    if (!activeSessionId) {
      const title = question.trim().slice(0, 60) + (question.trim().length > 60 ? '...' : '');
      const sessRes = await query(
        'INSERT INTO chat_sessions (user_id, kundli_id, title, topic) VALUES (?, ?, ?, ?)',
        [req.user.id, kundli?.id || null, title, 'general']
      );
      activeSessionId = sessRes.insertId;
    }

    const history = await query(
      'SELECT sender, message FROM chat_messages WHERE session_id = ? ORDER BY id ASC',
      [activeSessionId]
    );

    // Save user message
    await query(
      'INSERT INTO chat_messages (session_id, user_id, sender, message, is_free_daily) VALUES (?, ?, ?, ?, ?)',
      [activeSessionId, req.user.id, 'user', question.trim(), quota.isFreeDaily ? 1 : 0]
    );

    const { reply, topic, recommendedProducts } = await generateAstrologyChatReply({
      user: req.user,
      kundli,
      sessionHistory: history,
      question: question.trim()
    });

    const recIds = recommendedProducts.map((p) => p.id);
    const aiMsgRes = await query(
      'INSERT INTO chat_messages (session_id, user_id, sender, message, recommended_product_ids_json) VALUES (?, ?, ?, ?, ?)',
      [activeSessionId, req.user.id, 'assistant', reply, JSON.stringify(recIds)]
    );

    await query('UPDATE chat_sessions SET topic = ?, updated_at = NOW() WHERE id = ?', [topic, activeSessionId]);

    for (const p of recommendedProducts) {
      await query(
        "INSERT INTO recommended_product_logs (user_id, kundli_id, chat_message_id, product_id, source, action) VALUES (?, ?, ?, ?, 'chatbot', 'viewed')",
        [req.user.id, kundli?.id || null, aiMsgRes.insertId, p.id]
      );
    }

    res.json({
      sessionId: activeSessionId,
      reply,
      topic,
      recommendedProducts,
      quota: {
        planName: quota.sub.plan_name,
        dailyLimit: quota.dailyLimit,
        remainingToday: quota.remaining
      }
    });
  } catch (err) {
    console.error('Chat ask error:', err);
    res.status(500).json({ error: 'Failed to generate AI astrology response' });
  }
});

export default router;
