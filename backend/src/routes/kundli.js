import express from 'express';
import { query } from '../config/db.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { generateVedicKundli } from '../services/vedicAstrology.js';

const router = express.Router();

router.post('/generate', optionalAuth, async (req, res) => {
  try {
    const { fullName, dob, tob, pob } = req.body;
    if (!fullName || !dob || !tob || !pob) {
      return res.status(400).json({ error: 'Full Name, Date of Birth, Time of Birth, and Birthplace are required' });
    }

    const result = await generateVedicKundli({
      fullName: fullName.trim(),
      dob,
      tob,
      pob: pob.trim()
    });

    let birthProfileId = null;
    if (req.user) {
      const existing = await query('SELECT id FROM birth_profiles WHERE user_id = ? AND is_primary = 1', [
        req.user.id
      ]);
      if (existing.length) {
        birthProfileId = existing[0].id;
        await query(
          'UPDATE birth_profiles SET full_name = ?, dob = ?, tob = ?, pob = ? WHERE id = ?',
          [fullName.trim(), dob, tob, pob.trim(), birthProfileId]
        );
      } else {
        const bpRes = await query(
          'INSERT INTO birth_profiles (user_id, full_name, dob, tob, pob, is_primary) VALUES (?, ?, ?, ?, ?, 1)',
          [req.user.id, fullName.trim(), dob, tob, pob.trim()]
        );
        birthProfileId = bpRes.insertId;
      }
    }

    const insertRes = await query(
      `INSERT INTO kundli_reports
      (user_id, birth_profile_id, subject_name, dob, tob, pob, ascendant_sign, moon_sign, sun_sign, nakshatra, nakshatra_pada, aura_shield_score, vulnerability_label, aura_status_subtitle, diagnosis_summary, personal_diagnosis, chart_data_json, planetary_positions_json, afflictions_json, daily_prediction_json, recommended_product_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user?.id || null,
        birthProfileId,
        result.subjectName,
        result.dob,
        result.tob,
        result.pob,
        result.ascendantSign,
        result.moonSign,
        result.sunSign,
        result.nakshatra,
        result.nakshatraPada,
        result.auraShieldScore,
        result.vulnerabilityLabel,
        result.auraStatusSubtitle,
        result.diagnosisSummary,
        result.personalDiagnosis,
        JSON.stringify(result.chartData),
        JSON.stringify(result.planetaryPositions),
        JSON.stringify(result.afflictions),
        JSON.stringify(result.dailyPrediction),
        result.recommendedProduct?.id || null
      ]
    );

    if (result.recommendedProduct) {
      await query(
        "INSERT INTO recommended_product_logs (user_id, kundli_id, product_id, source, action) VALUES (?, ?, ?, 'kundli', 'viewed')",
        [req.user?.id || null, insertRes.insertId, result.recommendedProduct.id]
      );
    }

    res.status(201).json({
      id: insertRes.insertId,
      ...result
    });
  } catch (err) {
    console.error('Kundli generate error:', err);
    res.status(500).json({ error: 'Failed to generate Kundli analysis' });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const reports = await query(
      `SELECT kr.*, p.name AS rec_product_name, p.slug AS rec_product_slug, p.short_tagline AS rec_product_tagline, p.price AS rec_product_price, p.image_url AS rec_product_image
       FROM kundli_reports kr
       LEFT JOIN products p ON p.id = kr.recommended_product_id
       WHERE kr.user_id = ?
       ORDER BY kr.id DESC`,
      [req.user.id]
    );
    res.json({ reports });
  } catch (err) {
    console.error('Get my kundlis error:', err);
    res.status(500).json({ error: 'Failed to load Kundli reports' });
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const rows = await query(
      `SELECT kr.*, p.name AS rec_product_name, p.slug AS rec_product_slug, p.short_tagline AS rec_product_tagline, p.price AS rec_product_price, p.image_url AS rec_product_image
       FROM kundli_reports kr
       LEFT JOIN products p ON p.id = kr.recommended_product_id
       WHERE kr.id = ?`,
      [req.params.id]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Kundli report not found' });
    }
    res.json({ report: rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Kundli report' });
  }
});

export default router;
