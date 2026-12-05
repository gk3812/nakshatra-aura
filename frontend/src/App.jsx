import React from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CelestialCornerOrnaments } from './components/CelestialOrnaments.jsx';
import Navbar from './components/Navbar.jsx';
import HomePage from './pages/HomePage.jsx';
import ShopPage from './pages/ShopPage.jsx';
import ProductDetailPage from './pages/ProductDetailPage.jsx';
import CartCheckoutPage from './pages/CartCheckoutPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import PlansPage from './pages/PlansPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CustomerDashboardPage from './pages/CustomerDashboardPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import PaymentStatusPage from './pages/PaymentStatusPage.jsx';

function Footer() {
  return (
    <footer
      style={{
        borderTop: '1px solid rgba(212,175,55,0.2)',
        background: 'rgba(9,10,14,0.94)',
        padding: '32px 0',
        position: 'relative',
        zIndex: 2
      }}
    >
      <div className="na-container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
        <div>
          <div className="font-display text-gold-light" style={{ letterSpacing: '0.16em', fontSize: '0.95rem' }}>
            NAKSHATRA AURA
          </div>
          <div style={{ fontSize: '0.78rem', color: '#847e72', marginTop: 4 }}>
            Vedic Kundli, AI Astrology Consultations &amp; Celestial Remedies • Developed for Apricorn Solutions Proposal
          </div>
        </div>
        <div style={{ display: 'flex', gap: 18, fontSize: '0.78rem', color: '#B9B2A4' }}>
          <Link to="/">Kundli Analysis</Link>
          <Link to="/shop">Celestial Shop</Link>
          <Link to="/chat">AI Astrologer</Link>
          <Link to="/plans">Subscriptions</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="cosmic-shell" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          <CelestialCornerOrnaments />
          <Navbar />
          <main style={{ flex: 1 }}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/shop/:slug" element={<ProductDetailPage />} />
              <Route path="/cart" element={<CartCheckoutPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/plans" element={<PlansPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/dashboard" element={<CustomerDashboardPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/payment-status" element={<PaymentStatusPage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
