import { query } from '../config/db.js';
import { generateVedicKundli } from '../services/vedicAstrology.js';
import { upsertPrimaryBirthProfile } from '../models/userModel.js';
import { findKundliById, findKundlisByUserId, insertKundliReport } from '../models/kundliModel.js';

export async function generateKundli(req, res) {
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
      birthProfileId = await upsertPrimaryBirthProfile({
        userId: req.user.id,
        fullName: fullName.trim(),
        dob,
        tob,
        pob: pob.trim()
      });
    }

    const kundliId = await insertKundliReport({
      ...result,
      userId: req.user?.id || null,
      birthProfileId,
      recommendedProductId: result.recommendedProduct?.id || null
    });

    if (result.recommendedProduct) {
      await query(
        "INSERT INTO recommended_product_logs (user_id, kundli_id, product_id, source, action) VALUES (?, ?, ?, 'kundli', 'viewed')",
        [req.user?.id || null, kundliId, result.recommendedProduct.id]
      );
    }

    res.status(201).json({ id: kundliId, ...result });
  } catch (err) {
    console.error('Kundli generate error:', err);
    res.status(500).json({ error: 'Failed to generate Kundli analysis' });
  }
}

export async function getMyKundlis(req, res) {
  try {
    const reports = await findKundlisByUserId(req.user.id);
    res.json({ reports });
  } catch (err) {
    console.error('Get my kundlis error:', err);
    res.status(500).json({ error: 'Failed to load Kundli reports' });
  }
}

export async function getKundliById(req, res) {
  try {
    const report = await findKundliById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Kundli report not found' });
    res.json({ report });
  } catch {
    res.status(500).json({ error: 'Failed to load Kundli report' });
  }
}
