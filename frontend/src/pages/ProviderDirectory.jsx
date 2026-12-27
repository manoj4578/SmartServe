import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import providerService from '../services/providerService';
import AddressManager from '../components/common/AddressManager';
import {
  Search, MapPin, Briefcase, Star, Filter,
  ShieldCheck, ArrowRight, UserCheck, CheckCircle2,
  AlertCircle, RefreshCw
} from 'lucide-react';

export const ProviderDirectory = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isCustomer } = useAuth();

  const [providers, setProviders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || '');
  const [cityFilter, setCityFilter] = useState(searchParams.get('city') || '');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || '');
  const [pincodeFilter, setPincodeFilter] = useState(searchParams.get('pincode') || '');
  const [keywordFilter, setKeywordFilter] = useState(searchParams.get('search') || '');
  const [serviceIdFilter, setServiceIdFilter] = useState(searchParams.get('serviceId') || '');
  const [serviceNameFilter, setServiceNameFilter] = useState(searchParams.get('serviceName') || '');
  const [includeBusy, setIncludeBusy] = useState(searchParams.get('includeBusy') === 'true');
  const [selectedAddress, setSelectedAddress] = useState(null);

  useEffect(() => {
    const nextCategory = searchParams.get('category') || '';
    const nextCity = searchParams.get('city') || '';
    const nextState = searchParams.get('state') || '';
    const nextPincode = searchParams.get('pincode') || '';
    const nextSearch = searchParams.get('search') || '';
    const nextServiceId = searchParams.get('serviceId') || '';
    const nextServiceName = searchParams.get('serviceName') || '';
    const nextIncludeBusy = searchParams.get('includeBusy') === 'true';
    setCategoryFilter(nextCategory);
    setCityFilter(nextCity);
    setStateFilter(nextState);
    setPincodeFilter(nextPincode);
    setKeywordFilter(nextSearch);
    setServiceIdFilter(nextServiceId);
    setServiceNameFilter(nextServiceName);
    setIncludeBusy(nextIncludeBusy);
    loadProviders({
      category: nextCategory,
      city: nextCity,
      state: nextState,
      pincode: nextPincode,
      search: nextSearch,
      serviceId: nextServiceId,
      includeBusy: nextIncludeBusy,
    });
  }, [searchParams]);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const res = await providerService.getAllServices();
      setCategories(res?.data?.categories || []);
    } catch (err) {
      console.warn('Could not load categories:', err.message);
    }
  };

  const loadProviders = async (overrides) => {
    const cat = overrides ? overrides.category : categoryFilter;
    const city = overrides ? overrides.city : cityFilter;
    const state = overrides ? overrides.state : stateFilter;
    const pincode = overrides ? overrides.pincode : pincodeFilter;
    const search = overrides ? overrides.search : keywordFilter;
    const serviceId = overrides ? overrides.serviceId : serviceIdFilter;
    const showBusy = overrides ? overrides.includeBusy : includeBusy;

    setLoading(true);
    setError('');
    try {
      const params = {};
      if (cat) params.category = cat;
      if (city) params.city = city;
      if (state) params.state = state;
      if (pincode && /^\d{6}$/.test(pincode)) params.pincode = pincode;
      if (search) params.search = search;
      if (serviceId) params.serviceId = serviceId;
      if (showBusy) params.includeBusy = 'true';

      const res = await providerService.getApprovedProviders(params);
      setProviders(res?.data?.providers || []);
    } catch (err) {
      setError(err.message || 'Failed to search providers.');
    } finally {
      setLoading(false);
    }
  };

  const buildParams = (overrides = {}) => {
    const next = {};
    const cat = overrides.category !== undefined ? overrides.category : categoryFilter;
    const city = overrides.city !== undefined ? overrides.city : cityFilter;
    const state = overrides.state !== undefined ? overrides.state : stateFilter;
    const pincode = overrides.pincode !== undefined ? overrides.pincode : pincodeFilter;
    const search = overrides.search !== undefined ? overrides.search : keywordFilter;
    const svcId = overrides.serviceId !== undefined ? overrides.serviceId : serviceIdFilter;
    const svcName = overrides.serviceName !== undefined ? overrides.serviceName : serviceNameFilter;
    const showBusy = overrides.includeBusy !== undefined ? overrides.includeBusy : includeBusy;

    if (cat) next.category = cat;
    if (city.trim()) next.city = city.trim();
    if (state.trim()) next.state = state.trim();
    if (pincode.trim() && /^\d{6}$/.test(pincode.trim())) next.pincode = pincode.trim();
    if (search.trim()) next.search = search.trim();
    if (svcId) {
      next.serviceId = svcId;
      if (svcName) next.serviceName = svcName;
    }
    if (showBusy) next.includeBusy = 'true';
    return next;
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (pincodeFilter && !/^\d{6}$/.test(pincodeFilter)) {
      setError('Pincode filter must be exactly 6 digits.');
      return;
    }
    setSelectedAddress(null);
    setSearchParams(buildParams());
  };

  const handleSelectLocation = (loc) => {
    // Only apply city/state/pincode — never expose customer's full address_line in URL/search
    setSelectedAddress(loc);
    setSearchParams(buildParams({
      city: loc.city || '',
      state: loc.state || '',
      pincode: loc.pincode || '',
    }));
  };

  const handleClearLocation = () => {
    setSelectedAddress(null);
    setSearchParams(buildParams({
      city: '',
      state: '',
      pincode: '',
    }));
  };

  const handleReset = () => {
    setCategoryFilter('');
    setCityFilter('');
    setStateFilter('');
    setPincodeFilter('');
    setKeywordFilter('');
    setServiceIdFilter('');
    setServiceNameFilter('');
    setIncludeBusy(false);
    setSelectedAddress(null);
    setSearchParams({});
  };

  const handleClearService = () => {
    setSearchParams(buildParams({ serviceId: '', serviceName: '' }));
  };

  const hasLocationFilter = Boolean(cityFilter || stateFilter || pincodeFilter);
  const hasFilters = Boolean(categoryFilter || hasLocationFilter || keywordFilter || serviceIdFilter);

  const activeLocationDisplay = selectedAddress
    ? { ...selectedAddress, city: cityFilter || selectedAddress.city, state: stateFilter || selectedAddress.state, pincode: pincodeFilter || selectedAddress.pincode }
    : (hasLocationFilter ? { city: cityFilter, state: stateFilter, pincode: pincodeFilter } : null);

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">

        {/* ── Page Header ────────────────────────────────────────── */}
        <div className="dir-header-section">
          <div>
            <h1 className="dir-title">
              {serviceNameFilter ? `Providers for ${serviceNameFilter}` : 'Verified Service Professionals'}
            </h1>
            <p className="dir-subtitle">
              Only admin-approved and active service providers matching your service and location are shown.
            </p>
          </div>
          <span className="prov-status-pill approved" style={{ alignSelf: 'flex-start' }}>
            <ShieldCheck size={16} aria-hidden="true" /> Admin Verified
          </span>
        </div>

        {/* ── Customer Saved Address Selector ────────────────────── */}
        {isCustomer && (
          <AddressManager
            selectedLocation={activeLocationDisplay}
            onSelectLocation={handleSelectLocation}
            onClearLocation={handleClearLocation}
          />
        )}

        {/* ── Active Selected Service / Location Chips ───────────── */}
        {(serviceIdFilter || hasLocationFilter) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {serviceIdFilter && (
              <>
                <span className="svc-cat-pill active" style={{ cursor: 'default' }}>
                  Service: {serviceNameFilter || `#${serviceIdFilter}`}
                </span>
                <button type="button" onClick={handleClearService} className="dir-reset-btn" style={{ fontSize: '0.8rem' }}>
                  Clear Service
                </button>
              </>
            )}
            {hasLocationFilter && (
              <>
                <span className="addr-active-chip">
                  <MapPin size={12} aria-hidden="true" />
                  {[cityFilter, stateFilter, pincodeFilter].filter(Boolean).join(', ')}
                </span>
                <button type="button" onClick={handleClearLocation} className="dir-reset-btn" style={{ fontSize: '0.8rem' }}>
                  Clear Location
                </button>
              </>
            )}
          </div>
        )}

        {/* ── Search & Location Filter Bar ───────────────────────── */}
        <form onSubmit={handleSearchSubmit} className="dir-filter-bar" role="search">
          <div className="dir-search-input-wrap">
            <Search size={18} className="dir-input-icon" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search providers by name, skill, or service"
              placeholder="Search by name, skill, or service..."
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value)}
              className="dir-search-input"
            />
          </div>

          <div className="dir-select-wrap">
            <Filter size={16} className="dir-input-icon" aria-hidden="true" />
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setServiceIdFilter('');
                setServiceNameFilter('');
              }}
              className="dir-select"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="dir-select-wrap">
            <MapPin size={16} className="dir-input-icon" aria-hidden="true" />
            <input
              type="text"
              aria-label="Filter by city"
              placeholder="City..."
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="dir-select"
              style={{ width: '130px' }}
            />
          </div>

          <div className="dir-select-wrap">
            <input
              type="text"
              aria-label="Filter by state"
              placeholder="State..."
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="dir-select"
              style={{ width: '130px', paddingLeft: '0.75rem' }}
            />
          </div>

          <div className="dir-select-wrap">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              aria-label="Filter by 6-digit pincode"
              placeholder="Pincode"
              value={pincodeFilter}
              onChange={(e) => setPincodeFilter(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="dir-select"
              style={{ width: '105px', paddingLeft: '0.75rem' }}
            />
          </div>

          <button type="submit" className="prov-primary-btn" style={{ padding: '0.6rem 1.25rem' }}>
            Apply Filters
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="dir-reset-btn"
              title="Reset all filters"
            >
              Reset
            </button>
          )}
        </form>

        {/* ── Results Count & Ranking Note ───────────────────────── */}
        <div className="dir-results-meta">
          <span style={{ fontSize: '0.9rem', color: '#71717a' }}>
            Showing <strong>{providers.length}</strong> approved provider{providers.length === 1 ? '' : 's'} · Ranked by availability, rating, jobs &amp; reviews
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <label className="dir-busy-toggle">
              <input
                type="checkbox"
                checked={includeBusy}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeBusy(checked);
                  setSearchParams(buildParams({ includeBusy: checked }));
                }}
              />
              <span>Include unavailable providers</span>
            </label>
            <Link to="/services" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#d97706', textDecoration: 'none' }}>
              Browse Services →
            </Link>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="prov-alert-box error" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} aria-hidden="true" />
              {error}
            </span>
            <button type="button" onClick={() => loadProviders()} className="dir-reset-btn">
              <RefreshCw size={14} aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem 1rem' }} role="status">
            <div className="lf-spinner" style={{ width: 36, height: 36, margin: '0 auto 1rem' }} />
            <p style={{ color: '#71717a' }}>Finding matching approved providers...</p>
          </div>
        ) : providers.length === 0 ? (
          <div className="dir-empty-state">
            <UserCheck size={48} color="#a1a1aa" style={{ margin: '0 auto 1rem' }} />
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 0.5rem' }}>No Approved Providers Found</h3>
            <p style={{ color: '#71717a', maxWidth: 440, margin: '0 auto 1.5rem' }}>
              We could not find any approved and active providers matching your current filters.
            </p>
            <button type="button" onClick={handleReset} className="prov-primary-btn">
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="dir-provider-grid">
            {providers.map((p) => {
              const initials = p.name
                ? p.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
                : 'P';

              return (
                <div key={p.user_id} className="dir-card">
                  <div className="dir-card-top">
                    {p.avatar_url ? (
                      <img src={p.avatar_url} alt={p.name} className="dir-card-avatar-img" />
                    ) : (
                      <div className="dir-card-avatar" aria-hidden="true">{initials}</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <h2 className="dir-card-name" title={p.name}>{p.name}</h2>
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
                    <span className="dir-badge highlight">
                      ₹{p.hourly_rate} / visit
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
                    <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: '0.75rem 0' }}>Services being updated</p>
                  )}

                  <div className="dir-card-bottom">
                    <Link to={`/providers/${p.user_id}`} className="dir-view-profile-btn">
                      View Profile <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </main>
  );
};

export default ProviderDirectory;

