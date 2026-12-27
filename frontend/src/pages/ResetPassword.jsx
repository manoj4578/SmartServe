import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import authService from '../services/authService';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, ArrowLeft } from 'lucide-react';

export const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err.message || 'Could not reset password. The link may have expired.');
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

        {!token ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <AlertCircle size={40} color="#dc2626" style={{ margin: '0 auto 0.75rem' }} aria-hidden="true" />
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700, margin: '0 0 0.4rem' }}>
              Missing Reset Link
            </h1>
            <p style={{ color: '#52525b', fontSize: '0.9rem', margin: '0 0 1.25rem' }}>
              Please use the full link sent to your email, or request a new password reset link.
            </p>
            <Link to="/forgot-password" className="prov-primary-btn" style={{ textDecoration: 'none', display: 'inline-flex' }}>
              Request New Link
            </Link>
          </div>
        ) : done ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }} role="status">
            <CheckCircle2 size={44} color="#16a34a" style={{ margin: '0 auto 0.75rem' }} aria-hidden="true" />
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700, margin: '0 0 0.4rem' }}>
              Password Updated
            </h1>
            <p style={{ color: '#52525b', fontSize: '0.9rem', margin: '0 0 1.25rem' }}>
              Your password has been reset successfully. You can now sign in with your new password.
            </p>
            <Link to="/login" className="prov-primary-btn" style={{ textDecoration: 'none', display: 'inline-flex' }}>
              Sign In Now
            </Link>
          </div>
        ) : (
          <>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#09090b', margin: '0.25rem 0 0.4rem' }}>
              Create a new password
            </h1>
            <p style={{ color: '#52525b', fontSize: '0.92rem', margin: '0 0 1.35rem' }}>
              Choose a strong password of at least 6 characters for your SmartServe account.
            </p>

            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && (
                <div className="prov-alert-box error" role="alert">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="rp-password">New Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="rp-password"
                    type={showPwd ? 'text' : 'password'}
                    className="form-input"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter new password"
                    autoComplete="new-password"
                    disabled={loading}
                    style={{ width: '100%', paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', display: 'inline-flex',
                    }}
                  >
                    {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="rp-confirm">Confirm New Password</label>
                <input
                  id="rp-confirm"
                  type={showPwd ? 'text' : 'password'}
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  disabled={loading}
                  style={{ width: '100%' }}
                />
              </div>

              <button
                type="submit"
                className="prov-primary-btn"
                disabled={loading}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" /> Updating Password...
                  </>
                ) : (
                  <>
                    <Lock size={15} aria-hidden="true" /> Reset Password
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
};

export default ResetPassword;
