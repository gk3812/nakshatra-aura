import { query } from '../config/db.js';

function detectTopic(question = '') {
  const q = question.toLowerCase();
  if (/career|job|business|work|promotion|startup|company/.test(q)) return 'career';
  if (/marriage|love|relationship|partner|wife|husband|wedding|divorce/.test(q)) return 'marriage';
  if (/money|finance|wealth|debt|income|invest|profit|loss/.test(q)) return 'finance';
  if (/nazar|aura|envy|evil eye|fatigue|sleep|anxiety|stress|health/.test(q)) return 'aura';
  if (/today|daily|horoscope|prediction|lucky|day/.test(q)) return 'daily';
  return 'general';
}

async function findRecommendedProducts(topic, kundli) {
  const keywordMap = {
    career: ['career', 'saturn', 'business', 'shani'],
    marriage: ['marriage', 'relationship', 'love', 'jupiter'],
    finance: ['finance', 'wealth', 'money', 'business'],
    aura: ['nazar', 'aura', 'envy', 'fatigue', 'rahu', 'moon'],
    daily: ['aura', 'nazar', 'peace'],
    general: ['aura', 'nazar', 'rahu']
  };
  const keywords = keywordMap[topic] || keywordMap.general;
  const products = await query(
    'SELECT id, name, slug, short_tagline, price, discount_percent, image_url, astro_tags_json FROM products WHERE is_active = 1'
  );

  const scored = products.map((p) => {
    const tags = Array.isArray(p.astro_tags_json)
      ? p.astro_tags_json
      : JSON.parse(p.astro_tags_json || '[]');
    const haystack = `${p.name} ${p.short_tagline} ${tags.join(' ')}`.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) score += 3;
    }
    if (kundli?.afflictions_json) {
      const affs = Array.isArray(kundli.afflictions_json)
        ? kundli.afflictions_json
        : JSON.parse(kundli.afflictions_json || '[]');
      for (const a of affs) {
        if (haystack.includes((a.planet || '').toLowerCase())) score += 2;
      }
    }
    if (p.slug === 'drishti-kavach-7-day-shield') score += 1;
    return { ...p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    short_tagline: p.short_tagline,
    price: Number(p.price),
    discount_percent: Number(p.discount_percent),
    image_url: p.image_url
  }));
}

function buildBuiltInAstrologyResponse({ question, topic, kundli, history, recommendedProducts }) {
  const asc = kundli?.ascendant_sign || 'Libra (Tula)';
  const moon = kundli?.moon_sign || 'Virgo (Kanya)';
  const nak = kundli?.nakshatra || 'Hasta';
  const pada = kundli?.nakshatra_pada || 2;
  const vuln = kundli?.vulnerability_label || '26% VULNERABLE';
  const planets = kundli?.planetary_positions_json
    ? (Array.isArray(kundli.planetary_positions_json)
        ? kundli.planetary_positions_json
        : JSON.parse(kundli.planetary_positions_json))
    : [];

  const rahu = planets.find((p) => p.key === 'Ra');
  const saturn = planets.find((p) => p.key === 'Sa');
  const jupiter = planets.find((p) => p.key === 'Ju');
  const venus = planets.find((p) => p.key === 'Ve');

  const followUpRef =
    history.length > 1
      ? `Continuing from our earlier discussion, looking deeper into your ${asc} Lagna and ${moon} Rashi (${nak} Nakshatra, Pada ${pada}):\n\n`
      : `Based on your Vedic Kundli (${asc} Ascendant, Moon in ${moon}, ${nak} Nakshatra Pada ${pada} — Aura Status: ${vuln}):\n\n`;

  let guidance = '';
  if (topic === 'career') {
    guidance = `1. **Lagna & Planetary Foundation:** With ${asc} rising, your natural approach to work blends analytical precision with long-term vision. Saturn in House ${saturn?.house || 6} (${saturn?.sign || 'Pisces'}) governs your work ethic, discipline, and resilience—rewarding steady, methodical execution over shortcuts.\n\n2. **Karmic & Energetic Influences (Rahu/Ketu):** Rahu positioned in House ${rahu?.house || 8} can bring sudden shifts, intense ambition, or subtle workplace envy (Nazar) when plans are shared prematurely. Keep strategic moves, salary negotiations, and new ventures private until they are finalized.\n\n3. **Growth Windows & Practical Guidance:** Thursdays and Saturdays are especially supportive for structured planning, skill-building, and important meetings. Ground your workspace energy daily and avoid impulsive job or business changes during late-night hours.\n\n4. **Spiritual & Aura Alignment:** Maintain clear boundaries with competitive colleagues and practice 10 minutes of evening breathwork to clear mental fatigue.`;
  } else if (topic === 'marriage') {
    guidance = `1. **Relationship & Venus/Jupiter Alignment:** Venus in House ${venus?.house || 9} (${venus?.sign || 'Gemini'}) and Jupiter in House ${jupiter?.house || 3} shape how you give and receive affection. Your chart favors deep intellectual and spiritual compatibility where both partners feel heard and respected.\n\n2. **Emotional Sensitivity & House ${planets.find((p) => p.key === 'Mo')?.house || 12} Moon:** Because your Moon rests in House ${planets.find((p) => p.key === 'Mo')?.house || 12} (${moon}), unspoken emotions or external stress can sometimes create distance or overthinking. Transparent, calm dialogue dissolves most misunderstandings before they grow.\n\n3. **Harmony & Timing Guidance:** Prioritize quality evening time free from work distractions, and avoid making major relationship decisions when fatigued. Fridays and Mondays carry gentle, restorative energy for heartfelt conversations.\n\n4. **Spiritual & Aura Alignment:** Keeping your shared living space energetically clean helps protect your bond from outside negativity.`;
  } else if (topic === 'finance') {
    guidance = `1. **Wealth & Resource Pattern:** Your ${asc} Lagna builds lasting prosperity through skill-backed ventures, disciplined saving, and steady compounding rather than speculative risks. Jupiter in House ${jupiter?.house || 3} supports income through communication, consulting, and calculated enterprise.\n\n2. **Leakage & Rahu House ${rahu?.house || 8} Caution:** Rahu in House ${rahu?.house || 8} can trigger unexpected expenses, impulsive lending, or hidden financial drains if budgets are loose. Review contracts, subscriptions, and shared finances carefully.\n\n3. **Prosperity Habits & Timing:** Dedicate Fridays to reviewing investments and organizing your north-east desk or study area. Avoid lending large sums without written clarity.\n\n4. **Spiritual & Aura Alignment:** Expressing gratitude before financial transactions and keeping your workspace clutter-free strengthens Venus-Mercury abundance pathways.`;
  } else if (topic === 'daily') {
    const dp = kundli?.daily_prediction_json
      ? (typeof kundli.daily_prediction_json === 'string'
          ? JSON.parse(kundli.daily_prediction_json)
          : kundli.daily_prediction_json)
      : {};
    guidance = `1. **Overall Cosmic Theme:** ${dp.overall || 'Keep your morning centered and avoid impulsive commitments.'}\n\n2. **Career & Work:** ${dp.career || 'Steady progress with careful review.'}\n\n3. **Love & Relationships:** ${dp.love || 'Gentle communication restores emotional warmth.'}\n\n4. **Finance & Resources:** ${dp.finance || 'Protect liquid resources today.'}\n\n5. **Auspicious Cues:** Lucky Color: **${dp.luckyColor || 'Antique Gold'}** • Lucky Number: **${dp.luckyNumber || 7}**`;
  } else {
    guidance = `1. **Kundli & Aura Synthesis:** ${kundli?.personal_diagnosis || 'Your chart reveals heightened sensitivity around the 8th and 12th houses, making regular aura cleansing highly beneficial.'}\n\n2. **Deeper Insights on "${question.slice(0, 90)}":** With ${asc} Lagna and Moon in ${moon} (${nak} Nakshatra, Pada ${pada}), your intuition is naturally sharp, yet your auric field can absorb stress from crowded or competitive environments.\n\n3. **Practical & Spiritual Path Forward:** Protect your unfinished plans from envious circles, structure your daily routine around calm morning intention, and wind down with an evening grounding ritual to restore mental clarity.`;
  }

  const remedyLine = recommendedProducts.length
    ? `\n\n**Personalized Vedic Remedy Recommendation:** Based on your planetary placements, consider **${recommendedProducts[0].name}** (₹${recommendedProducts[0].price}) to harmonize this energy.`
    : '';

  const disclaimer = `\n\n_Note: Vedic astrology & AI guidance are informational and spiritual insights, not guaranteed predictions or medical, legal, or financial advice._`;

  return `${followUpRef}${guidance}${remedyLine}${disclaimer}`;
}

export async function generateAstrologyChatReply({ user, kundli, sessionHistory, question }) {
  const topic = detectTopic(question);
  const recommendedProducts = await findRecommendedProducts(topic, kundli);

  // Check if Google Gemini API key is configured
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey.trim().length > 10) {
    try {
      const settingsRows = await query(
        'SELECT setting_value_json FROM system_settings WHERE setting_key = ?',
        ['ai_config']
      );
      const aiConfig = settingsRows[0]?.setting_value_json
        ? (typeof settingsRows[0].setting_value_json === 'string'
            ? JSON.parse(settingsRows[0].setting_value_json)
            : settingsRows[0].setting_value_json)
        : {};

      const kundliContext = kundli
        ? `User: ${user.full_name}. Ascendant: ${kundli.ascendant_sign}, Moon: ${kundli.moon_sign}, Sun: ${kundli.sun_sign}, Nakshatra: ${kundli.nakshatra} Pada ${kundli.nakshatra_pada}, Aura Status: ${kundli.vulnerability_label}. Diagnosis: ${kundli.personal_diagnosis}`
        : `User: ${user.full_name} (No Kundli generated yet, invite them to enter DOB/TOB/POB for deeper accuracy).`;

      const recContext = recommendedProducts
        .map((p) => `${p.name} (₹${p.price}): ${p.short_tagline}`)
        .join('; ');

      const model = aiConfig.model && !aiConfig.model.startsWith('gpt-')
        ? aiConfig.model
        : process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

      const contents = [
        ...sessionHistory.slice(-6).map((m) => ({
          role: m.sender === 'user' ? 'user' : 'model',
          parts: [{ text: m.message }]
        })),
        { role: 'user', parts: [{ text: question }] }
      ];

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: `${aiConfig.system_prompt || 'You are Acharya Veda, the senior Vedic Astrologer & Aura Specialist at Nakshatra Aura.'}\nProvide a broad, thorough, well-structured, multi-section Vedic reading (Lagna & Moon Rashi synthesis, planetary house & Nakshatra influences, practical & spiritual action steps, and tailored remedy guidance) rather than a brief summary.\nKundli Context: ${kundliContext}\nRelevant Store Remedies: ${recContext}\nInclude a short disclaimer that guidance is informational.`
                }
              ]
            },
            contents,
            generationConfig: {
              temperature: Number(aiConfig.temperature ?? 0.7),
              maxOutputTokens: 2048
            }
          })
        }
      );

      if (resp.ok) {
        const data = await resp.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return { reply: text, topic, recommendedProducts };
        }
      }
    } catch {
      // Fallback cleanly to built-in Kundli-aware engine
    }
  }

  const reply = buildBuiltInAstrologyResponse({
    question,
    topic,
    kundli,
    history: sessionHistory,
    recommendedProducts
  });

  return { reply, topic, recommendedProducts };
}
