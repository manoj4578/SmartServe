import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { categoryService } from '../services/categoryService';
import { Logo } from '../components/common/Logo';
import GoogleSignInButton from '../components/common/GoogleSignInButton';
import {
  UserCheck,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', 'temp-mail.org', 'guerrillamail.com',
  'guerrillamail.net', '10minutemail.com', 'yopmail.com', 'trashmail.com',
  'throwawaymail.com', 'fakeinbox.com', 'sharklasers.com', 'getnada.com',
  'dispostable.com', 'maildrop.cc', 'mohmal.com',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

const validateEmailLive = (raw) => {
  const trimmed = String(raw || '').trim().toLowerCase();
  if (!trimmed) return { valid: false, error: '' };
  if (!EMAIL_REGEX.test(trimmed)) {
    return { valid: false, error: 'Enter a valid email address (e.g. name@gmail.com)' };
  }
  const domain = trimmed.split('@')[1];
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return { valid: false, error: 'Temporary or disposable email addresses are not allowed.' };
  }
  return { valid: true, error: '' };
};

export const Register = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'provider' ? 'provider' : 'customer';

  const [activeTab, setActiveTab] = useState(initialRole);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    // Provider-only fields
    categoryId: '',
    experienceYears: 2,
    hourlyRate: 500,
    bio: '',
    city: '',
    state: '',
    pincode: '',
  });

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successNotice, setSuccessNotice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  const { registerCustomer, registerProvider } = useAuth();
  const navigate = useNavigate();

  // ── Fetch categories from the database ──────────────────
  useEffect(() => {
    const fetchCategories = async () => {
      setCategoriesLoading(true);
      try {
        const res = await categoryService.getAll();
        const cats = res.data?.categories || [];
        setCategories(cats);
        if (cats.length > 0) {
          setFormData((prev) => ({ ...prev, categoryId: String(cats[0].id) }));
        }
      } catch {
        setCategories([]);
      } finally {
        setCategoriesLoading(false);
      }
    };
    fetchCategories();
  }, []);

  const handleChange = (e) => {
    let { name, value } = e.target;

    // Real-time Indian phone sanitization: digits only, max 10
    if (name === 'phone') {
      value = value.replace(/\D/g, '').slice(0, 10);
      if (value.length > 0 && !/^[6-9]\d{9}$/.test(value)) {
        setFieldErrors((prev) => ({
          ...prev,
          phone: value.length < 10
            ? `Enter 10-digit mobile number (${value.length}/10)`
            : 'Mobile number must start with 6, 7, 8, or 9',
        }));
      } else {
        setFieldErrors((prev) => ({ ...prev, phone: '' }));
      }
    } else if (name === 'email') {
      const check = validateEmailLive(value);
      setFieldErrors((prev) => ({ ...prev, email: check.error }));
    } else if (name === 'password') {
      const strong =
        value.length >= 8 &&
        /[A-Z]/.test(value) &&
        /[a-z]/.test(value) &&
        /\d/.test(value) &&
        /[^A-Za-z0-9]/.test(value);
      setFieldErrors((prev) => ({
        ...prev,
        password: value.length > 0 && !strong
          ? 'Meet all 5 password requirements below'
          : '',
      }));
    } else if (name === 'pincode') {
      // Real-time pincode validation: digits only, max 6
      value = value.replace(/\D/g, '').slice(0, 6);
      if (value.length > 0 && value.length < 6) {
        setFieldErrors((prev) => ({
          ...prev,
          pincode: `Pincode must be exactly 6 digits (${value.length}/6)`,
        }));
      } else {
        setFieldErrors((prev) => ({ ...prev, pincode: '' }));
      }
    } else if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const isEmailValid = validateEmailLive(formData.email).valid;
  const isPhoneValid = /^[6-9]\d{9}$/.test(formData.phone);
  const pwdChecks = {
    len: formData.password.length >= 8,
    upper: /[A-Z]/.test(formData.password),
    lower: /[a-z]/.test(formData.password),
    num: /\d/.test(formData.password),
    sym: /[^A-Za-z0-9]/.test(formData.password),
  };
  const isPwdStrong = Object.values(pwdChecks).every(Boolean);

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setError('');
    setFieldErrors({});
    setSuccessNotice(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSuccessNotice(null);
    setLoading(true);

    try {
      if (activeTab === 'customer') {
        const resData = await registerCustomer({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          phone: formData.phone,
        });
        if (resData?.requiresVerification) {
          const params = new URLSearchParams({
            email: resData.email || formData.email,
            role: 'customer',
            emailSent: resData.emailSent === false ? '0' : '1',
          });
          navigate(`/verify-email?${params.toString()}`);
          return;
        }
        navigate('/dashboard');
      } else {
        if (formData.pincode && formData.pincode.length !== 6) {
          setFieldErrors((prev) => ({
            ...prev,
            pincode: 'Pincode must be exactly 6 digits',
          }));
          setError('Please fix the pincode before submitting.');
          setLoading(false);
          return;
        }

        const resData = await registerProvider({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          phone: formData.phone,
          categoryId: formData.categoryId ? Number(formData.categoryId) : undefined,
          experienceYears: Number(formData.experienceYears) || 0,
          hourlyRate: Number(formData.hourlyRate) || 0,
          bio: formData.bio,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
        });
        if (resData?.requiresVerification) {
          const params = new URLSearchParams({
            email: resData.email || formData.email,
            role: 'provider',
            emailSent: resData.emailSent === false ? '0' : '1',
          });
          navigate(`/verify-email?${params.toString()}`);
          return;
        }
        setSuccessNotice(
          'Your Service Provider application has been submitted! You can sign in to check your approval status and update your profile, but you will only appear publicly and accept bookings after Admin approval.'
        );
      }
    } catch (err) {
      if (err.errors && Array.isArray(err.errors)) {
        const fe = {};
        err.errors.forEach(({ field, message }) => {
          fe[field] = message;
        });
        setFieldErrors(fe);
        setError('Please fix the errors below and try again.');
      } else {
        setError(err.message || 'Registration failed. Please check your inputs.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container" style={{ maxWidth: 560 }}>
        <div className="auth-card register-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <Logo size="md" />
          </div>
          <div className="auth-header">
            <h2>Join SmartServe</h2>
            <p>Select your account type to get started</p>
          </div>

          {/* Role Tabs */}
          <div className="role-switch-tabs">
            <button
              type="button"
              className={`role-tab ${activeTab === 'customer' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('customer')}
            >
              <UserCheck size={18} />
              <span>Customer</span>
            </button>
            <button
              type="button"
              className={`role-tab ${activeTab === 'provider' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('provider')}
            >
              <Briefcase size={18} />
              <span>Service Provider</span>
            </button>
          </div>

          {/* Provider approval notice */}
          {activeTab === 'provider' && (
            <div className="approval-warning-box" role="note">
              <span className="approval-warning-icon" aria-hidden="true">
                <ShieldAlert size={18} />
              </span>
              <div className="approval-warning-content">
                <strong className="approval-warning-title">Quick review before going live</strong>
                <p className="approval-warning-text">
                  After you sign up, our team verifies your profile. You can log in anytime
                  to update your details — customer bookings open once you&apos;re approved.
                </p>
              </div>
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div className="auth-error-banner">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* ── Success State ───────────────────────────────────────────── */}
          {successNotice ? (
            <div className="success-feedback-box">
              <CheckCircle2 size={40} className="success-icon" />
              <h3>Application Submitted!</h3>
              <p>{successNotice}</p>
              <Link
                to="/login"
                className="btn-auth-submit"
                style={{ display: 'inline-flex', marginTop: 20, textDecoration: 'none' }}
              >
                Go to Sign In
              </Link>
            </div>
          ) : (
            /* ── Registration Form ──────────────────────────────────────── */
            <form onSubmit={handleSubmit} className="auth-form" autoComplete="off" noValidate>
              {/* Full Name */}
              <div className="form-group">
                <label htmlFor="name">Full Name <span className="field-required">*</span></label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={formData.name}
                  onChange={handleChange}
                  className={`form-input ${fieldErrors.name ? 'input-error' : ''}`}
                />
                {fieldErrors.name && <span className="field-error-msg">{fieldErrors.name}</span>}
              </div>

              {/* Email & Phone */}
              <div className="form-row">
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="email">Email Address <span className="field-required">*</span></label>
                    {isEmailValid && !fieldErrors.email && (
                      <span className="field-valid-badge">✓ Valid</span>
                    )}
                  </div>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    required
                    placeholder="name@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    onFocus={() => setFieldsUnlocked(true)}
                    onMouseDown={() => setFieldsUnlocked(true)}
                    readOnly={!fieldsUnlocked}
                    autoComplete="off"
                    style={{ cursor: 'text' }}
                    className={`form-input form-input-live ${
                      fieldErrors.email
                        ? 'input-error'
                        : isEmailValid
                          ? 'input-valid'
                          : ''
                    }`}
                  />
                  {fieldErrors.email && <span className="field-error-msg">{fieldErrors.email}</span>}
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="phone">Mobile Number <span className="field-required">*</span></label>
                    {isPhoneValid && !fieldErrors.phone && (
                      <span className="field-valid-badge">✓ Valid</span>
                    )}
                  </div>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    name="phone"
                    required
                    placeholder="9876543210"
                    value={formData.phone}
                    onChange={handleChange}
                    autoComplete="off"
                    className={`form-input form-input-live ${
                      fieldErrors.phone
                        ? 'input-error'
                        : isPhoneValid
                          ? 'input-valid'
                          : ''
                    }`}
                  />
                  {fieldErrors.phone && <span className="field-error-msg">{fieldErrors.phone}</span>}
                </div>
              </div>

              {/* Password */}
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="password">Password <span className="field-required">*</span></label>
                  {isPwdStrong && (
                    <span className="field-valid-badge">✓ Strong</span>
                  )}
                </div>
                <div className="pwd-input-wrap">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    placeholder="Create a strong password"
                    minLength={8}
                    value={formData.password}
                    onChange={handleChange}
                    onFocus={() => setFieldsUnlocked(true)}
                    onMouseDown={() => setFieldsUnlocked(true)}
                    readOnly={!fieldsUnlocked}
                    autoComplete="new-password"
                    className={`form-input form-input-live ${
                      fieldErrors.password && !isPwdStrong
                        ? 'input-error'
                        : isPwdStrong
                          ? 'input-valid'
                          : ''
                    }`}
                    style={{ paddingRight: '2.6rem', cursor: 'text' }}
                  />
                  <button
                    type="button"
                    className="pwd-eye-btn"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {formData.password.length > 0 && (
                  <div className="pwd-strength-pills" aria-label="Password strength requirements">
                    <span className={pwdChecks.len ? 'ok' : ''}>8+ chars</span>
                    <span className={pwdChecks.upper ? 'ok' : ''}>A-Z</span>
                    <span className={pwdChecks.lower ? 'ok' : ''}>a-z</span>
                    <span className={pwdChecks.num ? 'ok' : ''}>0-9</span>
                    <span className={pwdChecks.sym ? 'ok' : ''}>Symbol</span>
                  </div>
                )}
                {!isPwdStrong && fieldErrors.password && (
                  <span className="field-error-msg">{fieldErrors.password}</span>
                )}
              </div>

              {/* ── Provider-specific fields ─────────────────────────── */}
              {activeTab === 'provider' && (
                <div className="provider-specific-fields">
                  <div className="form-row">
                    {/* Category */}
                    <div className="form-group">
                      <label htmlFor="categoryId">Primary Service Category</label>
                      {categoriesLoading ? (
                        <div className="form-input-loading">
                          <Loader2 size={16} className="spin" /> Loading categories…
                        </div>
                      ) : (
                        <select
                          id="categoryId"
                          name="categoryId"
                          value={formData.categoryId}
                          onChange={handleChange}
                          className="form-input"
                        >
                          <option value="">— Select category —</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="form-group">
                      <label htmlFor="experienceYears">Experience (Years)</label>
                      <input
                        id="experienceYears"
                        type="number"
                        name="experienceYears"
                        min="0"
                        placeholder="e.g. 3"
                        value={formData.experienceYears}
                        onChange={handleChange}
                        className={`form-input ${fieldErrors.experienceYears ? 'input-error' : ''}`}
                      />
                      {fieldErrors.experienceYears && <span className="field-error-msg">{fieldErrors.experienceYears}</span>}
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="hourlyRate">Hourly Rate (₹)</label>
                      <input
                        id="hourlyRate"
                        type="number"
                        name="hourlyRate"
                        min="50"
                        placeholder="e.g. 500"
                        value={formData.hourlyRate}
                        onChange={handleChange}
                        className={`form-input ${fieldErrors.hourlyRate ? 'input-error' : ''}`}
                      />
                      {fieldErrors.hourlyRate && <span className="field-error-msg">{fieldErrors.hourlyRate}</span>}
                    </div>

                    <div className="form-group">
                      <label htmlFor="city">Operating City <span className="field-required">*</span></label>
                      <input
                        id="city"
                        type="text"
                        name="city"
                        required
                        placeholder="e.g. Delhi"
                        value={formData.city}
                        onChange={handleChange}
                        className={`form-input ${fieldErrors.city ? 'input-error' : ''}`}
                      />
                      {fieldErrors.city && <span className="field-error-msg">{fieldErrors.city}</span>}
                    </div>
                  </div>

                  {/* State and Pincode */}
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="state">State</label>
                      <input
                        id="state"
                        type="text"
                        name="state"
                        placeholder="e.g. Delhi"
                        value={formData.state}
                        onChange={handleChange}
                        className={`form-input ${fieldErrors.state ? 'input-error' : ''}`}
                      />
                      {fieldErrors.state && <span className="field-error-msg">{fieldErrors.state}</span>}
                    </div>

                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label htmlFor="pincode">Pincode</label>
                        {formData.pincode && formData.pincode.length === 6 && (
                          <span style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>✓ 6 digits valid</span>
                        )}
                      </div>
                      <input
                        id="pincode"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        name="pincode"
                        placeholder="e.g. 110001 (6 digits)"
                        value={formData.pincode}
                        onChange={handleChange}
                        className={`form-input ${fieldErrors.pincode ? 'input-error' : ''}`}
                      />
                      {fieldErrors.pincode && <span className="field-error-msg">{fieldErrors.pincode}</span>}
                    </div>
                  </div>

                  {/* Bio */}
                  <div className="form-group">
                    <label htmlFor="bio">Professional Bio / Skills</label>
                    <textarea
                      id="bio"
                      name="bio"
                      rows={3}
                      placeholder="Describe your expertise and certifications…"
                      value={formData.bio}
                      onChange={handleChange}
                      className="form-input"
                    />
                    {fieldErrors.bio && <span className="field-error-msg">{fieldErrors.bio}</span>}
                  </div>
                </div>
              )}

              <button type="submit" className="btn-auth-submit" disabled={loading}>
                {loading ? (
                  <><Loader2 size={18} className="spin" /> Processing…</>
                ) : activeTab === 'customer' ? (
                  'Create Customer Account'
                ) : (
                  'Submit Provider Application'
                )}
              </button>
            </form>
          )}

          {!successNotice && (
            <>
              <div className="login-divider" style={{ margin: '1.1rem 0 0.85rem' }}>
                <span>or</span>
              </div>
              <GoogleSignInButton
                role={activeTab}
                text="signup_with"
                onSuccess={() => navigate('/dashboard', { replace: true })}
                onError={(msg) => setError(msg)}
              />
            </>
          )}

          <div className="auth-footer-text">
            Already registered? <Link to="/login">Sign in here</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
