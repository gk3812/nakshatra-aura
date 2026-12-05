import { query } from '../config/db.js';

const RASHIS = [
  'Aries (Mesha)',
  'Taurus (Vrishabha)',
  'Gemini (Mithuna)',
  'Cancer (Karka)',
  'Leo (Simha)',
  'Virgo (Kanya)',
  'Libra (Tula)',
  'Scorpio (Vrishchika)',
  'Sagittarius (Dhanu)',
  'Capricorn (Makara)',
  'Aquarius (Kumbha)',
  'Pisces (Meena)'
];

const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta',
  'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
];

const CITY_COORDS = {
  delhi: [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  jaipur: [26.9124, 75.7873],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  hyderabad: [17.385, 78.4867],
  pune: [18.5204, 73.8567],
  ahmedabad: [23.0225, 72.5714],
  lucknow: [26.8467, 80.9462],
  varanasi: [25.3176, 82.9739],
  chandigarh: [30.7333, 76.7794],
  london: [51.5072, -0.1276],
  newyork: [40.7128, -74.006],
  dubai: [25.2048, 55.2708]
};

function normalizeDeg(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function getJulianDay(dobStr, tobStr) {
  const [y, m, d] = dobStr.split('-').map(Number);
  const [hh, mm] = (tobStr || '12:00').split(':').map(Number);
  // Convert IST (+5:30) to UT
  const utHours = (hh || 12) + (mm || 0) / 60 - 5.5;
  let year = y;
  let month = m;
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + d + utHours / 24 + B - 1524.5;
}

function resolveCoords(pob = '') {
  const clean = pob.toLowerCase().replace(/[^a-z]/g, '');
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    if (clean.includes(city)) return { lat: coords[0], lon: coords[1] };
  }
  // Deterministic fallback hash for any city name
  let hash = 0;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) % 1000;
  return { lat: 18 + (hash % 15), lon: 72 + (hash % 16) };
}

function formatDegree(siderealDeg) {
  const withinSign = siderealDeg % 30;
  const d = Math.floor(withinSign);
  const m = Math.floor((withinSign - d) * 60);
  return `${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}'`;
}

function getNakshatra(siderealDeg) {
  const nakSize = 360 / 27; // 13.3333°
  const idx = Math.floor(siderealDeg / nakSize) % 27;
  const rem = siderealDeg - idx * nakSize;
  const pada = Math.floor(rem / (nakSize / 4)) + 1;
  return { name: NAKSHATRAS[idx], pada };
}

export async function generateVedicKundli({ fullName, dob, tob, pob }) {
  const jd = getJulianDay(dob, tob);
  const d = jd - 2451545.0; // Days since J2000.0
  const T = d / 36525.0;

  // Lahiri Ayanamsa (~23.85° at J2000 + 50.29"/year)
  const ayanamsa = 23.853 + (50.290966 * (jd - 2451545.0)) / (365.25 * 3600);

  // Tropical longitudes (mean + equation of center)
  const M_sun = normalizeDeg(357.5291 + 0.98560028 * d);
  const L_sun = normalizeDeg(280.46646 + 0.98564736 * d + 1.9146 * Math.sin(degToRad(M_sun)) + 0.02 * Math.sin(degToRad(2 * M_sun)));

  const L_moon_mean = normalizeDeg(218.3165 + 13.17639648 * d);
  const M_moon = normalizeDeg(134.9634 + 13.06499295 * d);
  const L_moon = normalizeDeg(L_moon_mean + 6.2886 * Math.sin(degToRad(M_moon)) + 1.274 * Math.sin(degToRad(2 * (L_moon_mean - L_sun) - M_moon)));

  const M_mars = normalizeDeg(19.373 + 0.52402068 * d);
  const L_mars = normalizeDeg(355.433 + 0.524071 * d + 10.691 * Math.sin(degToRad(M_mars)));

  const M_merc = normalizeDeg(174.7948 + 4.09233445 * d);
  const L_merc = normalizeDeg(L_sun + 22.0 * Math.sin(degToRad(M_merc)));

  const M_jup = normalizeDeg(20.02 + 0.08308529 * d);
  const L_jup = normalizeDeg(34.351 + 0.083091 * d + 5.555 * Math.sin(degToRad(M_jup)));

  const M_ven = normalizeDeg(50.4161 + 1.60213034 * d);
  const L_ven = normalizeDeg(L_sun + 44.0 * Math.sin(degToRad(M_ven)));

  const M_sat = normalizeDeg(317.02 + 0.03344414 * d);
  const L_sat = normalizeDeg(50.077 + 0.033459 * d + 6.406 * Math.sin(degToRad(M_sat)));

  // Mean Lunar Node (Rahu is retrograde)
  const L_rahu = normalizeDeg(125.0445 - 0.05295377 * d);
  const L_ketu = normalizeDeg(L_rahu + 180);

  // Ascendant (Lagna) via Local Sidereal Time
  const { lat, lon } = resolveCoords(pob);
  const gmst = normalizeDeg(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T);
  const lst = normalizeDeg(gmst + lon);
  const eps = 23.4393 - 0.013 * T;
  const lstRad = degToRad(lst);
  const epsRad = degToRad(eps);
  const latRad = degToRad(lat);
  const ascRad = Math.atan2(
    Math.cos(lstRad),
    -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
  );
  const L_asc_trop = normalizeDeg((ascRad * 180) / Math.PI);

  const rawPlanets = [
    { key: 'Su', name: 'Sun (Su)', trop: L_sun },
    { key: 'Mo', name: 'Moon (Mo)', trop: L_moon },
    { key: 'Ma', name: 'Mars (Ma)', trop: L_mars },
    { key: 'Me', name: 'Mercury (Me)', trop: L_merc },
    { key: 'Ju', name: 'Jupiter (Ju)', trop: L_jup },
    { key: 'Ve', name: 'Venus (Ve)', trop: L_ven },
    { key: 'Sa', name: 'Saturn (Sa)', trop: L_sat },
    { key: 'Ra', name: 'Rahu (Ra)', trop: L_rahu },
    { key: 'Ka', name: 'Ketu (Ka)', trop: L_ketu }
  ];

  const ascSidereal = normalizeDeg(L_asc_trop - ayanamsa);
  const ascSignIdx = Math.floor(ascSidereal / 30); // 0..11

  const planetaryPositions = rawPlanets.map((p) => {
    const sid = normalizeDeg(p.trop - ayanamsa);
    const signIdx = Math.floor(sid / 30);
    const house = ((signIdx - ascSignIdx + 12) % 12) + 1;
    const nak = getNakshatra(sid);

    let status = 'Balanced';
    if ((p.key === 'Ra' || p.key === 'Ka') && [6, 8, 12].includes(house)) status = 'Occluded';
    else if (p.key === 'Mo' && [6, 8, 12].includes(house)) status = 'Weakened';
    else if (p.key === 'Sa' && [1, 6, 8, 12].includes(house)) status = 'Heavy Aspect';
    else if ([1, 4, 5, 7, 9, 10, 11].includes(house)) status = 'Benefic';

    return {
      key: p.key,
      planet: p.name,
      sign: RASHIS[signIdx],
      signNum: signIdx + 1,
      degree: formatDegree(sid),
      house,
      nakshatra: nak.name,
      pada: nak.pada,
      status
    };
  });

  // Build 12 houses for North Indian Diamond Chart
  const houses = Array.from({ length: 12 }, (_, idx) => {
    const houseNum = idx + 1;
    const signIdx = (ascSignIdx + idx) % 12;
    const planetsInHouse = planetaryPositions
      .filter((p) => p.house === houseNum)
      .map((p) => (p.key === 'Ra' ? 'Rahu (Ra)' : p.key === 'Sa' ? 'Saturn (Sa)' : p.key));
    return {
      house: houseNum,
      signNum: signIdx + 1,
      signName: RASHIS[signIdx],
      planets: planetsInHouse
    };
  });

  // Evaluate Aura Shield Score & Afflictions
  const afflictions = [];
  const callouts = [];
  let vulnerabilityPoints = 18; // base sensitivity

  const rahu = planetaryPositions.find((p) => p.key === 'Ra');
  const moon = planetaryPositions.find((p) => p.key === 'Mo');
  const saturn = planetaryPositions.find((p) => p.key === 'Sa');
  const mars = planetaryPositions.find((p) => p.key === 'Ma');

  if (rahu && [8, 12, 6, 1].includes(rahu.house)) {
    vulnerabilityPoints += 28;
    afflictions.push({
      planet: 'Rahu',
      house: rahu.house,
      severity: 'high',
      title: `Rahu in ${rahu.house}th (Occluded energy)`,
      detail: 'Heightened exposure to hidden envy (Nazar), sudden mental fog, and energetic leaks.'
    });
    callouts.push({
      house: rahu.house,
      title: `Rahu in ${rahu.house}th`,
      badge: 'Occluded energy',
      position: 'top-right'
    });
  }

  if (moon && ([6, 8, 12].includes(moon.house) || moon.sign.includes('Scorpio'))) {
    vulnerabilityPoints += 24;
    afflictions.push({
      planet: 'Moon',
      house: moon.house,
      severity: 'medium',
      title: `Weakened Moon in ${moon.house}th (Porous aura)`,
      detail: 'Emotional aura absorbs surrounding stress and envious vibrations from work or social spaces.'
    });
    callouts.push({
      house: moon.house,
      title: 'Weakened Moon',
      badge: `in ${moon.house}th (Porous aura)`,
      position: 'bottom-left'
    });
  }

  if (saturn && [1, 4, 6, 8, 12].includes(saturn.house)) {
    vulnerabilityPoints += 16;
    afflictions.push({
      planet: 'Saturn',
      house: saturn.house,
      severity: 'medium',
      title: `Saturn (Sa) in ${saturn.house}th (Karmic weight)`,
      detail: 'Slows momentum and creates heaviness requiring grounding and evening aura cleansing.'
    });
    callouts.push({
      house: saturn.house,
      title: 'Saturn (Sa)',
      badge: 'Occluded energy',
      position: 'bottom-right'
    });
  }

  if (mars && [1, 4, 7, 8, 12].includes(mars.house)) {
    vulnerabilityPoints += 10;
    afflictions.push({
      planet: 'Mars',
      house: mars.house,
      severity: 'low',
      title: `Manglik Mars in ${mars.house}th`,
      detail: 'Sharp fiery energy that benefits from Rudraksha or cooling Moon rituals.'
    });
  }

  // Fallback callouts so the Kundli chart always displays rich diagnostic badges like Image 1
  if (callouts.length === 0) {
    callouts.push(
      { house: rahu.house, title: `Rahu in ${rahu.house}th`, badge: 'Karmic node', position: 'top-right' },
      { house: moon.house, title: `Moon in ${moon.house}th`, badge: moon.nakshatra, position: 'bottom-left' },
      { house: saturn.house, title: `Saturn (Sa)`, badge: `House ${saturn.house}`, position: 'bottom-right' }
    );
  }

  const vulnerabilityPercent = Math.min(89, Math.max(18, vulnerabilityPoints));
  const auraShieldScore = 100 - vulnerabilityPercent; // e.g., 26% or 74%

  let vulnerabilityLabel = `${auraShieldScore}% PROTECTED`;
  let auraStatusSubtitle = 'Balanced Celestial Shield';
  let diagnosisSummary = 'Diagnosis: Moderate planetary sensitivity — preventive aura hygiene recommended.';
  let personalDiagnosis = `Your ${RASHIS[ascSignIdx]} Ascendant paired with Moon in ${moon.sign} (${moon.nakshatra} Nakshatra) shows active sensitivity across the ${rahu.house}th and ${moon.house}th houses. Periodic Loban & Bhimseni Kapur cleansing keeps your focus sharp and wards off envy.`;

  if (vulnerabilityPercent >= 50) {
    vulnerabilityLabel = `${vulnerabilityPercent}% VULNERABLE`;
    auraStatusSubtitle = 'Exposed & Sensitive to Envy';
    diagnosisSummary = 'Diagnosis: High susceptibility to Nazar and aura-drain due to planetary affliction.';
    personalDiagnosis = `Afflictions in the ${rahu.house}th & ${moon.house}th houses indicate heavy Nazar impact, causing sudden mental fatigue, bad luck, and envy from social and work spaces.`;
  }

  // Match best product recommendation from MySQL recommendation_rules
  let recommendedProduct = null;
  try {
    const rules = await query(
      `SELECT r.*, p.id AS pid, p.name, p.slug, p.short_tagline, p.price, p.discount_percent, p.image_url
       FROM recommendation_rules r
       JOIN products p ON p.id = r.product_id
       WHERE r.is_active = 1 AND p.is_active = 1
       ORDER BY r.priority DESC`
    );
    for (const rule of rules) {
      const hit = afflictions.find((a) => a.planet.toLowerCase() === rule.planet_or_dosha.toLowerCase());
      if (hit) {
        recommendedProduct = {
          id: rule.pid,
          name: rule.name,
          slug: rule.slug,
          short_tagline: rule.short_tagline,
          price: Number(rule.price),
          discount_percent: Number(rule.discount_percent),
          image_url: rule.image_url
        };
        break;
      }
    }
    if (!recommendedProduct && rules.length) {
      const r = rules[0];
      recommendedProduct = {
        id: r.pid,
        name: r.name,
        slug: r.slug,
        short_tagline: r.short_tagline,
        price: Number(r.price),
        discount_percent: Number(r.discount_percent),
        image_url: r.image_url
      };
    }
  } catch {
    // Safe fallback if called in isolated unit test
  }

  const sun = planetaryPositions.find((p) => p.key === 'Su');
  const moonNak = getNakshatra(normalizeDeg(L_moon - ayanamsa));

  const dailyPrediction = {
    date: new Date().toISOString().slice(0, 10),
    overall: `With ${moon.sign} Moon in ${moonNak.name} Nakshatra, prioritize protective boundaries and mindful speech today.`,
    career: `House ${planetaryPositions.find((p) => p.key === 'Sa').house} Saturn favors structured execution over rushed announcements.`,
    love: `Venus in ${planetaryPositions.find((p) => p.key === 'Ve').sign} invites warmth and honest emotional dialogue.`,
    finance: `Protect liquid savings and align workspace energy before major commitments.`,
    luckyColor: vulnerabilityPercent >= 50 ? 'Antique Gold' : 'Midnight Indigo',
    luckyNumber: ((ascSignIdx + moon.house) % 9) + 1
  };

  return {
    subjectName: fullName,
    dob,
    tob,
    pob,
    ascendantSign: RASHIS[ascSignIdx],
    moonSign: moon.sign,
    sunSign: sun.sign,
    nakshatra: moonNak.name,
    nakshatraPada: moonNak.pada,
    auraShieldScore: vulnerabilityPercent >= 50 ? 100 - vulnerabilityPercent : auraShieldScore,
    vulnerabilityPercent,
    vulnerabilityLabel,
    auraStatusSubtitle,
    diagnosisSummary,
    personalDiagnosis,
    chartData: { houses, callouts },
    planetaryPositions,
    afflictions,
    dailyPrediction,
    recommendedProduct
  };
}
