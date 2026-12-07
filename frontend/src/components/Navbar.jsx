import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag, User, Sparkles, ShieldCheck, Menu, X, LogOut, Bell, ChevronDown } from 'lucide-react';
import { NakshatraLogo } from './CelestialOrnaments.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, cartCount, profileData, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = (profileData?.notifications || []).filter((n) => !n.is_read).length;

  const navItems = [
    { label: 'KUNDLI ANALYSIS', to: '/' },
    { label: 'SHOP', to: '/shop' },
    { label: 'AI ASTROLOGER', to: '/chat' },
    { label: 'PLANS', to: '/plans' },
    { label: 'WALLET', to: '/dashboard?tab=referral' }
  ];

  return (
    <header className="na-navbar">
      <div className="na-container">
        <div className="na-nav-inner">
          {/* Left Logo matching Image 2 */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 11, flexShrink: 0 }}>
            <NakshatraLogo size={42} />
            <div>
              <div className="font-display text-gold-light" style={{ fontSize: '0.96rem', letterSpacing: '0.18em', fontWeight: 600 }}>
                NAKSHATRA AURA
              </div>
              <div style={{ fontSize: '0.62rem', letterSpacing: '0.2em', color: '#8f8470', textTransform: 'uppercase' }}>
                Vedic Kundli &amp; Remedies
              </div>
            </div>
          </Link>

          {/* Center Nav Links */}
          <nav className="na-nav-links">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`na-nav-link ${active ? 'active' : ''}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/cart" className="btn-ghost" style={{ position: 'relative', padding: '8px 11px' }} title="Cart">
              <ShoppingBag size={17} className="text-gold-light" />
              {cartCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    background: '#D4AF37',
                    color: '#111',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    borderRadius: '999px',
                    minWidth: 18,
                    height: 18,
                    display: 'grid',
                    placeItems: 'center',
                    padding: '0 4px'
                  }}
                >
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <>
                <Link
                  to="/dashboard?tab=notifications"
                  className="btn-ghost"
                  style={{ position: 'relative', padding: '8px 10px' }}
                  title="Notifications"
                >
                  <Bell size={16} />
                  {unreadCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 3,
                        right: 4,
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: '#e26d5c'
                      }}
                    />
                  )}
                </Link>
                {user.role === 'admin' && (
                  <Link to="/admin" className="btn-outline-gold" style={{ padding: '8px 12px', fontSize: '0.72rem' }}>
                    <ShieldCheck size={14} /> ADMIN
                  </Link>
                )}
                <div ref={profileMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="btn-outline-gold"
                    style={{ padding: '8px 13px', fontSize: '0.74rem' }}
                  >
                    <User size={14} /> {user.full_name.split(' ')[0]} <ChevronDown size={13} />
                  </button>

                  {profileMenuOpen && (
                    <div
                      className="aura-card-glow"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        right: 0,
                        minWidth: 195,
                        padding: 8,
                        zIndex: 80,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4
                      }}
                    >
                      <Link
                        to="/dashboard"
                        onClick={() => setProfileMenuOpen(false)}
                        className="btn-ghost"
                        style={{ justifyContent: 'flex-start', width: '100%', fontSize: '0.78rem' }}
                      >
                        <User size={14} className="text-gold" /> Profile &amp; Dashboard
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          logout();
                          navigate('/auth');
                        }}
                        className="btn-ghost"
                        style={{ justifyContent: 'flex-start', width: '100%', fontSize: '0.78rem', color: '#f39588' }}
                      >
                        <LogOut size={14} /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/auth" className="btn-ghost" style={{ fontSize: '0.73rem', whiteSpace: 'nowrap', padding: '8px 10px' }}>
                  SIGN IN
                </Link>
                <Link to="/chat" className="btn-outline-gold" style={{ padding: '6px 10px', fontSize: '0.66rem', whiteSpace: 'nowrap' }}>
                  <Sparkles size={12} /> BOOK CONSULTATION
                </Link>
              </>
            )}

            <button
              className="btn-ghost mobile-menu-btn"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div
            style={{
              padding: '14px 0 20px',
              borderTop: '1px solid rgba(212,175,55,0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="na-nav-link"
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            {user?.role === 'admin' && (
              <Link to="/admin" className="na-nav-link text-gold" onClick={() => setMobileOpen(false)}>
                ADMIN PANEL
              </Link>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
