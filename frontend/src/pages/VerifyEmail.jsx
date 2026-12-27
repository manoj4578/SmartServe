import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import authService from '../services/authService';
import { Logo } from '../components/common/Logo';
import {
  MailCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';

export const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();

  const initialEmail = searchParams.get('email') || '';
  const initialRole = searchParams.get('role') || 'customer';
  const emailSentParam = searchParams.get('emailSent');

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState(
    emailSentParam === '0'
      ? 'We could not send the OTP automatically. Please click Resend Code below.'
      : ''
  );
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(emailSentParam === '0' ? 0 : 60);
  const [doneState, setDoneState] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleOtpChange = (e) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(clean);
    if (error) setError('');
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your registered email address.');
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const data = await verifyEmail(cleanEmail, otp);
      if (data?.token && data?.user) {
        navigate('/dashboard', { replace: true });
        return;
      }
      setDoneState({
        title: data?.alreadyVerified ? 'Already Verified!' : 'Email Verified!',
        message: data?.requiresApproval
          ? 'Your email is confirmed! Our team will review and approve your provider profile shortly. You can sign in anytime to check your status.'
          : 'Your email address is verified. You can now sign in to your SmartServe account.',
      });
    } catch (err) {
      setError(err.message || 'Verification failed. Please double-check the 6-digit code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfo('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your email address first.');
      return;
    }
    setResending(true);
    try {
      const res = await authService.resendOtp(cleanEmail);
      setInfo(res.message || 'A fresh 6-digit code has been sent to your email.');
      setCooldown(res.data?.cooldownSeconds || 60);
      setOtp('');
    } catch (err) {
      setError(err.message || 'Could not resend OTP. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container" style={{ maxWidth: 460 }}>
        <div className="auth-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <Logo size="md" />
          </div>

          {doneState ? (
            <div className="success-feedback-box">
              <CheckCircle2 size={44} className="success-icon" />
              <h3>{doneState.title}</h3>
              <p>{doneState.message}</p>
              <Link
                to="/login"
                className="btn-auth-submit"
                style={{ display: 'inline-flex', marginTop: 20, textDecoration: 'none' }}
              >
                Continue to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="auth-header">
                <div className="otp-icon-badge" aria-hidden="true">
                  <MailCheck size={24} />
                </div>
                <h2>Verify your email</h2>
                <p>
                  Enter the 6-digit code sent to{' '}
                  {email ? <strong>{email}</strong> : 'your email address'}.
                  {initialRole === 'provider'
                    ? ' Admin review follows after verification.'
                    : ''}
                </p>
              </div>

              {error && (
                <div className="auth-error-banner" role="alert">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              {info && (
                <div className="prov-alert-box success" role="status" style={{ marginBottom: '1rem' }}>
                  <CheckCircle2 size={16} />
                  <span>{info}</span>
                </div>
              )}

              <form onSubmit={handleVerify} className="auth-form" noValidate>
                {!initialEmail && (
                  <div className="form-group">
                    <label htmlFor="verify-email-input">Email Address</label>
                    <input
                      id="verify-email-input"
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="form-input"
                    />
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="otp-code-input" style={{ textAlign: 'center', display: 'block' }}>
                    6-Digit Verification Code
                  </label>
                  <input
                    id="otp-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="••••••"
                    value={otp}
                    onChange={handleOtpChange}
                    className="form-input otp-code-input"
                    autoFocus
                  />
                  <span className="otp-hint-text">
                    Code expires in <strong>5 minutes</strong>. Check Spam / Junk if you don&apos;t see it.
                  </span>
                </div>

                <button
                  type="submit"
                  className="btn-auth-submit"
                  disabled={loading || otp.length !== 6}
                >
                  {loading ? (
                    <><Loader2 size={18} className="spin" /> Verifying…</>
                  ) : (
                    'Verify Email'
                  )}
                </button>
              </form>

              <div className="otp-resend-row">
                <span>Didn&apos;t receive the code?</span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending || cooldown > 0}
                  className="otp-resend-btn"
                >
                  <RefreshCw size={13} className={resending ? 'spin' : ''} aria-hidden="true" />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending…' : 'Resend Code'}
                </button>
              </div>

              <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                <Link to="/login" className="otp-back-link">
                  <ArrowLeft size={14} aria-hidden="true" /> Back to Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
