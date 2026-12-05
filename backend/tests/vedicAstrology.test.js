import test from 'node:test';
import assert from 'node:assert/strict';
import { generateVedicKundli } from '../src/services/vedicAstrology.js';

test('generateVedicKundli computes deterministic North-Indian Kundli with 12 houses and 9 planets', async () => {
  const res = await generateVedicKundli({
    fullName: 'Aarav Sharma',
    dob: '1996-08-14',
    tob: '21:35',
    pob: 'Jaipur, India'
  });

  assert.equal(res.subjectName, 'Aarav Sharma');
  assert.equal(res.chartData.houses.length, 12);
  assert.equal(res.planetaryPositions.length, 9);
  assert.ok(res.ascendantSign.length > 0);
  assert.ok(res.moonSign.length > 0);
  assert.ok(res.nakshatra.length > 0);
  assert.ok(res.auraShieldScore >= 0 && res.auraShieldScore <= 100);
  assert.ok(res.vulnerabilityLabel.length > 0);
  assert.ok(res.dailyPrediction.overall.length > 0);
});
