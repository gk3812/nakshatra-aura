import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Sparkles, ArrowRight, Sun, Moon, Star, MessageCircle } from 'lucide-react';
import KundliDiamondChart from './KundliDiamondChart.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuraAnalysisView({ kundli, onReset }) {
  const navigate = useNavigate();
  const { user, refreshCart } = useAuth();

  if (!kundli) return null;

  const chartData =
    typeof kundli.chartData === 'string'
      ? JSON.parse(kundli.chartData)
      : kundli.chartData || (typeof kundli.chart_data_json === 'string' ? JSON.parse(kundli.chart_data_json) : kundli.chart_data_json);

  const planets =
    typeof kundli.planetaryPositions === 'string'
      ? JSON.parse(kundli.planetaryPositions)
      : kundli.planetaryPositions || (typeof kundli.planetary_positions_json === 'string' ? JSON.parse(kundli.planetary_positions_json) : kundli.planetary_positions_json) || [];

  const dailyPrediction =
    typeof kundli.dailyPrediction === 'string'
      ? JSON.parse(kundli.dailyPrediction)
      : kundli.dailyPrediction || (typeof kundli.daily_prediction_json === 'string' ? JSON.parse(kundli.daily_prediction_json) : kundli.daily_prediction_json) || {};

  const recProduct = kundli.recommendedProduct || (kundli.rec_product_name
    ? {
        id: kundli.recommended_product_id,
        name: kundli.rec_product_name,
        slug: kundli.rec_product_slug,
        short_tagline: kundli.rec_product_tagline,
        price: Number(kundli.rec_product_price || 349),
        image_url: kundli.rec_product_image || '/images/drishti-kavach.svg'
      }
    : {
        id: 1,
        name: 'DRISHTI KAVACH: 7-Day Personal Aura & Nazar Shield',
        slug: 'drishti-kavach-7-day-shield',
        short_tagline: 'Vedic-shield, raw loban, black mustard seed & bhimseni kapur, designed for individual aura-cleansing',
        price: 349,
        image_url: '/images/drishti-kavach.svg'
      });

  const vulnLabel = kundli.vulnerabilityLabel || kundli.vulnerability_label || '26% VULNERABLE';
  const subtitle = kundli.auraStatusSubtitle || kundli.aura_status_subtitle || 'Exposed & Sensitive to Envy';
  const scorePercent = Number(kundli.auraShieldScore ?? kundli.aura_shield_score ?? 26);

  const handleBuyShield = async () => {
    try {
      await apiRequest('/shop/track-recommendation', {
        method: 'POST',
        body: {
          productId: recProduct.id,
          kundliId: kundli.id || null,
          source: 'kundli',
          action: 'added_to_cart'
        }
      }).catch(() => {});

      if (!user) {
        navigate(`/auth?redirect=/shop/${recProduct.slug}`);
        return;
      }
      await apiRequest('/shop/cart', {
        method: 'POST',
        body: {
          productId: recProduct.id,
          quantity: 1,
          bookingDuration: recProduct.slug?.includes('drishti-kavach') ? 'weekly' : 'one_time'
        }
      });
      await refreshCart();
      navigate('/cart');
    } catch {
      navigate(`/shop/${recProduct.slug}`);
    }
  };

  return (
    <section style={{ padding: '42px 0 64px', position: 'relative', zIndex: 2 }}>
      <div className="na-container">
        {/* Top strip matching Image 1 header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 28,
            paddingBottom: 16,
            borderBottom: '1px solid rgba(212,175,55,0.22)'
          }}
        >
          <div>
            <span className="gold-pill">
              <Sparkles size={13} /> VEDIC LAHIRI KUNDLI • {kundli.subjectName || kundli.subject_name}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => navigate('/chat')} className="btn-outline-gold">
              <MessageCircle size={14} /> ASK AI ASTROLOGER
            </button>
            {onReset && (
              <button onClick={onReset} className="btn-ghost">
                NEW KUNDLI CHECK
              </button>
            )}
          </div>
        </div>

        {/* Exact Image 1 Two-Column Layout */}
        <div className="grid-2" style={{ alignItems: 'center', gap: 42 }}>
          {/* LEFT: Aura Shield Meter + Diamond Kundli Chart */}
          <div className="aura-card" style={{ padding: '30px 28px', position: 'relative' }}>
            {/* Aura Shield Status Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 28 }}>
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  border: '2px solid rgba(212,175,55,0.55)',
                  background: 'radial-gradient(circle, rgba(212,175,55,0.2) 0%, rgba(16,18,24,0.95) 72%)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  boxShadow: '0 0 22px rgba(212,175,55,0.28)'
                }}
              >
                <Shield size={28} className="text-gold-light" />
              </div>

              <div style={{ flex: 1 }}>
                <div className="font-display" style={{ fontSize: '1.08rem', letterSpacing: '0.07em', color: '#F3DE9F', marginBottom: 7 }}>
                  AURA SHIELD: <span style={{ color: '#F5F0E6' }}>{vulnLabel}</span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: 8,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(212,175,55,0.35)',
                    overflow: 'hidden',
                    marginBottom: 6
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(18, Math.min(92, scorePercent))}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #b58c3e, #f3de9f)',
                      borderRadius: 999
                    }}
                  />
                </div>
                <div style={{ fontSize: '0.82rem', color: '#B9B2A4' }}>{subtitle}</div>
              </div>
            </div>

            {/* Glowing North-Indian Diamond Chart */}
            <KundliDiamondChart chartData={chartData} showCallouts={true} />

            {/* Quick Astrological Pill Summary */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                marginTop: 24,
                paddingTop: 18,
                borderTop: '1px solid rgba(255,255,255,0.08)'
              }}
            >
              <div>
                <div style={{ fontSize: '0.68rem', color: '#8f8470', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Ascendant (Lagna)
                </div>
                <div style={{ fontSize: '0.86rem', color: '#F3DE9F', fontWeight: 600 }}>
                  {kundli.ascendantSign || kundli.ascendant_sign}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#8f8470', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Moon Rashi
                </div>
                <div style={{ fontSize: '0.86rem', color: '#F5F0E6', fontWeight: 600 }}>
                  {kundli.moonSign || kundli.moon_sign}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#8f8470', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Nakshatra
                </div>
                <div style={{ fontSize: '0.86rem', color: '#F5F0E6', fontWeight: 600 }}>
                  {kundli.nakshatra} (P{kundli.nakshatraPada || kundli.nakshatra_pada || 1})
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: YOUR KUNDLI & AURA ANALYSIS + Remedy Card */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div>
              <h2
                className="font-display"
                style={{
                  fontSize: 'clamp(1.75rem, 3vw, 2.35rem)',
                  letterSpacing: '0.08em',
                  color: '#F5F0E6',
                  marginBottom: 10
                }}
              >
                YOUR KUNDLI &amp; AURA ANALYSIS
              </h2>
              <p style={{ color: '#C8C1B3', fontSize: '1.02rem', lineHeight: 1.55 }}>
                {kundli.diagnosisSummary || kundli.diagnosis_summary}
              </p>
            </div>

            {/* Personal Diagnosis & Remedy Card matching Image 1 */}
            <div className="aura-card" style={{ padding: '22px 24px' }}>
              <div
                className="font-display text-gold-light"
                style={{ fontSize: '0.96rem', letterSpacing: '0.1em', marginBottom: 10 }}
              >
                PERSONAL DIAGNOSIS &amp; REMEDY
              </div>
              <p style={{ color: '#E3DDD2', fontSize: '0.98rem', lineHeight: 1.65 }}>
                {kundli.personalDiagnosis || kundli.personal_diagnosis}
              </p>
            </div>

            {/* Recommended Product Card matching Image 1 */}
            <div className="aura-card-glow" style={{ padding: '22px 24px' }}>
              <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginBottom: 18, flexWrap: 'wrap' }}>
                <img
                  src={recProduct.image_url || '/images/drishti-kavach.svg'}
                  alt={recProduct.name}
                  style={{
                    width: 140,
                    height: 102,
                    objectFit: 'cover',
                    borderRadius: 8,
                    border: '1px solid rgba(212,175,55,0.35)',
                    flexShrink: 0
                  }}
                />
                <div style={{ flex: 1, minWidth: 200 }}>
                  <h3 className="font-display text-gold-light" style={{ fontSize: '1.08rem', lineHeight: 1.35, marginBottom: 7 }}>
                    {recProduct.name}
                  </h3>
                  <p style={{ fontSize: '0.88rem', color: '#B9B2A4', lineHeight: 1.5 }}>
                    {recProduct.short_tagline}
                  </p>
                </div>
              </div>

              <button onClick={handleBuyShield} className="btn-gold" style={{ width: '100%', padding: '15px 20px', fontSize: '0.9rem' }}>
                LOCK YOUR WEEKLY SHIELD • BUY NOW ₹{Number(recProduct.price).toFixed(0)} <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Below-the-fold Vedic Insights: Planetary Positions + Daily Horoscope */}
        <div className="grid-2" style={{ marginTop: 44, alignItems: 'start' }}>
          {/* Planetary Positions Table */}
          <div className="aura-card" style={{ padding: 24 }}>
            <h3 className="font-display text-gold-light" style={{ fontSize: '1.05rem', letterSpacing: '0.09em', marginBottom: 14 }}>
              GRAHA STHITI — PLANETARY POSITIONS
            </h3>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Sign (Rashi)</th>
                    <th>Deg</th>
                    <th>House</th>
                    <th>Nakshatra</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {planets.map((p) => (
                    <tr key={p.planet}>
                      <td style={{ fontWeight: 600, color: '#F3DE9F' }}>{p.planet}</td>
                      <td>{p.sign}</td>
                      <td>{p.degree}</td>
                      <td>H{p.house}</td>
                      <td>{p.nakshatra}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            p.status === 'Weakened' || p.status === 'Occluded' || p.status === 'Afflicted'
                              ? 'status-cancelled'
                              : 'status-active'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daily Astrology Prediction */}
          <div className="aura-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 className="font-display text-gold-light" style={{ fontSize: '1.05rem', letterSpacing: '0.09em' }}>
                DAILY ASTROLOGY &amp; HOROSCOPE PREDICTION
              </h3>
              <span className="gold-pill">
                <Sun size={12} /> {dailyPrediction.date || 'Today'}
              </span>
            </div>

            <p style={{ color: '#E3DDD2', lineHeight: 1.65, fontSize: '0.94rem' }}>
              {dailyPrediction.overall}
            </p>

            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 14px', borderRadius: 8, border: '1px solid rgba(212,175,55,0.16)' }}>
                <div style={{ fontSize: '0.72rem', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>
                  Career &amp; Business Guidance
                </div>
                <div style={{ fontSize: '0.88rem', color: '#C8C1B3' }}>{dailyPrediction.career}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 14px', borderRadius: 8, border: '1px solid rgba(212,175,55,0.16)' }}>
                <div style={{ fontSize: '0.72rem', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>
                  Marriage &amp; Relationship Guidance
                </div>
                <div style={{ fontSize: '0.88rem', color: '#C8C1B3' }}>{dailyPrediction.love}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 14px', borderRadius: 8, border: '1px solid rgba(212,175,55,0.16)' }}>
                <div style={{ fontSize: '0.72rem', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>
                  Financial Astrology Guidance
                </div>
                <div style={{ fontSize: '0.88rem', color: '#C8C1B3' }}>{dailyPrediction.finance}</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 16, fontSize: '0.85rem', color: '#B9B2A4' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Star size={14} className="text-gold" /> Lucky Color: <strong style={{ color: '#F3DE9F' }}>{dailyPrediction.luckyColor}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Moon size={14} className="text-gold" /> Lucky Number: <strong style={{ color: '#F3DE9F' }}>{dailyPrediction.luckyNumber}</strong>
              </span>
            </div>

            <button onClick={() => navigate('/chat')} className="btn-outline-gold" style={{ width: '100%' }}>
              ASK AI ASTROLOGER FOLLOW-UP QUESTIONS <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
