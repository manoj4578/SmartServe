import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import categoryService from '../services/categoryService';
import {
  Search, Droplets, Zap, Wind, Sparkles, Home,
  Hammer, Cpu, Wrench, ArrowRight, ShieldCheck,
  CheckCircle2, Users, IndianRupee, Layers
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

export const ServicesDiscovery = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingServices, setLoadingServices] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');

  // Keep state synced when URL query params change externally
  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'all');
    setSearchTerm(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    loadCategories();
  }, []);

  // Backend-driven service search (debounced) using GET /api/v1/categories/services
  useEffect(() => {
    if (loadingCategories) return;

    const timer = setTimeout(() => {
      const catObj = selectedCategory !== 'all'
        ? categories.find((c) => c.slug === selectedCategory)
        : null;
      loadServices(searchTerm.trim(), catObj?.id);
    }, 220);

    return () => clearTimeout(timer);
  }, [searchTerm, selectedCategory, loadingCategories, categories]);

  const loadCategories = async () => {
    setLoadingCategories(true);
    setError('');
    try {
      const res = await categoryService.getWithServices();
      const cats = res?.data?.categories || [];
      setCategories(cats);
    } catch (err) {
      setError(err.message || 'Failed to load service categories from server.');
    } finally {
      setLoadingCategories(false);
    }
  };

  const loadServices = async (q, categoryId) => {
    setLoadingServices(true);
    setError('');
    try {
      const res = await categoryService.searchServices(
        q || undefined,
        categoryId || undefined
      );
      setServices(res?.data?.services || []);
    } catch (err) {
      setError(err.message || 'Failed to search services.');
      setServices([]);
    } finally {
      setLoadingServices(false);
    }
  };

  const handleCategoryChange = (slug) => {
    setSelectedCategory(slug);
    const next = {};
    if (slug !== 'all') next.category = slug;
    if (searchTerm.trim()) next.q = searchTerm.trim();
    setSearchParams(next);
  };

  const handleClearAll = () => {
    setSearchTerm('');
    setSelectedCategory('all');
    setSearchParams({});
  };

  const getIcon = (iconName) => ICON_MAP[iconName] || Wrench;

  const isLoading = loadingCategories || loadingServices;

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">

        {/* ── Hero Search Header ─────────────────────────────────── */}
        <div className="svc-hero-header">
          <span className="prov-status-pill approved" style={{ alignSelf: 'flex-start', marginBottom: '0.75rem' }}>
            <ShieldCheck size={14} aria-hidden="true" /> Live Service Catalog
          </span>
          <h1 className="svc-hero-title">Explore Home Services</h1>
          <p className="svc-hero-sub">
            {categories.length > 0
              ? `Choose from ${categories.length} service categories or search by keyword to find matching approved providers.`
              : 'Search available home services to find matching approved providers.'}
          </p>

          <div className="svc-search-box-wrap" role="search">
            <Search size={20} className="svc-search-icon" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search services by name or keyword"
              placeholder="Search for any service (e.g. Pipe Leak, AC Gas Refill, Switchboard, Deep Cleaning)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="svc-search-input"
            />
            {(searchTerm || selectedCategory !== 'all') && (
              <button
                type="button"
                onClick={handleClearAll}
                className="svc-clear-search-btn"
                aria-label="Clear search and filters"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick Category Tabs */}
          <div className="svc-cat-tabs-row" role="group" aria-label="Filter by service category">
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              className={`svc-cat-pill ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => handleCategoryChange('all')}
            >
              All Categories ({categories.length})
            </button>
            {categories.map((c) => {
              const Icon = getIcon(c.icon);
              const isActive = selectedCategory === c.slug;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`svc-cat-pill ${isActive ? 'active' : ''}`}
                  onClick={() => handleCategoryChange(c.slug)}
                >
                  <Icon size={14} aria-hidden="true" /> {c.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="prov-alert-box error" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            <span>{error}</span>
            <button type="button" onClick={loadCategories} className="dir-reset-btn">
              Retry
            </button>
          </div>
        )}

        {/* Loading Spinner */}
        {loadingCategories ? (
          <div style={{ textAlign: 'center', padding: '4rem 1rem' }} role="status">
            <div className="lf-spinner" style={{ width: 36, height: 36, margin: '0 auto 1rem' }} />
            <p style={{ color: '#71717a' }}>Loading service categories and pricing...</p>
          </div>
        ) : (
          <>
            {/* ── Section 1: Service Category Cards ──────────────────── */}
            {selectedCategory === 'all' && !searchTerm && categories.length > 0 && (
              <section style={{ marginBottom: '2.5rem' }}>
                <div className="dash-section-header">
                  <div>
                    <h2 className="dash-section-title">Service Categories</h2>
                    <p className="dash-section-sub">
                      Select a category to browse its services and approved providers
                    </p>
                  </div>
                  <Link to="/providers" className="prov-preview-btn" style={{ fontSize: '0.85rem' }}>
                    <Users size={15} aria-hidden="true" /> View All Providers
                  </Link>
                </div>

                <div className="svc-category-grid">
                  {categories.map((cat) => {
                    const Icon = getIcon(cat.icon);
                    const colors = COLOR_MAP[cat.slug] || { bg: '#FFF7ED', color: '#D97706', border: '#FED7AA' };
                    const serviceCount = (cat.services || []).length;

                    return (
                      <div
                        key={cat.id}
                        className="svc-cat-card"
                        role="button"
                        tabIndex={0}
                        onClick={() => handleCategoryChange(cat.slug)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCategoryChange(cat.slug);
                          }
                        }}
                      >
                        <div
                          className="svc-cat-icon-wrap"
                          style={{ background: colors.bg, color: colors.color, borderColor: colors.border }}
                        >
                          <Icon size={26} aria-hidden="true" />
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
                          <Link
                            to={`/providers?category=${cat.slug}`}
                            className="svc-cat-link"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Find {cat.name} Providers <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ── Section 2: Specific Services with Pricing ───────────── */}
            <section>
              <div className="dash-section-header">
                <div>
                  <h2 className="dash-section-title">
                    {selectedCategory === 'all'
                      ? (searchTerm ? `Search Results for "${searchTerm}"` : 'All Individual Services')
                      : `${categories.find((c) => c.slug === selectedCategory)?.name || 'Category'} Services`}
                  </h2>
                  <p className="dash-section-sub">
                    {isLoading
                      ? 'Searching services...'
                      : `Showing ${services.length} service offering${services.length === 1 ? '' : 's'} with starting base rates`}
                  </p>
                </div>
                {(searchTerm || selectedCategory !== 'all') && (
                  <button type="button" onClick={handleClearAll} className="dir-reset-btn" style={{ fontSize: '0.82rem' }}>
                    Clear Filters
                  </button>
                )}
              </div>

              {loadingServices ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem' }} role="status">
                  <div className="lf-spinner" style={{ width: 30, height: 30, margin: '0 auto 0.75rem' }} />
                  <p style={{ color: '#71717a', fontSize: '0.9rem' }}>Searching matching services...</p>
                </div>
              ) : services.length === 0 ? (
                <div className="dir-empty-state">
                  <Wrench size={40} color="#a1a1aa" style={{ margin: '0 auto 1rem' }} />
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                    {searchTerm ? `No services matching "${searchTerm}"` : 'No services available in this category'}
                  </h3>
                  <p style={{ color: '#71717a', margin: '0.5rem 0 1.25rem' }}>
                    Try another keyword or clear your filters to browse all services.
                  </p>
                  <button type="button" onClick={handleClearAll} className="prov-primary-btn">
                    Reset Search &amp; Filters
                  </button>
                </div>
              ) : (
                <div className="svc-items-grid">
                  {services.map((svc) => (
                    <div key={svc.id} className="svc-item-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <div>
                          <span className="svc-item-cat-tag">{svc.category_name}</span>
                          <h3 className="svc-item-name">{svc.name}</h3>
                        </div>
                        <span className="svc-item-price-tag">
                          ₹{svc.base_price}
                        </span>
                      </div>

                      {svc.description && (
                        <p className="svc-item-desc">{svc.description}</p>
                      )}

                      <div className="svc-item-footer">
                        <Link
                          to={`/providers?serviceId=${svc.id}&category=${svc.category_slug}&serviceName=${encodeURIComponent(svc.name)}`}
                          className="svc-find-btn"
                        >
                          <Users size={14} aria-hidden="true" /> Find Providers
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

      </div>
    </main>
  );
};

export default ServicesDiscovery;

