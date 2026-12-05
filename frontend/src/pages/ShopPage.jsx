import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Heart, ShoppingBag, Star, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshCart } = useAuth();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [wishlistIds, setWishlistIds] = useState(new Set());
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const activeCategory = searchParams.get('category') || 'all';

  useEffect(() => {
    apiRequest('/shop/categories').then((d) => setCategories(d.categories || [])).catch(() => {});
    if (user) {
      apiRequest('/shop/wishlist')
        .then((d) => setWishlistIds(new Set((d.items || []).map((i) => i.id))))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (activeCategory !== 'all') qs.set('category', activeCategory);
    if (searchText.trim()) qs.set('search', searchText.trim());
    apiRequest(`/shop/products?${qs.toString()}`)
      .then((d) => setProducts(d.products || []))
      .finally(() => setLoading(false));
  }, [activeCategory, searchText]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const handleAddToCart = async (productId) => {
    if (!user) {
      navigate('/auth?redirect=/shop');
      return;
    }
    await apiRequest('/shop/cart', {
      method: 'POST',
      body: { productId, quantity: 1, bookingDuration: 'one_time' }
    });
    await refreshCart();
    showToast('Added to your sacred cart');
  };

  const handleToggleWishlist = async (productId) => {
    if (!user) {
      navigate('/auth?redirect=/shop');
      return;
    }
    const res = await apiRequest('/shop/wishlist/toggle', {
      method: 'POST',
      body: { productId }
    });
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (res.wishlisted) next.add(productId);
      else next.delete(productId);
      return next;
    });
  };

  return (
    <div className="na-container" style={{ padding: '38px 24px 72px', position: 'relative', zIndex: 2 }}>
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: 'rgba(20,22,29,0.96)',
            border: '1px solid #D4AF37',
            color: '#F3DE9F',
            padding: '12px 18px',
            borderRadius: 8,
            zIndex: 120,
            boxShadow: '0 10px 30px rgba(0,0,0,0.6)'
          }}
        >
          {toast}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 18, marginBottom: 28 }}>
        <div>
          <div className="gold-pill" style={{ marginBottom: 8 }}>
            <Sparkles size={12} /> CELESTIAL STORE
          </div>
          <h1 className="font-display" style={{ fontSize: '2rem', letterSpacing: '0.07em' }}>
            VEDIC REMEDIES &amp; <span className="text-gold">SPIRITUAL ARTIFACTS</span>
          </h1>
        </div>

        <div style={{ position: 'relative', minWidth: 280 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#9D988E' }} />
          <input
            className="aura-input"
            style={{ paddingLeft: 38 }}
            placeholder="Search gemstones, rudraksha, yantras..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 30 }}>
        <button
          onClick={() => setSearchParams({})}
          className={activeCategory === 'all' ? 'btn-gold' : 'btn-outline-gold'}
          style={{ padding: '8px 16px', fontSize: '0.75rem' }}
        >
          ALL CATEGORIES
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSearchParams({ category: c.slug })}
            className={activeCategory === c.slug ? 'btn-gold' : 'btn-outline-gold'}
            style={{ padding: '8px 16px', fontSize: '0.75rem' }}
          >
            {c.name} ({c.product_count})
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ padding: 60, textAlign: 'center', color: '#B9B2A4' }}>Loading sacred remedies...</div>
      ) : products.length === 0 ? (
        <div className="aura-card" style={{ padding: 48, textAlign: 'center', color: '#B9B2A4' }}>
          No remedies matched your filter.
        </div>
      ) : (
        <div className="grid-3">
          {products.map((p) => {
            const wished = wishlistIds.has(p.id);
            const hasDiscount = Number(p.discount_percent) > 0;
            return (
              <div key={p.id} className="aura-card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative' }}>
                  <Link to={`/shop/${p.slug}`}>
                    <img
                      src={p.image_url}
                      alt={p.name}
                      style={{ width: '100%', height: 220, objectFit: 'cover', borderBottom: '1px solid rgba(212,175,55,0.2)' }}
                    />
                  </Link>
                  <button
                    onClick={() => handleToggleWishlist(p.id)}
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      background: 'rgba(14,16,22,0.85)',
                      border: '1px solid rgba(212,175,55,0.35)',
                      borderRadius: '50%',
                      width: 34,
                      height: 34,
                      display: 'grid',
                      placeItems: 'center',
                      cursor: 'pointer',
                      color: wished ? '#e26d5c' : '#F3DE9F'
                    }}
                    title="Toggle Wishlist"
                  >
                    <Heart size={15} fill={wished ? '#e26d5c' : 'none'} />
                  </button>
                  {p.is_bookable ? (
                    <span
                      className="gold-pill"
                      style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(14,16,22,0.9)' }}
                    >
                      WEEKLY / YEARLY PLANS
                    </span>
                  ) : null}
                </div>

                <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontSize: '0.72rem', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        {p.category_name}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', color: '#F3DE9F' }}>
                        <Star size={12} fill="#D4AF37" color="#D4AF37" /> {Number(p.rating_avg || 4.8).toFixed(1)}
                      </span>
                    </div>
                    <Link to={`/shop/${p.slug}`}>
                      <h3 className="font-display" style={{ fontSize: '1.03rem', color: '#F5F0E6', marginBottom: 8, lineHeight: 1.35 }}>
                        {p.name}
                      </h3>
                    </Link>
                    <p style={{ fontSize: '0.84rem', color: '#9D988E', lineHeight: 1.5 }}>{p.short_tagline}</p>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
                      <span className="font-display text-gold-light" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                        ₹{Number(p.effective_price).toFixed(0)}
                      </span>
                      {hasDiscount && (
                        <>
                          <span style={{ textDecoration: 'line-through', color: '#847e72', fontSize: '0.85rem' }}>
                            ₹{Number(p.price).toFixed(0)}
                          </span>
                          <span style={{ color: '#7ee0ae', fontSize: '0.76rem', fontWeight: 600 }}>
                            {Number(p.discount_percent).toFixed(0)}% OFF
                          </span>
                        </>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button onClick={() => handleAddToCart(p.id)} className="btn-gold" style={{ flex: 1, padding: '10px 14px', fontSize: '0.76rem' }}>
                        <ShoppingBag size={14} /> ADD TO CART
                      </button>
                      <Link to={`/shop/${p.slug}`} className="btn-outline-gold" style={{ padding: '10px 14px', fontSize: '0.76rem' }}>
                        DETAILS
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
