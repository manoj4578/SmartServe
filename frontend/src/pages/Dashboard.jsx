import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import adminService from '../services/adminService';
import providerService from '../services/providerService';
import categoryService from '../services/categoryService';
import bookingService from '../services/bookingService';
import rewardService from '../services/rewardService';
import AddressManager from '../components/common/AddressManager';
import {
  Calendar, CheckCircle, Briefcase, Home, Users,
  Shield, Layers, Clock, AlertCircle, ChevronRight,
  MapPin, Star, Zap, ArrowRight, CheckCircle2,
  ToggleLeft, ToggleRight, Info, Search, Droplets,
  Wind, Sparkles, Hammer, Cpu, Wrench, ShieldCheck,
  Gift, Award, Repeat, TrendingUp,
} from 'lucide-react';

const ICON_MAP = {
  Droplets,
  Zap,
  Wind,
  Sparkles,
  Home,
  Hammer,
  Cpu,
  Wrench,
};

const COLOR_MAP = {
  plumbing:         { bg: '#EFF6FF', color: '#2563EB', border: '#BFDBFE' },
  electrical:       { bg: '#FEF3C7', color: '#D97706', border: '#FDE68A' },
  'ac-repair':      { bg: '#ECFEFF', color: '#0891B2', border: '#A5F3FC' },
  cleaning:         { bg: '#F5F3FF', color: '#7C3AED', border: '#DDD6FE' },
  maid:             { bg: '#FFF1F2', color: '#E11D48', border: '#FECDD3' },
  carpentry:        { bg: '#FFF7ED', color: '#EA580C', border: '#FED7AA' },
  'appliance-repair': { bg: '#F0FDF4', color: '#16A34A', border: '#BBF7D0' },
};

/* ── Helpers ─────────────────────────────────────────────────────────────── */
const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const STEPS = [
  { label: 'Application\nSubmitted', key: 'submitted' },
  { label: 'Under\nReview',         key: 'review'     },
  { label: 'Account\nActivated',    key: 'activated'  },
  { label: 'Ready for\nBookings',   key: 'ready'      },
];

const getStepState = (key, status) => {
  if (status === 'approved') return 'done';
  if (key === 'submitted')   return 'done';
  if (key === 'review')      return 'active';
  return 'future';
};

/* ═══════════════════════════════════════════════════════════════════════════
   CUSTOMER DASHBOARD
   ═══════════════════════════════════════════════════════════════════════════ */
const CustomerDashboard = ({ user }) => {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [rewards, setRewards] = useState(null);

  useEffect(() => {
    let active = true;
    rewardService.getMyRewards()
      .then((res) => {
        if (active) setRewards(res?.data || null);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [activeCategory, selectedLocation]);

  const loadDashboardData = async () => {
    setLoading(true);
    setError('');
    try {
      const catRes = await categoryService.getWithServices();
      const cats = catRes?.data?.categories || [];
      setCategories(cats);

      const params = {};
      if (activeCategory !== 'all') {
        params.category = activeCategory;
      }
      if (selectedLocation) {
        if (selectedLocation.city) params.city = selectedLocation.city;
        if (selectedLocation.state) params.state = selectedLocation.state;
        if (selectedLocation.pincode) params.pincode = selectedLocation.pincode;
      }
      const provRes = await providerService.getApprovedProviders(params);
      setProviders(provRes?.data?.providers || []);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard data from the server.');
    } finally {
      setLoading(false);
    }
  };

  const buildProviderUrl = (extra = {}) => {
    const params = new URLSearchParams();
    Object.entries(extra).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    if (selectedLocation) {
      if (selectedLocation.city) params.set('city', selectedLocation.city);
      if (selectedLocation.state) params.set('state', selectedLocation.state);
      if (selectedLocation.pincode) params.set('pincode', selectedLocation.pincode);
    }
    const qs = params.toString();
    return qs ? `/providers?${qs}` : '/providers';
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    if (trimmed) {
      navigate(`/services?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/services');
    }
  };

  const allServices = categories.flatMap((cat) =>
    (cat.services || []).map((svc) => ({
      ...svc,
      categoryName: cat.name,
      categorySlug: cat.slug,
    }))
  );

  const visibleServices = activeCategory === 'all'
    ? allServices.slice(0, 8)
    : allServices.filter((s) => s.categorySlug === activeCategory).slice(0, 8);

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'C';

  const getIcon = (iconName) => ICON_MAP[iconName] || Wrench;

  return (
    <>
      {/* ── Floating Account Status Pill ────────────────────────── */}
      <div className="dash-floating-active" role="status" aria-label="Account status active">
        <span className="dash-live-dot" aria-hidden="true" />
        <span>Active</span>
      </div>

      {/* ── Customer Profile Summary & Quick Nav ────────────────── */}
      <div className="dash-card dash-customer-summary">
        <div className="dash-profile-row">
          <div className="dash-avatar">{initials}</div>
          <div className="dash-profile-meta">
            <h2 className="dash-profile-name">{user?.name || 'Customer'}</h2>
            <p className="dash-profile-email">{user?.email}</p>
          </div>
          <div className="dash-quick-actions">
            <Link to="/bookings" className="dash-action-btn primary" style={{ textDecoration: 'none' }}>
              <Calendar size={15} /> My Bookings
            </Link>
            <Link to="/services" className="dash-action-btn secondary" style={{ textDecoration: 'none' }}>
              <Layers size={15} /> Browse Services
            </Link>
            <Link to={buildProviderUrl()} className="dash-action-btn secondary" style={{ textDecoration: 'none' }}>
              <Users size={15} /> Find Providers
            </Link>
          </div>
        </div>
      </div>

      {/* ── Customer Rewards & Loyalty Tier Card ────────────────── */}
      {rewards && (
        <div className="dash-card rw-dash-card">
          <div className="rw-dash-head">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="rw-card-kicker"><Gift size={14} aria-hidden="true" /> SmartServe Rewards</span>
                <span className={`rw-tier-pill rw-tier-${String(rewards.tier?.name || 'Member').toLowerCase()}`}>
                  <Award size={12} aria-hidden="true" /> {rewards.tier?.name || 'Member'} Tier
                </span>
              </div>
              <div className="rw-balance-line">
                <strong>{rewards.balance}</strong>
                <span>pts available (₹{rewards.balance} value)</span>
              </div>
            </div>
            <div className="rw-dash-stats">
              <div>
                <span className="rw-mini-label">Earned</span>
                <strong>+{rewards.lifetime_earned}</strong>
              </div>
              <div>
                <span className="rw-mini-label">Redeemed</span>
                <strong>{rewards.lifetime_redeemed}</strong>
              </div>
              <div>
                <span className="rw-mini-label">Completed</span>
                <strong>{rewards.completed_bookings}</strong>
              </div>
            </div>
          </div>

          {rewards.tier?.next_tier && (
            <div className="rw-progress-wrap">
              <div className="rw-progress-meta">
                <span>
                  <strong>{rewards.tier.next_target - rewards.completed_bookings}</strong> more{' '}
                  {rewards.tier.next_target - rewards.completed_bookings === 1 ? 'booking' : 'bookings'} to reach{' '}
                  <strong>{rewards.tier.next_tier}</strong>
                </span>
                <span className="rw-progress-count">
                  {rewards.completed_bookings} / {rewards.tier.next_target}
                </span>
              </div>
              <div className="rw-progress-track">
                <div className="rw-progress-fill" style={{ width: `${Math.min(100, rewards.tier.progress_pct || 0)}%` }} />
              </div>
            </div>
          )}

          <div className="rw-perks-grid" aria-label="How SmartServe Rewards work">
            <div className="rw-perk-tile">
              <span className="rw-perk-value">{rewards.rules?.earn_pct || 5}% back</span>
              <span className="rw-perk-label">Up to {rewards.rules?.earn_cap || 50} pts per booking</span>
            </div>
            <div className="rw-perk-tile">
              <span className="rw-perk-value">+{rewards.rules?.repeat_bonus_points || 15} pts</span>
              <span className="rw-perk-label">Extra when you rebook the same provider</span>
            </div>
            <div className="rw-perk-tile">
              <span className="rw-perk-value">+{rewards.rules?.review_bonus_points || 10} pts</span>
              <span className="rw-perk-label">For sharing a genuine review</span>
            </div>
            <div className="rw-perk-tile">
              <span className="rw-perk-value">Save up to ₹{rewards.rules?.max_redeem_cap || 100}</span>
              <span className="rw-perk-label">Use {rewards.rules?.min_redeem_balance || 50}+ pts on bookings ₹{rewards.rules?.min_redeem_booking || 250}+</span>
            </div>
          </div>

          {(rewards.transactions || []).length > 0 && (
            <div className="rw-tx-list">
              {rewards.transactions.slice(0, 4).map((tx) => (
                <div key={tx.id} className="rw-tx-row">
                  <span className="rw-tx-desc">{tx.description}</span>
                  <span className={`rw-tx-pts ${tx.points >= 0 ? 'pos' : 'neg'}`}>
                    {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Saved Service Location Selector ─────────────────────── */}
      <AddressManager
        compact
        selectedLocation={selectedLocation}
        onSelectLocation={(loc) => setSelectedLocation(loc)}
        onClearLocation={() => setSelectedLocation(null)}
      />

      {/* ── Service Search Card ─────────────────────────────────── */}
      <div className="dash-card dash-search-hero">
        <div style={{ maxWidth: 680 }}>
          <h2 className="dash-search-title">
            What home service do you need today?
          </h2>
          <p className="dash-search-subtitle">
            {allServices.length > 0
              ? `Search across ${allServices.length} services in ${categories.length} categories to find approved professionals.`
              : 'Search available home services to find approved local professionals.'}
          </p>

          <form onSubmit={handleSearchSubmit} className="svc-search-box-wrap" style={{ margin: 0 }} role="search">
            <Search size={18} className="svc-search-icon" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search for a home service"
              placeholder="Search services (e.g. pipe leak, wiring, AC service, cleaning)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="svc-search-input"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="svc-clear-search-btn"
                aria-label="Clear search"
                style={{ right: 138 }}
              >
                Clear
              </button>
            )}
            <button type="submit" className="prov-primary-btn dash-search-submit">
              Search
            </button>
          </form>
        </div>
      </div>

      {/* ── Error Banner ────────────────────────────────────────── */}
      {error && (
        <div className="prov-alert-box error" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={18} aria-hidden="true" />
            {error}
          </span>
          <button type="button" onClick={loadDashboardData} className="dir-reset-btn">
            Retry
          </button>
        </div>
      )}

      {/* ── Quick Stats (Real DB counts) ────────────────────────── */}
      <div className="dash-stats">
        <div className="dash-stat-card">
          <div className="dash-stat-icon amber"><Layers size={20} aria-hidden="true" /></div>
          <div>
            <div className="dash-stat-value">{categories.length}</div>
            <div className="dash-stat-label">Service Categories</div>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon slate"><Wrench size={20} aria-hidden="true" /></div>
          <div>
            <div className="dash-stat-value">{allServices.length}</div>
            <div className="dash-stat-label">Available Services</div>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon green"><Users size={20} aria-hidden="true" /></div>
          <div>
            <div className="dash-stat-value">{providers.length}</div>
            <div className="dash-stat-label">Approved Providers</div>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon blue"><CheckCircle2 size={20} aria-hidden="true" /></div>
          <div>
            <div className="dash-stat-value">{rewards?.completed_bookings ?? 0}</div>
            <div className="dash-stat-label">Completed Bookings</div>
          </div>
        </div>
      </div>

      {/* ── Section: Popular Service Categories ───────────────────── */}
      <section className="dash-section">
        <div className="dash-section-header">
          <div>
            <h2 className="dash-section-title">Popular Service Categories</h2>
            <p className="dash-section-sub">
              Select a category to filter available services and approved providers
            </p>
          </div>
          <Link to="/services" className="prov-preview-btn" style={{ fontSize: '0.85rem' }}>
            All Services <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {loading && categories.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem' }} role="status">
            <div className="lf-spinner" style={{ width: 30, height: 30, margin: '0 auto 0.5rem' }} />
            <p style={{ color: '#71717a', fontSize: '0.88rem' }}>Loading service categories...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="dir-empty-state">
            <Layers size={36} color="#a1a1aa" style={{ margin: '0 auto 0.75rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 0.25rem' }}>No Categories Available</h3>
            <p style={{ color: '#71717a', fontSize: '0.88rem', margin: 0 }}>Service categories will appear here once added by the administrator.</p>
          </div>
        ) : (
          <div className="svc-category-grid">
            {categories.map((cat) => {
              const Icon = getIcon(cat.icon);
              const colors = COLOR_MAP[cat.slug] || { bg: '#FFF7ED', color: '#D97706', border: '#FED7AA' };
              const serviceCount = (cat.services || []).length;
              const isSelected = activeCategory === cat.slug;

              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`svc-cat-card svc-cat-card-btn ${isSelected ? 'active-filter' : ''}`}
                  onClick={() => setActiveCategory(isSelected ? 'all' : cat.slug)}
                >
                  <div
                    className="svc-cat-icon-wrap"
                    style={{ background: colors.bg, color: colors.color, borderColor: colors.border }}
                  >
                    <Icon size={24} aria-hidden="true" />
                  </div>

                  <div className="svc-cat-info">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <h3 className="svc-cat-name">{cat.name}</h3>
                      <span className="svc-cat-count-badge">
                        {serviceCount} service{serviceCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="svc-cat-desc">{cat.description}</p>
                  </div>

                  <div className="svc-cat-footer">
                    <span className="svc-cat-link">
                      {isSelected ? 'Showing Category ✓' : `Filter ${cat.name}`} <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Section: Available Services ─────────────────────────── */}
      <section className="dash-section">
        <div className="dash-section-header">
          <div>
            <h2 className="dash-section-title">
              {activeCategory === 'all'
                ? 'Available Services'
                : `${categories.find((c) => c.slug === activeCategory)?.name || 'Category'} Services`}
            </h2>
            <p className="dash-section-sub">
              Pick a service to view matching approved service providers
            </p>
          </div>
          {activeCategory !== 'all' ? (
            <button type="button" onClick={() => setActiveCategory('all')} className="dir-reset-btn" style={{ fontSize: '0.82rem' }}>
              Clear Filter
            </button>
          ) : (
            <Link to="/services" className="prov-preview-btn" style={{ fontSize: '0.85rem' }}>
              View Full Catalog <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>

        {loading && allServices.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem' }} role="status">
            <div className="lf-spinner" style={{ width: 28, height: 28, margin: '0 auto 0.5rem' }} />
            <p style={{ color: '#71717a', fontSize: '0.88rem' }}>Loading services...</p>
          </div>
        ) : visibleServices.length === 0 ? (
          <div className="dir-empty-state">
            <Wrench size={34} color="#a1a1aa" style={{ margin: '0 auto 0.5rem' }} />
            <p style={{ color: '#71717a', margin: 0 }}>No active services found in this category.</p>
          </div>
        ) : (
          <div className="svc-items-grid">
            {visibleServices.map((svc) => (
              <div key={svc.id} className="svc-item-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div>
                    <span className="svc-item-cat-tag">{svc.categoryName}</span>
                    <h3 className="svc-item-name">{svc.name}</h3>
                  </div>
                  <span className="svc-item-price-tag">₹{svc.base_price}</span>
                </div>
                {svc.description && <p className="svc-item-desc">{svc.description}</p>}
                <div className="svc-item-footer">
                  <Link
                    to={buildProviderUrl({
                      serviceId: String(svc.id),
                      category: svc.categorySlug,
                      serviceName: svc.name,
                    })}
                    className="svc-find-btn"
                  >
                    <Users size={14} aria-hidden="true" /> View Matching Providers
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Section: Approved Service Providers ─────────────────── */}
      <section className="dash-section">
        <div className="dash-section-header">
          <div>
            <h2 className="dash-section-title">
              {activeCategory === 'all'
                ? 'Nearby Approved Providers'
                : `Approved Providers in ${categories.find((c) => c.slug === activeCategory)?.name || 'Category'}`}
            </h2>
            <p className="dash-section-sub">
              Only admin-approved and active professionals are listed here
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {activeCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className="dir-reset-btn"
                style={{ fontSize: '0.8rem' }}
              >
                Clear Category Filter
              </button>
            )}
            {selectedLocation && (
              <button
                type="button"
                onClick={() => setSelectedLocation(null)}
                className="dir-reset-btn"
                style={{ fontSize: '0.8rem' }}
              >
                Clear Location
              </button>
            )}
            <Link to={buildProviderUrl(activeCategory !== 'all' ? { category: activeCategory } : {})} className="prov-preview-btn" style={{ fontSize: '0.85rem' }}>
              <Users size={15} aria-hidden="true" /> Open Directory
            </Link>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }} role="status">
            <div className="lf-spinner" style={{ width: 30, height: 30, margin: '0 auto 0.5rem' }} />
            <p style={{ color: '#71717a', fontSize: '0.88rem' }}>Loading verified providers...</p>
          </div>
        ) : providers.length === 0 ? (
          <div className="dir-empty-state">
            <Users size={40} color="#a1a1aa" style={{ margin: '0 auto 0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 0.35rem' }}>
              No Approved Providers Found
            </h3>
            <p style={{ color: '#71717a', maxWidth: 460, margin: '0 auto 1.25rem', fontSize: '0.88rem' }}>
              New service partners appear here once verified and activated by an administrator.
            </p>
            {activeCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className="prov-primary-btn"
                style={{ fontSize: '0.85rem' }}
              >
                Show All Categories
              </button>
            )}
          </div>
        ) : (
          <div className="dir-provider-grid">
            {providers.slice(0, 6).map((p) => {
              const pInitials = p.name
                ? p.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
                : 'P';

              return (
                <div key={p.user_id} className="dir-card">
                  <div className="dir-card-top">
                    {p.avatar_url ? (
                      <img src={p.avatar_url} alt={p.name} className="dir-card-avatar-img" />
                    ) : (
                      <div className="dir-card-avatar" aria-hidden="true">{pInitials}</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <h3 className="dir-card-name" title={p.name}>{p.name}</h3>
                        <span className={`prov-avail-tag-small ${p.is_available ? 'open' : 'busy'}`}>
                          {p.is_available ? 'Available' : 'Busy'}
                        </span>
                      </div>
                      <div className="dir-card-location">
                        <MapPin size={13} color="#d97706" aria-hidden="true" />
                        <span>{p.city}{p.state ? `, ${p.state}` : ''}</span>
                      </div>
                    </div>
                  </div>

                  <div className="dir-card-badges">
                    <span className="dir-badge">
                      <Briefcase size={13} aria-hidden="true" /> {p.experience_years} yrs exp
                    </span>
                    <span className="dir-badge">
                      <Star size={13} fill="#f59e0b" color="#f59e0b" aria-hidden="true" />
                      {p.avg_rating !== null && p.total_ratings > 0 ? `${p.avg_rating} (${p.total_ratings})` : 'No ratings'}
                    </span>
                    <span className="dir-badge">
                      <CheckCircle2 size={13} aria-hidden="true" /> {p.completed_jobs ?? 0} jobs
                    </span>
                  </div>

                  {typeof p.ranking_score === 'number' && (
                    <div className="dir-rank-row">
                      <span
                        className="dir-score-badge"
                        title={
                          p.ranking_breakdown
                            ? `Availability: ${p.ranking_breakdown.availability}/30 · Rating: ${p.ranking_breakdown.rating}/40 · Jobs: ${p.ranking_breakdown.completed_bookings}/20 · Reviews: ${p.ranking_breakdown.reviews}/10`
                            : undefined
                        }
                      >
                        Score {p.ranking_score.toFixed(2)} / 100
                      </span>
                      {p.ranking_explanation && (
                        <p className="dir-rank-explain">{p.ranking_explanation}</p>
                      )}
                    </div>
                  )}

                  {p.services_summary ? (
                    <div className="dir-card-services">
                      <span className="dir-services-label">Services Offered:</span>
                      <p className="dir-services-text" title={p.services_summary}>
                        {p.services_summary}
                      </p>
                    </div>
                  ) : (
                    <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: '0.5rem 0' }}>Services being updated</p>
                  )}

                  <div className="dir-card-bottom">
                    <Link to={`/providers/${p.user_id}`} className="dir-view-profile-btn">
                      View Profile <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   PROVIDER — PENDING
   ═══════════════════════════════════════════════════════════════════════════ */
const ProviderPendingDashboard = ({ user }) => (
  <>
    <div className="dash-status-banner amber" role="status">
      <div className="dash-status-icon"><Clock size={22} /></div>
      <div>
        <p className="dash-status-title">Profile Under Review</p>
        <p className="dash-status-desc">
          Your provider account is being verified by our operations team. You'll gain
          access to customer bookings once approved — typically within 24–48 hours.
        </p>
      </div>
    </div>

    <div className="dash-card">
      <h3 className="dash-card-title">Approval Progress</h3>
      <div className="dash-stepper" role="list">
        {STEPS.map((step) => {
          const state = getStepState(step.key, 'pending');
          return (
            <div key={step.key} className={`dash-step ${state}`} role="listitem">
              <div className="dash-step-circle">
                {state === 'done'   && <CheckCircle2 size={14} />}
                {state === 'active' && <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'white', display: 'block' }} />}
              </div>
              <span className="dash-step-label">{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>

    <div className="dash-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 className="dash-card-title">Application Summary</h3>
        <Link to="/provider/profile" className="prov-primary-btn" style={{ textDecoration: 'none', padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
          <Briefcase size={14} /> Edit Profile &amp; Services
        </Link>
      </div>
      <div className="dash-detail-table">
        <div className="dash-detail-row">
          <span className="dash-detail-key">Full Name</span>
          <span className="dash-detail-val">{user?.name}</span>
        </div>
        <div className="dash-detail-row">
          <span className="dash-detail-key">Email</span>
          <span className="dash-detail-val">{user?.email}</span>
        </div>
        <div className="dash-detail-row">
          <span className="dash-detail-key">Phone</span>
          <span className="dash-detail-val">{user?.phone || '—'}</span>
        </div>
        <div className="dash-detail-row">
          <span className="dash-detail-key">Review Status</span>
          <span className="dash-detail-val">
            <span className="pill-pending"><Clock size={11} /> Pending Review</span>
          </span>
        </div>
      </div>
    </div>

    <div className="dash-card">
      <h3 className="dash-card-title">What Happens Next?</h3>
      <p className="dash-card-desc">Once approved, you'll be able to:</p>
      <ul style={{ marginTop: '0.75rem', paddingLeft: '1.25rem', lineHeight: 2, fontSize: '0.875rem', color: '#374151' }}>
        <li>Receive and accept customer booking requests</li>
        <li>Chat with customers about service requirements</li>
        <li>Build your reputation through verified ratings</li>
        <li>Grow your earnings on the SmartServe platform</li>
      </ul>
      <div className="dash-info-notice">
        <Info size={15} style={{ flexShrink: 0 }} />
        <span>Questions? Contact <strong>gangwarmanoj2003@gmail.com</strong> with your registered email.</span>
      </div>
    </div>
  </>
);

/* ═══════════════════════════════════════════════════════════════════════════
   PROVIDER — APPROVED
   ═══════════════════════════════════════════════════════════════════════════ */
const ProviderApprovedDashboard = ({ user }) => {
  const initialProfile = user?.providerProfile || {};
  const [profile, setProfile] = useState(initialProfile);
  const [available, setAvailable] = useState(
    initialProfile.is_available !== undefined ? Boolean(initialProfile.is_available) : true
  );
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');
  const [bookingCounts, setBookingCounts] = useState({ pending: 0, active: 0, completed: 0 });
  const [retention, setRetention] = useState(null);

  useEffect(() => {
    let active = true;
    providerService.getMyProfile()
      .then((res) => {
        if (!active || !res?.data?.profile) return;
        setProfile(res.data.profile);
        setAvailable(Boolean(res.data.profile.is_available));
      })
      .catch(() => {});

    bookingService.getProviderBookings()
      .then((res) => {
        if (!active) return;
        const list = res?.data?.bookings || [];
        setBookingCounts({
          pending: list.filter((b) => b.status === 'pending').length,
          active: list.filter((b) => ['accepted', 'in_progress'].includes(b.status)).length,
          completed: list.filter((b) => b.status === 'completed').length,
        });
      })
      .catch(() => {});

    rewardService.getProviderSummary()
      .then((res) => {
        if (active) setRetention(res?.data || null);
      })
      .catch(() => {});

    return () => { active = false; };
  }, []);

  const handleToggleAvailability = async () => {
    setToggling(true);
    setToggleError('');
    try {
      const res = await providerService.toggleAvailability();
      if (res?.data && typeof res.data.is_available === 'boolean') {
        setAvailable(res.data.is_available);
      } else {
        setAvailable((v) => !v);
      }
    } catch (err) {
      setToggleError(err.message || 'Could not update availability. Please try again.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <>
      <div className="dash-status-banner green" role="status">
        <div className="dash-status-icon"><CheckCircle2 size={22} /></div>
        <div>
          <p className="dash-status-title">Account Active &amp; Verified</p>
          <p className="dash-status-desc">You are authorized to accept customer bookings.</p>
        </div>
      </div>

      <div className="dash-card">
        <div className="dash-availability">
          <div>
            <p className="dash-avail-label">Current Status</p>
            <p className="dash-avail-status">
              <span className={`avail-status-dot ${available ? 'available' : 'busy'}`} />
              {available ? 'Available for Bookings' : 'Currently Busy'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <Link to="/bookings" className="dash-action-btn secondary" style={{ textDecoration: 'none' }}>
              <Calendar size={15} /> Bookings ({bookingCounts.pending + bookingCounts.active})
            </Link>
            <Link to="/provider/profile" className="dash-action-btn secondary" style={{ textDecoration: 'none' }}>
              <Briefcase size={15} /> Edit Profile &amp; Services
            </Link>
            <button
              type="button"
              disabled={toggling}
              className={`dash-toggle-btn ${available ? 'set-busy' : 'set-available'}`}
              onClick={handleToggleAvailability}
              aria-pressed={available}
            >
              {available
                ? <><ToggleRight size={18} /> {toggling ? 'Updating...' : 'Set as Busy'}</>
                : <><ToggleLeft  size={18} /> {toggling ? 'Updating...' : 'Set as Available'}</>}
            </button>
          </div>
        </div>
        {toggleError && (
          <p style={{ color: '#b91c1c', fontSize: '0.84rem', margin: '0.6rem 0 0' }} role="alert">
            {toggleError}
          </p>
        )}
      </div>

      <div className="dash-stats">
        <div className="dash-stat-card">
          <div className="dash-stat-icon amber"><Briefcase size={20} /></div>
          <div>
            <div className="dash-stat-value">₹{profile.hourly_rate || 500}/hr</div>
            <div className="dash-stat-label">Hourly Rate</div>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon blue"><MapPin size={20} /></div>
          <div>
            <div className="dash-stat-value">{profile.city || '—'}</div>
            <div className="dash-stat-label">Service Area</div>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon green"><CheckCircle size={20} /></div>
          <div>
            <div className="dash-stat-value">{bookingCounts.completed}</div>
            <div className="dash-stat-label">Jobs Completed</div>
          </div>
        </div>
      </div>

      {/* ── Provider Retention: 0% Repeat Fee, Milestone & Ranking Breakdown ── */}
      {retention && (
        <div className="dash-card rw-dash-card">
          <div className="rw-dash-head">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="rw-card-kicker"><TrendingUp size={14} aria-hidden="true" /> Platform Growth &amp; Earnings</span>
                <span className="rw-tier-pill rw-tier-gold">
                  <Award size={12} aria-hidden="true" /> {retention.milestone?.name || 'New Verified Pro'}
                </span>
              </div>
              <div className="rw-balance-line">
                <strong>₹{Number(retention.gross_earnings || 0).toFixed(0)}</strong>
                <span>documented on-platform earnings</span>
              </div>
            </div>
            <div className="rw-dash-stats">
              <div>
                <span className="rw-mini-label">Repeat Clients</span>
                <strong>{retention.repeat_clients_count || 0}</strong>
              </div>
              <div>
                <span className="rw-mini-label">0% Fee Saved</span>
                <strong>₹{Number(retention.estimated_fee_saved || 0).toFixed(0)}</strong>
              </div>
              <div>
                <span className="rw-mini-label">Rank Score</span>
                <strong>{Number(retention.ranking_score || 0).toFixed(1)}/100</strong>
              </div>
            </div>
          </div>

          {retention.milestone?.next_milestone && (
            <div className="rw-progress-wrap">
              <div className="rw-progress-meta">
                <span>
                  <strong>{retention.milestone.next_target - retention.completed_jobs}</strong> more{' '}
                  {retention.milestone.next_target - retention.completed_jobs === 1 ? 'job' : 'jobs'} to unlock{' '}
                  <strong>{retention.milestone.next_milestone}</strong>
                </span>
                <span className="rw-progress-count">
                  {retention.completed_jobs} / {retention.milestone.next_target}
                </span>
              </div>
              <div className="rw-progress-track">
                <div className="rw-progress-fill" style={{ width: `${Math.min(100, retention.milestone.progress_pct || 0)}%` }} />
              </div>
            </div>
          )}

          <div className="rw-rank-grid">
            <div className="rw-rank-item">
              <div className="rw-progress-meta">
                <span>Availability</span>
                <strong>{retention.ranking_breakdown?.availability || 0}/30</strong>
              </div>
              <div className="rw-progress-track"><div className="rw-progress-fill" style={{ width: `${((retention.ranking_breakdown?.availability || 0) / 30) * 100}%` }} /></div>
            </div>
            <div className="rw-rank-item">
              <div className="rw-progress-meta">
                <span>Avg Rating {retention.avg_rating ? `(${retention.avg_rating}★)` : ''}</span>
                <strong>{retention.ranking_breakdown?.rating || 0}/40</strong>
              </div>
              <div className="rw-progress-track"><div className="rw-progress-fill" style={{ width: `${((retention.ranking_breakdown?.rating || 0) / 40) * 100}%` }} /></div>
            </div>
            <div className="rw-rank-item">
              <div className="rw-progress-meta">
                <span>Completed Jobs</span>
                <strong>{retention.ranking_breakdown?.completed_bookings || 0}/20</strong>
              </div>
              <div className="rw-progress-track"><div className="rw-progress-fill" style={{ width: `${((retention.ranking_breakdown?.completed_bookings || 0) / 20) * 100}%` }} /></div>
            </div>
            <div className="rw-rank-item">
              <div className="rw-progress-meta">
                <span>Verified Reviews</span>
                <strong>{retention.ranking_breakdown?.reviews || 0}/10</strong>
              </div>
              <div className="rw-progress-track"><div className="rw-progress-fill" style={{ width: `${((retention.ranking_breakdown?.reviews || 0) / 10) * 100}%` }} /></div>
            </div>
          </div>

          <div className="rw-perks-grid rw-perks-grid--2">
            <div className="rw-perk-tile">
              <span className="rw-perk-value"><Repeat size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />0% fee on repeat clients</span>
              <span className="rw-perk-label">Keep 100% when customers book you again (only {retention.rules?.standard_fee_pct || 10}% on new clients)</span>
            </div>
            <div className="rw-perk-tile">
              <span className="rw-perk-value">Higher search ranking</span>
              <span className="rw-perk-label">Every completed booking and review lifts your score automatically</span>
            </div>
          </div>
        </div>
      )}

      {bookingCounts.pending > 0 || bookingCounts.active > 0 ? (
        <div className="dash-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 className="dash-card-title" style={{ margin: 0 }}>
              {bookingCounts.pending > 0
                ? `${bookingCounts.pending} Pending Booking ${bookingCounts.pending === 1 ? 'Request' : 'Requests'}`
                : `${bookingCounts.active} Active ${bookingCounts.active === 1 ? 'Job' : 'Jobs'}`}
            </h2>
            <p className="dash-card-desc" style={{ margin: '0.25rem 0 0' }}>
              Review incoming requests, update progress, and coordinate with customers via chat.
            </p>
          </div>
          <Link to="/bookings" className="prov-primary-btn" style={{ textDecoration: 'none' }}>
            Open Bookings <ChevronRight size={15} />
          </Link>
        </div>
      ) : (
        <div className="dash-empty-state">
          <div className="dash-empty-icon" style={{ background: '#f0fdf4', color: '#15803d' }}>
            <Briefcase size={28} />
          </div>
          <h2 className="dash-empty-title">No Pending Jobs</h2>
          <p className="dash-empty-desc">
            Your job queue is empty. Keep your availability set to Active so customers can book you.
          </p>
        </div>
      )}
    </>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   ADMIN DASHBOARD
   ═══════════════════════════════════════════════════════════════════════════ */
const AdminDashboard = () => {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    adminService.getStats()
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  return (
    <>
      <div className="dash-stats">
        <Link to="/admin?tab=pending-providers" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="dash-stat-card card-lift">
            <div className="dash-stat-icon red"><AlertCircle size={20} /></div>
            <div>
              <div className="dash-stat-value" style={{ color: (stats?.pendingProviders || 0) > 0 ? '#b45309' : '#09090b' }}>
                {stats ? stats.pendingProviders : '…'}
              </div>
              <div className="dash-stat-label">Pending Approvals</div>
            </div>
          </div>
        </Link>

        <Link to="/admin?tab=approved-providers" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="dash-stat-card card-lift">
            <div className="dash-stat-icon blue"><Users size={20} /></div>
            <div>
              <div className="dash-stat-value">{stats ? stats.approvedProviders : '…'}</div>
              <div className="dash-stat-label">Approved Providers</div>
            </div>
          </div>
        </Link>

        <Link to="/admin?tab=categories" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="dash-stat-card card-lift">
            <div className="dash-stat-icon amber"><Layers size={20} /></div>
            <div>
              <div className="dash-stat-value">{stats ? stats.totalCategories : '…'}</div>
              <div className="dash-stat-label">Service Categories</div>
            </div>
          </div>
        </Link>

        <Link to="/admin?tab=bookings" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="dash-stat-card card-lift">
            <div className="dash-stat-icon green"><Calendar size={20} /></div>
            <div>
              <div className="dash-stat-value">{stats ? stats.totalBookings : '…'}</div>
              <div className="dash-stat-label">Total Bookings</div>
            </div>
          </div>
        </Link>
      </div>

      <div className="dash-card">
        <h3 className="dash-card-title">Administrator Controls</h3>
        <p className="dash-card-desc">
          Review provider applications, approve or reject service partners, manage categories, and oversee bookings.
        </p>
        <div className="dash-admin-actions">
          <Link to="/admin" className="dash-admin-link primary">
            <Shield size={16} /> Open Admin Control Center <ChevronRight size={15} />
          </Link>
          <Link to="/admin?tab=pending-providers" className="dash-admin-link outline">
            <AlertCircle size={16} /> Pending Approvals ({stats?.pendingProviders ?? '…'})
          </Link>
          <Link to="/admin?tab=categories" className="dash-admin-link outline">
            <Layers size={16} /> Manage Categories
          </Link>
        </div>
        <div className="dash-info-notice">
          <Info size={15} style={{ flexShrink: 0 }} />
          <span>
            Provider rule enforced: Unapproved providers cannot receive customer requests or accept bookings.
          </span>
        </div>
      </div>
    </>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   PHONE COMPLETION BANNER (for first-time Google OAuth users)
   ═══════════════════════════════════════════════════════════════════════════ */
const PhoneCompletionBanner = () => {
  const { completePhone } = useAuth();
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const isValid = /^[6-9]\d{9}$/.test(phone);

  const handleSave = async (e) => {
    e.preventDefault();
    setErr('');
    if (!isValid) {
      setErr('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    setSaving(true);
    try {
      await completePhone(phone);
    } catch (error) {
      setErr(error.message || 'Could not save mobile number.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="phone-setup-banner" role="region" aria-label="Complete mobile number">
      <div style={{ minWidth: 220, flex: 1 }}>
        <strong style={{ display: 'block', fontSize: '0.92rem', color: '#92400e' }}>
          Add your mobile number to finish setup
        </strong>
        <span style={{ fontSize: '0.8rem', color: '#78350f' }}>
          Used only for active booking coordination — hidden until acceptance.
        </span>
        {err && <p style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', color: '#b91c1c', fontWeight: 600 }}>{err}</p>}
      </div>
      <form onSubmit={handleSave} className="phone-setup-form" noValidate>
        <input
          type="tel"
          inputMode="numeric"
          maxLength={10}
          placeholder="9876543210"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
            if (err) setErr('');
          }}
          className={`form-input form-input-live ${phone.length > 0 ? (isValid ? 'input-valid' : 'input-error') : ''}`}
          style={{ width: 155, padding: '0.48rem 0.7rem' }}
          aria-label="10-digit mobile number"
        />
        <button type="submit" disabled={saving || !isValid} className="prov-primary-btn" style={{ padding: '0.48rem 0.95rem' }}>
          {saving ? 'Saving…' : 'Save Number'}
        </button>
      </form>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN
   ═══════════════════════════════════════════════════════════════════════════ */
export const Dashboard = () => {
  const { user, role, isCustomer, isProvider, isAdmin } = useAuth();

  const firstName    = user?.name?.split(' ')[0] || 'User';
  const greeting     = getGreeting();
  const isApproved   = user?.approvalStatus === 'approved';
  const rolePillCls  = role === 'admin' ? 'admin' : role === 'provider' ? 'provider' : 'customer';

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">

        {/* Greeting */}
        <div className="dash-greeting">
          <div>
            <p className="dash-greeting-time">{greeting}</p>
            <h1 className="dash-greeting-name">{firstName}!</h1>
            <span className={`dash-role-pill ${rolePillCls}`}>
              {role === 'admin'    && <Shield    size={12} />}
              {role === 'provider' && <Briefcase size={12} />}
              {role === 'customer' && <Home      size={12} />}
              {role?.charAt(0).toUpperCase() + role?.slice(1)}
            </span>
          </div>
        </div>

        {/* First-time Google OAuth users add their 10-digit mobile number */}
        {!isAdmin && !user?.phone && <PhoneCompletionBanner />}

        {/* Role views */}
        {isCustomer                   && <CustomerDashboard         user={user} />}
        {isProvider && !isApproved    && <ProviderPendingDashboard  user={user} />}
        {isProvider &&  isApproved    && <ProviderApprovedDashboard user={user} />}
        {isAdmin                      && <AdminDashboard />}

      </div>
    </main>
  );
};

export default Dashboard;
