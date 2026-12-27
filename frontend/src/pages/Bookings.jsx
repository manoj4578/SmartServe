import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import bookingService from '../services/bookingService';
import {
  Calendar, Clock, MapPin, ArrowRight, AlertCircle,
  CheckCircle2, XCircle, Play, Send, RefreshCw,
  IndianRupee, ShieldAlert, Plus, MessageSquare, Star,
  ShieldCheck, Repeat, Gift,
} from 'lucide-react';

const STATUS_META = {
  pending:              { label: 'Pending',              cls: 'pending' },
  accepted:             { label: 'Accepted',             cls: 'accepted' },
  in_progress:          { label: 'In Progress',          cls: 'progress' },
  completion_requested: { label: 'Completion Requested', cls: 'completion' },
  completed:            { label: 'Completed',            cls: 'completed' },
  cancelled:            { label: 'Cancelled',            cls: 'cancelled' },
  rejected:             { label: 'Rejected',             cls: 'rejected' },
};

const formatDate = (d) => {
  if (!d) return '—';
  const dateObj = new Date(d);
  if (Number.isNaN(dateObj.getTime())) return String(d).slice(0, 10);
  return dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatTime = (t) => (t ? String(t).slice(0, 5) : '—');

export const Bookings = () => {
  const { isCustomer, isProvider, isProviderApproved, isAdmin } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (isAdmin) {
      setLoading(false);
      return;
    }
    if (isProvider && !isProviderApproved) {
      setLoading(false);
      return;
    }
    loadBookings();
  }, [isCustomer, isProvider, isProviderApproved, isAdmin]);

  const loadBookings = async () => {
    setLoading(true);
    setError('');
    try {
      const res = isProvider
        ? await bookingService.getProviderBookings()
        : await bookingService.getMyBookings();
      setBookings(res?.data?.bookings || []);
    } catch (err) {
      setError(err.message || 'Failed to load bookings.');
    } finally {
      setLoading(false);
    }
  };

  const flash = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleQuickAction = async (bookingId, fn, successText) => {
    setActionId(bookingId);
    setError('');
    try {
      await fn();
      flash(successText);
      await loadBookings();
    } catch (err) {
      setError(err.message || 'Action failed. Please try again.');
    } finally {
      setActionId(null);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'all') return true;
    if (filter === 'rejected') return b.is_rejected;
    if (filter === 'cancelled') return b.status === 'cancelled' && !b.is_rejected;
    if (filter === 'completion_requested') return b.completion_requested;
    return b.status === filter;
  });

  if (isAdmin) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ maxWidth: 640 }}>
          <div className="dir-empty-state">
            <h2 style={{ margin: '0 0 0.5rem' }}>Admin Bookings View</h2>
            <p style={{ color: '#71717a', margin: '0 0 1.25rem' }}>
              Manage and review all platform bookings inside the Admin Control Center.
            </p>
            <Link to="/admin?tab=bookings" className="prov-primary-btn" style={{ display: 'inline-flex' }}>
              Open Admin Bookings
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (isProvider && !isProviderApproved) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ maxWidth: 680 }}>
          <div className="dash-status-banner amber" role="status">
            <div className="dash-status-icon"><ShieldAlert size={22} /></div>
            <div>
              <p className="dash-status-title">Approval Required for Bookings</p>
              <p className="dash-status-desc">
                Your provider profile must be approved by an administrator before you can receive or manage customer bookings.
              </p>
            </div>
          </div>
          <Link to="/provider/profile" className="prov-primary-btn" style={{ alignSelf: 'flex-start' }}>
            Complete My Provider Profile
          </Link>
        </div>
      </main>
    );
  }

  const tabs = [
    { key: 'all', label: 'All', count: bookings.length },
    { key: 'pending', label: 'Pending', count: bookings.filter((b) => b.status === 'pending').length },
    { key: 'accepted', label: 'Accepted', count: bookings.filter((b) => b.status === 'accepted').length },
    { key: 'in_progress', label: 'In Progress', count: bookings.filter((b) => b.status === 'in_progress').length },
    { key: 'completed', label: 'Completed', count: bookings.filter((b) => b.status === 'completed').length },
    { key: 'rejected', label: 'Rejected', count: bookings.filter((b) => b.is_rejected).length },
    { key: 'cancelled', label: 'Cancelled', count: bookings.filter((b) => b.status === 'cancelled' && !b.is_rejected).length },
  ];

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        <div className="dir-header-section">
          <div>
            <h1 className="dir-title">{isProvider ? 'Booking Requests & Jobs' : 'My Bookings'}</h1>
            <p className="dir-subtitle">
              {isProvider
                ? 'Accept incoming requests, update service progress, and request customer confirmation.'
                : 'Track your service requests, review status history, and confirm completed jobs.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={loadBookings} className="addr-btn addr-btn--outline">
              <RefreshCw size={14} className={loading ? 'spin' : ''} aria-hidden="true" /> Refresh
            </button>
            {isCustomer && (
              <Link to="/providers" className="prov-primary-btn" style={{ textDecoration: 'none' }}>
                <Plus size={15} aria-hidden="true" /> New Booking
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="prov-alert-box error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {feedback && (
          <div className="prov-alert-box success" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="svc-cat-tabs-row" role="tablist" aria-label="Filter bookings by status">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              className={`svc-cat-pill ${filter === tab.key ? 'active' : ''}`}
              onClick={() => setFilter(tab.key)}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem 1rem' }} role="status">
            <div className="lf-spinner" style={{ width: 34, height: 34, margin: '0 auto 0.75rem' }} />
            <p style={{ color: '#71717a' }}>Loading bookings...</p>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="dir-empty-state">
            <Calendar size={42} color="#a1a1aa" style={{ margin: '0 auto 0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 0.35rem' }}>
              No Bookings Found
            </h3>
            <p style={{ color: '#71717a', maxWidth: 420, margin: '0 auto 1.25rem' }}>
              {isProvider
                ? 'Customer booking requests assigned to your profile will appear here.'
                : 'You have no bookings matching this filter yet.'}
            </p>
            {isCustomer && (
              <Link to="/providers" className="prov-primary-btn" style={{ display: 'inline-flex', textDecoration: 'none' }}>
                Find a Service Provider
              </Link>
            )}
          </div>
        ) : (
          <div className="bk-list">
            {filteredBookings.map((b) => {
              const meta = STATUS_META[b.display_status] || STATUS_META[b.status] || STATUS_META.pending;
              const isBusy = actionId === b.id;

              return (
                <div key={b.id} className="bk-card">
                  <div className="bk-card-top">
                    <div>
                      <div className="bk-ref-row">
                        <span className="bk-ref">{b.booking_reference}</span>
                        <span className={`bk-status-pill ${meta.cls}`}>{meta.label}</span>
                        {b.is_repeat_booking && (
                          <span className="rw-tag rw-tag--repeat">
                            <Repeat size={11} aria-hidden="true" />
                            {isProvider ? 'Repeat · 0% Fee' : 'Repeat'}
                          </span>
                        )}
                        {b.status === 'completed' && b.warranty_active && (
                          <span className="rw-tag rw-tag--warranty">
                            <ShieldCheck size={11} aria-hidden="true" /> 7-Day Guarantee
                          </span>
                        )}
                        {isCustomer && b.points_earned > 0 && (
                          <span className="rw-tag rw-tag--points">
                            <Gift size={11} aria-hidden="true" /> +{b.points_earned} pts
                          </span>
                        )}
                      </div>
                      <h2 className="bk-service-title">{b.service_name}</h2>
                      <p className="bk-party">
                        {isProvider ? `Customer: ${b.customer_name}` : `Provider: ${b.provider_name || 'Unassigned'}`}
                        {b.category_name ? ` · ${b.category_name}` : ''}
                      </p>
                    </div>

                    <div className="bk-amount">
                      <IndianRupee size={16} aria-hidden="true" />
                      {Number(b.total_amount).toFixed(2)}
                    </div>
                  </div>

                  <div className="bk-meta-row">
                    <span><Calendar size={14} aria-hidden="true" /> {formatDate(b.scheduled_date)}</span>
                    <span><Clock size={14} aria-hidden="true" /> {formatTime(b.scheduled_time)}</span>
                    <span><MapPin size={14} aria-hidden="true" /> {b.city_snapshot}</span>
                  </div>

                  <div className="bk-card-actions">
                    <div className="bk-inline-actions">
                      {isProvider && b.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            className="addr-btn addr-btn--primary"
                            onClick={() => handleQuickAction(b.id, () => bookingService.accept(b.id), 'Booking accepted!')}
                          >
                            <CheckCircle2 size={14} aria-hidden="true" /> Accept
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            className="addr-btn addr-btn--danger"
                            onClick={() => handleQuickAction(b.id, () => bookingService.reject(b.id, 'Unavailable at selected time'), 'Booking rejected.')}
                          >
                            <XCircle size={14} aria-hidden="true" /> Reject
                          </button>
                        </>
                      )}

                      {isProvider && b.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="addr-btn addr-btn--primary"
                          onClick={() => handleQuickAction(b.id, () => bookingService.updateStatus(b.id, 'in_progress'), 'Marked as in progress!')}
                        >
                          <Play size={14} aria-hidden="true" /> Start Service
                        </button>
                      )}

                      {isProvider && b.status === 'in_progress' && !b.completion_requested && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="addr-btn addr-btn--accent"
                          onClick={() => handleQuickAction(b.id, () => bookingService.requestCompletion(b.id), 'Completion requested from customer.')}
                        >
                          <Send size={14} aria-hidden="true" /> Request Completion
                        </button>
                      )}

                      {isCustomer && b.completion_requested && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="addr-btn addr-btn--primary"
                          onClick={() => handleQuickAction(b.id, () => bookingService.confirmCompletion(b.id), 'Booking confirmed as completed!')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" /> Confirm Completion
                        </button>
                      )}
                      {['accepted', 'in_progress', 'completed'].includes(b.status) && (
                        <Link to={`/chat/${b.id}`} className="addr-btn addr-btn--outline" style={{ textDecoration: 'none' }}>
                          <MessageSquare size={14} aria-hidden="true" /> Chat
                        </Link>
                      )}
                      {isCustomer && b.status === 'completed' && (
                        <>
                          <Link to={`/bookings/${b.id}#review`} className="addr-btn addr-btn--accent" style={{ textDecoration: 'none' }}>
                            <Star size={14} aria-hidden="true" /> Rate Service
                          </Link>
                          <Link
                            to={`/bookings/new?providerId=${b.provider_id}&serviceId=${b.service_id}`}
                            className="addr-btn addr-btn--primary"
                            style={{ textDecoration: 'none' }}
                          >
                            <Repeat size={14} aria-hidden="true" /> Rebook Same Provider
                          </Link>
                        </>
                      )}
                    </div>

                    <Link to={`/bookings/${b.id}`} className="bk-detail-link">
                      View Details <ArrowRight size={14} aria-hidden="true" />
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

export default Bookings;
