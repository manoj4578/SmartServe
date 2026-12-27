import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { categoryService } from '../services/categoryService';
import { getIconComponent, getCategoryTheme } from '../utils/iconMap';
import {
  ArrowRight, ShieldCheck, Star,
  CheckCircle2, Clock, Search, Users, Award, Wrench,
} from 'lucide-react';
import acImg from '../assets/hero/ac.jpg';
import cleaningImg from '../assets/hero/cleaning.jpg';
import plumbingImg from '../assets/hero/plumbing.jpg';
import electricalImg from '../assets/hero/electrical.jpg';

const HERO_SLIDES = [
  { src: acImg, label: 'AC Repair & Servicing', meta: 'Cooling, gas refill & maintenance' },
  { src: cleaningImg, label: 'Home Deep Cleaning', meta: 'Living room, kitchen & sofa care' },
  { src: plumbingImg, label: 'Plumbing Services', meta: 'Leaks, fittings & drain fixes' },
  { src: electricalImg, label: 'Electrical & Repairs', meta: 'Wiring, switchboards & safety' },
];

const HOW_IT_WORKS = [
  {
    step: '01', icon: Search,
    title: 'Find Your Service',
    desc: 'Search for the home service you need or browse available service categories.',
    color: '#d97706',
  },
  {
    step: '02', icon: Users,
    title: 'Choose a Provider',
    desc: 'Browse verified providers matching your service category, compare rates, and check their profiles.',
    color: '#18181b',
  },
  {
    step: '03', icon: CheckCircle2,
    title: 'Book & Get It Done',
    desc: 'Book a verified provider, track progress, and confirm completion — all in one place.',
    color: '#10b981',
  },
];

const TRUST_ITEMS = [
  { icon: ShieldCheck, label: 'Admin-Verified Providers', desc: 'Every provider is manually reviewed before appearing publicly.', color: '#fbbf24' },
  { icon: Star, label: 'Trusted Rating System', desc: 'Honest feedback from real home service customers.', color: '#f59e0b' },
  { icon: Clock, label: 'Reliable Scheduling', desc: 'Clear availability notes and upfront base pricing.', color: '#34d399' },
  { icon: Award, label: 'Background Checked', desc: 'Quality-first local specialists across core categories.', color: '#fde68a' },
];

export const Home = () => {
  const [categories, setCategories] = useState([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [parallaxY, setParallaxY] = useState(0);
  const statsRef = useRef(null);
  const [statsVisible, setStatsVisible] = useState(false);
  const navigate = useNavigate();

  // Load real categories from MySQL
  useEffect(() => {
    categoryService.getAll()
      .then((res) => setCategories(res.data?.categories || []))
      .catch(() => setCategories([]))
      .finally(() => setCatsLoading(false));
  }, []);

  // Auto-advance hero showcase slides smoothly
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => clearInterval(interval);
  }, []);

  // Subtle background parallax inside hero viewport range
  useEffect(() => {
    let ticking = false;

    const updateScroll = () => {
      const scrollTop = window.scrollY;
      if (scrollTop < 1000) {
        setParallaxY(scrollTop * 0.14);
      }
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScroll);
        ticking = true;
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Trigger stats reveal when scrolled into view
  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStatsVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/providers?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/services');
    }
  };

  const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <div className="home-page">

      {/* ══ FULL-SCREEN HERO ════════════════════════════════════════════════ */}
      <section className="hero-full-section">
        {/* Full-bleed crossfading background photos */}
        <div
          className="hero-full-bg"
          style={{ transform: `translate3d(0, ${parallaxY}px, 0)` }}
          aria-hidden="true"
        >
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.label}
              src={slide.src}
              alt=""
              className={`hero-full-img ${idx === activeSlide ? 'active' : ''}`}
              loading={idx === 0 ? 'eager' : 'lazy'}
            />
          ))}
        </div>
        <div className="hero-full-scrim" aria-hidden="true" />

        <div className="hero-full-inner">
          <div className="hero-tag hero-tag--glass" data-reveal>
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Verified Home Service Professionals</span>
          </div>

          <h1 className="hero-full-title" data-reveal data-delay="1">
            Home services,
            <span className="hero-gradient--light"> done right.</span>
          </h1>

          <p className="hero-full-desc" data-reveal data-delay="2">
            Search trusted local specialists for AC repair, cleaning, plumbing, and
            electrical work — reviewed and approved by SmartServe administrators.
          </p>

          <form className="hero-search-bar hero-search-bar--full" onSubmit={handleSearch} data-reveal data-delay="3" role="search">
            <Search size={19} className="hero-search-icon" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search for a home service"
              className="hero-search-input"
              placeholder='Try "AC repair", "pipe leak", "cleaning"…'
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="hero-search-btn btn-shimmer">
              Search <ArrowRight size={15} aria-hidden="true" />
            </button>
          </form>

          <div className="hero-full-actions" data-reveal data-delay="4">
            <Link to="/services" className="btn-hero-primary btn-shimmer">
              Explore Services <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link to="/register?role=provider" className="btn-hero-secondary btn-hero-secondary--glass">
              Join as Provider
            </Link>
          </div>

          <div className="hero-full-controls" aria-label="Featured services slideshow controls">
            <div className="hero-full-caption" key={currentSlide.label}>
              <strong>{currentSlide.label}</strong>
              <span>{currentSlide.meta}</span>
            </div>
            <div className="hero-showcase-dots" role="tablist" aria-label="Featured services">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.label}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeSlide}
                  aria-label={`View ${slide.label}`}
                  className={`hero-showcase-dot ${idx === activeSlide ? 'active' : ''}`}
                  onClick={() => setActiveSlide(idx)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <div
        ref={statsRef}
        className={`hero-stats-strip hero-stats-strip--editorial ${statsVisible ? 'stats-in' : ''}`}
      >
        <div className="hero-stat">
          <span className="hero-stat-num">{categories.length > 0 ? `${categories.length}` : '7'}</span>
          <span className="hero-stat-label">Service Categories</span>
        </div>
        <div className="hero-stat-sep" />
        <div className="hero-stat">
          <span className="hero-stat-num">100%</span>
          <span className="hero-stat-label">Admin-Approved Pros</span>
        </div>
        <div className="hero-stat-sep" />
        <div className="hero-stat">
          <span className="hero-stat-num">24/7</span>
          <span className="hero-stat-label">Online Access</span>
        </div>
        <div className="hero-stat-sep" />
        <div className="hero-stat">
          <span className="hero-stat-num">Local</span>
          <span className="hero-stat-label">Doorstep Service</span>
        </div>
      </div>

      {/* ══ HOW IT WORKS ════════════════════════════════════════════════════ */}
      <section id="how-it-works" className="hiw-section">
        <div className="section-container">
          <div className="section-header" data-reveal>
            <span className="section-eyebrow">Simple Process</span>
            <h2>How SmartServe Works</h2>
            <p>Three straightforward steps from finding a service to getting it done</p>
          </div>

          <div className="hiw-steps">
            {HOW_IT_WORKS.map((step, i) => {
              const Icon = step.icon;
              return (
                <div
                  className="hiw-step hiw-step--enhanced"
                  key={step.step}
                  data-reveal
                  data-delay={String(i + 1)}
                >
                  <div className="hiw-icon-container">
                    <div
                      className="hiw-icon-wrap"
                      style={{
                        background: `${step.color}12`,
                        color: step.color,
                        borderColor: `${step.color}30`,
                      }}
                    >
                      <Icon size={30} className="hiw-icon" strokeWidth={2.1} aria-hidden="true" />
                    </div>
                    <span className="hiw-step-num">{step.step}</span>
                    {i < HOW_IT_WORKS.length - 1 && <div className="hiw-connector" />}
                  </div>
                  <h3 className="hiw-step-title">{step.title}</h3>
                  <p className="hiw-step-desc">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══ SERVICE CATEGORIES ══════════════════════════════════════════════ */}
      <section className="services-section">
        <div className="section-container">
          <div className="section-header" data-reveal>
            <span className="section-eyebrow">Service Catalog</span>
            <h2>Popular Home Services</h2>
            <p>Browse trusted home services available in your area</p>
          </div>

          {catsLoading ? (
            <div className="cats-loading">
              {[...Array(6)].map((_, i) => (
                <div className="cat-skeleton shimmer-skeleton" key={i} />
              ))}
            </div>
          ) : (
            <div className="categories-grid">
              {categories.map((cat, i) => {
                const Icon = getIconComponent(cat.icon);
                const theme = getCategoryTheme(cat.slug);
                return (
                  <Link
                    to={`/providers?category=${cat.slug}`}
                    className="category-card category-card--polished"
                    key={cat.id}
                    style={{ '--cat-color': theme.color }}
                    data-reveal
                    data-delay={String((i % 3) + 1)}
                  >
                    <div className="cat-icon-wrapper" style={{ backgroundColor: theme.bg, color: theme.color }}>
                      <Icon size={26} aria-hidden="true" />
                    </div>
                    <h3 className="cat-name">{cat.name}</h3>
                    {cat.description && <p className="cat-desc">{cat.description}</p>}
                    <span className="cat-link">
                      Explore Providers <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ══ TRUST SIGNALS (Dark Editorial Band for Visual Rhythm) ══════════ */}
      <section className="trust-section trust-section--dark">
        <div className="section-container">
          <div className="section-header" data-reveal>
            <span className="section-eyebrow section-eyebrow--light">Why SmartServe</span>
            <h2 style={{ color: '#ffffff' }}>Built for Trust &amp; Clarity</h2>
            <p style={{ color: '#a1a1aa' }}>Clear workflows, verified professionals, and zero clutter</p>
          </div>
          <div className="trust-grid">
            {TRUST_ITEMS.map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  className="trust-card trust-card--dark"
                  key={item.label}
                  data-reveal
                  data-delay={String(i + 1)}
                >
                  <div className="trust-icon" style={{ color: item.color, background: 'rgba(255,255,255,0.07)' }}>
                    <Icon size={26} aria-hidden="true" />
                  </div>
                  <span className="trust-label" style={{ color: '#ffffff' }}>{item.label}</span>
                  <p className="trust-desc">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══ ROLE CARDS ══════════════════════════════════════════════════════ */}
      <section className="roles-info-section">
        <div className="section-container">
          <div className="section-header" data-reveal>
            <span className="section-eyebrow">One Platform</span>
            <h2>Built for Everyone</h2>
            <p>Three dedicated roles with strict access control</p>
          </div>
          <div className="roles-grid">
            <div className="role-card role-card--polished" data-reveal data-delay="1">
              <div className="role-icon-wrap role-customer"><Users size={24} aria-hidden="true" /></div>
              <div className="role-badge badge-customer">Customer</div>
              <h3>Search &amp; Book</h3>
              <p>
                Search services, save your home addresses, find approved providers in your
                city or pincode, and manage everything from one dashboard.
              </p>
              <Link to="/register" className="role-cta-link">
                Register as Customer <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="role-card role-card--polished" data-reveal data-delay="2">
              <div className="role-icon-wrap role-provider"><Wrench size={24} aria-hidden="true" /></div>
              <div className="role-badge badge-provider">Service Provider</div>
              <h3>Admin-Approved Pros</h3>
              <p>
                List your skills, service area, hourly rate, and availability. Once an Admin
                approves your profile, customers can discover you directly.
              </p>
              <Link to="/register?role=provider" className="role-cta-link">
                Apply as Provider <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="role-card role-card--polished" data-reveal data-delay="3">
              <div className="role-icon-wrap role-admin"><ShieldCheck size={24} aria-hidden="true" /></div>
              <div className="role-badge badge-admin">Admin</div>
              <h3>Platform Governance</h3>
              <p>
                Review and approve provider registrations, manage service categories, and
                oversee customer activity — login-only, no public signup.
              </p>
              <Link to="/login" className="role-cta-link">
                Admin Login <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
