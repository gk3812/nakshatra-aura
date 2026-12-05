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
    guidance = `• **Career & Business Alignment:** Saturn in House ${saturn?.house || 6} (${saturn?.sign || 'Pisces'}) rewards disciplined systems and discreet planning. With Rahu positioned in House ${rahu?.house || 8}, avoid sharing unfinished business moves with colleagues to prevent subtle workplace envy or Nazar.\n• **Actionable Timing:** Focus on structured negotiations on Thursdays and Saturdays; keep your workspace energetically grounded.`;
  } else if (topic === 'marriage') {
    guidance = `• **Marriage & Relationships:** Venus in House ${venus?.house || 9} (${venus?.sign || 'Gemini'}) and Jupiter in House ${jupiter?.house || 3} indicate heartfelt compatibility when communication stays transparent. If emotional misunderstandings surface, they stem from Moon sensitivity in House ${planets.find((p) => p.key === 'Mo')?.house || 12}.\n• **Actionable Guidance:** Practice calm evening reflection together and avoid heated decisions during late-night hours.`;
  } else if (topic === 'finance') {
    guidance = `• **Financial Astrology:** Your chart shows wealth flow strengthening through steady, skill-backed ventures rather than speculative risks. Rahu in House ${rahu?.house || 8} can trigger unexpected expenses if financial boundaries are loose.\n• **Actionable Guidance:** Audit recurring outflows this week and energize your north-east study or desk space.`;
  } else if (topic === 'daily') {
    const dp = kundli?.daily_prediction_json
      ? (typeof kundli.daily_prediction_json === 'string'
          ? JSON.parse(kundli.daily_prediction_json)
          : kundli.daily_prediction_json)
      : {};
    guidance = `• **Daily Transit Outlook:** ${dp.overall || 'Keep your morning centered and avoid impulsive commitments.'}\n• **Career:** ${dp.career || 'Steady progress with careful review.'}\n• **Finance:** ${dp.finance || 'Protect liquid resources today.'}\n• **Lucky Color & Number:** ${dp.luckyColor || 'Antique Gold'} • ${dp.luckyNumber || 7}`;
  } else {
    guidance = `• **Energetic & Planetary Synthesis:** ${kundli?.personal_diagnosis || 'Your chart reveals heightened sensitivity around the 8th and 12th houses, making regular aura cleansing highly beneficial.'}\n• **Guidance for "${question.slice(0, 90)}":** Align decisions with your ${nak} Nakshatra intuition, shield your personal plans from envious circles, and maintain an evening grounding ritual.`;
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

  // Check if OpenAI API key is configured
  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey && openAiKey.trim().length > 10) {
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

      const messages = [
        {
          role: 'system',
          content: `${aiConfig.system_prompt || 'You are Acharya Veda, a Vedic Astrologer.'}\nKundli Context: ${kundliContext}\nRelevant Store Remedies: ${recContext}\nInclude a short disclaimer that guidance is informational.`
        },
        ...sessionHistory.slice(-6).map((m) => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.message
        })),
        { role: 'user', content: question }
      ];

      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`
        },
        body: JSON.stringify({
          model: aiConfig.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: Number(aiConfig.temperature ?? 0.7),
          messages
        })
      });

      if (resp.ok) {
        const data = await resp.json();
        const text = data.choices?.[0]?.message?.content;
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
