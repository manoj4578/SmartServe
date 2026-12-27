import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import providerService from '../services/providerService';
import ratingService from '../services/ratingService';
import StarRating from '../components/common/StarRating';
import {
  Star, MapPin, Briefcase, Clock, ShieldCheck,
  CheckCircle2, AlertCircle, Phone, ArrowLeft,
  Calendar, Layers, IndianRupee, Sparkles, MessageSquare
} from 'lucide-react';

export const ProviderPublicPage = () => {
  const { id } = useParams();
  const [provider, setProvider] = useState(null);
  const [reviewSummary, setReviewSummary] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProvider();
  }, [id]);

  const fetchProvider = async () => {
    setLoading(true);
    setError('');
    try {
      const [profRes, revRes] = await Promise.all([
        providerService.getProviderProfile(id),
        ratingService.getProviderReviews(id).catch(() => null),
      ]);
      setProvider(profRes?.data?.provider || null);
      setReviewSummary(revRes?.data?.summary || null);
      setReviews(revRes?.data?.reviews || []);
    } catch (err) {
      setError(err.message || 'Provider profile not found or currently not public.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ textAlign: 'center', padding: '5rem 1rem' }}>
          <div className="lf-spinner" style={{ width: 36, height: 36, margin: '0 auto 1rem' }} />
          <p style={{ color: '#71717a' }}>Loading verified partner profile...</p>
        </div>
      </main>
    );
  }

  if (error || !provider) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ maxWidth: 640, textAlign: 'center', padding: '5rem 1rem' }}>
          <div style={{ background: '#fef2f2', color: '#b91c1c', padding: '2rem', borderRadius: 16 }}>
            <AlertCircle size={40} style={{ margin: '0 auto 0.5rem' }} />
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: '0.5rem 0' }}>Provider Profile Not Found</h2>
            <p style={{ color: '#7f1d1d', margin: '0 0 1.5rem' }}>
              {error || 'This provider profile is either under administrative review or does not exist.'}
            </p>
            <Link to="/providers" className="prov-primary-btn" style={{ display: 'inline-flex' }}>
              <ArrowLeft size={16} /> Browse Verified Providers
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const services = provider.services || [];
  const initials = provider.name
    ? provider.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'P';

  return (
    <main className="dashboard-page">
      <div className="dashboard-container" style={{ maxWidth: 960 }}>

        {/* Back Link */}
        <div style={{ marginBottom: '1.25rem' }}>
          <Link to="/providers" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#71717a', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600 }}>
            <ArrowLeft size={16} /> Back to Provider Directory
          </Link>
        </div>

        {/* ── Main Profile Header Card ────────────────────────────── */}
        <div className="prov-pub-hero-card">
          <div className="prov-pub-avatar-wrap">
            {provider.avatar_url ? (
              <img src={provider.avatar_url} alt={provider.name} className="prov-pub-avatar-img" />
            ) : (
              <div className="prov-pub-avatar">{initials}</div>
            )}
            {provider.is_available ? (
              <span className="prov-pub-badge-dot online" title="Available" />
            ) : (
              <span className="prov-pub-badge-dot offline" title="Currently busy / offline" />
            )}
          </div>

          <div className="prov-pub-details">
            <div className="prov-pub-name-row">
              <h1 className="prov-pub-name">{provider.name}</h1>
              <span className="prov-status-pill approved" style={{ fontSize: '0.8rem' }}>
                <ShieldCheck size={14} /> SmartServe Verified
              </span>
            </div>

            <div className="prov-pub-meta-list">
              <span className="prov-pub-meta-item">
                <MapPin size={15} color="#ea580c" />
                <strong>{provider.city}</strong>{provider.state ? `, ${provider.state}` : ''}
              </span>
              <span className="prov-pub-meta-item">
                <Briefcase size={15} color="#0284c7" />
                <strong>{provider.experience_years}</strong> years experience
              </span>
              <span className="prov-pub-meta-item">
                <Star size={15} fill={provider.total_ratings > 0 ? '#f59e0b' : 'none'} color={provider.total_ratings > 0 ? '#f59e0b' : '#a1a1aa'} />
                <strong>
                  {provider.total_ratings > 0 && provider.avg_rating !== null
                    ? `${Number(provider.avg_rating).toFixed(1)} / 5`
                    : 'No ratings yet'}
                </strong>
                {provider.total_ratings > 0 && (
                  <span style={{ color: '#71717a' }}>
                    ({provider.total_ratings} {provider.total_ratings === 1 ? 'review' : 'reviews'})
                  </span>
                )}
              </span>
              <span className="prov-pub-meta-item">
                <CheckCircle2 size={15} color="#16a34a" aria-hidden="true" />
                <strong>{provider.completed_jobs ?? 0}</strong> completed jobs
              </span>
              <span className="prov-pub-meta-item">
                <Clock size={15} color="#16a34a" />
                <span>{provider.availability_note || 'Standard visiting hours'}</span>
              </span>
            </div>

            {provider.bio && (
              <p className="prov-pub-bio">{provider.bio}</p>
            )}
          </div>

          {/* Action / Rate Box */}
          <div className="prov-pub-action-box">
            <div className="prov-pub-rate-tag">
              <span style={{ fontSize: '0.8rem', color: '#71717a', textTransform: 'uppercase', fontWeight: 700 }}>Visiting Rate</span>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#18181b', display: 'flex', alignItems: 'center' }}>
                ₹{provider.hourly_rate}
                <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#71717a', marginLeft: 4 }}>/ visit</span>
              </div>
            </div>

            <div style={{ margin: '0.5rem 0' }}>
              <span className={`prov-avail-tag ${provider.is_available ? 'open' : 'busy'}`}>
                {provider.is_available ? '● Available for Jobs' : '○ Currently Offline'}
              </span>
            </div>

            <Link
              to={`/bookings/new?providerId=${provider.user_id}`}
              className="prov-primary-btn"
              style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem', textDecoration: 'none' }}
            >
              <Calendar size={16} aria-hidden="true" /> Book Service
            </Link>
          </div>
        </div>

        {/* ── Services Offered Section ───────────────────────────── */}
        <div className="prov-card-panel" style={{ marginTop: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div>
              <h2 className="prov-card-heading">Services Offered ({services.length})</h2>
              <p className="prov-card-subheading">All services verified and delivered by {provider.name}.</p>
            </div>
          </div>

          {services.length === 0 ? (
            <p style={{ color: '#71717a' }}>No specific services listed yet.</p>
          ) : (
            <div className="prov-pub-service-grid">
              {services.map((svc) => (
                <div key={svc.service_id} className="prov-pub-service-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <h3 className="prov-pub-service-title">{svc.service_name}</h3>
                    <span className="prov-pub-service-badge">₹{svc.base_price}</span>
                  </div>
                  <span className="prov-pub-service-cat">{svc.category_name}</span>
                  {svc.service_description && (
                    <p className="prov-pub-service-desc">{svc.service_description}</p>
                  )}
                  <div style={{ marginTop: '0.75rem', textAlign: 'right' }}>
                    <Link
                      to={`/bookings/new?providerId=${provider.user_id}&serviceId=${svc.service_id}`}
                      className="prov-book-small-link"
                    >
                      Book this service →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Ratings & Customer Reviews Section (Step 12) ──────── */}
        <div className="prov-card-panel" style={{ marginTop: '1.75rem' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h2 className="prov-card-heading">Ratings &amp; Reviews</h2>
            <p className="prov-card-subheading">Verified feedback submitted after completed bookings.</p>
          </div>

          {!reviewSummary || reviewSummary.total_reviews === 0 ? (
            <div className="rev-empty-state">
              <Star size={32} color="#d4d4d8" aria-hidden="true" />
              <h3>No ratings yet</h3>
              <p>This provider has not received any customer reviews yet.</p>
            </div>
          ) : (
            <div className="rev-layout">
              {/* Summary + Distribution */}
              <div className="rev-summary-card">
                <div className="rev-avg-block">
                  <span className="rev-avg-num">
                    {reviewSummary.average_rating !== null
                      ? Number(reviewSummary.average_rating).toFixed(1)
                      : '—'}
                  </span>
                  <StarRating value={reviewSummary.average_rating || 0} readOnly size={18} />
                  <span className="rev-avg-count">
                    {reviewSummary.total_reviews}{' '}
                    {reviewSummary.total_reviews === 1 ? 'review' : 'reviews'}
                  </span>
                </div>

                <div className="rev-dist-list">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = Number(reviewSummary.distribution?.[star]) || 0;
                    const pct = reviewSummary.total_reviews > 0
                      ? Math.round((count / reviewSummary.total_reviews) * 100)
                      : 0;
                    return (
                      <div key={star} className="rev-dist-row">
                        <span className="rev-dist-label">{star} ★</span>
                        <div className="rev-dist-bar" aria-label={`${star} stars: ${count} reviews`}>
                          <div className="rev-dist-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="rev-dist-count">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Written Reviews List */}
              <div className="rev-list">
                {reviews.map((rev) => (
                  <article key={rev.id} className="rev-item">
                    <div className="rev-item-head">
                      <div>
                        <strong className="rev-item-author">{rev.customer_name}</strong>
                        {rev.service_name && (
                          <span className="rev-item-service"> · {rev.service_name}</span>
                        )}
                      </div>
                      <span className="rev-item-date">
                        {new Date(rev.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <StarRating value={rev.rating} readOnly size={15} />
                    {rev.comment ? (
                      <p className="rev-item-comment">{rev.comment}</p>
                    ) : (
                      <p className="rev-item-comment muted">Rated without a written comment.</p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </main>
  );
};

export default ProviderPublicPage;

