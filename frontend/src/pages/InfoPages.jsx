import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Users, MapPin, CheckCircle2, Mail, Phone, Clock,
  Lock, FileText, HelpCircle, ChevronDown, ChevronUp, ArrowRight,
  Send, Wrench, Search, Loader2,
} from 'lucide-react';
import api from '../services/api';

const CONTACT_EMAIL = 'gangwarmanoj2003@gmail.com';
const CONTACT_PHONE = '+91 9528397035';
const CONTACT_PHONE_HREF = 'tel:+919528397035';

/* ── Shared Page Shell ────────────────────────────────────────────────────── */
const InfoHero = ({ eyebrow, title, subtitle }) => (
  <section className="info-hero">
    <div className="section-container">
      <span className="section-eyebrow">{eyebrow}</span>
      <h1 className="info-hero-title">{title}</h1>
      <p className="info-hero-sub">{subtitle}</p>
    </div>
  </section>
);

/* ── 1. About SmartServe (Simple & Easy to Understand) ────────────────────── */
export const AboutPage = () => (
  <div className="info-page">
    <InfoHero
      eyebrow="About SmartServe"
      title="Trusted help for your home, all in one place."
      subtitle="SmartServe is an online platform that helps people quickly find reliable local workers — like plumbers, electricians, AC technicians, carpenters, cleaners, and maids."
    />

    <div className="section-container info-body">
      <div className="info-panel" style={{ marginBottom: '2rem' }}>
        <h2>What is SmartServe?</h2>
        <p>
          When something breaks at home — like a leaking pipe, a faulty switchboard, or an AC that stopped cooling —
          finding a trustworthy worker can be stressful. SmartServe makes it simple: just search for the service you need,
          enter your city or pincode, and view verified local professionals near you.
        </p>
        <p style={{ marginTop: '0.85rem' }}>
          Every service provider on SmartServe is checked and approved by our admin before appearing on the website,
          so homeowners know they are looking at real, active professionals with clear rates and honest reviews.
        </p>
      </div>

      <div className="info-grid-3">
        <div className="info-card">
          <div className="info-card-icon"><Search size={22} aria-hidden="true" /></div>
          <h3>1. Search Easily</h3>
          <p>Browse simple home service categories or type what you need fixed.</p>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><MapPin size={22} aria-hidden="true" /></div>
          <h3>2. Match Your Area</h3>
          <p>Find approved workers who serve your city, state, or pincode.</p>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><ShieldCheck size={22} aria-hidden="true" /></div>
          <h3>3. Choose With Confidence</h3>
          <p>Compare experience, ratings, completed jobs, and availability at a glance.</p>
        </div>
      </div>

      <div className="info-panel" style={{ marginTop: '2rem', textAlign: 'center' }}>
        <h2>Who is SmartServe for?</h2>
        <p style={{ maxWidth: 620, margin: '0.5rem auto 1.5rem' }}>
          <strong>Homeowners</strong> looking for dependable daily repairs and cleaning, and{' '}
          <strong>skilled workers</strong> who want to list their services and reach more local customers.
        </p>
        <p className="info-muted" style={{ margin: '-0.75rem auto 1.5rem', fontSize: '0.88rem' }}>
          Built by <strong style={{ color: '#09090b' }}>Manoj Gangwar</strong>
        </p>
        <div className="info-cta-row" style={{ justifyContent: 'center' }}>
          <Link to="/services" className="btn-hero-primary">
            Browse Services <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/register?role=provider" className="btn-hero-secondary">
            Join as a Provider
          </Link>
        </div>
      </div>
    </div>
  </div>
);

/* ── 2. Contact Us ────────────────────────────────────────────────────────── */
export const ContactPage = () => {
  const [form, setForm] = useState({ name: '', email: '', topic: 'General Inquiry', message: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedMessage = form.message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError('Please fill in your name, email, and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (trimmedMessage.length < 10) {
      setError('Please write at least 10 characters in your message.');
      return;
    }

    setSending(true);
    setError('');
    try {
      await api.post(
        '/contact',
        {
          name: trimmedName,
          email: trimmedEmail,
          topic: form.topic,
          message: trimmedMessage,
        },
        { timeout: 20000 }
      );
      setSent(true);
    } catch (err) {
      setError(
        err.message ||
          'Could not send your query right now. Please try again shortly.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="info-page">
      <InfoHero
        eyebrow="Contact Us"
        title="We're here to help."
        subtitle="Have a question about SmartServe, provider approval, or your account? Call, email, or send your message directly."
      />

      <div className="section-container info-body">
        <div className="info-contact-grid">
          <div className="info-contact-cards">
            <div className="info-card">
              <div className="info-card-icon"><Mail size={20} aria-hidden="true" /></div>
              <h3>Email Support</h3>
              <p>
                <a href={`mailto:${CONTACT_EMAIL}`} className="info-link">
                  {CONTACT_EMAIL}
                </a>
              </p>
              <span className="info-muted">Responses typically within 24–48 hours.</span>
            </div>
            <div className="info-card">
              <div className="info-card-icon"><Phone size={20} aria-hidden="true" /></div>
              <h3>Phone / Helpline</h3>
              <p>
                <a href={CONTACT_PHONE_HREF} className="info-link">
                  {CONTACT_PHONE}
                </a>
              </p>
              <span className="info-muted">Mon – Sat, 9:00 AM – 7:00 PM IST</span>
            </div>
            <div className="info-card">
              <div className="info-card-icon"><Clock size={20} aria-hidden="true" /></div>
              <h3>Provider Approvals</h3>
              <p>Reviewed by Admin Team</p>
              <span className="info-muted">Applications are checked within 24–48 hours.</span>
            </div>
          </div>

          <div className="info-panel">
            <h2>Send a Query</h2>
            <p className="info-muted" style={{ marginTop: '-0.35rem', marginBottom: '1rem' }}>
              Your message will be delivered directly to <strong>{CONTACT_EMAIL}</strong>.
            </p>
            {sent ? (
              <div className="info-success-box" role="status">
                <CheckCircle2 size={36} color="#16a34a" aria-hidden="true" />
                <h3>Query Sent Successfully</h3>
                <p>
                  Thank you for reaching out! Your message has been sent to{' '}
                  <strong>{CONTACT_EMAIL}</strong>. We will reply within 24–48 hours.
                </p>
                <div className="info-cta-row" style={{ justifyContent: 'center', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn-hero-secondary"
                    onClick={() => {
                      setSent(false);
                      setForm({ name: '', email: '', topic: 'General Inquiry', message: '' });
                    }}
                  >
                    Write New Query
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="info-form" noValidate>
                {error && <div className="login-error-banner" role="alert">{error}</div>}
                <div className="form-group">
                  <label htmlFor="contact-name">Full Name <span className="field-required">*</span></label>
                  <input id="contact-name" name="name" type="text" className="form-input" value={form.name} onChange={handleChange} placeholder="Your full name" disabled={sending} />
                </div>
                <div className="form-group">
                  <label htmlFor="contact-email">Your Email Address <span className="field-required">*</span></label>
                  <input id="contact-email" name="email" type="email" className="form-input" value={form.email} onChange={handleChange} placeholder="name@example.com" disabled={sending} />
                </div>
                <div className="form-group">
                  <label htmlFor="contact-topic">Topic</label>
                  <select id="contact-topic" name="topic" className="form-input" value={form.topic} onChange={handleChange} disabled={sending}>
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Customer Support">Customer Support</option>
                    <option value="Provider Verification">Provider Verification</option>
                    <option value="Password Reset Help">Password Reset Help</option>
                    <option value="Feedback">Feedback</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="contact-message">Message <span className="field-required">*</span></label>
                  <textarea id="contact-message" name="message" rows={4} className="form-input" value={form.message} onChange={handleChange} placeholder="Write your question or feedback here..." disabled={sending} />
                </div>
                <button type="submit" className="btn-hero-primary" style={{ alignSelf: 'flex-start' }} disabled={sending}>
                  {sending ? (
                    <>
                      <Loader2 size={15} className="spin" aria-hidden="true" /> Sending...
                    </>
                  ) : (
                    <>
                      <Send size={15} aria-hidden="true" /> Send Query
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ── 3. Privacy Policy ────────────────────────────────────────────────────── */
export const PrivacyPage = () => (
  <div className="info-page">
    <InfoHero
      eyebrow="Privacy Policy"
      title="Your data, handled with care."
      subtitle="Last updated: December 2026. Here is how SmartServe collects, stores, and protects user information."
    />

    <div className="section-container info-body info-prose-wrap">
      <div className="info-panel info-prose">
        <section>
          <h2><Lock size={18} aria-hidden="true" /> 1. Information We Collect</h2>
          <p>When you create an account on SmartServe, we collect your name, email address, phone number, role (Customer or Service Provider), and securely hashed password. Customers may optionally save service addresses, and providers submit profile details such as experience, hourly rate, bio, service area, and selected services.</p>
        </section>

        <section>
          <h2><ShieldCheck size={18} aria-hidden="true" /> 2. How We Keep Your Information Safe</h2>
          <ul>
            <li>Your password is kept locked and encrypted — even our team cannot see it.</li>
            <li>Only you can sign in and access your personal account and saved details.</li>
            <li>Service providers' personal phone numbers, emails, and exact pincodes are kept private in public search results.</li>
            <li>Your full home address is strictly private — only you can view, edit, or delete it, and it is never shown publicly.</li>
          </ul>
        </section>

        <section>
          <h2><Users size={18} aria-hidden="true" /> 3. What Appears on Public Provider Profiles</h2>
          <p>Only approved, active service providers are shown to customers. Public profiles display only helpful details: name, services offered, years of experience, city/state, availability, completed jobs, customer ratings, and overall score.</p>
        </section>

        <section>
          <h2><FileText size={18} aria-hidden="true" /> 4. Contact &amp; Data Requests</h2>
          <p>
            To request account updates, password reset assistance, or data removal, please email{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="info-link">{CONTACT_EMAIL}</a>, call{' '}
            <a href={CONTACT_PHONE_HREF} className="info-link">{CONTACT_PHONE}</a>, or visit{' '}
            <Link to="/contact" className="info-link">Contact Us</Link>.
          </p>
        </section>
      </div>
    </div>
  </div>
);

/* ── 4. Service Guidelines (For Providers) ────────────────────────────────── */
export const GuidelinesPage = () => (
  <div className="info-page">
    <InfoHero
      eyebrow="For Providers"
      title="Service Provider Guidelines"
      subtitle="Standards every SmartServe service partner follows to earn admin approval and deliver dependable home service."
    />

    <div className="section-container info-body info-prose-wrap">
      <div className="info-grid-2">
        <div className="info-card">
          <div className="info-card-icon"><ShieldCheck size={22} aria-hidden="true" /></div>
          <h3>1. Accurate Profile &amp; Verification</h3>
          <p>Provide truthful experience years, valid 6-digit service pincode, city/state, and clear descriptions of your trade skills before submitting for Admin approval.</p>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><Wrench size={22} aria-hidden="true" /></div>
          <h3>2. Select Only Services You Deliver</h3>
          <p>Keep your offered services updated through the Provider Profile page so customers only find you for repairs and tasks you actually perform.</p>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><Clock size={22} aria-hidden="true" /></div>
          <h3>3. Keep Availability Up to Date</h3>
          <p>Toggle your availability status accurately. Available providers earn +30 points in search ranking and help customers avoid unnecessary delays.</p>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><CheckCircle2 size={22} aria-hidden="true" /></div>
          <h3>4. Fair Pricing &amp; Professional Conduct</h3>
          <p>Communicate rates clearly before starting work, respect the customer's home and safety, and maintain high workmanship on every visit.</p>
        </div>
      </div>

      <div className="info-panel" style={{ marginTop: '2rem', textAlign: 'center' }}>
        <h2>Ready to join SmartServe?</h2>
        <p style={{ maxWidth: 520, margin: '0.5rem auto 1.5rem' }}>
          Create your provider application and select your service category. An administrator will review your profile promptly.
        </p>
        <div className="info-cta-row" style={{ justifyContent: 'center' }}>
          <Link to="/register?role=provider" className="btn-hero-primary">
            Apply as Provider <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/login" className="btn-hero-secondary">
            Provider Login
          </Link>
        </div>
      </div>
    </div>
  </div>
);

/* ── 5. Support / FAQ ─────────────────────────────────────────────────────── */
const FAQS = [
  {
    q: 'How do I find approved service providers in my area?',
    a: 'Sign in as a Customer, save your address (city, state, and 6-digit pincode) on the Dashboard or Find Providers page, and select a service or category. Only admin-approved, active matching providers are displayed.',
  },
  {
    q: 'How are service providers ordered in search results?',
    a: 'Providers are scored out of 100 based on four simple things: whether they are available right now (30 points), their customer rating (40 points), completed jobs (up to 20 points), and number of reviews (up to 10 points).',
  },
  {
    q: 'Why is my provider profile not visible in search results?',
    a: 'New provider accounts wait for quick approval from our team. You can sign in anytime to update your profile and select your services, and you will appear in search as soon as your profile is approved and marked available.',
  },
  {
    q: 'Is my phone number or full home address shown publicly?',
    a: 'No. Personal phone numbers, emails, and exact pincodes stay hidden from public search. Your full home address is strictly private to your account.',
  },
  {
    q: 'What should I do if I forget my password?',
    a: `Please email ${CONTACT_EMAIL} or call ${CONTACT_PHONE}, or use the Contact Us page under "Password Reset Help".`,
  },
];

export const SupportPage = () => {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="info-page">
      <InfoHero
        eyebrow="Support & FAQ"
        title="Frequently asked questions"
        subtitle="Quick answers for customers and service providers using SmartServe."
      />

      <div className="section-container info-body info-prose-wrap">
        <div className="info-faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q} className={`info-faq-item ${isOpen ? 'open' : ''}`}>
                <button
                  type="button"
                  className="info-faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', textAlign: 'left' }}>
                    <HelpCircle size={18} color="#d97706" aria-hidden="true" />
                    {item.q}
                  </span>
                  {isOpen ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                </button>
                {isOpen && <div className="info-faq-answer">{item.a}</div>}
              </div>
            );
          })}
        </div>

        <div className="info-panel" style={{ marginTop: '2rem', textAlign: 'center' }}>
          <h2>Still need help?</h2>
          <p style={{ maxWidth: 460, margin: '0.5rem auto 1.25rem' }}>
            Reach out to us directly at <strong>{CONTACT_EMAIL}</strong> or call <strong>{CONTACT_PHONE}</strong>.
          </p>
          <Link to="/contact" className="btn-hero-primary" style={{ display: 'inline-flex' }}>
            Contact Support <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};
