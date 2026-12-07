import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';

export async function seedDatabase() {
  // 1. Seed system_settings
  const defaultSettings = [
    [
      'free_daily_question_limit',
      JSON.stringify({ limit: 1, reset_timezone: 'Asia/Kolkata' })
    ],
    [
      'referral_config',
      JSON.stringify({
        first_purchase_referred_discount_percent: 10,
        first_purchase_referrer_reward_percent: 10,
        subsequent_purchase_referrer_reward_percent: 5,
        reward_expiry_months: 12,
        min_wallet_redemption_amount: 100,
        max_reward_cap_per_transaction: 500,
        combinable_with_other_offers: false
      })
    ],
    [
      'ai_config',
      JSON.stringify({
        provider: 'google_gemini',
        model: 'gemini-3.5-flash-lite',
        temperature: 0.7,
        system_prompt:
          'You are Acharya Veda, the senior Vedic Astrologer & Aura Specialist at Nakshatra Aura. Provide broad, thorough, empathetic, multi-section Vedic guidance grounded in the user\'s Kundli, Rashi, Nakshatra, and planetary houses, and suggest authentic remedies only when helpful. Include a gentle note that astrology is informational guidance.'
      })
    ],
    [
      'astrology_api_config',
      JSON.stringify({
        engine: 'internal_vedic_lahiri',
        api_url: process.env.ASTROLOGY_API_URL || '',
        ayanamsa: 'Lahiri (Chitrapaksha)'
      })
    ],
    [
      'payment_gateway_config',
      JSON.stringify({
        provider: 'razorpay',
        mode: process.env.RAZORPAY_KEY_ID ? 'live_or_test_keys' : 'interactive_demo',
        supported_methods: ['upi', 'card', 'netbanking', 'wallet']
      })
    ]
  ];

  for (const [key, val] of defaultSettings) {
    await query(
      'INSERT IGNORE INTO system_settings (setting_key, setting_value_json) VALUES (?, ?)',
      [key, val]
    );
  }

  // 2. Seed subscription_plans
  const plans = [
    [
      'free-daily',
      'Free Plan',
      'free',
      3650,
      0.00,
      1,
      null,
      JSON.stringify([
        '1 Free AI Astrology Question per day',
        'Personalized Vedic Kundli & Aura Shield Score',
        'Daily Rashi & Nakshatra Horoscope',
        'Saved Birth Profile & Chat History'
      ])
    ],
    [
      'monthly-celestial',
      'Monthly Plan',
      'monthly',
      30,
      499.00,
      15,
      300,
      JSON.stringify([
        '15 AI Astrologer Questions per day',
        'Deep Dasha, Transit & Remedy Reports',
        'Priority Kundli & Career/Marriage Guidance',
        '5% Extra Store Privilege on Remedies'
      ])
    ],
    [
      'quarterly-nakshatra',
      'Quarterly Plan',
      'quarterly',
      90,
      1299.00,
      25,
      1200,
      JSON.stringify([
        '25 AI Astrologer Questions per day',
        'Quarterly Planetary Transit Forecast',
        'Relationship & Business Muhurat Insights',
        'Complimentary Aura Remedy Consultation'
      ])
    ],
    [
      'half-yearly-kavach',
      'Half-Yearly Plan',
      'half_yearly',
      180,
      2299.00,
      40,
      3000,
      JSON.stringify([
        '40 AI Astrologer Questions per day',
        '6-Month Sade Sati & Rahu/Ketu Tracking',
        'Personalized Yantra & Gemstone Mapping',
        'Priority Renewal Alerts & Support'
      ])
    ],
    [
      'yearly-sovereign',
      'Yearly Plan',
      'yearly',
      365,
      3999.00,
      100,
      10000,
      JSON.stringify([
        'Up to 100 AI Questions per day',
        'Full Annual Varshaphal & Aura Shield Audits',
        'Unlimited Family Birth Profiles',
        'VIP Access to Rare Siddha Remedies'
      ])
    ]
  ];

  for (const plan of plans) {
    await query(
      `INSERT IGNORE INTO subscription_plans
      (slug, name, plan_type, duration_days, price, daily_question_limit, total_question_limit, benefits_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      plan
    );
  }

  // 3. Seed Categories (matching mockup + PDF)
  const categories = [
    ['Incense & Cleansing', 'incense', 'flame', 'Sacred Loban, Bhimseni Kapur & Vedic Dhup for aura purification', 1],
    ['Yantras', 'yantras', 'hexagon', 'Energized copper and gold-plated Vedic sacred geometry plates', 2],
    ['Celestial Wellness', 'celestial-wellness', 'moon', 'Drishti Kavach kits, Nazar protection & meditative rituals', 3],
    ['Gemstones', 'gemstones', 'gem', 'Lab-certified Vedic Ratnas aligned to planetary houses', 4],
    ['Rudraksha', 'rudraksha', 'circle-dot', 'Authentic Nepali Rudraksha beads & Siddha malas', 5],
    ['Astrology Bracelets', 'astrology-bracelets', 'sparkles', 'Black Tourmaline, Tiger Eye & Navratna energy bracelets', 6],
    ['Spiritual Products', 'spiritual-products', 'sun', 'Consecrated puja essentials, bells & brass artifacts', 7]
  ];

  for (const cat of categories) {
    await query(
      `INSERT IGNORE INTO categories (name, slug, icon_key, description, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      cat
    );
  }

  const catRows = await query('SELECT id, slug FROM categories');
  const catMap = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

  // 4. Seed Products (featured Drishti Kavach matches image 1 & 2 exact copy!)
  const products = [
    {
      cat: 'celestial-wellness',
      name: 'DRISHTI KAVACH: 7-Day Personal Aura & Nazar Shield',
      slug: 'drishti-kavach-7-day-shield',
      short_tagline: 'Vedic-shield, raw loban, black mustard seed & bhimseni kapur, designed for individual aura-cleansing',
      description:
        'Our signature 7-day Vedic ritual defense box featured in Nakshatra Aura diagnostics. Hand-blended with raw Loban resin, consecrated black mustard seeds (Rai), pure Bhimseni Kapur crystals, and seven gold-infused herbal dhoop wicks to neutralize Nazar, envy, and 8th/12th house energetic drain.',
      price: 349.00,
      discount_percent: 0.00,
      stock_quantity: 120,
      image_url: '/images/drishti-kavach.svg',
      is_bookable: 1,
      booking_durations_json: JSON.stringify({
        weekly: { days: 7, price: 349, label: 'Weekly 7-Day Shield' },
        monthly: { days: 30, price: 1199, label: 'Monthly 30-Day Ritual Pack' },
        quarterly: { days: 90, price: 3199, label: 'Quarterly 3-Month Protection' },
        yearly: { days: 365, price: 9999, label: 'Yearly Sovereign Kavach' }
      }),
      astro_tags_json: JSON.stringify(['Rahu', 'Nazar', '12th House', '8th House', 'Moon', 'Aura Protection']),
      is_featured: 1
    },
    {
      cat: 'rudraksha',
      name: 'Siddha 5-Mukhi Nepali Rudraksha Mala',
      slug: 'siddha-5-mukhi-rudraksha-mala',
      short_tagline: 'Energized 108+1 Himalayan Rudraksha beads with antique gold filigree spacers',
      description:
        'Certified 5-Mukhi Nepali Rudraksha mala energized with Rudra Abhishek mantras. Balances Jupiter (Guru) and calms mental anxiety caused by Moon-Rahu or Saturn afflictions.',
      price: 1499.00,
      discount_percent: 10.00,
      stock_quantity: 45,
      image_url: '/images/rudraksha-mala.svg',
      is_bookable: 1,
      booking_durations_json: JSON.stringify({
        weekly: { days: 7, price: 499, label: '7-Day Mantra Energizing Service' },
        monthly: { days: 30, price: 1499, label: 'Monthly Puja & Mala Kit' },
        quarterly: { days: 90, price: 3899, label: 'Quarterly Rudra Anushthan' },
        yearly: { days: 365, price: 11999, label: 'Yearly Spiritual Guidance & Mala' }
      }),
      astro_tags_json: JSON.stringify(['Jupiter', 'Saturn', 'Moon', 'Peace', 'Meditation']),
      is_featured: 1
    },
    {
      cat: 'yantras',
      name: 'Gold-Plated Vedic Sri Yantra Plaque',
      slug: 'gold-plated-sri-yantra',
      short_tagline: 'Sacred geometry 24K gold-finished brass yantra for wealth, harmony & Vastu alignment',
      description:
        'Precision-etched Vedic Sri Yantra energized on Purnima to attract abundance, stabilize Venus & Mercury energies, and shield business and home sanctuaries from negative vibrations.',
      price: 1899.00,
      discount_percent: 15.00,
      stock_quantity: 35,
      image_url: '/images/sri-yantra.svg',
      is_bookable: 0,
      booking_durations_json: null,
      astro_tags_json: JSON.stringify(['Venus', 'Mercury', 'Wealth', 'Career', 'Business', 'Finance']),
      is_featured: 1
    },
    {
      cat: 'astrology-bracelets',
      name: 'Black Tourmaline & Tiger Eye Aura Bracelet',
      slug: 'black-tourmaline-tiger-eye-bracelet',
      short_tagline: 'Grounding crystal shield against Saturn Sade Sati & workplace envy',
      description:
        'Natural AAA-grade Black Tourmaline paired with Golden Tiger Eye and brushed antique gold spacers. Grounds erratic Rahu impulses and reinforces the personal auric field during social interactions.',
      price: 899.00,
      discount_percent: 5.00,
      stock_quantity: 80,
      image_url: '/images/aura-bracelet.svg',
      is_bookable: 0,
      booking_durations_json: null,
      astro_tags_json: JSON.stringify(['Saturn', 'Rahu', 'Ketu', 'Career', 'Nazar', 'Aura Protection']),
      is_featured: 1
    },
    {
      cat: 'gemstones',
      name: 'Ceylon Yellow Sapphire (Pukhraj) Talisman Ring',
      slug: 'ceylon-yellow-sapphire-talisman',
      short_tagline: 'Lab-certified natural Pukhraj for Guru Mahadasha, wisdom & marriage blessings',
      description:
        'Unheated natural Yellow Sapphire calibrated for Jupiter strength in the 1st, 5th, 9th, or 11th house. Supports prosperity, academic clarity, and harmonious relationships.',
      price: 4999.00,
      discount_percent: 10.00,
      stock_quantity: 14,
      image_url: '/images/sri-yantra.svg',
      is_bookable: 0,
      booking_durations_json: null,
      astro_tags_json: JSON.stringify(['Jupiter', 'Marriage', 'Wealth', 'Wisdom']),
      is_featured: 0
    },
    {
      cat: 'incense',
      name: 'Royal Bhimseni Kapur & Raw Loban Ritual Resin',
      slug: 'royal-bhimseni-kapur-loban-resin',
      short_tagline: 'Pure pine-derived camphor crystals & Sambrani resin for daily twilight cleansing',
      description:
        'Sourced from temple-grade botanicals, this pure Bhimseni Kapur and Arabian Loban resin purifies stagnant energy in bedrooms and work desks, calming restless Moon placements.',
      price: 449.00,
      discount_percent: 0.00,
      stock_quantity: 95,
      image_url: '/images/drishti-kavach.svg',
      is_bookable: 1,
      booking_durations_json: JSON.stringify({
        weekly: { days: 7, price: 249, label: 'Weekly Trial Refill' },
        monthly: { days: 30, price: 449, label: 'Monthly Cleansing Pack' },
        quarterly: { days: 90, price: 1199, label: 'Quarterly Sanctum Pack' },
        yearly: { days: 365, price: 3999, label: 'Yearly Temple Supply' }
      }),
      astro_tags_json: JSON.stringify(['Moon', '12th House', 'Nazar', 'Incense']),
      is_featured: 0
    },
    {
      cat: 'spiritual-products',
      name: 'Rahu-Ketu Shanti & Graha Dosha Puja Booking',
      slug: 'rahu-ketu-shanti-puja-booking',
      short_tagline: 'Personalized Vedic Sankalpa ritual performed by senior Kashi priests',
      description:
        'Dedicated Vedic planetary pacification ritual tailored to your birth chart (DOB, TOB, POB). Choose Weekly, Monthly, Quarterly, or Yearly continuous Sankalpa protection with digital Prasad & report.',
      price: 1100.00,
      discount_percent: 0.00,
      stock_quantity: 999,
      image_url: '/images/rudraksha-mala.svg',
      is_bookable: 1,
      booking_durations_json: JSON.stringify({
        weekly: { days: 7, price: 599, label: 'Weekly Sankalpa' },
        monthly: { days: 30, price: 1100, label: 'Monthly Graha Shanti' },
        quarterly: { days: 90, price: 2999, label: 'Quarterly Continuous Protection' },
        yearly: { days: 365, price: 8999, label: 'Yearly Full Kundli Kavach' }
      }),
      astro_tags_json: JSON.stringify(['Rahu', 'Ketu', 'Saturn', '8th House', '12th House', 'Marriage', 'Career']),
      is_featured: 1
    },
    {
      cat: 'gemstones',
      name: 'Natural Pearl (Moti) Moon Calming Pendant',
      slug: 'natural-pearl-moon-pendant',
      short_tagline: 'South Sea Pearl set in sterling silver for Weakened Moon & emotional clarity',
      description:
        'Specifically curated for debilitated or 12th-house Moon placements. Stabilizes emotional tides, deepens restful sleep, and strengthens intuition.',
      price: 2199.00,
      discount_percent: 10.00,
      stock_quantity: 28,
      image_url: '/images/aura-bracelet.svg',
      is_bookable: 0,
      booking_durations_json: null,
      astro_tags_json: JSON.stringify(['Moon', '12th House', 'Porous Aura', 'Peace']),
      is_featured: 0
    }
  ];

  for (const p of products) {
    await query(
      `INSERT IGNORE INTO products
      (category_id, name, slug, short_tagline, description, price, discount_percent, stock_quantity, image_url, is_bookable, booking_durations_json, astro_tags_json, is_featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        catMap[p.cat],
        p.name,
        p.slug,
        p.short_tagline,
        p.description,
        p.price,
        p.discount_percent,
        p.stock_quantity,
        p.image_url,
        p.is_bookable,
        p.booking_durations_json,
        p.astro_tags_json,
        p.is_featured
      ]
    );
  }

  const prodRows = await query('SELECT id, slug FROM products');
  const prodMap = Object.fromEntries(prodRows.map((p) => [p.slug, p.id]));

  // 5. Seed Recommendation Rules
  const existingRules = await query('SELECT COUNT(*) AS cnt FROM recommendation_rules');
  if (existingRules[0].cnt === 0) {
    const rules = [
      [
        'Rahu 8th/12th Nazar Shield',
        'Rahu',
        8,
        'nazar,envy,fatigue,aura,rahu,blockage',
        prodMap['drishti-kavach-7-day-shield'],
        100,
        'Afflictions in the 8th & 12th houses indicate heavy Nazar impact, causing sudden mental fatigue, bad luck, and envy from social and work spaces.'
      ],
      [
        'Weakened Moon Emotional Shield',
        'Moon',
        12,
        'stress,sleep,anxiety,moon,emotional,mental',
        prodMap['natural-pearl-moon-pendant'],
        90,
        'A weakened Moon in sensitive houses creates a porous aura and heightened emotional sensitivity.'
      ],
      [
        'Saturn Sade Sati Grounding',
        'Saturn',
        null,
        'career,delay,saturn,shani,obstacle,job',
        prodMap['black-tourmaline-tiger-eye-bracelet'],
        85,
        'Saturn transit pressure calls for grounding earth-element protection to stabilize career momentum.'
      ],
      [
        'Finance & Business Abundance',
        'Venus',
        null,
        'finance,money,business,wealth,prosperity,income',
        prodMap['gold-plated-sri-yantra'],
        80,
        'Aligning your workspace with the Sri Yantra amplifies Venus and Mercury wealth pathways.'
      ],
      [
        'Marriage & Spiritual Harmony',
        'Jupiter',
        null,
        'marriage,relationship,love,partner,peace,guru',
        prodMap['siddha-5-mukhi-rudraksha-mala'],
        75,
        '5-Mukhi Nepali Rudraksha harmonizes Jupiter energies for relationship clarity and inner calm.'
      ]
    ];

    for (const r of rules) {
      await query(
        `INSERT INTO recommendation_rules
        (name, planet_or_dosha, house_number, topic_keyword, product_id, priority, diagnosis_template)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        r
      );
    }
  }

  // 6. Seed Coupons
  const coupons = [
    ['NAKSHATRA10', 'Welcome 10% Cosmic Blessing', 'percent', 10.00, 299.00, 500.00, 1000],
    ['AURA100', 'Flat ₹100 Off Aura Remedies', 'flat', 100.00, 799.00, 100.00, 500],
    ['SHIELD20', '20% Off Sovereign Rituals', 'percent', 20.00, 1500.00, 1000.00, 200]
  ];
  for (const c of coupons) {
    await query(
      `INSERT IGNORE INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      c
    );
  }

  // 7. Seed Admin & Demo Customer
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const userHash = await bcrypt.hash('User@123', 10);

  await query(
    `INSERT IGNORE INTO users (full_name, email, mobile, password_hash, role, email_verified, mobile_verified, referral_code)
     VALUES (?, ?, ?, ?, 'admin', 1, 1, 'ADMINAURA')`,
    ['Acharya Admin', 'admin@nakshatraaura.com', '9991538679', adminHash]
  );

  await query(
    `INSERT IGNORE INTO users (full_name, email, mobile, password_hash, role, email_verified, mobile_verified, referral_code)
     VALUES (?, ?, ?, ?, 'customer', 1, 1, 'AARAV108')`,
    ['Aarav Sharma', 'aarav@nakshatraaura.com', '9876543210', userHash]
  );

  const demoUsers = await query('SELECT id, role FROM users WHERE email IN (?, ?)', [
    'admin@nakshatraaura.com',
    'aarav@nakshatraaura.com'
  ]);

  const freePlanRows = await query('SELECT id FROM subscription_plans WHERE slug = ?', ['free-daily']);
  const freePlanId = freePlanRows[0]?.id;

  for (const u of demoUsers) {
    await query('INSERT IGNORE INTO referral_wallets (user_id, available_balance, total_earned, total_redeemed) VALUES (?, ?, ?, 0)', [
      u.id,
      u.role === 'customer' ? 250.00 : 0.00,
      u.role === 'customer' ? 250.00 : 0.00
    ]);

    const existingSub = await query('SELECT id FROM user_subscriptions WHERE user_id = ?', [u.id]);
    if (!existingSub.length && freePlanId) {
      await query(
        `INSERT INTO user_subscriptions (user_id, plan_id, status, starts_at, expires_at)
         VALUES (?, ?, 'active', NOW(), DATE_ADD(NOW(), INTERVAL 3650 DAY))`,
        [u.id, freePlanId]
      );
    }
  }

  // Seed default birth profile & sample kundli for demo customer
  const customerRow = demoUsers.find((u) => u.role === 'customer');
  if (customerRow) {
    const bp = await query('SELECT id FROM birth_profiles WHERE user_id = ?', [customerRow.id]);
    if (!bp.length) {
      const bpRes = await query(
        `INSERT INTO birth_profiles (user_id, full_name, dob, tob, pob, is_primary)
         VALUES (?, 'Aarav Sharma', '1996-08-14', '21:35', 'Jaipur, Rajasthan, India', 1)`,
        [customerRow.id]
      );
      const existingKundli = await query('SELECT id FROM kundli_reports WHERE user_id = ?', [customerRow.id]);
      if (!existingKundli.length) {
        const chartData = {
          houses: [
            { house: 1, signNum: 7, signName: 'Libra (Tula)', planets: ['Ma'] },
            { house: 2, signNum: 8, signName: 'Scorpio (Vrishchika)', planets: [] },
            { house: 3, signNum: 9, signName: 'Sagittarius (Dhanu)', planets: ['Ra'] },
            { house: 4, signNum: 10, signName: 'Capricorn (Makara)', planets: [] },
            { house: 5, signNum: 11, signName: 'Aquarius (Kumbha)', planets: [] },
            { house: 6, signNum: 12, signName: 'Pisces (Meena)', planets: ['Sa'] },
            { house: 7, signNum: 1, signName: 'Aries (Mesha)', planets: ['Ka'] },
            { house: 8, signNum: 2, signName: 'Taurus (Vrishabha)', planets: ['Rahu (Ra)'] },
            { house: 9, signNum: 3, signName: 'Gemini (Mithuna)', planets: ['Ve'] },
            { house: 10, signNum: 4, signName: 'Cancer (Karka)', planets: ['Su', 'Me'] },
            { house: 11, signNum: 5, signName: 'Leo (Simha)', planets: ['Mo'] },
            { house: 12, signNum: 6, signName: 'Virgo (Kanya)', planets: ['Weakened Moon', 'Ra'] }
          ],
          callouts: [
            { house: 8, title: 'Rahu in 8th', badge: 'Occluded energy', position: 'top-right' },
            { house: 12, title: 'Rahu in 12th', badge: 'Occluded energy', position: 'mid-left' },
            { house: 12, title: 'Weakened Moon', badge: 'in 12th (Porous aura)', position: 'bottom-left' },
            { house: 6, title: 'Saturn (Sa)', badge: 'Occluded energy', position: 'bottom-right' }
          ]
        };
        const planets = [
          { planet: 'Sun (Su)', sign: 'Cancer', degree: '28° 14\'', house: 10, nakshatra: 'Ashlesha', status: 'Neutral' },
          { planet: 'Moon (Mo)', sign: 'Virgo', degree: '11° 42\'', house: 12, nakshatra: 'Hasta', status: 'Weakened' },
          { planet: 'Mars (Ma)', sign: 'Libra', degree: '07° 19\'', house: 1, nakshatra: 'Swati', status: 'Active' },
          { planet: 'Mercury (Me)', sign: 'Cancer', degree: '19° 05\'', house: 10, nakshatra: 'Ashlesha', status: 'Benefic' },
          { planet: 'Jupiter (Ju)', sign: 'Sagittarius', degree: '14° 33\'', house: 3, nakshatra: 'Purva Ashadha', status: 'Strong' },
          { planet: 'Venus (Ve)', sign: 'Gemini', degree: '22° 51\'', house: 9, nakshatra: 'Punarvasu', status: 'Benefic' },
          { planet: 'Saturn (Sa)', sign: 'Pisces', degree: '05° 48\'', house: 6, nakshatra: 'Uttara Bhadrapada', status: 'Occluded' },
          { planet: 'Rahu (Ra)', sign: 'Taurus', degree: '16° 22\'', house: 8, nakshatra: 'Rohini', status: 'Afflicted' },
          { planet: 'Ketu (Ke)', sign: 'Scorpio', degree: '16° 22\'', house: 2, nakshatra: 'Anuradha', status: 'Karmic' }
        ];
        const afflictions = [
          { planet: 'Rahu', house: 8, severity: 'high', title: 'Rahu in 8th (Occluded energy)', detail: 'Creates sudden energetic leaks and vulnerability to Nazar.' },
          { planet: 'Moon', house: 12, severity: 'medium', title: 'Weakened Moon in 12th (Porous aura)', detail: 'Heightens sensitivity to envious environments and restless thoughts.' },
          { planet: 'Saturn', house: 6, severity: 'medium', title: 'Saturn (Sa) (Occluded energy)', detail: 'Tests patience at work; benefits from daily grounding.' }
        ];
        const dailyPrediction = {
          date: new Date().toISOString().slice(0, 10),
          overall: 'Maintain serene boundaries today. Avoid sharing unfinished career plans openly; focus on evening meditation.',
          career: 'Steady progress after midday; review contracts carefully.',
          love: 'Gentle communication restores emotional warmth.',
          finance: 'Avoid impulsive lending; auspicious for long-term planning.',
          luckyColor: 'Champagne Gold',
          luckyNumber: 7
        };
        await query(
          `INSERT INTO kundli_reports
          (user_id, birth_profile_id, subject_name, dob, tob, pob, ascendant_sign, moon_sign, sun_sign, nakshatra, nakshatra_pada, aura_shield_score, vulnerability_label, aura_status_subtitle, diagnosis_summary, personal_diagnosis, chart_data_json, planetary_positions_json, afflictions_json, daily_prediction_json, recommended_product_id)
          VALUES (?, ?, 'Aarav Sharma', '1996-08-14', '21:35', 'Jaipur, Rajasthan, India', 'Libra (Tula)', 'Virgo (Kanya)', 'Cancer (Karka)', 'Hasta', 2, 26, '26% VULNERABLE', 'Exposed & Sensitive to Envy', 'Diagnosis: High susceptibility to Nazar and aura-drain due to planetary affliction.', 'Afflictions in the 8th & 12th houses indicate heavy Nazar impact, causing sudden mental fatigue, bad luck, and envy from social and work spaces.', ?, ?, ?, ?, ?)`,
          [
            customerRow.id,
            bpRes.insertId,
            JSON.stringify(chartData),
            JSON.stringify(planets),
            JSON.stringify(afflictions),
            JSON.stringify(dailyPrediction),
            prodMap['drishti-kavach-7-day-shield']
          ]
        );
      }
    }
  }
}
