import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import authService from '../services/authService';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Loader2, Send } from 'lucide-react';

export const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Please enter your registered email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await authService.forgotPassword(trimmed);
      setSent(true);
    } catch (err) {
      setError(err.message || 'Could not send reset link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="dashboard-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 140px)' }}>
      <div className="dash-card" style={{ width: '100%', maxWidth: 460, padding: '2rem' }}>
        <Link to="/login" className="bk-back-link" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          <ArrowLeft size={15} aria-hidden="true" /> Back to Sign In
        </Link>

        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#09090b', margin: '0.25rem 0 0.4rem' }}>
          Forgot password?
        </h1>
        <p style={{ color: '#52525b', fontSize: '0.92rem', margin: '0 0 1.35rem', lineHeight: 1.5 }}>
          Enter your registered email address and we&apos;ll send you a secure link to reset your password.
        </p>

        {sent ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }} role="status">
            <CheckCircle2 size={44} color="#16a34a" style={{ margin: '0 auto 0.75rem' }} aria-hidden="true" />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#09090b', margin: '0 0 0.4rem' }}>
              Check your email
            </h2>
            <p style={{ color: '#52525b', fontSize: '0.9rem', lineHeight: 1.5, margin: '0 0 1.25rem' }}>
              If an account exists for <strong>{email}</strong>, a password reset link has been sent.
              The link expires in <strong>15 minutes</strong>.
            </p>
            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/login" className="prov-primary-btn" style={{ textDecoration: 'none' }}>
                Return to Login
              </Link>
              <button
                type="button"
                className="addr-btn addr-btn--outline"
                onClick={() => {
                  setSent(false);
                  setEmail('');
                }}
              >
                Try another email
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {error && (
              <div className="prov-alert-box error" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="fp-email">Email Address</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="fp-email"
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="name@example.com"
                  autoComplete="email"
                  disabled={loading}
                  style={{ width: '100%', paddingLeft: '2.3rem' }}
                />
                <Mail
                  size={16}
                  color="#71717a"
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="prov-primary-btn"
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="spin" aria-hidden="true" /> Sending Reset Link...
                </>
              ) : (
                <>
                  <Send size={15} aria-hidden="true" /> Send Reset Link
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </main>
  );
};

export default ForgotPassword;
