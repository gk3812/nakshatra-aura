import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Send, Sparkles, Plus, MessageSquare, ShoppingBag, Crown, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const SUGGESTED_PROMPTS = [
  'How do Rahu & Saturn affect my career growth this quarter?',
  'Analyze my 12th house Moon & Nazar vulnerability.',
  'What does my Kundli indicate for marriage and relationships?',
  'Give me my daily astrology prediction & lucky guidance.'
];

function renderInlineFormatting(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} style={{ color: '#F3DE9F', fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
      return (
        <em key={idx} style={{ color: '#B9B2A4' }}>
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}

function FormattedAstroReply({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} style={{ height: 4 }} />;
        if (/^#{1,3}\s+/.test(line)) {
          const clean = line.replace(/^#{1,3}\s+/, '');
          return (
            <div
              key={idx}
              className="font-display text-gold-light"
              style={{ fontSize: '0.98rem', letterSpacing: '0.05em', marginTop: 4 }}
            >
              {renderInlineFormatting(clean)}
            </div>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          const clean = line.replace(/^[-*•]\s+/, '');
          return (
            <div key={idx} style={{ display: 'flex', gap: 8, paddingLeft: 4 }}>
              <span style={{ color: '#D4AF37', fontWeight: 700 }}>•</span>
              <span>{renderInlineFormatting(clean)}</span>
            </div>
          );
        }
        return <div key={idx}>{renderInlineFormatting(line)}</div>;
      })}
    </div>
  );
}

export default function ChatPage() {
  const navigate = useNavigate();
  const { user, refreshCart } = useAuth();

  const [quota, setQuota] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sessionProducts, setSessionProducts] = useState({});
  const [latestKundli, setLatestKundli] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const loadChatMeta = async () => {
    if (!user) return;
    try {
      const [qData, sData, kData] = await Promise.all([
        apiRequest('/chat/quota'),
        apiRequest('/chat/sessions'),
        apiRequest('/kundli/my')
      ]);
      setQuota(qData);
      setSessions(sData.sessions || []);
      setLatestKundli((kData.reports || [])[0] || null);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadChatMeta();
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openSession = async (id) => {
    setActiveSessionId(id);
    setError('');
    const data = await apiRequest(`/chat/sessions/${id}`);
    setMessages(data.messages || []);
    const map = {};
    for (const p of data.products || []) map[p.id] = p;
    setSessionProducts((prev) => ({ ...prev, ...map }));
  };

  const startNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setError('');
  };

  const handleSend = async (textOverride) => {
    const question = (textOverride ?? input).trim();
    if (!question || sending) return;
    setError('');
    setSending(true);
    if (!textOverride) setInput('');

    const tempUserMsg = { id: `tmp-${Date.now()}`, sender: 'user', message: question };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await apiRequest('/chat/ask', {
        method: 'POST',
        body: {
          question,
          sessionId: activeSessionId,
          kundliId: latestKundli?.id || null
        }
      });

      setActiveSessionId(res.sessionId);
      const map = {};
      for (const p of res.recommendedProducts || []) map[p.id] = p;
      setSessionProducts((prev) => ({ ...prev, ...map }));

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          message: res.reply,
          recommended_product_ids_json: (res.recommendedProducts || []).map((p) => p.id)
        }
      ]);
      await loadChatMeta();
    } catch (err) {
      setError(err.message);
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
    } finally {
      setSending(false);
    }
  };

  const handleAddRecToCart = async (productId) => {
    await apiRequest('/shop/cart', { method: 'POST', body: { productId, quantity: 1 } });
    await refreshCart();
    navigate('/cart');
  };

  if (!user) {
    return (
      <div className="na-container" style={{ padding: '72px 24px', textAlign: 'center', position: 'relative', zIndex: 2 }}>
        <div className="aura-card-glow" style={{ maxWidth: 500, margin: '0 auto', padding: 36 }}>
          <Sparkles size={34} className="text-gold" style={{ margin: '0 auto 12px' }} />
          <h2 className="font-display text-gold-light" style={{ fontSize: '1.5rem', marginBottom: 10 }}>
            AI-POWERED VEDIC ASTROLOGER
          </h2>
          <p style={{ color: '#B9B2A4', lineHeight: 1.6, marginBottom: 22 }}>
            Sign in or register for free to unlock your daily complimentary AI Kundli consultation and personalized remedy guidance.
          </p>
          <Link to="/auth?redirect=/chat" className="btn-gold">
            SIGN IN TO CONSULT <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="na-container" style={{ padding: '28px 24px 60px', position: 'relative', zIndex: 2 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 24, alignItems: 'start' }} className="chat-layout">
        {/* Left Sidebar: Quota + Kundli Context + Saved Sessions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="aura-card-glow" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="gold-pill">{quota?.planName || 'Free Plan'}</span>
              <Crown size={16} className="text-gold" />
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#F3DE9F' }} className="font-display">
              {quota?.remainingToday ?? 1} / {quota?.dailyLimit ?? 1}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#9D988E', marginBottom: 12 }}>
              Questions remaining today
            </div>
            <Link to="/plans" className="btn-outline-gold" style={{ width: '100%', padding: '8px 12px', fontSize: '0.72rem' }}>
              UPGRADE CONSULTATION PLAN
            </Link>
          </div>

          {latestKundli ? (
            <div className="aura-card" style={{ padding: 16 }}>
              <div style={{ fontSize: '0.7rem', color: '#D4AF37', letterSpacing: '0.09em', marginBottom: 6 }}>
                ACTIVE BIRTH KUNDLI
              </div>
              <div style={{ fontWeight: 600, color: '#F5F0E6', marginBottom: 4 }}>{latestKundli.subject_name}</div>
              <div style={{ fontSize: '0.78rem', color: '#B9B2A4' }}>
                {latestKundli.ascendant_sign} • {latestKundli.nakshatra}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#F3DE9F', marginTop: 4 }}>
                Aura: {latestKundli.vulnerability_label}
              </div>
            </div>
          ) : (
            <div className="aura-card" style={{ padding: 16 }}>
              <div style={{ fontSize: '0.82rem', color: '#B9B2A4', marginBottom: 10 }}>
                Generate your Kundli first for hyper-accurate planetary responses.
              </div>
              <Link to="/" className="btn-outline-gold" style={{ width: '100%', fontSize: '0.72rem' }}>
                GENERATE KUNDLI
              </Link>
            </div>
          )}

          <div className="aura-card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="font-display text-gold-light" style={{ fontSize: '0.86rem' }}>CHAT HISTORY</span>
              <button onClick={startNewChat} className="btn-ghost" style={{ padding: '4px 9px', fontSize: '0.74rem' }}>
                <Plus size={13} /> NEW
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
              {sessions.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: '#847e72' }}>No past consultations yet.</div>
              ) : (
                sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => openSession(s.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 11px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: activeSessionId === s.id ? 'rgba(212,175,55,0.14)' : 'rgba(255,255,255,0.03)',
                      border: activeSessionId === s.id ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.06)',
                      color: '#E3DDD2'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600 }}>
                      <MessageSquare size={12} className="text-gold" /> {s.title}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#847e72', marginTop: 3 }}>
                      {s.topic} • {s.message_count} msgs
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="aura-card" style={{ display: 'flex', flexDirection: 'column', minHeight: 620, overflow: 'hidden' }}>
          <div style={{ padding: '18px 22px', borderBottom: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <Sparkles size={20} className="text-gold" />
            <div>
              <h1 className="font-display text-gold-light" style={{ fontSize: '1.1rem', letterSpacing: '0.07em' }}>
                ACHARYA VEDA • AI KUNDLI ASTROLOGER
              </h1>
              <div style={{ fontSize: '0.78rem', color: '#9D988E' }}>
                Context-aware Vedic guidance with personalized remedy recommendations
              </div>
            </div>
          </div>

          <div style={{ flex: 1, padding: 22, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {messages.length === 0 && (
              <div style={{ margin: 'auto 0', textAlign: 'center', padding: '24px 12px' }}>
                <div className="font-display text-gold-light" style={{ fontSize: '1.25rem', marginBottom: 8 }}>
                  ASK YOUR PERSONALIZED ASTROLOGY QUESTION
                </div>
                <p style={{ color: '#9D988E', fontSize: '0.9rem', maxWidth: 520, margin: '0 auto 22px' }}>
                  Your birth chart, Rashi, Nakshatra, and Aura Shield metrics are automatically analyzed for every answer.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, maxWidth: 640, margin: '0 auto' }}>
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => handleSend(prompt)}
                      className="btn-outline-gold"
                      style={{ textAlign: 'left', textTransform: 'none', letterSpacing: 0, fontSize: '0.82rem', padding: '12px 14px', lineHeight: 1.4 }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => {
              const isUser = m.sender === 'user';
              const recIds = m.recommended_product_ids_json
                ? Array.isArray(m.recommended_product_ids_json)
                  ? m.recommended_product_ids_json
                  : JSON.parse(m.recommended_product_ids_json || '[]')
                : [];
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: isUser ? 'flex-end' : 'flex-start',
                    maxWidth: '84%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div
                    style={{
                      padding: '14px 18px',
                      borderRadius: 12,
                      background: isUser
                        ? 'linear-gradient(135deg, rgba(212,175,55,0.22), rgba(168,137,72,0.16))'
                        : 'rgba(255,255,255,0.04)',
                      border: isUser ? '1px solid rgba(212,175,55,0.45)' : '1px solid rgba(255,255,255,0.08)',
                      color: '#F5F0E6',
                      fontSize: '0.92rem',
                      lineHeight: 1.65
                    }}
                  >
                    {isUser ? m.message : <FormattedAstroReply text={m.message} />}
                  </div>

                  {!isUser && recIds.length > 0 && (
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      {recIds.map((pid) => {
                        const prod = sessionProducts[pid];
                        if (!prod) return null;
                        return (
                          <div
                            key={pid}
                            className="aura-card"
                            style={{ padding: 12, display: 'flex', gap: 12, alignItems: 'center', maxWidth: 340 }}
                          >
                            <img
                              src={prod.image_url}
                              alt={prod.name}
                              style={{ width: 58, height: 50, objectFit: 'cover', borderRadius: 6 }}
                            />
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#F3DE9F' }}>{prod.name}</div>
                              <div style={{ fontSize: '0.76rem', color: '#B9B2A4' }}>₹{Number(prod.price).toFixed(0)}</div>
                            </div>
                            <button
                              onClick={() => handleAddRecToCart(prod.id)}
                              className="btn-gold"
                              style={{ padding: '7px 10px', fontSize: '0.68rem' }}
                            >
                              <ShoppingBag size={12} /> BUY
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            {sending && (
              <div style={{ color: '#D4AF37', fontSize: '0.85rem' }}>Acharya Veda is reading your planetary houses...</div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div
              style={{
                margin: '0 22px 12px',
                padding: '12px 14px',
                borderRadius: 8,
                background: 'rgba(226,109,92,0.14)',
                border: '1px solid rgba(226,109,92,0.35)',
                color: '#f39588',
                fontSize: '0.86rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap'
              }}
            >
              <span>{error}</span>
              <Link to="/plans" className="btn-gold" style={{ padding: '7px 14px', fontSize: '0.72rem' }}>
                UPGRADE PLAN
              </Link>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{
              padding: 16,
              borderTop: '1px solid rgba(212,175,55,0.18)',
              display: 'flex',
              gap: 10,
              background: 'rgba(13,15,20,0.85)'
            }}
          >
            <input
              className="aura-input"
              placeholder="Ask about your career, marriage, finances, or planetary remedies..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={sending} className="btn-gold" style={{ flexShrink: 0 }}>
              <Send size={15} /> ASK
            </button>
          </form>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .chat-layout { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
