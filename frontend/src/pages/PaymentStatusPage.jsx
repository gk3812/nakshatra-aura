import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PaymentStatusPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshCart, refreshMe } = useAuth();

  const [status, setStatus] = useState('verifying'); // verifying | success | failed
  const [message, setMessage] = useState('Verifying your payment with PhonePe...');
  const [txRef, setTxRef] = useState('');

  useEffect(() => {
    const txId = searchParams.get('txId');
    if (!txId) {
      setStatus('failed');
      setMessage('Missing transaction reference.');
      return;
    }

    apiRequest(`/checkout/phonepe-status/${txId}`)
      .then(async (res) => {
        if (res.verified) {
          setStatus('success');
          setTxRef(res.gatewayPaymentId);
          setMessage('Payment confirmed and your order/subscription is now active.');
          await refreshCart();
          await refreshMe();
        } else {
          setStatus('failed');
          setMessage(res.error || 'Payment was not completed.');
        }
      })
      .catch((err) => {
        setStatus('failed');
        setMessage(err.message || 'Payment verification failed.');
      });
  }, [searchParams, refreshCart, refreshMe]);

  return (
    <div className="na-container" style={{ padding: '72px 24px', position: 'relative', zIndex: 2 }}>
      <div className="aura-card-glow" style={{ maxWidth: 520, margin: '0 auto', padding: 36, textAlign: 'center' }}>
        {status === 'verifying' && <Loader2 size={48} className="text-gold" style={{ margin: '0 auto 14px' }} />}
        {status === 'success' && <CheckCircle2 size={52} color="#7ee0ae" style={{ margin: '0 auto 14px' }} />}
        {status === 'failed' && <XCircle size={52} color="#f39588" style={{ margin: '0 auto 14px' }} />}

        <h1 className="font-display text-gold-light" style={{ fontSize: '1.5rem', marginBottom: 10 }}>
          {status === 'verifying' ? 'VERIFYING PAYMENT' : status === 'success' ? 'PAYMENT CONFIRMED' : 'PAYMENT FAILED'}
        </h1>
        <p style={{ color: '#C8C1B3', marginBottom: 14 }}>{message}</p>
        {txRef && (
          <p style={{ fontSize: '0.85rem', color: '#9D988E', marginBottom: 20 }}>
            Transaction ID: <strong className="text-gold-light">{txRef}</strong>
          </p>
        )}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button onClick={() => navigate('/dashboard')} className="btn-gold">GO TO DASHBOARD</button>
          <button onClick={() => navigate('/shop')} className="btn-outline-gold">BACK TO SHOP</button>
        </div>
      </div>
    </div>
  );
}
