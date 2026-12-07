import { query } from '../config/db.js';

export async function insertKundliReport(data) {
  const res = await query(
    `INSERT INTO kundli_reports
    (user_id, birth_profile_id, subject_name, dob, tob, pob, ascendant_sign, moon_sign, sun_sign, nakshatra, nakshatra_pada, aura_shield_score, vulnerability_label, aura_status_subtitle, diagnosis_summary, personal_diagnosis, chart_data_json, planetary_positions_json, afflictions_json, daily_prediction_json, recommended_product_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.userId || null,
      data.birthProfileId || null,
      data.subjectName,
      data.dob,
      data.tob,
      data.pob,
      data.ascendantSign,
      data.moonSign,
      data.sunSign,
      data.nakshatra,
      data.nakshatraPada,
      data.auraShieldScore,
      data.vulnerabilityLabel,
      data.auraStatusSubtitle,
      data.diagnosisSummary,
      data.personalDiagnosis,
      JSON.stringify(data.chartData),
      JSON.stringify(data.planetaryPositions),
      JSON.stringify(data.afflictions),
      JSON.stringify(data.dailyPrediction),
      data.recommendedProductId || null
    ]
  );
  return res.insertId;
}

export async function findKundlisByUserId(userId) {
  return query(
    `SELECT kr.*, p.name AS rec_product_name, p.slug AS rec_product_slug, p.short_tagline AS rec_product_tagline, p.price AS rec_product_price, p.image_url AS rec_product_image
     FROM kundli_reports kr
     LEFT JOIN products p ON p.id = kr.recommended_product_id
     WHERE kr.user_id = ?
     ORDER BY kr.id DESC`,
    [userId]
  );
}

export async function findKundliById(id) {
  const rows = await query(
    `SELECT kr.*, p.name AS rec_product_name, p.slug AS rec_product_slug, p.short_tagline AS rec_product_tagline, p.price AS rec_product_price, p.image_url AS rec_product_image
     FROM kundli_reports kr
     LEFT JOIN products p ON p.id = kr.recommended_product_id
     WHERE kr.id = ?`,
    [id]
  );
  return rows[0] || null;
}
