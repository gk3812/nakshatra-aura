import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Crown, Calendar, Sparkles, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import RazorpayModal from '../components/RazorpayModal.jsx';

export default function PlansPage() {
  const navigate = useNavigate();
  const { user, profileData, refreshMe } = useAuth();

  const [plans, setPlans] = useState([]);
  const [bookableProducts, setBookableProducts] = useState([]);
  const [bookingModal, setBookingModal] = useState(null);
  const [selectedDuration, setSelectedDuration] = useState('weekly');
  const [bookingType, setBookingType] = useState('one_time');
  const [paymentModalData, setPaymentModalData] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    apiRequest('/subscriptions/plans').then((d) => setPlans(d.plans || [])).catch(() => {});
    apiRequest('/shop/products?bookable=true').then((d) => setBookableProducts(d.products || [])).catch(() => {});
  }, []);

  const activePlanId = profileData?.subscription?.plan_id;

  const handleSelectPlan = async (plan) => {
    if (!user) {
      navigate('/auth?redirect=/plans');
      return;
    }
    const res = await apiRequest('/subscriptions/purchase', {
      method: 'POST',
      body: { planId: plan.id, autoRenew: true }
    });
    if (res.freeActivated) {
      setSuccessMsg('Free Daily Plan is active on your account.');
      await refreshMe();
    } else {
      setPaymentModalData(res);
    }
  };

  const handleConfirmBooking = async () => {
    if (!user) {
      navigate('/auth?redirect=/plans');
      return;
    }
    const res = await apiRequest('/subscriptions/bookings/create', {
      method: 'POST',
      body: {
        productId: bookingModal.id,
        planDuration: selectedDuration,
        bookingType
      }
    });
    setBookingModal(null);
    setPaymentModalData(res);
  };

  return (
    <div className="na-container" style={{ padding: '40px 24px 72px', position: 'relative', zIndex: 2 }}>
      {successMsg && (
        <div
          className="aura-card-glow"
          style={{
            padding: '14px 18px',
            marginBottom: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: '#7ee0ae'
          }}
        >
          <CheckCircle2 size={18} /> {successMsg}
        </div>
      )}

      {/* Paid Subscription Plans */}
      <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto 38px' }}>
        <div className="gold-pill" style={{ marginBottom: 10 }}>
          <Crown size={12} /> ASTROLOGY CONSULTATION SUBSCRIPTIONS
        </div>
        <h1 className="font-display" style={{ fontSize: '2.1rem', letterSpacing: '0.07em', marginBottom: 10 }}>
          CHOOSE YOUR <span className="text-gold">CELESTIAL PLAN</span>
        </h1>
        <p style={{ color: '#B9B2A4', fontSize: '0.96rem', lineHeight: 1.6 }}>
          Start with 1 free AI consultation every day, or unlock expanded daily guidance with Monthly, Quarterly, Half-Yearly, and Yearly subscriptions.
        </p>
      </div>

      <div className="grid-3" style={{ gap: 22, marginBottom: 62 }}>
        {plans.map((plan) => {
          const benefits = Array.isArray(plan.benefits_json)
            ? plan.benefits_json
            : JSON.parse(plan.benefits_json || '[]');
          const isCurrent = activePlanId === plan.id;
          const isHighlight = plan.plan_type === 'quarterly' || plan.plan_type === 'yearly';

          return (
            <div
              key={plan.id}
              className={isHighlight ? 'aura-card-glow' : 'aura-card'}
              style={{ padding: 26, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="gold-pill" style={{ textTransform: 'uppercase' }}>
                    {plan.plan_type.replace('_', '-')}
                  </span>
                  {isCurrent && <span className="status-badge status-active">ACTIVE</span>}
                </div>

                <h2 className="font-display text-gold-light" style={{ fontSize: '1.3rem', marginBottom: 6 }}>
                  {plan.name}
                </h2>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 16 }}>
                  <span className="font-display" style={{ fontSize: '2rem', fontWeight: 700, color: '#F5F0E6' }}>
                    ₹{Number(plan.price).toFixed(0)}
                  </span>
                  <span style={{ fontSize: '0.82rem', color: '#9D988E' }}>
                    / {plan.plan_type === 'free' ? 'forever (1 Q/day)' : `${plan.duration_days} days`}
                  </span>
                </div>

                <ul style={{ listStyle: 'none', display: 'grid', gap: 10 }}>
                  {benefits.map((b) => (
                    <li key={b} style={{ display: 'flex', gap: 8, fontSize: '0.86rem', color: '#D5CEC0', alignItems: 'flex-start' }}>
                      <Check size={15} className="text-gold" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => handleSelectPlan(plan)}
                className={isHighlight ? 'btn-gold' : 'btn-outline-gold'}
                style={{ width: '100%' }}
              >
                {isCurrent ? 'RENEW / ACTIVE PLAN' : Number(plan.price) === 0 ? 'ACTIVATE FREE PLAN' : 'SUBSCRIBE NOW'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Weekly, Monthly, Quarterly & Yearly Service/Remedy Booking System */}
      <div style={{ marginBottom: 26 }}>
        <div className="gold-pill" style={{ marginBottom: 8 }}>
          <Calendar size={12} /> DURATION-BASED RITUAL &amp; REMEDY BOOKINGS
        </div>
        <h2 className="font-display" style={{ fontSize: '1.75rem', letterSpacing: '0.06em' }}>
          WEEKLY, MONTHLY, QUARTERLY &amp; <span className="text-gold">YEARLY BOOKINGS</span>
        </h2>
        <p style={{ color: '#9D988E', fontSize: '0.92rem', marginTop: 6 }}>
          Book recurring or one-time aura protection kits and personalized Vedic Sankalpa pujas for 7 Days, 30 Days, 3 Months, or 12 Months.
        </p>
      </div>

      <div className="grid-2" style={{ gap: 22 }}>
        {bookableProducts.map((p) => {
          const durations = p.booking_durations_json
            ? typeof p.booking_durations_json === 'string'
              ? JSON.parse(p.booking_durations_json)
              : p.booking_durations_json
            : {};
          return (
            <div key={p.id} className="aura-card" style={{ padding: 22, display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
              <img
                src={p.image_url}
                alt={p.name}
                style={{ width: 130, height: 110, objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(212,175,55,0.3)' }}
              />
              <div style={{ flex: 1, minWidth: 220 }}>
                <h3 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 6 }}>{p.name}</h3>
                <p style={{ fontSize: '0.84rem', color: '#B9B2A4', marginBottom: 12 }}>{p.short_tagline}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  {Object.entries(durations).map(([k, v]) => (
                    <span key={k} className="gold-pill" style={{ textTransform: 'capitalize' }}>
                      {k}: ₹{v.price}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => {
                    setBookingModal(p);
                    setSelectedDuration('weekly');
                  }}
                  className="btn-gold"
                  style={{ padding: '9px 16px', fontSize: '0.76rem' }}
                >
                  <Sparkles size={14} /> BOOK DURATION PLAN
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Booking Duration Picker Modal */}
      {bookingModal && (
        <div className="na-modal-backdrop">
          <div className="aura-card-glow" style={{ maxWidth: 460, width: '100%', padding: 26 }}>
            <h3 className="font-display text-gold-light" style={{ fontSize: '1.15rem', marginBottom: 8 }}>
              BOOK: {bookingModal.name}
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#9D988E', marginBottom: 16 }}>
              Choose your protection duration and booking mode:
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
              {Object.entries(
                typeof bookingModal.booking_durations_json === 'string'
                  ? JSON.parse(bookingModal.booking_durations_json)
                  : bookingModal.booking_durations_json || {}
              ).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSelectedDuration(k)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    textAlign: 'left',
                    background: selectedDuration === k ? 'rgba(212,175,55,0.16)' : 'rgba(255,255,255,0.03)',
                    border: selectedDuration === k ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.08)',
                    color: '#F5F0E6'
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, textTransform: 'capitalize' }}>
                    {k} ({v.days}d)
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#D4AF37' }}>₹{v.price}</div>
                </button>
              ))}
            </div>

            <div style={{ marginBottom: 18 }}>
              <label className="aura-label">Booking Mode</label>
              <select
                className="aura-input"
                value={bookingType}
                onChange={(e) => setBookingType(e.target.value)}
              >
                <option value="one_time">One-Time Duration Booking</option>
                <option value="recurring">Recurring Auto-Renewal Booking</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setBookingModal(null)} className="btn-ghost" style={{ flex: 1 }}>
                CANCEL
              </button>
              <button onClick={handleConfirmBooking} className="btn-gold" style={{ flex: 1 }}>
                PROCEED TO PAY
              </button>
            </div>
          </div>
        </div>
      )}

      {paymentModalData && (
        <RazorpayModal
          paymentInfo={paymentModalData}
          onClose={() => setPaymentModalData(null)}
          onSuccess={async (res) => {
            setPaymentModalData(null);
            setSuccessMsg(`Payment successful (${res.gatewayPaymentId})! Your plan/booking is now active.`);
            await refreshMe();
          }}
        />
      )}
    </div>
  );
}
