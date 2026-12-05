import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Users,
  Sparkles,
  Package,
  Crown,
  Gift,
  Settings,
  Plus,
  Save,
  ShieldAlert
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('analytics');

  const [analytics, setAnalytics] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [kundlis, setKundlis] = useState({ reports: [], sessions: [] });
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [plans, setPlans] = useState([]);
  const [subsBookings, setSubsBookings] = useState({ subscriptions: [], bookings: [] });
  const [referrals, setReferrals] = useState({ transactions: [], fraudLogs: [], wallets: [] });
  const [rules, setRules] = useState([]);
  const [settings, setSettings] = useState(null);

  const [newProduct, setNewProduct] = useState({
    categoryId: '',
    name: '',
    shortTagline: '',
    description: '',
    price: 499,
    discountPercent: 0,
    stockQuantity: 40,
    imageUrl: '/images/drishti-kavach.svg',
    isBookable: false,
    isFeatured: false
  });
  const [newRule, setNewRule] = useState({
    name: '',
    planetOrDosha: 'Rahu',
    houseNumber: '',
    topicKeyword: '',
    productId: '',
    priority: 80,
    diagnosisTemplate: ''
  });
  const [walletAdj, setWalletAdj] = useState({ userId: '', amount: '', notes: '' });
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [an, cu, ku, pr, ca, or, pl, sb, rf, ru, st] = await Promise.all([
        apiRequest('/admin/analytics'),
        apiRequest('/admin/customers'),
        apiRequest('/admin/kundlis'),
        apiRequest('/admin/products'),
        apiRequest('/admin/categories'),
        apiRequest('/admin/orders'),
        apiRequest('/admin/plans'),
        apiRequest('/admin/subscriptions-bookings'),
        apiRequest('/admin/referrals'),
        apiRequest('/admin/recommendation-rules'),
        apiRequest('/admin/settings')
      ]);
      setAnalytics(an);
      setCustomers(cu.customers || []);
      setKundlis(ku);
      setProducts(pr.products || []);
      setCategories(ca.categories || []);
      setOrders(or.orders || []);
      setPlans(pl.plans || []);
      setSubsBookings(sb);
      setReferrals(rf);
      setRules(ru.rules || []);
      setSettings(st.settings || {});
      if ((ca.categories || []).length && !newProduct.categoryId) {
        setNewProduct((p) => ({ ...p, categoryId: ca.categories[0].id }));
      }
      if ((pr.products || []).length && !newRule.productId) {
        setNewRule((r) => ({ ...r, productId: pr.products[0].id }));
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="na-container" style={{ padding: '72px 24px', textAlign: 'center', position: 'relative', zIndex: 2 }}>
        <div className="aura-card" style={{ maxWidth: 480, margin: '0 auto', padding: 34 }}>
          <ShieldAlert size={36} className="text-gold" style={{ margin: '0 auto 12px' }} />
          <h2 className="font-display text-gold-light" style={{ marginBottom: 8 }}>ADMIN ACCESS REQUIRED</h2>
          <p style={{ color: '#B9B2A4', marginBottom: 18 }}>Sign in with an administrator account to manage Nakshatra Aura.</p>
          <Link to="/auth" className="btn-gold">SIGN IN AS ADMIN</Link>
        </div>
      </div>
    );
  }

  const handleSaveSetting = async (key, value) => {
    await apiRequest(`/admin/settings/${key}`, { method: 'PUT', body: { value } });
    notify(`Saved ${key} configuration`);
    loadAll();
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/products', { method: 'POST', body: newProduct });
    notify('New astrology product added');
    setNewProduct((p) => ({ ...p, name: '', shortTagline: '', description: '' }));
    loadAll();
  };

  const handleToggleCustomerStatus = async (c) => {
    const next = c.status === 'active' ? 'suspended' : 'active';
    await apiRequest(`/admin/customers/${c.id}`, { method: 'PUT', body: { status: next } });
    notify(`Customer ${c.full_name} set to ${next}`);
    loadAll();
  };

  const handleOrderStatusChange = async (orderId, orderStatus) => {
    await apiRequest(`/admin/orders/${orderId}`, { method: 'PUT', body: { orderStatus } });
    notify(`Order updated to ${orderStatus}`);
    loadAll();
  };

  const handleUpdatePlan = async (plan) => {
    await apiRequest(`/admin/plans/${plan.id}`, {
      method: 'PUT',
      body: {
        price: Number(plan.price),
        dailyQuestionLimit: Number(plan.daily_question_limit),
        durationDays: Number(plan.duration_days)
      }
    });
    notify(`Updated ${plan.name}`);
    loadAll();
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/recommendation-rules', { method: 'POST', body: newRule });
    notify('Recommendation rule created');
    loadAll();
  };

  const handleWalletAdjust = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/referrals/wallet-adjust', { method: 'POST', body: walletAdj });
    notify('Wallet balance adjusted');
    setWalletAdj({ userId: '', amount: '', notes: '' });
    loadAll();
  };

  const tabs = [
    { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'astrology', label: 'Astrology & AI', icon: Sparkles },
    { id: 'ecommerce', label: 'Products & Orders', icon: Package },
    { id: 'plans', label: 'Subscriptions & Bookings', icon: Crown },
    { id: 'referrals', label: 'Referral Management', icon: Gift },
    { id: 'settings', label: 'System Config', icon: Settings }
  ];

  const kpis = analytics?.kpis || {};

  return (
    <div className="na-container" style={{ padding: '32px 24px 72px', position: 'relative', zIndex: 2 }}>
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: '#161820',
            border: '1px solid #D4AF37',
            color: '#F3DE9F',
            padding: '12px 18px',
            borderRadius: 8,
            zIndex: 130
          }}
        >
          {toast}
        </div>
      )}

      <div style={{ marginBottom: 22 }}>
        <span className="gold-pill" style={{ marginBottom: 6 }}>APRICORN SOLUTIONS • ADMIN COMMAND CENTER</span>
        <h1 className="font-display" style={{ fontSize: '1.9rem' }}>
          NAKSHATRA AURA <span className="text-gold">ADMIN PANEL</span>
        </h1>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 26 }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={tab === t.id ? 'btn-gold' : 'btn-outline-gold'}
              style={{ padding: '8px 14px', fontSize: '0.73rem' }}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. REPORTS & ANALYTICS */}
      {tab === 'analytics' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="grid-4">
            <div className="aura-card-glow" style={{ padding: 20 }}>
              <div className="aura-label">Total Gross Revenue</div>
              <div className="font-display text-gold-light" style={{ fontSize: '1.7rem', fontWeight: 700 }}>
                ₹{Number(kpis.totalGrossRevenue || 0).toFixed(0)}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#9D988E' }}>Products + Subscriptions + Bookings</div>
            </div>
            <div className="aura-card" style={{ padding: 20 }}>
              <div className="aura-label">Registered Customers</div>
              <div className="font-display" style={{ fontSize: '1.7rem', fontWeight: 700 }}>{kpis.totalCustomers || 0}</div>
              <div style={{ fontSize: '0.76rem', color: '#9D988E' }}>DAU: {kpis.dailyActiveUsers || 0} • MAU: {kpis.monthlyActiveUsers || 0}</div>
            </div>
            <div className="aura-card" style={{ padding: 20 }}>
              <div className="aura-label">Product &amp; Sub Sales</div>
              <div className="font-display" style={{ fontSize: '1.7rem', fontWeight: 700, color: '#7ee0ae' }}>
                {kpis.productOrdersCount || 0} / {kpis.subscriptionSalesCount || 0}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#9D988E' }}>
                ₹{Number(kpis.productRevenue || 0).toFixed(0)} prod • ₹{Number(kpis.subscriptionRevenue || 0).toFixed(0)} sub
              </div>
            </div>
            <div className="aura-card" style={{ padding: 20 }}>
              <div className="aura-label">Kundlis &amp; AI Chats</div>
              <div className="font-display" style={{ fontSize: '1.7rem', fontWeight: 700, color: '#F3DE9F' }}>
                {kpis.totalKundlisGenerated || 0} / {kpis.totalAiConsultations || 0}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#9D988E' }}>
                Bookings: {kpis.totalBookings || 0} • Rewards: ₹{Number(kpis.referralRewardsIssued || 0).toFixed(0)}
              </div>
            </div>
          </div>

          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
              RECENT PAYMENT TRANSACTIONS
            </h2>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead>
                  <tr><th>ID</th><th>Customer</th><th>Type</th><th>Method</th><th>Status</th><th>Amount</th></tr>
                </thead>
                <tbody>
                  {(analytics?.recentPayments || []).map((p) => (
                    <tr key={p.id}>
                      <td>#{p.id}</td>
                      <td>{p.full_name} ({p.email})</td>
                      <td style={{ textTransform: 'capitalize' }}>{p.reference_type}</td>
                      <td style={{ textTransform: 'uppercase' }}>{p.payment_method}</td>
                      <td><span className={`status-badge status-${p.status === 'captured' ? 'paid' : p.status}`}>{p.status}</span></td>
                      <td className="text-gold-light">₹{Number(p.amount).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. CUSTOMER MANAGEMENT */}
      {tab === 'customers' && (
        <div className="aura-card" style={{ padding: 24 }}>
          <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 16 }}>
            CUSTOMER PROFILES, BIRTH DETAILS &amp; SUBSCRIPTIONS
          </h2>
          <div className="na-table-wrap">
            <table className="na-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th>Birth Details (DOB / TOB / POB)</th>
                  <th>Plan</th>
                  <th>Wallet</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.full_name}</div>
                      <div style={{ fontSize: '0.74rem', color: '#9D988E' }}>Ref: {c.referral_code}</div>
                    </td>
                    <td>
                      <div>{c.email}</div>
                      <div style={{ fontSize: '0.76rem', color: '#9D988E' }}>{c.mobile}</div>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      {c.dob ? `${String(c.dob).slice(0, 10)} • ${c.tob} • ${c.pob}` : 'Not saved'}
                    </td>
                    <td>{c.active_plan_name || 'Free Plan'}</td>
                    <td className="text-gold-light">₹{Number(c.wallet_balance || 0).toFixed(0)}</td>
                    <td><span className={`status-badge status-${c.status}`}>{c.status}</span></td>
                    <td>
                      {c.role !== 'admin' && (
                        <button onClick={() => handleToggleCustomerStatus(c)} className="btn-ghost" style={{ fontSize: '0.72rem' }}>
                          {c.status === 'active' ? 'SUSPEND' : 'ACTIVATE'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. ASTROLOGY & AI CHATBOT MANAGEMENT */}
      {tab === 'astrology' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="grid-2">
            <div className="aura-card" style={{ padding: 24 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
                RECOMMENDATION RULES ENGINE
              </h2>
              <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
                {rules.map((r) => (
                  <div key={r.id} style={{ padding: 12, borderRadius: 8, border: '1px solid rgba(212,175,55,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 600, color: '#F3DE9F', fontSize: '0.88rem' }}>{r.name}</div>
                      <div style={{ fontSize: '0.76rem', color: '#9D988E' }}>
                        Planet: {r.planet_or_dosha} • Product: {r.product_name}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        await apiRequest(`/admin/recommendation-rules/${r.id}`, {
                          method: 'PUT',
                          body: { isActive: !r.is_active }
                        });
                        loadAll();
                      }}
                      className="btn-ghost"
                      style={{ fontSize: '0.72rem' }}
                    >
                      {r.is_active ? 'ENABLED' : 'DISABLED'}
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCreateRule} style={{ display: 'grid', gap: 10, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 14 }}>
                <div className="aura-label">Add New Recommendation Rule</div>
                <input
                  className="aura-input"
                  placeholder="Rule Name"
                  value={newRule.name}
                  onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                  required
                />
                <div className="grid-2" style={{ gap: 8 }}>
                  <input
                    className="aura-input"
                    placeholder="Planet (e.g. Rahu, Saturn)"
                    value={newRule.planetOrDosha}
                    onChange={(e) => setNewRule({ ...newRule, planetOrDosha: e.target.value })}
                    required
                  />
                  <select
                    className="aura-input"
                    value={newRule.productId}
                    onChange={(e) => setNewRule({ ...newRule, productId: Number(e.target.value) })}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn-outline-gold"><Plus size={14} /> ADD RULE</button>
              </form>
            </div>

            <div className="aura-card" style={{ padding: 24 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
                RECENT KUNDLI REPORTS ({kundlis.reports.length})
              </h2>
              <div className="na-table-wrap">
                <table className="na-table">
                  <thead><tr><th>Name</th><th>Ascendant</th><th>Nakshatra</th><th>Aura</th></tr></thead>
                  <tbody>
                    {kundlis.reports.slice(0, 10).map((kr) => (
                      <tr key={kr.id}>
                        <td>{kr.subject_name}</td>
                        <td>{kr.ascendant_sign}</td>
                        <td>{kr.nakshatra}</td>
                        <td className="text-gold-light">{kr.vulnerability_label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. E-COMMERCE MANAGEMENT */}
      {tab === 'ecommerce' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form onSubmit={handleCreateProduct} className="aura-card" style={{ padding: 24, display: 'grid', gap: 12 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem' }}>
                ADD NEW ASTROLOGY PRODUCT
              </h2>
              <div className="grid-2" style={{ gap: 10 }}>
                <div>
                  <label className="aura-label">Category</label>
                  <select
                    className="aura-input"
                    value={newProduct.categoryId}
                    onChange={(e) => setNewProduct({ ...newProduct, categoryId: Number(e.target.value) })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="aura-label">Price (₹)</label>
                  <input
                    type="number"
                    className="aura-input"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <input
                className="aura-input"
                placeholder="Product Name"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                required
              />
              <input
                className="aura-input"
                placeholder="Short Tagline"
                value={newProduct.shortTagline}
                onChange={(e) => setNewProduct({ ...newProduct, shortTagline: e.target.value })}
              />
              <textarea
                rows={2}
                className="aura-input"
                placeholder="Full Description"
                value={newProduct.description}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
              />
              <div className="grid-2" style={{ gap: 10 }}>
                <input
                  type="number"
                  className="aura-input"
                  placeholder="Stock Qty"
                  value={newProduct.stockQuantity}
                  onChange={(e) => setNewProduct({ ...newProduct, stockQuantity: Number(e.target.value) })}
                />
                <input
                  type="number"
                  className="aura-input"
                  placeholder="Discount %"
                  value={newProduct.discountPercent}
                  onChange={(e) => setNewProduct({ ...newProduct, discountPercent: Number(e.target.value) })}
                />
              </div>
              <button type="submit" className="btn-gold"><Plus size={15} /> CREATE PRODUCT</button>
            </form>

            <div className="aura-card" style={{ padding: 24 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
                INVENTORY &amp; PRICING ({products.length})
              </h2>
              <div className="na-table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
                <table className="na-table">
                  <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{p.name}</div>
                          <div style={{ fontSize: '0.72rem', color: '#9D988E' }}>{p.category_name}</div>
                        </td>
                        <td>₹{Number(p.price).toFixed(0)}</td>
                        <td>{p.stock_quantity}</td>
                        <td>
                          <button
                            onClick={async () => {
                              await apiRequest(`/admin/products/${p.id}`, {
                                method: 'PUT',
                                body: { isActive: !p.is_active }
                              });
                              loadAll();
                            }}
                            className="btn-ghost"
                            style={{ fontSize: '0.7rem' }}
                          >
                            {p.is_active ? 'ACTIVE' : 'HIDDEN'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
              ORDER MANAGEMENT ({orders.length})
            </h2>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead><tr><th>Order #</th><th>Customer</th><th>Total</th><th>Status</th><th>Update Status</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="text-gold-light">{o.order_number}</td>
                      <td>{o.customer_name}</td>
                      <td>₹{Number(o.total_amount).toFixed(2)}</td>
                      <td><span className={`status-badge status-${o.order_status}`}>{o.order_status}</span></td>
                      <td>
                        <select
                          className="aura-input"
                          style={{ padding: '6px 10px', width: 160 }}
                          value={o.order_status}
                          onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                        >
                          {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. SUBSCRIPTION & BOOKING MANAGEMENT */}
      {tab === 'plans' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
              CONFIGURE SUBSCRIPTION PLANS &amp; QUESTION LIMITS
            </h2>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead><tr><th>Plan</th><th>Duration (Days)</th><th>Price (₹)</th><th>Daily Q Limit</th><th>Save</th></tr></thead>
                <tbody>
                  {plans.map((pl, idx) => (
                    <tr key={pl.id}>
                      <td style={{ fontWeight: 600 }}>{pl.name}</td>
                      <td>
                        <input
                          type="number"
                          className="aura-input"
                          style={{ width: 90, padding: '6px 8px' }}
                          value={pl.duration_days}
                          onChange={(e) => {
                            const copy = [...plans];
                            copy[idx] = { ...pl, duration_days: e.target.value };
                            setPlans(copy);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="aura-input"
                          style={{ width: 100, padding: '6px 8px' }}
                          value={pl.price}
                          onChange={(e) => {
                            const copy = [...plans];
                            copy[idx] = { ...pl, price: e.target.value };
                            setPlans(copy);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="aura-input"
                          style={{ width: 90, padding: '6px 8px' }}
                          value={pl.daily_question_limit}
                          onChange={(e) => {
                            const copy = [...plans];
                            copy[idx] = { ...pl, daily_question_limit: e.target.value };
                            setPlans(copy);
                          }}
                        />
                      </td>
                      <td>
                        <button onClick={() => handleUpdatePlan(pl)} className="btn-outline-gold" style={{ padding: '6px 12px', fontSize: '0.72rem' }}>
                          <Save size={13} /> SAVE
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
              ACTIVE BOOKING RECORDS ({subsBookings.bookings.length})
            </h2>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead><tr><th>Booking #</th><th>Customer</th><th>Product</th><th>Duration</th><th>Status</th><th>Expires</th></tr></thead>
                <tbody>
                  {subsBookings.bookings.map((b) => (
                    <tr key={b.id}>
                      <td>{b.booking_number}</td>
                      <td>{b.full_name}</td>
                      <td>{b.product_name}</td>
                      <td>{b.plan_duration}</td>
                      <td><span className={`status-badge status-${b.status}`}>{b.status}</span></td>
                      <td>{new Date(b.expires_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. REFERRAL MANAGEMENT */}
      {tab === 'referrals' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="grid-2" style={{ alignItems: 'start' }}>
            {settings?.referral_config && (
              <div className="aura-card" style={{ padding: 24, display: 'grid', gap: 12 }}>
                <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem' }}>
                  REFERRAL PERCENTAGE &amp; WALLET RULES
                </h2>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div>
                    <label className="aura-label">1st Purchase Discount %</label>
                    <input
                      type="number"
                      className="aura-input"
                      value={settings.referral_config.first_purchase_referred_discount_percent}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          referral_config: { ...settings.referral_config, first_purchase_referred_discount_percent: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="aura-label">1st Purchase Referrer %</label>
                    <input
                      type="number"
                      className="aura-input"
                      value={settings.referral_config.first_purchase_referrer_reward_percent}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          referral_config: { ...settings.referral_config, first_purchase_referrer_reward_percent: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="aura-label">Subsequent Purchases %</label>
                    <input
                      type="number"
                      className="aura-input"
                      value={settings.referral_config.subsequent_purchase_referrer_reward_percent}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          referral_config: { ...settings.referral_config, subsequent_purchase_referrer_reward_percent: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="aura-label">Min Redemption (₹)</label>
                    <input
                      type="number"
                      className="aura-input"
                      value={settings.referral_config.min_wallet_redemption_amount}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          referral_config: { ...settings.referral_config, min_wallet_redemption_amount: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="aura-label">Max Reward Cap / Tx (₹)</label>
                    <input
                      type="number"
                      className="aura-input"
                      value={settings.referral_config.max_reward_cap_per_transaction}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          referral_config: { ...settings.referral_config, max_reward_cap_per_transaction: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="aura-label">Expiry (Months)</label>
                    <input
                      type="number"
                      className="aura-input"
                      value={settings.referral_config.reward_expiry_months}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          referral_config: { ...settings.referral_config, reward_expiry_months: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                </div>
                <button
                  onClick={() => handleSaveSetting('referral_config', settings.referral_config)}
                  className="btn-gold"
                >
                  <Save size={15} /> SAVE REFERRAL RULES
                </button>
              </div>
            )}

            <form onSubmit={handleWalletAdjust} className="aura-card" style={{ padding: 24, display: 'grid', gap: 12 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem' }}>
                WALLET MANAGEMENT &amp; ADJUSTMENT
              </h2>
              <select
                className="aura-input"
                value={walletAdj.userId}
                onChange={(e) => setWalletAdj({ ...walletAdj, userId: e.target.value })}
                required
              >
                <option value="">Select Customer...</option>
                {referrals.wallets.map((w) => (
                  <option key={w.user_id} value={w.user_id}>
                    {w.full_name} ({w.referral_code}) — Bal: ₹{w.available_balance}
                  </option>
                ))}
              </select>
              <input
                type="number"
                className="aura-input"
                placeholder="Amount (positive or negative)"
                value={walletAdj.amount}
                onChange={(e) => setWalletAdj({ ...walletAdj, amount: e.target.value })}
                required
              />
              <input
                className="aura-input"
                placeholder="Notes"
                value={walletAdj.notes}
                onChange={(e) => setWalletAdj({ ...walletAdj, notes: e.target.value })}
              />
              <button type="submit" className="btn-outline-gold">APPLY WALLET ADJUSTMENT</button>
            </form>
          </div>

          <div className="aura-card" style={{ padding: 24 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
              REFERRAL TRANSACTIONS &amp; FRAUD MONITORING ({referrals.fraudLogs.length} Alerts)
            </h2>
            <div className="na-table-wrap">
              <table className="na-table">
                <thead><tr><th>Referrer</th><th>Referred</th><th>Type</th><th>Reward</th><th>Status</th><th>Notes</th></tr></thead>
                <tbody>
                  {referrals.transactions.map((t) => (
                    <tr key={t.id}>
                      <td>{t.referrer_name} ({t.referral_code})</td>
                      <td>{t.referred_name || '—'}</td>
                      <td>{t.type}</td>
                      <td className="text-gold-light">₹{Number(t.reward_amount).toFixed(2)}</td>
                      <td><span className={`status-badge status-${t.status}`}>{t.status}</span></td>
                      <td style={{ fontSize: '0.8rem' }}>{t.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 7. SYSTEM SETTINGS (AI Chatbot, Daily Free Limit, Astrology API) */}
      {tab === 'settings' && settings && (
        <div className="grid-2" style={{ gap: 24, alignItems: 'start' }}>
          <div className="aura-card" style={{ padding: 24, display: 'grid', gap: 12 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem' }}>
              AI CHATBOT &amp; DAILY FREE LIMIT SETTINGS
            </h2>
            <div>
              <label className="aura-label">Daily Free Questions Per Account</label>
              <input
                type="number"
                className="aura-input"
                value={settings.free_daily_question_limit?.limit ?? 1}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    free_daily_question_limit: { ...settings.free_daily_question_limit, limit: Number(e.target.value) }
                  })
                }
              />
            </div>
            <button
              onClick={() => handleSaveSetting('free_daily_question_limit', settings.free_daily_question_limit)}
              className="btn-outline-gold"
            >
              SAVE DAILY FREE LIMIT
            </button>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12 }}>
              <label className="aura-label">AI Model</label>
              <input
                className="aura-input"
                value={settings.ai_config?.model || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    ai_config: { ...settings.ai_config, model: e.target.value }
                  })
                }
              />
            </div>
            <div>
              <label className="aura-label">AI Astrologer System Prompt</label>
              <textarea
                rows={4}
                className="aura-input"
                value={settings.ai_config?.system_prompt || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    ai_config: { ...settings.ai_config, system_prompt: e.target.value }
                  })
                }
              />
            </div>
            <button
              onClick={() => handleSaveSetting('ai_config', settings.ai_config)}
              className="btn-gold"
            >
              SAVE AI CONFIGURATION
            </button>
          </div>

          <div className="aura-card" style={{ padding: 24, display: 'grid', gap: 12 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem' }}>
              ASTROLOGY API INTEGRATION SETTINGS
            </h2>
            <div>
              <label className="aura-label">Calculation Engine</label>
              <select
                className="aura-input"
                value={settings.astrology_api_config?.engine || 'internal_vedic_lahiri'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    astrology_api_config: { ...settings.astrology_api_config, engine: e.target.value }
                  })
                }
              >
                <option value="internal_vedic_lahiri">Built-in Vedic Lahiri Calculation Engine</option>
                <option value="external_api">External Vedic Astrology API</option>
              </select>
            </div>
            <div>
              <label className="aura-label">External Astrology API URL (Optional)</label>
              <input
                className="aura-input"
                placeholder="https://json.astrologyapi.com/v1/"
                value={settings.astrology_api_config?.api_url || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    astrology_api_config: { ...settings.astrology_api_config, api_url: e.target.value }
                  })
                }
              />
            </div>
            <button
              onClick={() => handleSaveSetting('astrology_api_config', settings.astrology_api_config)}
              className="btn-gold"
            >
              SAVE ASTROLOGY API SETTINGS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
