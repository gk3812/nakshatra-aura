import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ShoppingBag, Star, ShieldCheck, ArrowLeft, Calendar, Check } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, refreshCart } = useAuth();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [selectedDuration, setSelectedDuration] = useState('one_time');
  const [quantity, setQuantity] = useState(1);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [statusMsg, setStatusMsg] = useState('');

  const loadProduct = () => {
    apiRequest(`/shop/products/${slug}`).then((d) => {
      setProduct(d.product);
      setReviews(d.reviews || []);
    });
  };

  useEffect(() => {
    loadProduct();
  }, [slug]);

  if (!product) {
    return (
      <div className="na-container" style={{ padding: '60px 24px', textAlign: 'center', color: '#B9B2A4' }}>
        Loading product details...
      </div>
    );
  }

  const durations = product.booking_durations_json
    ? typeof product.booking_durations_json === 'string'
      ? JSON.parse(product.booking_durations_json)
      : product.booking_durations_json
    : null;

  const astroTags = product.astro_tags_json
    ? typeof product.astro_tags_json === 'string'
      ? JSON.parse(product.astro_tags_json)
      : product.astro_tags_json
    : [];

  const activePrice =
    selectedDuration !== 'one_time' && durations?.[selectedDuration]?.price
      ? Number(durations[selectedDuration].price)
      : Number(product.effective_price || product.price);

  const handleAddToCart = async (goCheckout = false) => {
    if (!user) {
      navigate(`/auth?redirect=/shop/${slug}`);
      return;
    }
    await apiRequest('/shop/cart', {
      method: 'POST',
      body: { productId: product.id, quantity, bookingDuration: selectedDuration }
    });
    await refreshCart();
    if (goCheckout) navigate('/cart');
    else setStatusMsg('Added to your sacred cart');
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) return navigate('/auth');
    await apiRequest(`/shop/products/${product.id}/reviews`, {
      method: 'POST',
      body: reviewForm
    });
    setReviewForm({ rating: 5, title: '', comment: '' });
    loadProduct();
  };

  return (
    <div className="na-container" style={{ padding: '32px 24px 72px', position: 'relative', zIndex: 2 }}>
      <Link to="/shop" className="btn-ghost" style={{ marginBottom: 22 }}>
        <ArrowLeft size={15} /> BACK TO CELESTIAL SHOP
      </Link>

      <div className="grid-2" style={{ gap: 42, alignItems: 'start' }}>
        <div className="aura-card" style={{ padding: 18 }}>
          <img
            src={product.image_url}
            alt={product.name}
            style={{ width: '100%', maxHeight: 440, objectFit: 'cover', borderRadius: 10 }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div style={{ fontSize: '0.76rem', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
              {product.category_name}
            </div>
            <h1 className="font-display" style={{ fontSize: '1.9rem', lineHeight: 1.25, marginBottom: 10 }}>
              {product.name}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: '#F3DE9F', fontSize: '0.88rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Star size={15} fill="#D4AF37" color="#D4AF37" /> {Number(product.rating_avg || 4.8).toFixed(1)} ({product.rating_count} reviews)
              </span>
              <span style={{ color: product.stock_quantity > 0 ? '#7ee0ae' : '#f39588' }}>
                {product.stock_quantity > 0 ? `In Stock (${product.stock_quantity} available)` : 'Out of Stock'}
              </span>
            </div>
          </div>

          <p style={{ color: '#D5CEC0', lineHeight: 1.7, fontSize: '0.96rem' }}>{product.description}</p>

          {astroTags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {astroTags.map((tag) => (
                <span key={tag} className="gold-pill">{tag}</span>
              ))}
            </div>
          )}

          {/* Duration Plan Picker (Weekly / Monthly / Quarterly / Yearly) */}
          {product.is_bookable && durations && (
            <div className="aura-card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: '#F3DE9F', fontSize: '0.82rem', fontWeight: 600, letterSpacing: '0.07em' }}>
                <Calendar size={15} /> SELECT BOOKING / PURCHASE DURATION
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setSelectedDuration('one_time')}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    textAlign: 'left',
                    background: selectedDuration === 'one_time' ? 'rgba(212,175,55,0.16)' : 'rgba(255,255,255,0.03)',
                    border: selectedDuration === 'one_time' ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.08)',
                    color: '#F5F0E6'
                  }}
                >
                  <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>One-Time Purchase</div>
                  <div style={{ fontSize: '0.78rem', color: '#D4AF37' }}>₹{Number(product.effective_price).toFixed(0)}</div>
                </button>
                {Object.entries(durations).map(([key, info]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDuration(key)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      textAlign: 'left',
                      background: selectedDuration === key ? 'rgba(212,175,55,0.16)' : 'rgba(255,255,255,0.03)',
                      border: selectedDuration === key ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.08)',
                      color: '#F5F0E6'
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'capitalize' }}>
                      {key} ({info.days} Days)
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#D4AF37' }}>₹{Number(info.price).toFixed(0)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div className="font-display text-gold-light" style={{ fontSize: '1.85rem', fontWeight: 700 }}>
              ₹{activePrice.toFixed(0)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: '0.8rem', color: '#9D988E' }}>Qty:</label>
              <input
                type="number"
                min="1"
                max="20"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="aura-input"
                style={{ width: 72, padding: '7px 10px' }}
              />
            </div>
          </div>

          {statusMsg && (
            <div style={{ color: '#7ee0ae', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Check size={16} /> {statusMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button onClick={() => handleAddToCart(false)} className="btn-outline-gold" style={{ flex: 1 }}>
              <ShoppingBag size={16} /> ADD TO CART
            </button>
            <button onClick={() => handleAddToCart(true)} className="btn-gold" style={{ flex: 1 }}>
              <ShieldCheck size={16} /> BUY NOW
            </button>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <div className="grid-2" style={{ marginTop: 52, gap: 32, alignItems: 'start' }}>
        <div className="aura-card" style={{ padding: 24 }}>
          <h3 className="font-display text-gold-light" style={{ fontSize: '1.1rem', marginBottom: 16 }}>
            DEVOTEE &amp; CUSTOMER REVIEWS ({reviews.length})
          </h3>
          {reviews.length === 0 ? (
            <p style={{ color: '#9D988E', fontSize: '0.9rem' }}>Be the first to share your experience with this remedy.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {reviews.map((r) => (
                <div key={r.id} style={{ paddingBottom: 14, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong style={{ color: '#F3DE9F', fontSize: '0.9rem' }}>{r.author_name}</strong>
                    <span style={{ color: '#D4AF37', fontSize: '0.82rem' }}>{'★'.repeat(r.rating)}</span>
                  </div>
                  {r.title && <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 3 }}>{r.title}</div>}
                  <p style={{ color: '#B9B2A4', fontSize: '0.86rem', lineHeight: 1.5 }}>{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmitReview} className="aura-card" style={{ padding: 24 }}>
          <h3 className="font-display text-gold-light" style={{ fontSize: '1.1rem', marginBottom: 16 }}>
            WRITE A REVIEW
          </h3>
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label className="aura-label">Rating</label>
              <select
                className="aura-input"
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
              >
                <option value={5}>5 Stars — Transformative</option>
                <option value={4}>4 Stars — Very Helpful</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="aura-label">Title</label>
              <input
                className="aura-input"
                placeholder="Summary of your experience"
                value={reviewForm.title}
                onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
              />
            </div>
            <div>
              <label className="aura-label">Your Review</label>
              <textarea
                rows={3}
                className="aura-input"
                placeholder="Share how this remedy supported your ritual..."
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn-outline-gold">
              SUBMIT REVIEW
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
