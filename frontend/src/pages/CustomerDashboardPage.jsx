import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  User,
  Sparkles,
  MessageSquare,
  Crown,
  Package,
  Calendar,
  Gift,
  CreditCard,
  Bell,
  Copy,
  Share2,
  CheckCircle2
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuraAnalysisView from '../components/AuraAnalysisView.jsx';

export default function CustomerDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, profileData, refreshMe } = useAuth();

  const activeTab = searchParams.get('tab') || 'overview';
  const [kundlis, setKundlis] = useState([]);
  const [selectedKundli, setSelectedKundli] = useState(null);
  const [chatSessions, setChatSessions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [subsData, setSubsData] = useState({ active: null, history: [], bookings: [] });
  const [walletData, setWalletData] = useState(null);
  const [profileForm, setProfileForm] = useState({ fullName: '', mobile: '', dob: '', tob: '', pob: '' });
  const [saveMsg, setSaveMsg] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiRequest('/kundli/my'),
      apiRequest('/chat/sessions'),
      apiRequest('/checkout/orders'),
      apiRequest('/subscriptions/my'),
      apiRequest('/referrals/wallet')
    ])
      .then(([k, c, o, s, w]) => {
        setKundlis(k.reports || []);
        setChatSessions(c.sessions || []);
        setOrders(o.orders || []);
        setSubsData(s);
        setWalletData(w);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (profileData) {
      const bp = profileData.birthProfiles?.[0] || {};
      setProfileForm({
        fullName: profileData.user?.full_name || '',
        mobile: profileData.user?.mobile || '',
        dob: bp.dob ? String(bp.dob).slice(0, 10) : '',
        tob: bp.tob || '',
        pob: bp.pob || ''
      });
    }
  }, [profileData]);

  if (!user) {
    return (
      <div className="na-container" style={{ padding: '72px 24px', textAlign: 'center', position: 'relative', zIndex: 2 }}>
        <div className="aura-card" style={{ maxWidth: 460, margin: '0 auto', padding: 34 }}>
          <h2 className="font-display text-gold-light" style={{ marginBottom: 12 }}>CUSTOMER DASHBOARD</h2>
          <p style={{ color: '#B9B2A4', marginBottom: 20 }}>Please sign in to access your Kundli, orders, subscriptions, and referral wallet.</p>
          <Link to="/auth" className="btn-gold">SIGN IN / REGISTER</Link>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaveMsg('');
    await apiRequest('/auth/profile', { method: 'PUT', body: profileForm });
    await refreshMe();
    setSaveMsg('Profile & Birth Details updated securely.');
  };

  const handleCancelOrder = async (orderId) => {
    await apiRequest(`/checkout/orders/${orderId}/cancel`, { method: 'POST' });
    const o = await apiRequest('/checkout/orders');
    setOrders(o.orders || []);
  };

  const handleCopyLink = () => {
    if (!walletData?.referralLink) return;
    navigator.clipboard.writeText(walletData.referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsappShareUrl = walletData
    ? `https://wa.me/?text=${encodeURIComponent(
        `Reveal your Vedic Kundli & Shield your Aura with Nakshatra Aura! Use my referral code ${walletData.referralCode} for 10% off your first order: ${walletData.referralLink}`
      )}`
    : '#';

  const tabs = [
    { id: 'overview', label: 'Profile & Birth Details', icon: User },
    { id: 'kundli', label: 'Saved Kundlis', icon: Sparkles },
    { id: 'chats', label: 'Chat History', icon: MessageSquare },
    { id: 'subscriptions', label: 'Subscriptions & Bookings', icon: Crown },
    { id: 'orders', label: 'Product Orders', icon: Package },
    { id: 'referral', label: 'Referral Wallet', icon: Gift },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'notifications', label: 'Alerts', icon: Bell }
  ];

  return (
    <div className="na-container" style={{ padding: '32px 24px 72px', position: 'relative', zIndex: 2 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 24 }}>
        <div>
          <span className="gold-pill" style={{ marginBottom: 6 }}>PERSONAL SANCTUARY</span>
          <h1 className="font-display" style={{ fontSize: '1.85rem' }}>
            WELCOME, <span className="text-gold">{user.full_name.toUpperCase()}</span>
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/chat" className="btn-gold" style={{ padding: '9px 16px', fontSize: '0.74rem' }}>
            ASK AI ASTROLOGER
          </Link>
          <Link to="/" className="btn-outline-gold" style={{ padding: '9px 16px', fontSize: '0.74rem' }}>
            NEW KUNDLI CHECK
          </Link>
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 26 }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSearchParams({ tab: t.id })}
              className={active ? 'btn-gold' : 'btn-outline-gold'}
              style={{ padding: '8px 14px', fontSize: '0.73rem' }}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Profile & Birth Details */}
      {activeTab === 'overview' && (
        <div className="grid-2" style={{ gap: 24, alignItems: 'start' }}>
          <form onSubmit={handleSaveProfile} className="aura-card" style={{ padding: 24, display: 'grid', gap: 14 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem' }}>
              PERSONAL PROFILE &amp; BIRTH DETAILS
            </h2>
            <div>
              <label className="aura-label">Full Name</label>
              <input
                className="aura-input"
                value={profileForm.fullName}
                onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
              />
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div>
                <label className="aura-label">Email ({user.email_verified ? 'Verified' : 'Unverified'})</label>
                <input className="aura-input" value={user.email} disabled />
              </div>
              <div>
                <label className="aura-label">Mobile ({user.mobile_verified ? 'Verified' : 'Unverified'})</label>
                <input
                  className="aura-input"
                  value={profileForm.mobile}
                  onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })}
                />
              </div>
            </div>
            <div className="grid-3" style={{ gap: 10 }}>
              <div>
                <label className="aura-label">Date of Birth</label>
                <input
                  type="date"
                  className="aura-input"
                  value={profileForm.dob}
                  onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                />
              </div>
              <div>
                <label className="aura-label">Time of Birth</label>
                <input
                  type="time"
                  className="aura-input"
                  value={profileForm.tob}
                  onChange={(e) => setProfileForm({ ...profileForm, tob: e.target.value })}
                />
              </div>
              <div>
                <label className="aura-label">Place of Birth</label>
                <input
                  className="aura-input"
                  value={profileForm.pob}
                  onChange={(e) => setProfileForm({ ...profileForm, pob: e.target.value })}
                />
              </div>
            </div>

            {saveMsg && (
              <div style={{ color: '#7ee0ae', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={15} /> {saveMsg}
              </div>
            )}
            <button type="submit" className="btn-gold">SAVE PROFILE &amp; BIRTH DETAILS</button>
          </form>

          {/* Quick Account Summary Cards */}
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="aura-card-glow" style={{ padding: 22 }}>
              <div style={{ fontSize: '0.74rem', color: '#D4AF37', letterSpacing: '0.09em' }}>ACTIVE SUBSCRIPTION</div>
              <div className="font-display text-gold-light" style={{ fontSize: '1.35rem', margin: '4px 0' }}>
                {subsData.active?.plan_name || 'Free Plan'}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#B9B2A4', marginBottom: 12 }}>
                Daily Questions: {subsData.active?.questions_used_today || 0} / {subsData.active?.daily_question_limit || 1} used today
              </div>
              <Link to="/plans" className="btn-outline-gold" style={{ padding: '8px 14px', fontSize: '0.72rem' }}>
                UPGRADE OR RENEW PLAN
              </Link>
            </div>

            <div className="aura-card" style={{ padding: 22 }}>
              <div style={{ fontSize: '0.74rem', color: '#D4AF37', letterSpacing: '0.09em' }}>REFERRAL REWARD WALLET</div>
              <div className="font-display text-gold-light" style={{ fontSize: '1.6rem', margin: '4px 0' }}>
                ₹{Number(walletData?.wallet?.available_balance || 0).toFixed(2)}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#B9B2A4', marginBottom: 12 }}>
                Your Referral Code: <strong className="text-gold-light">{user.referral_code}</strong>
              </div>
              <button onClick={() => setSearchParams({ tab: 'referral' })} className="btn-outline-gold" style={{ padding: '8px 14px', fontSize: '0.72rem' }}>
                OPEN WALLET &amp; INVITE FRIENDS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Saved Kundli Reports */}
      {activeTab === 'kundli' && (
        <div>
          {selectedKundli ? (
            <div>
              <button onClick={() => setSelectedKundli(null)} className="btn-outline-gold" style={{ marginBottom: 16 }}>
                ← BACK TO SAVED KUNDLIS
              </button>
              <AuraAnalysisView kundli={selectedKundli} />
            </div>
          ) : (
            <div className="grid-3">
              {kundlis.length === 0 ? (
                <div className="aura-card" style={{ padding: 30, gridColumn: '1 / -1', textAlign: 'center' }}>
                  <p style={{ color: '#B9B2A4', marginBottom: 14 }}>No Kundli reports generated yet.</p>
                  <Link to="/" className="btn-gold">GENERATE YOUR KUNDLI SHIELD</Link>
                </div>
              ) : (
                kundlis.map((k) => (
                  <div key={k.id} className="aura-card" style={{ padding: 20, display: 'grid', gap: 10 }}>
                    <div className="gold-pill" style={{ width: 'fit-content' }}>{k.vulnerability_label}</div>
                    <h3 className="font-display text-gold-light">{k.subject_name}</h3>
                    <div style={{ fontSize: '0.82rem', color: '#B9B2A4' }}>
                      {String(k.dob).slice(0, 10)} • {k.tob} • {k.pob}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#D5CEC0' }}>
                      Lagna: {k.ascendant_sign} | Moon: {k.moon_sign} | {k.nakshatra}
                    </div>
                    <button onClick={() => setSelectedKundli(k)} className="btn-outline-gold">
                      VIEW FULL CHART &amp; REMEDY
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Chat History */}
      {activeTab === 'chats' && (
        <div className="aura-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem' }}>
              ASTROLOGY CONSULTATION &amp; CHAT HISTORY
            </h2>
            <Link to="/chat" className="btn-gold" style={{ padding: '8px 14px', fontSize: '0.74rem' }}>
              OPEN CHATBOT
            </Link>
          </div>
          {chatSessions.length === 0 ? (
            <p style={{ color: '#9D988E' }}>No AI consultation conversations yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {chatSessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => navigate('/chat')}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 8,
                    border: '1px solid rgba(212,175,55,0.22)',
                    background: 'rgba(255,255,255,0.02)',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: '#F3DE9F' }}>{s.title}</div>
                    <div style={{ fontSize: '0.8rem', color: '#9D988E', marginTop: 3 }}>{s.last_message?.slice(0, 110)}...</div>
                  </div>
                  <span className="gold-pill">{s.topic}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Subscriptions & Bookings */}
      {activeTab === 'subscriptions' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="aura-card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem' }}>SUBSCRIPTION HISTORY</h2>
              <Link to="/plans" className="btn-gold" style={{ padding: '8px 14px', fontSize: '0.72rem' }}>UPGRADE / RENEW</Link>
            </div>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Started</th>
                    <th>Expires</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {(subsData.history || []).map((s) => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 600 }}>{s.plan_name}</td>
                      <td style={{ textTransform: 'capitalize' }}>{s.plan_type.replace('_', ' ')}</td>
                      <td><span className={`status-badge status-${s.status}`}>{s.status}</span></td>
                      <td>{new Date(s.starts_at).toLocaleDateString()}</td>
                      <td>{s.expires_at ? new Date(s.expires_at).toLocaleDateString() : '—'}</td>
                      <td>₹{Number(s.price).toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem', marginBottom: 16 }}>
              DURATION BOOKINGS (WEEKLY / MONTHLY / QUARTERLY / YEARLY)
            </h2>
            {(subsData.bookings || []).length === 0 ? (
              <p style={{ color: '#9D988E' }}>No duration bookings yet.</p>
            ) : (
              <div className="na-table-wrap">
                <table className="na-table">
                  <thead>
                    <tr>
                      <th>Booking #</th>
                      <th>Product / Ritual</th>
                      <th>Duration</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Expires</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subsData.bookings.map((b) => (
                      <tr key={b.id}>
                        <td style={{ fontWeight: 600, color: '#F3DE9F' }}>{b.booking_number}</td>
                        <td>{b.product_name}</td>
                        <td style={{ textTransform: 'capitalize' }}>{b.plan_duration} ({b.duration_days}d)</td>
                        <td style={{ textTransform: 'capitalize' }}>{b.booking_type.replace('_', ' ')}</td>
                        <td><span className={`status-badge status-${b.status}`}>{b.status}</span></td>
                        <td>{new Date(b.expires_at).toLocaleDateString()}</td>
                        <td>₹{Number(b.amount).toFixed(0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Product Orders */}
      {activeTab === 'orders' && (
        <div className="aura-card" style={{ padding: 24 }}>
          <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem', marginBottom: 16 }}>
            PRODUCT ORDERS &amp; TRACKING
          </h2>
          {orders.length === 0 ? (
            <p style={{ color: '#9D988E' }}>You haven't placed any orders yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 16 }}>
              {orders.map((o) => (
                <div key={o.id} style={{ padding: 18, borderRadius: 10, border: '1px solid rgba(212,175,55,0.22)', background: 'rgba(255,255,255,0.02)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                    <div>
                      <strong className="text-gold-light">{o.order_number}</strong>
                      <span style={{ marginLeft: 12, fontSize: '0.8rem', color: '#9D988E' }}>
                        {new Date(o.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className={`status-badge status-${o.order_status}`}>{o.order_status}</span>
                      {o.tracking_number && <span className="gold-pill">Track: {o.tracking_number}</span>}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.86rem', color: '#D5CEC0', marginBottom: 10 }}>
                    {(o.items || []).map((i) => `${i.product_name} × ${i.quantity}`).join(' • ')}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-display text-gold-light" style={{ fontWeight: 700 }}>
                      Total Paid: ₹{Number(o.total_amount).toFixed(2)}
                    </span>
                    {['pending', 'confirmed'].includes(o.order_status) && (
                      <button onClick={() => handleCancelOrder(o.id)} className="btn-ghost" style={{ color: '#f39588', fontSize: '0.75rem' }}>
                        CANCEL ORDER
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Referral Wallet & Rewards */}
      {activeTab === 'referral' && walletData && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="grid-3">
            <div className="aura-card-glow" style={{ padding: 22 }}>
              <div className="aura-label">Available Wallet Balance</div>
              <div className="font-display text-gold-light" style={{ fontSize: '2rem', fontWeight: 700 }}>
                ₹{Number(walletData.wallet.available_balance).toFixed(2)}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#9D988E' }}>
                Min redemption: ₹{walletData.config.min_wallet_redemption_amount}
              </div>
            </div>
            <div className="aura-card" style={{ padding: 22 }}>
              <div className="aura-label">Total Earned Rewards</div>
              <div className="font-display" style={{ fontSize: '2rem', fontWeight: 700, color: '#7ee0ae' }}>
                ₹{Number(walletData.wallet.total_earned).toFixed(2)}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#9D988E' }}>
                {walletData.config.first_purchase_referrer_reward_percent}% 1st purchase • {walletData.config.subsequent_purchase_referrer_reward_percent}% lifetime
              </div>
            </div>
            <div className="aura-card" style={{ padding: 22 }}>
              <div className="aura-label">Total Redeemed</div>
              <div className="font-display" style={{ fontSize: '2rem', fontWeight: 700, color: '#F5F0E6' }}>
                ₹{Number(walletData.wallet.total_redeemed).toFixed(2)}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#9D988E' }}>
                Reward expiry: {walletData.config.reward_expiry_months} months
              </div>
            </div>
          </div>

          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 10 }}>
              SHARE YOUR REFERRAL CODE &amp; EARN LIFETIME REWARDS
            </h2>
            <p style={{ color: '#B9B2A4', fontSize: '0.88rem', marginBottom: 14 }}>
              Your friends receive <strong>{walletData.config.first_purchase_referred_discount_percent}% off</strong> their first purchase, and you earn <strong>{walletData.config.first_purchase_referrer_reward_percent}%</strong> on their first order + <strong>{walletData.config.subsequent_purchase_referrer_reward_percent}%</strong> on all future orders (capped at ₹{walletData.config.max_reward_cap_per_transaction}/tx).
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div className="gold-pill" style={{ fontSize: '0.95rem', padding: '10px 16px' }}>
                CODE: <strong>{walletData.referralCode}</strong>
              </div>
              <input className="aura-input" style={{ flex: 1, minWidth: 240 }} value={walletData.referralLink} readOnly />
              <button onClick={handleCopyLink} className="btn-outline-gold">
                <Copy size={14} /> {copied ? 'COPIED!' : 'COPY LINK'}
              </button>
              <a href={whatsappShareUrl} target="_blank" rel="noreferrer" className="btn-gold">
                <Share2 size={14} /> SHARE ON WHATSAPP
              </a>
            </div>
          </div>

          <div className="grid-2">
            <div className="aura-card" style={{ padding: 22 }}>
              <h3 className="font-display text-gold-light" style={{ fontSize: '1rem', marginBottom: 12 }}>
                REFERRED CUSTOMERS ({walletData.referredCustomers.length})
              </h3>
              {walletData.referredCustomers.length === 0 ? (
                <p style={{ color: '#9D988E', fontSize: '0.86rem' }}>No friends have signed up with your link yet.</p>
              ) : (
                <div className="na-table-wrap">
                  <table className="na-table">
                    <thead>
                      <tr><th>Name</th><th>Joined</th><th>Orders</th></tr>
                    </thead>
                    <tbody>
                      {walletData.referredCustomers.map((rc) => (
                        <tr key={rc.id}>
                          <td>{rc.full_name}</td>
                          <td>{new Date(rc.created_at).toLocaleDateString()}</td>
                          <td>{rc.completed_orders}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="aura-card" style={{ padding: 22 }}>
              <h3 className="font-display text-gold-light" style={{ fontSize: '1rem', marginBottom: 12 }}>
                REWARD TRANSACTIONS
              </h3>
              {walletData.transactions.length === 0 ? (
                <p style={{ color: '#9D988E', fontSize: '0.86rem' }}>No reward transactions yet.</p>
              ) : (
                <div className="na-table-wrap">
                  <table className="na-table">
                    <thead>
                      <tr><th>Type</th><th>Amount</th><th>Status</th><th>Notes</th></tr>
                    </thead>
                    <tbody>
                      {walletData.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td style={{ textTransform: 'capitalize' }}>{tx.type}</td>
                          <td style={{ fontWeight: 600, color: tx.type === 'redeemed' ? '#f39588' : '#7ee0ae' }}>
                            {tx.type === 'redeemed' ? '-' : '+'}₹{Number(tx.reward_amount).toFixed(2)}
                          </td>
                          <td><span className={`status-badge status-${tx.status}`}>{tx.status}</span></td>
                          <td style={{ fontSize: '0.8rem', color: '#B9B2A4' }}>{tx.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Payment History */}
      {activeTab === 'payments' && (
        <div className="aura-card" style={{ padding: 24 }}>
          <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem', marginBottom: 16 }}>
            PAYMENT HISTORY
          </h2>
          <div className="na-table-wrap">
            <table className="na-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Method</th>
                  <th>Gateway Payment ID</th>
                  <th>Status</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(profileData?.payments || []).map((p) => (
                  <tr key={p.id}>
                    <td>{new Date(p.created_at).toLocaleString()}</td>
                    <td style={{ textTransform: 'capitalize' }}>{p.reference_type}</td>
                    <td style={{ textTransform: 'uppercase' }}>{p.payment_method}</td>
                    <td style={{ fontSize: '0.8rem', color: '#B9B2A4' }}>{p.gateway_payment_id || p.gateway_order_id}</td>
                    <td><span className={`status-badge status-${p.status === 'captured' ? 'paid' : p.status}`}>{p.status}</span></td>
                    <td className="text-gold-light" style={{ fontWeight: 600 }}>₹{Number(p.amount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: Notifications */}
      {activeTab === 'notifications' && (
        <div className="aura-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.08rem' }}>RENEWAL &amp; SYSTEM ALERTS</h2>
            <button
              onClick={async () => {
                await apiRequest('/auth/notifications/read', { method: 'POST' });
                await refreshMe();
              }}
              className="btn-outline-gold"
              style={{ padding: '7px 12px', fontSize: '0.72rem' }}
            >
              MARK ALL READ
            </button>
          </div>
          {(profileData?.notifications || []).length === 0 ? (
            <p style={{ color: '#9D988E' }}>No alerts at this moment.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {profileData.notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    border: n.is_read ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(212,175,55,0.45)',
                    background: n.is_read ? 'rgba(255,255,255,0.02)' : 'rgba(212,175,55,0.06)'
                  }}
                >
                  <div style={{ fontWeight: 600, color: '#F3DE9F', marginBottom: 4 }}>{n.title}</div>
                  <div style={{ fontSize: '0.86rem', color: '#D5CEC0' }}>{n.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
