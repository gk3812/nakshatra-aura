import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, KeyRound, Smartphone, Sparkles, Gift } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginSuccess } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'otp'
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    referralCode: searchParams.get('ref') || '',
    dob: '',
    tob: '',
    pob: ''
  });
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [referrerName, setReferrerName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const redirectPath = searchParams.get('redirect') || '/dashboard';

  useEffect(() => {
    const ref = searchParams.get('ref');
    if (ref) {
      setMode('register');
      setRegForm((p) => ({ ...p, referralCode: ref }));
      apiRequest('/referrals/validate-code', { method: 'POST', body: { code: ref } })
        .then((d) => {
          if (d.valid) setReferrerName(d.referrerName);
        })
        .catch(() => {});
    }
  }, [searchParams]);

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/login', { method: 'POST', body: loginForm });
      await loginSuccess(res.token, res.user);
      navigate(res.user.role === 'admin' ? '/admin' : redirectPath);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/register', { method: 'POST', body: regForm });
      await loginSuccess(res.token, res.user);
      if (res.demoOtp) {
        setOtpIdentifier(regForm.mobile);
        setDemoOtpHint(res.demoOtp);
        setOtpSent(true);
        setMode('otp');
      } else {
        navigate(redirectPath);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/auth/otp/send', {
        method: 'POST',
        body: { identifier: otpIdentifier, purpose: 'login' }
      });
      setOtpSent(true);
      setDemoOtpHint(res.demoOtp || '');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/auth/otp/verify', {
        method: 'POST',
        body: { identifier: otpIdentifier, otpCode }
      });
      await loginSuccess(res.token, res.user);
      navigate(redirectPath);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="na-container" style={{ padding: '44px 24px 72px', position: 'relative', zIndex: 2 }}>
      <div className="aura-card-glow" style={{ maxWidth: 540, margin: '0 auto', padding: '32px 30px' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Sparkles size={26} className="text-gold" style={{ margin: '0 auto 8px' }} />
          <h1 className="font-display text-gold-light" style={{ fontSize: '1.55rem', letterSpacing: '0.08em' }}>
            NAKSHATRA AURA ACCOUNT
          </h1>
          <p style={{ fontSize: '0.86rem', color: '#9D988E', marginTop: 4 }}>
            Access your saved Kundli, daily free AI consultation &amp; referral wallet
          </p>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 22 }}>
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={mode === 'login' ? 'btn-gold' : 'btn-outline-gold'}
            style={{ padding: '9px 10px', fontSize: '0.72rem' }}
          >
            <KeyRound size={13} /> PASSWORD
          </button>
          <button
            type="button"
            onClick={() => { setMode('otp'); setError(''); }}
            className={mode === 'otp' ? 'btn-gold' : 'btn-outline-gold'}
            style={{ padding: '9px 10px', fontSize: '0.72rem' }}
          >
            <Smartphone size={13} /> OTP LOGIN
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={mode === 'register' ? 'btn-gold' : 'btn-outline-gold'}
            style={{ padding: '9px 10px', fontSize: '0.72rem' }}
          >
            <ShieldCheck size={13} /> REGISTER
          </button>
        </div>

        {error && (
          <div
            style={{
              background: 'rgba(226,109,92,0.14)',
              border: '1px solid rgba(226,109,92,0.35)',
              color: '#f39588',
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: '0.84rem',
              marginBottom: 16
            }}
          >
            {error}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handlePasswordLogin} style={{ display: 'grid', gap: 14 }}>
            <div>
              <label className="aura-label">Email or Mobile Number</label>
              <input
                className="aura-input"
                placeholder="aarav@nakshatraaura.com"
                value={loginForm.identifier}
                onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="aura-label">Password</label>
              <input
                type="password"
                className="aura-input"
                placeholder="••••••••"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                required
              />
            </div>
            <button type="submit" disabled={loading} className="btn-gold">
              {loading ? 'SIGNING IN...' : 'SIGN IN TO NAKSHATRA AURA'}
            </button>

            <div style={{ fontSize: '0.78rem', color: '#9D988E', background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8, border: '1px solid rgba(255,255,255,0.07)' }}>
              <div><strong className="text-gold-light">Demo Customer:</strong> aarav@nakshatraaura.com / User@123</div>
              <div><strong className="text-gold-light">Demo Admin:</strong> admin@nakshatraaura.com / Admin@123</div>
            </div>
          </form>
        )}

        {mode === 'otp' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <form onSubmit={handleSendOtp} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label className="aura-label">Registered Email or Mobile</label>
                <input
                  className="aura-input"
                  placeholder="9876543210 or email"
                  value={otpIdentifier}
                  onChange={(e) => setOtpIdentifier(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-outline-gold">
                {otpSent ? 'RESEND OTP' : 'SEND 6-DIGIT OTP'}
              </button>
            </form>

            {otpSent && (
              <form onSubmit={handleVerifyOtp} style={{ display: 'grid', gap: 12, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                {demoOtpHint && (
                  <div className="gold-pill" style={{ justifyContent: 'center' }}>
                    Verification OTP (Dev Preview): <strong>{demoOtpHint}</strong>
                  </div>
                )}
                <div>
                  <label className="aura-label">Enter 6-Digit OTP</label>
                  <input
                    className="aura-input"
                    placeholder="6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn-gold">
                  VERIFY OTP &amp; CONTINUE
                </button>
              </form>
            )}
          </div>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} style={{ display: 'grid', gap: 12 }}>
            {referrerName && (
              <div className="gold-pill" style={{ justifyContent: 'center' }}>
                <Gift size={14} /> Invited by {referrerName} — 10% First Purchase Discount Unlocked!
              </div>
            )}
            <div className="grid-2" style={{ gap: 10 }}>
              <div>
                <label className="aura-label">Full Name</label>
                <input
                  className="aura-input"
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="aura-label">Mobile Number</label>
                <input
                  className="aura-input"
                  value={regForm.mobile}
                  onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div>
                <label className="aura-label">Email Address</label>
                <input
                  type="email"
                  className="aura-input"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="aura-label">Password</label>
                <input
                  type="password"
                  className="aura-input"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  required
                />
              </div>
            </div>

            <div style={{ borderTop: '1px solid rgba(212,175,55,0.16)', paddingTop: 10, marginTop: 4 }}>
              <div style={{ fontSize: '0.74rem', color: '#D4AF37', marginBottom: 8, letterSpacing: '0.07em' }}>
                BIRTH DETAILS FOR KUNDLI (OPTIONAL NOW, EDITABLE LATER)
              </div>
              <div className="grid-3" style={{ gap: 10 }}>
                <input
                  type="date"
                  className="aura-input"
                  value={regForm.dob}
                  onChange={(e) => setRegForm({ ...regForm, dob: e.target.value })}
                />
                <input
                  type="time"
                  className="aura-input"
                  value={regForm.tob}
                  onChange={(e) => setRegForm({ ...regForm, tob: e.target.value })}
                />
                <input
                  className="aura-input"
                  placeholder="Birthplace"
                  value={regForm.pob}
                  onChange={(e) => setRegForm({ ...regForm, pob: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="aura-label">Referral Code (Optional — Get 10% Off First Order)</label>
              <input
                className="aura-input"
                placeholder="e.g. AARAV108"
                value={regForm.referralCode}
                onChange={(e) => setRegForm({ ...regForm, referralCode: e.target.value.toUpperCase() })}
              />
            </div>

            <button type="submit" disabled={loading} className="btn-gold">
              {loading ? 'CREATING ACCOUNT...' : 'CREATE ACCOUNT & GET FREE DAILY CONSULTATION'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
