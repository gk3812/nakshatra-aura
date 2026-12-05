import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Tag, Wallet, ShieldCheck, ArrowRight, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import RazorpayModal from '../components/RazorpayModal.jsx';

export default function CartCheckoutPage() {
  const navigate = useNavigate();
  const { user, refreshCart, refreshMe } = useAuth();

  const [preview, setPreview] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [useWallet, setUseWallet] = useState(false);
  const [address, setAddress] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: ''
  });
  const [error, setError] = useState('');
  const [paymentModalData, setPaymentModalData] = useState(null);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const loadPreview = useCallback(async (coupon = appliedCoupon, applyWallet = useWallet) => {
    if (!user) return;
    try {
      const data = await apiRequest('/checkout/preview', {
        method: 'POST',
        body: {
          couponCode: coupon,
          useWalletAmount: applyWallet ? 999999 : 0
        }
      });
      setPreview(data);
    } catch (err) {
      setError(err.message);
    }
  }, [user, appliedCoupon, useWallet]);

  useEffect(() => {
    if (user) {
      setAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || user.full_name,
        phone: prev.phone || user.mobile
      }));
      loadPreview(appliedCoupon, useWallet);
    }
  }, [user, appliedCoupon, useWallet, loadPreview]);

  if (!user) {
    return (
      <div className="na-container" style={{ padding: '72px 24px', textAlign: 'center', position: 'relative', zIndex: 2 }}>
        <div className="aura-card" style={{ maxWidth: 460, margin: '0 auto', padding: 34 }}>
          <h2 className="font-display text-gold-light" style={{ fontSize: '1.4rem', marginBottom: 10 }}>
            SIGN IN TO VIEW YOUR SACRED CART
          </h2>
          <p style={{ color: '#B9B2A4', marginBottom: 20, fontSize: '0.92rem' }}>
            Log in to apply referral rewards, wallet credits, and complete secure checkout.
          </p>
          <Link to="/auth?redirect=/cart" className="btn-gold">
            SIGN IN / REGISTER
          </Link>
        </div>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="na-container" style={{ padding: '64px 24px', position: 'relative', zIndex: 2 }}>
        <div className="aura-card-glow" style={{ maxWidth: 560, margin: '0 auto', padding: 36, textAlign: 'center' }}>
          <CheckCircle2 size={54} color="#7ee0ae" style={{ margin: '0 auto 14px' }} />
          <h2 className="font-display text-gold-light" style={{ fontSize: '1.6rem', marginBottom: 8 }}>
            ORDER CONFIRMED &amp; BLESSED
          </h2>
          <p style={{ color: '#C8C1B3', marginBottom: 20 }}>
            Payment ID: <strong style={{ color: '#F3DE9F' }}>{confirmedOrder.gatewayPaymentId}</strong>
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/dashboard?tab=orders')} className="btn-gold">
              TRACK ORDER IN DASHBOARD
            </button>
            <button onClick={() => navigate('/shop')} className="btn-outline-gold">
              CONTINUE SHOPPING
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleUpdateQty = async (cartItemId, qty) => {
    await apiRequest(`/shop/cart/${cartItemId}`, { method: 'PUT', body: { quantity: qty } });
    await refreshCart();
    await loadPreview(appliedCoupon, useWallet);
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/shop/coupons/validate', {
        method: 'POST',
        body: { code: couponInput, subtotal: preview?.subtotal || 0 }
      });
      setAppliedCoupon(couponInput.trim().toUpperCase());
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const orderData = await apiRequest('/checkout/create-order', {
        method: 'POST',
        body: {
          couponCode: appliedCoupon,
          useWalletAmount: useWallet ? preview?.availableWallet : 0,
          shippingAddress: address
        }
      });
      setPaymentModalData(orderData);
    } catch (err) {
      setError(err.message);
    }
  };

  const items = preview?.items || [];

  return (
    <div className="na-container" style={{ padding: '36px 24px 72px', position: 'relative', zIndex: 2 }}>
      <h1 className="font-display" style={{ fontSize: '1.9rem', marginBottom: 26 }}>
        SACRED CART &amp; <span className="text-gold">SECURE CHECKOUT</span>
      </h1>

      {items.length === 0 ? (
        <div className="aura-card" style={{ padding: 48, textAlign: 'center' }}>
          <p style={{ color: '#B9B2A4', marginBottom: 18 }}>Your celestial cart is currently empty.</p>
          <Link to="/shop" className="btn-gold">
            EXPLORE REMEDIES
          </Link>
        </div>
      ) : (
        <div className="grid-2" style={{ gap: 30, alignItems: 'start' }}>
          {/* Left: Cart Items & Address */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="aura-card" style={{ padding: 22 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1rem', marginBottom: 16 }}>
                CART ITEMS ({items.length})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      gap: 14,
                      alignItems: 'center',
                      paddingBottom: 14,
                      borderBottom: '1px solid rgba(255,255,255,0.07)'
                    }}
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      style={{ width: 76, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(212,175,55,0.3)' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, color: '#F5F0E6', fontSize: '0.94rem' }}>{item.name}</div>
                      <div style={{ fontSize: '0.78rem', color: '#D4AF37', textTransform: 'uppercase' }}>
                        Plan: {item.booking_duration.replace('_', ' ')} • ₹{item.unit_price}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        onClick={() => handleUpdateQty(item.id, item.quantity - 1)}
                        className="btn-ghost"
                        style={{ padding: '4px 10px' }}
                      >
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        onClick={() => handleUpdateQty(item.id, item.quantity + 1)}
                        className="btn-ghost"
                        style={{ padding: '4px 10px' }}
                      >
                        +
                      </button>
                      <button
                        onClick={() => handleUpdateQty(item.id, 0)}
                        className="btn-ghost"
                        style={{ padding: 6, color: '#f39588' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form id="checkout-form" onSubmit={handleCheckout} className="aura-card" style={{ padding: 22 }}>
              <h2 className="font-display text-gold-light" style={{ fontSize: '1rem', marginBottom: 16 }}>
                DELIVERY &amp; RITUAL SANKALPA DETAILS
              </h2>
              <div className="grid-2" style={{ gap: 12 }}>
                <div>
                  <label className="aura-label">Recipient Full Name</label>
                  <input
                    className="aura-input"
                    value={address.fullName}
                    onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="aura-label">Mobile Number</label>
                  <input
                    className="aura-input"
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    required
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="aura-label">Address Line</label>
                  <input
                    className="aura-input"
                    placeholder="House / Street / Landmark"
                    value={address.line1}
                    onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="aura-label">City</label>
                  <input
                    className="aura-input"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="aura-label">State &amp; Pincode</label>
                  <input
                    className="aura-input"
                    placeholder="e.g. Rajasthan - 302001"
                    value={address.pincode}
                    onChange={(e) => setAddress({ ...address, pincode: e.target.value })}
                    required
                  />
                </div>
              </div>
            </form>
          </div>

          {/* Right: Coupon, Referral Wallet & Price Summary */}
          <div className="aura-card-glow" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <h2 className="font-display text-gold-light" style={{ fontSize: '1.05rem' }}>
              ORDER SUMMARY &amp; REWARDS
            </h2>

            {/* Coupon Box */}
            <form onSubmit={handleApplyCoupon} style={{ display: 'flex', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Tag size={14} style={{ position: 'absolute', left: 11, top: 13, color: '#D4AF37' }} />
                <input
                  className="aura-input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Promo code (e.g. NAKSHATRA10)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-outline-gold">
                APPLY
              </button>
            </form>

            {/* Referral Wallet Toggle */}
            <div
              style={{
                background: 'rgba(212,175,55,0.08)',
                border: '1px solid rgba(212,175,55,0.28)',
                borderRadius: 8,
                padding: '12px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', color: '#F3DE9F', fontWeight: 600 }}>
                  <Wallet size={15} /> Referral Wallet Balance: ₹{Number(preview?.availableWallet || 0).toFixed(2)}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#9D988E' }}>
                  Min redemption: ₹{preview?.minWalletRedemption || 100}
                </div>
              </div>
              <input
                type="checkbox"
                checked={useWallet}
                disabled={Number(preview?.availableWallet || 0) < Number(preview?.minWalletRedemption || 100)}
                onChange={(e) => setUseWallet(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#D4AF37', cursor: 'pointer' }}
              />
            </div>

            {/* Line Breakdown */}
            <div style={{ display: 'grid', gap: 10, fontSize: '0.9rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#B9B2A4' }}>Subtotal</span>
                <span>₹{Number(preview?.subtotal || 0).toFixed(2)}</span>
              </div>
              {Number(preview?.couponDiscount || 0) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#7ee0ae' }}>
                  <span>Coupon ({preview.appliedCoupon})</span>
                  <span>-₹{Number(preview.couponDiscount).toFixed(2)}</span>
                </div>
              )}
              {preview?.referralDiscount?.eligible && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#7ee0ae' }}>
                  <span>Referral Welcome ({preview.referralDiscount.discountPercent}%)</span>
                  <span>-₹{Number(preview.referralDiscount.discountAmount).toFixed(2)}</span>
                </div>
              )}
              {Number(preview?.walletApplied || 0) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#7ee0ae' }}>
                  <span>Wallet Credit Applied</span>
                  <span>-₹{Number(preview.walletApplied).toFixed(2)}</span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: 12,
                  borderTop: '1px solid rgba(212,175,55,0.28)',
                  fontSize: '1.2rem',
                  fontWeight: 700
                }}
              >
                <span className="font-display">Total Payable</span>
                <span className="font-display text-gold-light">₹{Number(preview?.totalAmount || 0).toFixed(2)}</span>
              </div>
            </div>

            {error && <div style={{ color: '#f39588', fontSize: '0.84rem' }}>{error}</div>}

            <button type="submit" form="checkout-form" className="btn-gold" style={{ width: '100%' }}>
              <ShieldCheck size={16} /> PROCEED TO PAYMENT <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {paymentModalData && (
        <RazorpayModal
          paymentInfo={paymentModalData}
          onClose={() => setPaymentModalData(null)}
          onSuccess={async (res) => {
            setPaymentModalData(null);
            setConfirmedOrder(res);
            await refreshCart();
            await refreshMe();
          }}
        />
      )}
    </div>
  );
}
