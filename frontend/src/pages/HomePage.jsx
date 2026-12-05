import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Flame,
  Hexagon,
  Moon,
  Gem,
  CircleDot,
  Sparkles,
  Sun,
  ShieldCheck,
  Gift,
  MessageCircle
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import KundliDiamondChart from '../components/KundliDiamondChart.jsx';
import AuraAnalysisView from '../components/AuraAnalysisView.jsx';

const HERO_PREVIEW_CHART = {
  houses: [
    { house: 1, signNum: 4, planets: ['Ka'] },
    { house: 2, signNum: 5, planets: ['Ka'] },
    { house: 3, signNum: 6, planets: [] },
    { house: 4, signNum: 3, planets: ['Ne'] },
    { house: 5, signNum: 4, planets: ['Mo'] },
    { house: 6, signNum: 3, planets: ['Ho'] },
    { house: 7, signNum: 12, planets: ['Ka'] },
    { house: 8, signNum: 1, planets: [] },
    { house: 9, signNum: 2, planets: [] },
    { house: 10, signNum: 1, planets: ['Mo'] },
    { house: 11, signNum: 2, planets: ['Na'] },
    { house: 12, signNum: 3, planets: ['Ma'] }
  ],
  callouts: []
};

const ICON_MAP = {
  flame: Flame,
  hexagon: Hexagon,
  moon: Moon,
  gem: Gem,
  'circle-dot': CircleDot,
  sparkles: Sparkles,
  sun: Sun
};

export default function HomePage() {
  const navigate = useNavigate();
  const { user, profileData } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    dob: '',
    tob: '',
    pob: ''
  });
  const [loadingKundli, setLoadingKundli] = useState(false);
  const [kundliError, setKundliError] = useState('');
  const [kundliResult, setKundliResult] = useState(null);
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);

  useEffect(() => {
    if (profileData?.birthProfiles?.length) {
      const bp = profileData.birthProfiles[0];
      setForm({
        fullName: bp.full_name || user?.full_name || '',
        dob: bp.dob ? String(bp.dob).slice(0, 10) : '',
        tob: bp.tob || '',
        pob: bp.pob || ''
      });
    } else if (user) {
      setForm((prev) => ({ ...prev, fullName: prev.fullName || user.full_name }));
    }
  }, [profileData, user]);

  useEffect(() => {
    apiRequest('/shop/categories')
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
    apiRequest('/shop/products?featured=true')
      .then((d) => setFeaturedProducts(d.products || []))
      .catch(() => {});
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setKundliError('');
    setLoadingKundli(true);
    try {
      const res = await apiRequest('/kundli/generate', {
        method: 'POST',
        body: form
      });
      setKundliResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setKundliError(err.message || 'Could not generate Kundli');
    } finally {
      setLoadingKundli(false);
    }
  };

  if (kundliResult) {
    return (
      <div style={{ position: 'relative', zIndex: 2 }}>
        <AuraAnalysisView kundli={kundliResult} onReset={() => setKundliResult(null)} />
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', zIndex: 2 }}>
      {/* HERO SECTION — Exact layout & aesthetic of Image 2 */}
      <section style={{ padding: '48px 0 56px' }}>
        <div className="na-container">
          <div className="grid-2" style={{ alignItems: 'center', gap: 46 }}>
            {/* Left Column: Headline + Subtitle + Free Aura Analysis Form Card */}
            <div>
              <h1
                className="font-display"
                style={{
                  fontSize: 'clamp(2.2rem, 4.3vw, 3.45rem)',
                  lineHeight: 1.12,
                  letterSpacing: '0.06em',
                  marginBottom: 18
                }}
              >
                <span style={{ color: '#F5F0E6', display: 'block' }}>REVEAL YOUR KUNDLI.</span>
                <span className="gold-gradient-text" style={{ display: 'block' }}>SHIELD YOUR AURA.</span>
              </h1>

              <p
                style={{
                  color: '#C7BFB0',
                  fontSize: '1.03rem',
                  lineHeight: 1.65,
                  maxWidth: 540,
                  marginBottom: 28
                }}
              >
                Step into ancient cosmic traditions. Reveal unseen energetic blockages and neutralize negative
                alignments (Nazar) with tailored Astro-Remedies based on your birth chart.
              </p>

              {/* GET YOUR FREE AURA ANALYSIS Form Card matching Image 2 */}
              <div className="aura-card-glow" style={{ padding: '24px 26px', maxWidth: 560 }}>
                <div
                  className="font-display"
                  style={{
                    textAlign: 'center',
                    fontSize: '1.08rem',
                    letterSpacing: '0.1em',
                    marginBottom: 18,
                    color: '#F5F0E6'
                  }}
                >
                  GET YOUR <span className="text-gold">FREE AURA ANALYSIS</span>
                </div>

                <form onSubmit={handleGenerate}>
                  <div className="grid-2" style={{ gap: 12, marginBottom: 16 }}>
                    <div>
                      <input
                        className="aura-input"
                        placeholder="Full Name"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <input
                        type="date"
                        className="aura-input"
                        title="Date of Birth"
                        value={form.dob}
                        onChange={(e) => setForm({ ...form, dob: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <input
                        type="time"
                        className="aura-input"
                        title="Time of Birth"
                        value={form.tob}
                        onChange={(e) => setForm({ ...form, tob: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <input
                        className="aura-input"
                        placeholder="Birthplace (e.g. Jaipur, Delhi)"
                        value={form.pob}
                        onChange={(e) => setForm({ ...form, pob: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  {kundliError && (
                    <div style={{ color: '#f39588', fontSize: '0.84rem', marginBottom: 12 }}>{kundliError}</div>
                  )}

                  <button type="submit" disabled={loadingKundli} className="btn-gold" style={{ width: '100%' }}>
                    {loadingKundli ? 'CALCULATING VEDIC CHART...' : 'GENERATE YOUR KUNDLI SHIELD'}
                    <ArrowRight size={16} />
                  </button>
                </form>
              </div>
            </div>

            {/* Right Column: Glowing Diamond Kundli + Drishti Kavach Pedestal matching Image 2 */}
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ width: 275, opacity: 0.94 }}>
                  <KundliDiamondChart chartData={HERO_PREVIEW_CHART} showCallouts={false} compact={true} />
                </div>
                <div style={{ width: 245, position: 'relative' }}>
                  <img
                    src="/images/drishti-kavach.svg"
                    alt="Drishti Kavach Featured Remedy"
                    style={{
                      width: '100%',
                      borderRadius: 12,
                      border: '1px solid rgba(212,175,55,0.4)',
                      boxShadow: '0 22px 48px rgba(0,0,0,0.65), 0 0 28px rgba(212,175,55,0.18)'
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  marginTop: 18,
                  textAlign: 'center',
                  maxWidth: 440,
                  background: 'rgba(18, 20, 26, 0.85)',
                  border: '1px solid rgba(212,175,55,0.22)',
                  borderRadius: 10,
                  padding: '12px 18px'
                }}
              >
                <div className="font-display text-gold-light" style={{ fontSize: '0.88rem', letterSpacing: '0.08em', marginBottom: 4 }}>
                  FEATURED REMEDY: DRISHTI KAVACH
                </div>
                <div style={{ fontSize: '0.82rem', color: '#B9B2A4' }}>
                  7-Day Personal Defense against Nazar, jealousy, and planetary weight.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EXPLORE THE TRADITIONS / CELESTIAL REMEDIES — Matching Image 2 bottom bar */}
      <section style={{ padding: '34px 0 46px', borderTop: '1px solid rgba(212,175,55,0.14)', borderBottom: '1px solid rgba(212,175,55,0.14)', background: 'rgba(14,16,22,0.72)' }}>
        <div className="na-container">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24 }}>
            <div style={{ maxWidth: 320 }}>
              <h2 className="font-display" style={{ fontSize: '1.45rem', lineHeight: 1.25, letterSpacing: '0.06em' }}>
                <span style={{ color: '#F5F0E6' }}>EXPLORE THE </span>
                <span className="text-gold">TRADITIONS</span>
                <br />
                <span style={{ color: '#F5F0E6' }}>CELESTIAL REMEDIES</span>
              </h2>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, flex: 1, justifyContent: 'flex-end' }}>
              {categories.map((cat) => {
                const Icon = ICON_MAP[cat.icon_key] || Sparkles;
                return (
                  <Link
                    key={cat.id}
                    to={`/shop?category=${cat.slug}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                      minWidth: 105,
                      padding: '12px 10px',
                      borderRadius: 10,
                      border: '1px solid rgba(212,175,55,0.18)',
                      background: 'rgba(22,24,31,0.75)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <Icon size={26} className="text-gold-light" strokeWidth={1.5} />
                    <span style={{ fontSize: '0.7rem', letterSpacing: '0.09em', textTransform: 'uppercase', color: '#E3DDD2', textAlign: 'center' }}>
                      {cat.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED REMEDIES & BOOKABLE RITUALS */}
      <section style={{ padding: '54px 0' }}>
        <div className="na-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="gold-pill" style={{ marginBottom: 8 }}>CURATED ASTRO-REMEDIES</div>
              <h2 className="font-display" style={{ fontSize: '1.7rem', letterSpacing: '0.06em' }}>
                SACRED SHIELDS &amp; <span className="text-gold">PLANETARY TOOLS</span>
              </h2>
            </div>
            <Link to="/shop" className="btn-outline-gold">
              VIEW ALL REMEDIES <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid-4">
            {featuredProducts.slice(0, 4).map((p) => (
              <div key={p.id} className="aura-card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <Link to={`/shop/${p.slug}`}>
                  <img
                    src={p.image_url}
                    alt={p.name}
                    style={{ width: '100%', height: 190, objectFit: 'cover', borderBottom: '1px solid rgba(212,175,55,0.2)' }}
                  />
                </Link>
                <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
                      {p.category_name}
                    </div>
                    <Link to={`/shop/${p.slug}`}>
                      <h3 className="font-display" style={{ fontSize: '0.96rem', color: '#F5F0E6', lineHeight: 1.35, marginBottom: 6 }}>
                        {p.name}
                      </h3>
                    </Link>
                    <p style={{ fontSize: '0.82rem', color: '#9D988E', lineHeight: 1.45 }}>
                      {p.short_tagline}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <span className="font-display text-gold-light" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                      ₹{Number(p.effective_price || p.price).toFixed(0)}
                    </span>
                    <Link to={`/shop/${p.slug}`} className="btn-outline-gold" style={{ padding: '7px 12px', fontSize: '0.7rem' }}>
                      EXPLORE
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ECOSYSTEM HIGHLIGHTS: AI ASTROLOGER + SUBSCRIPTIONS + REFERRAL REWARDS */}
      <section style={{ padding: '18px 0 72px' }}>
        <div className="na-container">
          <div className="grid-3">
            <div className="aura-card" style={{ padding: 26 }}>
              <MessageCircle size={28} className="text-gold" style={{ marginBottom: 12 }} />
              <h3 className="font-display text-gold-light" style={{ fontSize: '1.08rem', marginBottom: 8 }}>
                AI-POWERED ASTROLOGY CHAT
              </h3>
              <p style={{ color: '#B9B2A4', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: 16 }}>
                Every registered member receives <strong>1 free AI consultation question per day</strong> based on their saved Kundli, with full chat history &amp; personalized remedy mapping.
              </p>
              <button onClick={() => navigate('/chat')} className="btn-outline-gold">
                OPEN AI ASTROLOGER <ArrowRight size={14} />
              </button>
            </div>

            <div className="aura-card" style={{ padding: 26 }}>
              <ShieldCheck size={28} className="text-gold" style={{ marginBottom: 12 }} />
              <h3 className="font-display text-gold-light" style={{ fontSize: '1.08rem', marginBottom: 8 }}>
                WEEKLY TO YEARLY BOOKING PLANS
              </h3>
              <p style={{ color: '#B9B2A4', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: 16 }}>
                Choose flexible <strong>Weekly (7d), Monthly (30d), Quarterly (3m), Half-Yearly (6m), or Yearly (12m)</strong> consultations and sacred kavach bookings.
              </p>
              <button onClick={() => navigate('/plans')} className="btn-outline-gold">
                EXPLORE PLANS <ArrowRight size={14} />
              </button>
            </div>

            <div className="aura-card" style={{ padding: 26 }}>
              <Gift size={28} className="text-gold" style={{ marginBottom: 12 }} />
              <h3 className="font-display text-gold-light" style={{ fontSize: '1.08rem', marginBottom: 8 }}>
                LIFETIME REFERRAL REWARDS
              </h3>
              <p style={{ color: '#B9B2A4', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: 16 }}>
                Invite friends with your unique code: they receive <strong>10% off</strong> their first purchase, and you earn <strong>10% + 5% lifetime rewards</strong> in your wallet.
              </p>
              <button onClick={() => navigate('/dashboard?tab=referral')} className="btn-outline-gold">
                VIEW REWARD WALLET <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
