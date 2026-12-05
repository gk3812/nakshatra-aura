import React, { useState } from 'react';
import { ShieldCheck, CreditCard, Smartphone, X, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RazorpayModal({ paymentInfo, onClose, onSuccess }) {
  const { user } = useAuth();
  const [selectedGateway, setSelectedGateway] = useState('razorpay');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  if (!paymentInfo) return null;

  const handlePayWithGateway = async () => {
    setProcessing(true);
    setError('');
    try {
      const initRes = await apiRequest('/checkout/initiate-gateway', {
        method: 'POST',
        body: {
          paymentId: paymentInfo.paymentId,
          gateway: selectedGateway
        }
      });

      if (initRes.gateway === 'phonepe') {
        if (!initRes.redirectUrl) {
          throw new Error('PhonePe did not return a redirect URL');
        }
        window.location.href = initRes.redirectUrl;
        return;
      }

      if (initRes.gateway === 'razorpay') {
        if (!window.Razorpay) {
          throw new Error('Razorpay Checkout SDK failed to load. Please check your internet connection.');
        }

        const options = {
          key: initRes.keyId,
          amount: initRes.amount,
          currency: initRes.currency || 'INR',
          name: 'Nakshatra Aura',
          description: 'Vedic Kundli, Consultation & Celestial Remedies',
          order_id: initRes.gatewayOrderId,
          prefill: {
            name: user?.full_name || '',
            email: user?.email || '',
            contact: user?.mobile || ''
          },
          theme: {
            color: '#D4AF37'
          },
          handler: async (response) => {
            try {
              const verified = await apiRequest('/checkout/verify-payment', {
                method: 'POST',
                body: {
                  paymentId: paymentInfo.paymentId,
                  gatewayOrderId: response.razorpay_order_id,
                  gatewayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                  paymentMethod: 'upi'
                }
              });
              onSuccess(verified);
            } catch (err) {
              setError(err.message || 'Payment signature verification failed');
              setProcessing(false);
            }
          },
          modal: {
            ondismiss: () => {
              setProcessing(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (resp) => {
          setError(resp.error?.description || 'Razorpay payment failed');
          setProcessing(false);
        });
        rzp.open();
      }
    } catch (err) {
      setError(err.message || 'Could not start payment gateway');
      setProcessing(false);
    }
  };

  return (
    <div className="na-modal-backdrop">
      <div className="aura-card-glow" style={{ width: '100%', maxWidth: 460, padding: 28, position: 'relative' }}>
        <button
          onClick={onClose}
          className="btn-ghost"
          style={{ position: 'absolute', top: 14, right: 14, padding: 6 }}
          aria-label="Close"
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <ShieldCheck size={24} className="text-gold" />
          <div>
            <div className="font-display text-gold-light" style={{ fontSize: '1.05rem', letterSpacing: '0.08em' }}>
              NAKSHATRA AURA • SECURE CHECKOUT
            </div>
            <div style={{ fontSize: '0.75rem', color: '#9D988E' }}>
              Select your preferred payment gateway
            </div>
          </div>
        </div>

        <div
          style={{
            background: 'rgba(212,175,55,0.09)',
            border: '1px solid rgba(212,175,55,0.28)',
            borderRadius: 8,
            padding: '14px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 18
          }}
        >
          <span style={{ fontSize: '0.86rem', color: '#C8C1B3' }}>Payable Amount</span>
          <span className="font-display text-gold-light" style={{ fontSize: '1.45rem', fontWeight: 700 }}>
            ₹{Number(paymentInfo.amount).toFixed(2)}
          </span>
        </div>

        <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
          <button
            type="button"
            onClick={() => setSelectedGateway('razorpay')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              borderRadius: 10,
              cursor: 'pointer',
              background: selectedGateway === 'razorpay' ? 'rgba(212,175,55,0.16)' : 'rgba(255,255,255,0.03)',
              border: selectedGateway === 'razorpay' ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.09)',
              color: '#F5F0E6',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <CreditCard size={20} className="text-gold" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Razorpay Checkout</div>
                <div style={{ fontSize: '0.75rem', color: '#9D988E' }}>UPI, Credit/Debit Cards, NetBanking, Wallets</div>
              </div>
            </div>
            <span className="gold-pill">INSTANT</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedGateway('phonepe')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              borderRadius: 10,
              cursor: 'pointer',
              background: selectedGateway === 'phonepe' ? 'rgba(212,175,55,0.16)' : 'rgba(255,255,255,0.03)',
              border: selectedGateway === 'phonepe' ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.09)',
              color: '#F5F0E6',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Smartphone size={20} className="text-gold" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>PhonePe Payment Gateway</div>
                <div style={{ fontSize: '0.75rem', color: '#9D988E' }}>PhonePe App, UPI QR, BHIM &amp; Cards</div>
              </div>
            </div>
            <span className="gold-pill">UPI</span>
          </button>
        </div>

        {error && (
          <div style={{ color: '#f39588', fontSize: '0.84rem', marginBottom: 12, lineHeight: 1.45 }}>
            {error}
          </div>
        )}

        <button onClick={handlePayWithGateway} disabled={processing} className="btn-gold" style={{ width: '100%' }}>
          {processing
            ? 'CONNECTING TO GATEWAY...'
            : `PAY ₹${Number(paymentInfo.amount).toFixed(2)} VIA ${selectedGateway.toUpperCase()}`}
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
