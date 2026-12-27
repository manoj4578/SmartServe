import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/common/Logo';
import GoogleSignInButton from '../components/common/GoogleSignInButton';
import {
  Search, Shield, Star, Zap, ArrowRight,
  Eye, EyeOff, AlertCircle, Users, Settings,
  Droplets, Wind, Sparkles, Home, Hammer, Cpu,
} from 'lucide-react';

const FEATURES = [
  { icon: Search, text: 'Easy search across trusted home service categories' },
  { icon: Shield, text: 'Admin-verified, background-checked professionals' },
  { icon: Star,   text: 'Verified ratings and reviews from customers' },
  { icon: Zap,    text: 'Real-time booking updates & provider chat' },
];

const SERVICE_TICKER = [
  { icon: Droplets, label: 'Plumbing' },
  { icon: Zap,      label: 'Electrical' },
  { icon: Wind,     label: 'AC Repair' },
  { icon: Sparkles, label: 'Cleaning' },
  { icon: Home,     label: 'Maid' },
  { icon: Hammer,   label: 'Carpentry' },
  { icon: Cpu,      label: 'Appliance Repair' },
];

const ROLES = [
  {
    key: 'customer',
    icon: Users,
    label: 'Customer',
    desc: 'Book home services',
    color: '#E97316',
    bg: '#FFF7ED',
    border: '#FED7AA',
  },
  {
    key: 'provider',
    icon: Zap,
    label: 'Provider',
    desc: 'Offer your skills',
    color: '#16A34A',
    bg: '#F0FDF4',
    border: '#BBF7D0',
  },
  {
    key: 'admin',
    icon: Settings,
    label: 'Admin',
    desc: 'Manage platform',
    color: '#7C3AED',
    bg: '#F5F3FF',
    border: '#DDD6FE',
  },
];

export const Login = () => {
  const { login }  = useAuth();
  const navigate   = useNavigate();
  const location   = useLocation();
  const from       = location.state?.from?.pathname || '/dashboard';

  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error,        setError]        = useState('');
  const [loading,      setLoading]      = useState(false);
  const [activeRole,     setActiveRole]     = useState(null);
  const [activeFeature,  setActiveFeature]  = useState(0);
  const [pausedFeature,  setPausedFeature]  = useState(false);
  const [verifyEmailLink, setVerifyEmailLink] = useState(null);
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  useEffect(() => {
    if (pausedFeature) return undefined;
    const timer = setInterval(() => {
      setActiveFeature((prev) => (prev + 1) % FEATURES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [pausedFeature]);

  const handleRoleSelect = (role) => {
    const wasAdmin = activeRole === 'admin';
    setActiveRole(role.key);
    setError('');
    if (role.key === 'admin') {
      setEmail('admin@smartserve.com');
      setPassword('');
    } else if (wasAdmin) {
      setEmail('');
      setPassword('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setVerifyEmailLink(null);

    if (!activeRole) {
      setError('Please select your login profile (Customer, Provider, or Admin) before signing in.');
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      const resp = err.raw?.response?.data;
      if (resp?.requiresVerification && resp?.email) {
        setVerifyEmailLink(`/verify-email?email=${encodeURIComponent(resp.email)}`);
      }
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split" role="main">

      {/* ── Left brand panel ───────────────────────────────── */}
      <div className="login-brand-panel lb-animated-panel" aria-hidden="true">
        {/* Ambient animated background layers */}
        <div className="lb-grid-bg" />
        <div className="lb-glow-orb lb-glow-orb--1" />
        <div className="lb-glow-orb lb-glow-orb--2" />
        <div className="lb-orbit-ring" />

        <div style={{ position: 'relative', zIndex: 2 }}>
          <Logo variant="white" size="md" />
        </div>

        <div className="login-brand-body" style={{ position: 'relative', zIndex: 2 }}>
          <h1 className="login-brand-headline lb-enter lb-delay-1">
            Your home,<br />
            <span className="lb-shimmer-text">expertly cared for.</span>
          </h1>
          <p className="login-brand-sub lb-enter lb-delay-2">
            Find verified professionals for every home service.
            Book in seconds.
          </p>

          <ul
            className="login-feature-list lb-feature-list"
            aria-label="Platform features"
            onMouseLeave={() => setPausedFeature(false)}
          >
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              const isActive = activeFeature === i;
              return (
                <li
                  key={i}
                  className={`login-feature-item lb-feature-item lb-enter ${isActive ? 'is-active' : ''}`}
                  style={{ animationDelay: `${0.22 + i * 0.08}s` }}
                  onMouseEnter={() => {
                    setPausedFeature(true);
                    setActiveFeature(i);
                  }}
                >
                  <span className="lb-feature-bar" aria-hidden="true" />
                  <span className="login-feature-icon lb-feature-icon">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <span>{f.text}</span>
                </li>
              );
            })}
          </ul>

          {/* Smooth drifting service chips marquee */}
          <div className="lb-ticker-wrap">
            <div className="lb-ticker-track">
              {[...SERVICE_TICKER, ...SERVICE_TICKER].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <span key={idx} className="lb-ticker-chip">
                    <Icon size={12} aria-hidden="true" />
                    {item.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Testimonial */}
        <figure className="login-testimonial">
          <blockquote>
            "SmartServe ka AC repair service bohot badhiya tha! Same day mein technician aa gaya."
          </blockquote>
          <figcaption>
            <div className="testimonial-avatar" aria-hidden="true">P</div>
            <div>
              <strong>Priya Sharma</strong>
              <span>Customer · New Delhi</span>
            </div>
          </figcaption>
        </figure>

        <div className="login-brand-shape" aria-hidden="true" />
      </div>

      {/* ── Right form panel ───────────────────────────────── */}
      <div className="login-form-panel">
        <div className="login-form-container">

          {/* Mobile logo */}
          <Logo size="sm" className="login-mobile-logo" />

          <div className="login-form-header">
            <h2>Welcome back</h2>
            <p>Sign in to your SmartServe account</p>
          </div>

          {/* ── Role selector cards ── */}
          <div className="login-role-section">
            <p className="login-role-label">Sign in as</p>
            <div className="login-role-cards">
              {ROLES.map((role) => {
                const Icon = role.icon;
                const isActive = activeRole === role.key;
                return (
                  <button
                    key={role.key}
                    type="button"
                    className={`login-role-card${isActive ? ' login-role-card--active' : ''}`}
                    style={isActive ? {
                      borderColor: role.color,
                      background: role.bg,
                    } : {}}
                    onClick={() => handleRoleSelect(role)}
                    aria-pressed={isActive}
                  >
                    <span
                      className="login-role-icon"
                      style={{ color: role.color, background: role.bg }}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="login-role-name" style={isActive ? { color: role.color } : {}}>
                      {role.label}
                    </span>
                    <span className="login-role-desc">{role.desc}</span>
                    {isActive && (
                      <span className="login-role-check" style={{ background: role.color }}>✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Divider ── */}
          <div className="login-divider">
            <span>Enter your credentials</span>
          </div>

          {/* Error */}
          {error && (
            <div className="login-error-banner" role="alert" aria-live="polite" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.45rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={16} aria-hidden="true" />
                <span>{error}</span>
              </div>
              {verifyEmailLink && (
                <Link
                  to={verifyEmailLink}
                  style={{ fontSize: '0.82rem', fontWeight: 700, color: '#b45309', textDecoration: 'underline', marginLeft: 24 }}
                >
                  Verify Email with OTP →
                </Link>
              )}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="login-form" autoComplete="off" noValidate>
            <div className="lf-group">
              <label htmlFor="login-email" className="lf-label">Email address</label>
              <input
                id="login-email"
                name="login_email_field"
                type="email"
                className="lf-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFieldsUnlocked(true)}
                onMouseDown={() => setFieldsUnlocked(true)}
                readOnly={!fieldsUnlocked}
                placeholder="name@example.com"
                required
                autoComplete="off"
                aria-required="true"
                style={{ cursor: 'text' }}
              />
            </div>

            <div className="lf-group">
              <div className="lf-label-row">
                <label htmlFor="login-password" className="lf-label">Password</label>
                <Link to="/forgot-password" className="lf-forgot">
                  Forgot password?
                </Link>
              </div>
              <div className="lf-password-wrap">
                <input
                  id="login-password"
                  name="login_password_field"
                  type={showPassword ? 'text' : 'password'}
                  className="lf-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFieldsUnlocked(true)}
                  onMouseDown={() => setFieldsUnlocked(true)}
                  readOnly={!fieldsUnlocked}
                  placeholder="Enter your password"
                  required
                  autoComplete="new-password"
                  aria-required="true"
                  style={{ cursor: 'text' }}
                />
                <button
                  type="button"
                  className="lf-eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="lf-submit"
              disabled={loading || !email || !password}
              aria-busy={loading}
            >
              {loading
                ? <><span className="lf-spinner" aria-hidden="true" /> Signing in…</>
                : <><span>Sign In{activeRole ? ` as ${ROLES.find(r => r.key === activeRole)?.label}` : ''}</span><ArrowRight size={17} aria-hidden="true" /></>
              }
            </button>
          </form>

          {activeRole !== 'admin' && (
            <>
              <div className="login-divider" style={{ margin: '1.15rem 0 0.85rem' }}>
                <span>or</span>
              </div>
              <GoogleSignInButton
                role={activeRole === 'provider' ? 'provider' : 'customer'}
                onSuccess={() => navigate(from, { replace: true })}
                onError={(msg) => setError(msg)}
              />
            </>
          )}

          {/* Register links */}
          <div className="login-register-section">
            <p className="login-register-label">New to SmartServe?</p>
            <div className="login-register-btns">
              <Link to="/register" className="lreg-btn">
                <Users size={15} aria-hidden="true" />
                Register as Customer
              </Link>
              <Link to="/register?role=provider" className="lreg-btn lreg-provider">
                <Zap size={15} aria-hidden="true" />
                Apply as Provider
              </Link>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Login;
