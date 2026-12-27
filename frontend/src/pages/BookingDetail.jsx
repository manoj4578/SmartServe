import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import bookingService from '../services/bookingService';
import ratingService from '../services/ratingService';
import StarRating from '../components/common/StarRating';
import {
  ArrowLeft, Calendar, Clock, MapPin, Phone, User,
  AlertCircle, CheckCircle2, XCircle, Play, Send,
  IndianRupee, History, Loader2, MessageSquare, Lock, Star,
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

const formatDateTime = (ts) => {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const BookingDetail = () => {
  const { id } = useParams();
  const { isCustomer, isProvider } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [reasonMode, setReasonMode] = useState(null); // 'cancel' | 'reject' | null

  // Step 12 — Rating & Review state (customer completed bookings)
  const [reviewState, setReviewState] = useState({ loading: false, eligible: false, existing_review: null, reason: '' });
  const [ratingValue, setRatingValue] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  useEffect(() => {
    loadDetail();
  }, [id]);

  const loadReviewEligibility = async (bookingId) => {
    setReviewState((prev) => ({ ...prev, loading: true }));
    try {
      const res = await ratingService.checkBookingEligibility(bookingId);
      setReviewState({
        loading: false,
        eligible: Boolean(res?.data?.eligible),
        existing_review: res?.data?.existing_review || null,
        reason: res?.data?.reason || '',
      });
    } catch {
      setReviewState({ loading: false, eligible: false, existing_review: null, reason: '' });
    }
  };

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingService.getById(id);
      const bk = res?.data?.booking || null;
      setBooking(bk);
      if (isCustomer && bk && bk.status === 'completed') {
        loadReviewEligibility(bk.id);
      }
    } catch (err) {
      setError(err.message || 'Could not load booking details.');
    } finally {
      setLoading(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');

    if (ratingValue < 1 || ratingValue > 5) {
      setReviewError('Please select a star rating between 1 and 5.');
      return;
    }

    setReviewSubmitting(true);
    try {
      const res = await ratingService.submitReview({
        bookingId: booking.id,
        rating: ratingValue,
        comment: reviewComment,
      });
      setReviewState({
        loading: false,
        eligible: false,
        existing_review: res?.data?.review || null,
        reason: 'You have already submitted a review for this booking.',
      });
      const bonusNote = res?.data?.review_bonus_note;
      setReviewSuccess(
        bonusNote
          ? `Thank you! Your review has been submitted. ${bonusNote}`
          : 'Thank you! Your review has been submitted.'
      );
      setRatingValue(0);
      setReviewComment('');
      loadDetail();
    } catch (err) {
      setReviewError(err.message || 'Could not submit your review. Please try again.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const runAction = async (fn, msg) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      setFeedback(msg);
      setNoteInput('');
      setReasonMode(null);
      await loadDetail();
    } catch (err) {
      setError(err.message || 'Action failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ textAlign: 'center', padding: '5rem 1rem' }} role="status">
          <div className="lf-spinner" style={{ width: 34, height: 34, margin: '0 auto 0.75rem' }} />
          <p style={{ color: '#71717a' }}>Loading booking details...</p>
        </div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ maxWidth: 640 }}>
          <div className="dir-empty-state">
            <AlertCircle size={40} color="#dc2626" style={{ margin: '0 auto 0.75rem' }} />
            <h2 style={{ margin: '0 0 0.5rem' }}>Booking Not Available</h2>
            <p style={{ color: '#71717a', margin: '0 0 1.25rem' }}>{error || 'Booking not found or access denied.'}</p>
            <Link to="/bookings" className="prov-primary-btn" style={{ display: 'inline-flex', textDecoration: 'none' }}>
              Back to My Bookings
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const meta = STATUS_META[booking.display_status] || STATUS_META[booking.status] || STATUS_META.pending;
  const history = booking.status_history || [];
  const canOpenChat =
    ['accepted', 'in_progress', 'completed'].includes(booking.status) ||
    (booking.status === 'cancelled' && history.some((h) => h.status === 'accepted'));

  return (
    <main className="dashboard-page">
      <div className="dashboard-container" style={{ maxWidth: 920 }}>
        <div>
          <Link to="/bookings" className="bk-back-link">
            <ArrowLeft size={16} aria-hidden="true" /> Back to Bookings
          </Link>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
            <div>
              <div className="bk-ref-row">
                <span className="bk-ref">{booking.booking_reference}</span>
                <span className={`bk-status-pill ${meta.cls}`}>{meta.label}</span>
                {booking.is_repeat_booking && (
                  <span className="rw-tag rw-tag--repeat">
                    <Repeat size={11} aria-hidden="true" />
                    {isProvider ? 'Repeat Client · 0% Fee' : 'Repeat Booking'}
                  </span>
                )}
                {isProvider && !booking.is_repeat_booking && booking.status === 'completed' && (
                  <span className="rw-tag">10% Discovery Fee</span>
                )}
                {isCustomer && booking.points_earned > 0 && (
                  <span className="rw-tag rw-tag--points">
                    <Gift size={11} aria-hidden="true" /> +{booking.points_earned} pts earned
                  </span>
                )}
              </div>
              <h1 className="bk-page-title">{booking.service_name}</h1>
              {booking.category_name && <p className="bk-page-sub">{booking.category_name}</p>}
            </div>
            <div className="bk-amount" style={{ fontSize: '1.5rem' }}>
              <IndianRupee size={20} aria-hidden="true" />
              {Number(booking.total_amount).toFixed(2)}
            </div>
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

        <div className="bk-detail-grid">
          {/* Core Info */}
          <div className="bk-form-col">
            <div className="dash-card">
              <h2 className="bk-card-title">Schedule &amp; Location</h2>
              <div className="bk-info-rows">
                <div className="bk-info-item">
                  <Calendar size={16} color="#d97706" aria-hidden="true" />
                  <span><strong>Date:</strong> {formatDate(booking.scheduled_date)}</span>
                </div>
                <div className="bk-info-item">
                  <Clock size={16} color="#d97706" aria-hidden="true" />
                  <span><strong>Time:</strong> {String(booking.scheduled_time).slice(0, 5)}</span>
                </div>
                <div className="bk-info-item">
                  <MapPin size={16} color="#d97706" aria-hidden="true" />
                  <span>
                    <strong>
                      {booking.contact_access?.exact_address_visible !== false
                        ? 'Service Address:'
                        : 'Service Area:'}
                    </strong>{' '}
                    {booking.contact_access?.exact_address_visible !== false
                      ? booking.address_snapshot
                      : `${booking.city_snapshot} (approximate area)`}
                  </span>
                </div>
                <div className="bk-info-item">
                  <User size={16} color="#d97706" aria-hidden="true" />
                  <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span><strong>Customer:</strong> {booking.customer_name}</span>
                    {booking.customer_phone && (
                      <a
                        href={`tel:${booking.customer_phone.replace(/\s+/g, '')}`}
                        className="bk-call-pill"
                        aria-label={`Call customer ${booking.customer_name}`}
                      >
                        <Phone size={12} aria-hidden="true" /> {booking.customer_phone} · Call
                      </a>
                    )}
                  </span>
                </div>
                <div className="bk-info-item">
                  <User size={16} color="#09090b" aria-hidden="true" />
                  <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span><strong>Provider:</strong> {booking.provider_name || 'Unassigned'}</span>
                    {booking.provider_phone && (
                      <a
                        href={`tel:${booking.provider_phone.replace(/\s+/g, '')}`}
                        className="bk-call-pill"
                        aria-label={`Call provider ${booking.provider_name}`}
                      >
                        <Phone size={12} aria-hidden="true" /> {booking.provider_phone} · Call
                      </a>
                    )}
                  </span>
                </div>
              </div>

              {booking.contact_access?.message && (
                <div className="bk-privacy-note" role="status">
                  <Lock size={14} aria-hidden="true" />
                  <span>{booking.contact_access.message}</span>
                </div>
              )}

              {booking.problem_description && (
                <div className="bk-problem-box">
                  <strong>Problem / Service Notes:</strong>
                  <p>{booking.problem_description}</p>
                </div>
              )}

              {(booking.discount_applied > 0 || booking.points_refunded > 0) && (
                <div className="rw-price-strip">
                  {booking.discount_applied > 0 && (
                    <>
                      <span>Subtotal: <strong>₹{Number(booking.subtotal || booking.total_amount).toFixed(2)}</strong></span>
                      <span className="rw-discount-text">Reward Discount: <strong>−₹{Number(booking.discount_applied).toFixed(2)}</strong></span>
                      <span>Final Payable: <strong>₹{Number(booking.total_amount).toFixed(2)}</strong></span>
                    </>
                  )}
                  {booking.points_refunded > 0 && (
                    <span className="rw-refund-text">
                      <Gift size={13} aria-hidden="true" /> {booking.points_refunded} redeemed pts auto-refunded
                    </span>
                  )}
                </div>
              )}

              {booking.status === 'completed' && booking.warranty_until && (
                <div className={`rw-warranty-banner ${booking.warranty_active ? 'active' : 'expired'}`} role="status">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>
                    {booking.warranty_active
                      ? <><strong>7-Day Re-Service Guarantee Active</strong> until {formatDate(booking.warranty_until)}.</>
                      : <>7-Day Re-Service Guarantee ended on {formatDate(booking.warranty_until)}.</>}
                  </span>
                </div>
              )}
            </div>

            {/* Action Panel */}
            <div className="dash-card">
              <h2 className="bk-card-title">Actions</h2>

              {canOpenChat && (
                <div style={{ marginBottom: '0.85rem' }}>
                  <Link
                    to={`/chat/${booking.id}`}
                    className="addr-btn addr-btn--outline"
                    style={{ textDecoration: 'none', display: 'inline-flex' }}
                  >
                    <MessageSquare size={15} aria-hidden="true" />
                    {['accepted', 'in_progress'].includes(booking.status) ? 'Open Chat' : 'View Chat History'}
                  </Link>
                </div>
              )}

              {booking.status === 'completed' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <p style={{ color: '#047857', margin: 0, fontWeight: 600 }}>
                    <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    This booking has been completed and confirmed by the customer.
                  </p>
                  {isCustomer && booking.provider_id && (
                    <Link
                      to={`/bookings/new?providerId=${booking.provider_id}&serviceId=${booking.service_id}`}
                      className="addr-btn addr-btn--primary"
                      style={{ textDecoration: 'none' }}
                    >
                      <Repeat size={14} aria-hidden="true" /> Rebook Same Provider (+15 pts)
                    </Link>
                  )}
                </div>
              )}

              {booking.status === 'cancelled' && (
                <p style={{ color: '#b91c1c', margin: 0, fontWeight: 600 }}>
                  <XCircle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {booking.is_rejected
                    ? 'This booking request was rejected by the service provider.'
                    : 'This booking has been cancelled.'}
                </p>
              )}

              {reasonMode ? (
                <div className="bk-reason-box">
                  <label htmlFor="bk-reason">
                    {reasonMode === 'reject' ? 'Reason for rejection (optional)' : 'Reason for cancellation (optional)'}
                  </label>
                  <textarea
                    id="bk-reason"
                    rows={2}
                    maxLength={200}
                    className="form-input"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add a brief reason..."
                  />
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={busy}
                      className="addr-btn addr-btn--danger"
                      onClick={() =>
                        reasonMode === 'reject'
                          ? runAction(() => bookingService.reject(booking.id, noteInput), 'Booking rejected.')
                          : runAction(() => bookingService.cancel(booking.id, noteInput), 'Booking cancelled.')
                      }
                    >
                      {busy ? <Loader2 size={14} className="spin" /> : null}
                      {reasonMode === 'reject' ? 'Confirm Reject' : 'Confirm Cancel'}
                    </button>
                    <button type="button" className="addr-btn addr-btn--outline" onClick={() => { setReasonMode(null); setNoteInput(''); }}>
                      Back
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bk-inline-actions">
                  {/* Provider Actions */}
                  {isProvider && booking.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        className="addr-btn addr-btn--primary"
                        onClick={() => runAction(() => bookingService.accept(booking.id), 'Booking accepted!')}
                      >
                        <CheckCircle2 size={15} aria-hidden="true" /> Accept Booking
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className="addr-btn addr-btn--danger"
                        onClick={() => setReasonMode('reject')}
                      >
                        <XCircle size={15} aria-hidden="true" /> Reject Booking
                      </button>
                    </>
                  )}

                  {isProvider && booking.status === 'accepted' && (
                    <button
                      type="button"
                      disabled={busy}
                      className="addr-btn addr-btn--primary"
                      onClick={() => runAction(() => bookingService.updateStatus(booking.id, 'in_progress'), 'Service marked as in progress!')}
                    >
                      <Play size={15} aria-hidden="true" /> Start Service
                    </button>
                  )}

                  {isProvider && booking.status === 'in_progress' && !booking.completion_requested && (
                    <button
                      type="button"
                      disabled={busy}
                      className="addr-btn addr-btn--accent"
                      onClick={() => runAction(() => bookingService.requestCompletion(booking.id), 'Completion requested. Waiting for customer confirmation.')}
                    >
                      <Send size={15} aria-hidden="true" /> Request Completion
                    </button>
                  )}

                  {isProvider && booking.completion_requested && (
                    <span className="bk-waiting-note">
                      Completion requested — waiting for customer to confirm.
                    </span>
                  )}

                  {/* Customer Actions */}
                  {isCustomer && booking.completion_requested && (
                    <button
                      type="button"
                      disabled={busy}
                      className="addr-btn addr-btn--primary"
                      onClick={() => runAction(() => bookingService.confirmCompletion(booking.id), 'Thank you! Booking marked as completed.')}
                    >
                      <CheckCircle2 size={15} aria-hidden="true" /> Confirm Completion
                    </button>
                  )}

                  {isCustomer && booking.status === 'in_progress' && !booking.completion_requested && (
                    <span className="bk-waiting-note">
                      Service is currently in progress. You can confirm completion once the provider finishes.
                    </span>
                  )}

                  {isCustomer && ['pending', 'accepted'].includes(booking.status) && (
                    <button
                      type="button"
                      disabled={busy}
                      className="addr-btn addr-btn--danger"
                      onClick={() => setReasonMode('cancel')}
                    >
                      <XCircle size={15} aria-hidden="true" /> Cancel Booking
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Step 12 — Customer Rating & Review Card (Completed Bookings Only) */}
            {isCustomer && booking.status === 'completed' && (
              <div className="dash-card" id="review">
                <h2 className="bk-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Star size={17} color="#f59e0b" fill="#f59e0b" aria-hidden="true" />
                  Rate &amp; Review Service
                </h2>

                {reviewSuccess && (
                  <div className="prov-alert-box success" role="status" style={{ marginBottom: '0.85rem' }}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{reviewSuccess}</span>
                  </div>
                )}

                {reviewState.loading ? (
                  <p style={{ color: '#71717a', margin: 0, fontSize: '0.9rem' }}>Checking review status...</p>
                ) : reviewState.existing_review ? (
                  <div className="rev-submitted-box">
                    <div className="rev-submitted-head">
                      <StarRating value={reviewState.existing_review.rating} readOnly size={18} />
                      <span className="rev-submitted-date">
                        Submitted {formatDate(reviewState.existing_review.created_at)}
                      </span>
                    </div>
                    {reviewState.existing_review.comment ? (
                      <p className="rev-submitted-comment">{reviewState.existing_review.comment}</p>
                    ) : (
                      <p className="rev-submitted-comment muted">No written comment provided.</p>
                    )}
                  </div>
                ) : reviewState.eligible ? (
                  <form onSubmit={handleReviewSubmit} className="rev-form" noValidate>
                    {reviewError && (
                      <div className="prov-alert-box error" role="alert">
                        <AlertCircle size={16} aria-hidden="true" />
                        <span>{reviewError}</span>
                      </div>
                    )}
                    <div>
                      <span className="rev-form-label">
                        How was your experience with {booking.provider_name || 'the provider'}?
                      </span>
                      <StarRating
                        value={ratingValue}
                        onChange={(val) => {
                          setRatingValue(val);
                          if (reviewError) setReviewError('');
                        }}
                        size={28}
                        showLabel
                      />
                    </div>
                    <div>
                      <label htmlFor="rev-comment" className="rev-form-label">
                        Write a review (optional)
                      </label>
                      <textarea
                        id="rev-comment"
                        rows={3}
                        maxLength={1000}
                        className="form-input"
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share what went well or any feedback for future customers..."
                        disabled={reviewSubmitting}
                      />
                      <span className="rev-char-count">{reviewComment.length}/1000</span>
                    </div>
                    <button
                      type="submit"
                      className="prov-primary-btn"
                      style={{ alignSelf: 'flex-start' }}
                      disabled={reviewSubmitting}
                    >
                      {reviewSubmitting ? (
                        <>
                          <Loader2 size={15} className="spin" aria-hidden="true" /> Submitting...
                        </>
                      ) : (
                        <>
                          <Send size={15} aria-hidden="true" /> Submit Review
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <p style={{ color: '#71717a', margin: 0, fontSize: '0.88rem' }}>
                    {reviewState.reason || 'This booking is not eligible for review.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* History Timeline */}
          <aside className="dash-card bk-timeline-card">
            <h2 className="bk-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <History size={17} aria-hidden="true" /> Status History
            </h2>
            {history.length === 0 ? (
              <p style={{ color: '#71717a', margin: 0, fontSize: '0.88rem' }}>No status updates yet.</p>
            ) : (
              <ol className="bk-timeline">
                {history.map((h) => (
                  <li key={h.id} className="bk-timeline-item">
                    <span className="bk-timeline-dot" aria-hidden="true" />
                    <div>
                      <strong className="bk-timeline-status">
                        {String(h.note || '').startsWith('Rejected by provider')
                          ? 'Rejected'
                          : String(h.note || '').startsWith('Completion requested by provider')
                            ? 'Completion Requested'
                            : (STATUS_META[h.status]?.label || h.status)}
                      </strong>
                      {h.note && <p className="bk-timeline-note">{h.note}</p>}
                      <span className="bk-timeline-meta">
                        {h.changed_by_name} ({h.changed_by_role}) · {formatDateTime(h.created_at)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};

export default BookingDetail;
