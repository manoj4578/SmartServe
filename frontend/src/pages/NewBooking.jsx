import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import providerService from '../services/providerService';
import addressService from '../services/addressService';
import bookingService from '../services/bookingService';
import rewardService from '../services/rewardService';
import AddressManager from '../components/common/AddressManager';
import {
  ArrowLeft, Calendar, Clock, MapPin, ShieldCheck,
  AlertCircle, CheckCircle2, Briefcase, Star, IndianRupee, Loader2, Gift, Repeat,
} from 'lucide-react';

const getTodayDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const NewBooking = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialProviderId = searchParams.get('providerId') || '';
  const initialServiceId = searchParams.get('serviceId') || '';

  const [provider, setProvider] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [scheduledDate, setScheduledDate] = useState(getTodayDate());
  const [scheduledTime, setScheduledTime] = useState('11:00');
  const [problemDescription, setProblemDescription] = useState('');
  const [rewardPreview, setRewardPreview] = useState(null);
  const [usePoints, setUsePoints] = useState(false);
  const [redeemInput, setRedeemInput] = useState(0);

  useEffect(() => {
    if (!initialProviderId) {
      setLoading(false);
      setError('Please select a verified service provider first.');
      return;
    }
    loadBookingData();
  }, [initialProviderId]);

  // Fetch server-authoritative reward & repeat-booking preview whenever provider/service changes
  useEffect(() => {
    if (!provider?.user_id || !selectedServiceId) {
      setRewardPreview(null);
      setUsePoints(false);
      setRedeemInput(0);
      return;
    }
    let active = true;
    rewardService
      .getBookingPreview(provider.user_id, selectedServiceId)
      .then((res) => {
        if (!active) return;
        const data = res?.data || null;
        setRewardPreview(data);
        const maxR = Number(data?.max_redeemable_points) || 0;
        if (maxR <= 0) {
          setUsePoints(false);
          setRedeemInput(0);
        } else {
          setRedeemInput((prev) => (prev > 0 ? Math.min(prev, maxR) : maxR));
        }
      })
      .catch(() => {
        if (active) setRewardPreview(null);
      });
    return () => {
      active = false;
    };
  }, [provider?.user_id, selectedServiceId]);

  const loadBookingData = async () => {
    setLoading(true);
    setError('');
    try {
      const [provRes, addrRes] = await Promise.all([
        providerService.getProviderProfile(initialProviderId),
        addressService.getAll(),
      ]);

      const prov = provRes?.data?.provider || null;
      const addrList = addrRes?.data?.addresses || [];
      setProvider(prov);
      setAddresses(addrList);

      const services = prov?.services || [];
      if (initialServiceId && services.some((s) => String(s.service_id) === String(initialServiceId))) {
        setSelectedServiceId(String(initialServiceId));
      } else if (services.length > 0) {
        setSelectedServiceId(String(services[0].service_id));
      }

      const defaultAddr = addrList.find((a) => a.is_default) || addrList[0] || null;
      if (defaultAddr) {
        setSelectedAddress({
          id: defaultAddr.id,
          label: defaultAddr.label,
          city: defaultAddr.city,
          state: defaultAddr.state,
          pincode: defaultAddr.pincode,
        });
      }
    } catch (err) {
      setError(err.message || 'Could not load provider or address details.');
    } finally {
      setLoading(false);
    }
  };

  const refreshAddresses = async () => {
    try {
      const addrRes = await addressService.getAll();
      const addrList = addrRes?.data?.addresses || [];
      setAddresses(addrList);
      return addrList;
    } catch {
      return addresses;
    }
  };

  const handleSelectLocation = async (loc) => {
    setSelectedAddress(loc);
    await refreshAddresses();
  };

  const selectedService = (provider?.services || []).find(
    (s) => String(s.service_id) === String(selectedServiceId)
  );
  const fullSelectedAddr = addresses.find((a) => a.id === selectedAddress?.id) || null;

  const subtotal = selectedService ? Number(selectedService.base_price) : 0;
  const maxRedeemable = Number(rewardPreview?.max_redeemable_points) || 0;
  const appliedRedeem = usePoints && maxRedeemable > 0
    ? Math.max(0, Math.min(Math.floor(Number(redeemInput) || 0), maxRedeemable))
    : 0;
  const payableTotal = Math.max(0, subtotal - appliedRedeem);
  const minEarnBooking = Number(rewardPreview?.rules?.earn_min_booking) || 100;
  const earnPct = (Number(rewardPreview?.rules?.earn_pct) || 5) / 100;
  const earnMinPts = Number(rewardPreview?.rules?.earn_min_pts) || 5;
  const earnCap = Number(rewardPreview?.rules?.earn_cap) || 50;
  const estimatedEarn = payableTotal >= minEarnBooking
    ? Math.min(earnCap, Math.max(earnMinPts, Math.floor(payableTotal * earnPct)))
    : 0;
  const repeatBonusPts = rewardPreview?.is_repeat_booking
    ? (Number(rewardPreview?.repeat_bonus_points) || 15)
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!provider) {
      setError('Please select a valid approved provider.');
      return;
    }
    if (!selectedServiceId) {
      setError('Please select a service offered by this provider.');
      return;
    }
    if (!selectedAddress?.id) {
      setError('Please select or add a saved service address.');
      return;
    }
    if (!scheduledDate || !scheduledTime) {
      setError('Please choose both a service date and time.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bookingService.create({
        providerId: Number(provider.user_id),
        serviceId: Number(selectedServiceId),
        addressId: Number(selectedAddress.id),
        scheduledDate,
        scheduledTime,
        problemDescription: problemDescription.trim(),
        redeemPoints: appliedRedeem,
      });
      const newId = res?.data?.booking?.id;
      navigate(newId ? `/bookings/${newId}` : '/bookings', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to create booking. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ textAlign: 'center', padding: '5rem 1rem' }} role="status">
          <div className="lf-spinner" style={{ width: 34, height: 34, margin: '0 auto 1rem' }} />
          <p style={{ color: '#71717a' }}>Preparing booking form...</p>
        </div>
      </main>
    );
  }

  if (!provider) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ maxWidth: 640 }}>
          <div className="dir-empty-state">
            <AlertCircle size={40} color="#dc2626" style={{ margin: '0 auto 0.75rem' }} />
            <h2 style={{ fontSize: '1.3rem', fontWeight: 700, margin: '0 0 0.5rem' }}>Select a Service Provider First</h2>
            <p style={{ color: '#71717a', margin: '0 0 1.5rem' }}>
              {error || 'Choose an approved provider from the directory to create a booking.'}
            </p>
            <Link to="/providers" className="prov-primary-btn" style={{ display: 'inline-flex' }}>
              Browse Approved Providers
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const initials = provider.name
    ? provider.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'P';

  return (
    <main className="dashboard-page">
      <div className="dashboard-container" style={{ maxWidth: 980 }}>
        <div>
          <Link to={`/providers/${provider.user_id}`} className="bk-back-link">
            <ArrowLeft size={16} aria-hidden="true" /> Back to Provider Profile
          </Link>
          <h1 className="bk-page-title">Book a Service</h1>
          <p className="bk-page-sub">Review details carefully — final price is always verified by the server.</p>
        </div>

        {error && (
          <div className="prov-alert-box error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bk-new-grid" noValidate>
          {/* Left column — Booking Form */}
          <div className="bk-form-col">
            {/* 1. Provider summary */}
            <div className="dash-card">
              <h2 className="bk-card-title">1. Selected Provider</h2>
              <div className="bk-prov-row">
                {provider.avatar_url ? (
                  <img src={provider.avatar_url} alt={provider.name} className="dir-card-avatar-img" />
                ) : (
                  <div className="dir-card-avatar" aria-hidden="true">{initials}</div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '1.05rem', color: '#09090b' }}>{provider.name}</strong>
                    <span className="prov-status-pill approved" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                      <ShieldCheck size={12} aria-hidden="true" /> Verified
                    </span>
                  </div>
                  <div className="bk-prov-meta">
                    <span><MapPin size={13} aria-hidden="true" /> {provider.city}{provider.state ? `, ${provider.state}` : ''}</span>
                    <span><Briefcase size={13} aria-hidden="true" /> {provider.experience_years} yrs exp</span>
                    <span><Star size={13} fill="#f59e0b" color="#f59e0b" aria-hidden="true" /> {provider.avg_rating ? `${provider.avg_rating} (${provider.total_ratings})` : 'No ratings'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Service selection */}
            <div className="dash-card">
              <h2 className="bk-card-title">2. Choose Service</h2>
              {(provider.services || []).length === 0 ? (
                <p style={{ color: '#71717a', margin: 0 }}>This provider currently has no active services available for booking.</p>
              ) : (
                <div className="bk-service-options" role="radiogroup" aria-label="Select service">
                  {provider.services.map((svc) => {
                    const isSelected = String(svc.service_id) === String(selectedServiceId);
                    return (
                      <label key={svc.service_id} className={`bk-service-option ${isSelected ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name="serviceId"
                          value={svc.service_id}
                          checked={isSelected}
                          onChange={() => setSelectedServiceId(String(svc.service_id))}
                        />
                        <div style={{ flex: 1 }}>
                          <span className="svc-item-cat-tag">{svc.category_name}</span>
                          <div style={{ fontWeight: 700, color: '#09090b' }}>{svc.service_name}</div>
                          {svc.service_description && (
                            <p style={{ fontSize: '0.8rem', color: '#71717a', margin: '0.2rem 0 0' }}>{svc.service_description}</p>
                          )}
                        </div>
                        <span className="bk-service-price">₹{Number(svc.base_price).toFixed(2)}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Service Address */}
            <div className="dash-card">
              <h2 className="bk-card-title">3. Service Address</h2>
              <AddressManager
                compact
                selectedLocation={selectedAddress}
                onSelectLocation={handleSelectLocation}
                onClearLocation={() => setSelectedAddress(null)}
              />
              {fullSelectedAddr && (
                <p className="bk-addr-preview">
                  <CheckCircle2 size={14} color="#16a34a" aria-hidden="true" />
                  <span>
                    Selected: <strong>{fullSelectedAddr.label}</strong> — {fullSelectedAddr.address_line}, {fullSelectedAddr.city}
                    {fullSelectedAddr.state ? `, ${fullSelectedAddr.state}` : ''} ({fullSelectedAddr.pincode})
                  </span>
                </p>
              )}
            </div>

            {/* 4. Date, Time & Problem Description */}
            <div className="dash-card">
              <h2 className="bk-card-title">4. Schedule &amp; Problem Details</h2>
              <div className="bk-datetime-grid">
                <div className="form-group">
                  <label htmlFor="bk-date"><Calendar size={14} aria-hidden="true" /> Preferred Date <span className="field-required">*</span></label>
                  <input
                    id="bk-date"
                    type="date"
                    min={getTodayDate()}
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="bk-time"><Clock size={14} aria-hidden="true" /> Preferred Time <span className="field-required">*</span></label>
                  <input
                    id="bk-time"
                    type="time"
                    required
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginTop: '0.85rem' }}>
                <label htmlFor="bk-desc">Problem Description (optional)</label>
                <textarea
                  id="bk-desc"
                  rows={3}
                  maxLength={1000}
                  placeholder="Describe the issue briefly so the provider can bring the right tools..."
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Right column — Review & Confirm */}
          <aside className="bk-summary-card">
            <h2 className="bk-card-title">Booking Summary</h2>

            {rewardPreview?.is_repeat_booking && (
              <div className="rw-repeat-banner" role="status">
                <Repeat size={15} aria-hidden="true" />
                <span>
                  <strong>Repeat Booking</strong> · +{repeatBonusPts} Bonus Pts · 0% Repeat Fee
                </span>
              </div>
            )}

            <div className="bk-summary-rows">
              <div className="bk-summary-row">
                <span>Provider</span>
                <strong>{provider.name}</strong>
              </div>
              <div className="bk-summary-row">
                <span>Service</span>
                <strong>{selectedService ? selectedService.service_name : '—'}</strong>
              </div>
              <div className="bk-summary-row">
                <span>Date &amp; Time</span>
                <strong>{scheduledDate} · {scheduledTime}</strong>
              </div>
              <div className="bk-summary-row">
                <span>City</span>
                <strong>{selectedAddress?.city || '—'}</strong>
              </div>
              <div className="bk-summary-row">
                <span>Subtotal</span>
                <strong>₹{subtotal.toFixed(2)}</strong>
              </div>
              {appliedRedeem > 0 && (
                <div className="bk-summary-row rw-discount-row">
                  <span>Reward Discount</span>
                  <strong>−₹{appliedRedeem.toFixed(2)}</strong>
                </div>
              )}
              <div className="bk-summary-row">
                <span>Payment</span>
                <span>Pay after service</span>
              </div>
            </div>

            {/* SmartServe Points Redemption Widget */}
            {rewardPreview && (
              <div className="rw-redeem-box">
                <div className="rw-redeem-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.84rem' }}>
                    <Gift size={14} color="#d97706" aria-hidden="true" />
                    SmartServe Points
                  </span>
                  <span className="rw-balance-pill">{rewardPreview.available_balance} pts</span>
                </div>

                {maxRedeemable > 0 ? (
                  <>
                    <label className="rw-checkbox-row">
                      <input
                        type="checkbox"
                        checked={usePoints}
                        onChange={(e) => {
                          setUsePoints(e.target.checked);
                          if (e.target.checked && redeemInput <= 0) setRedeemInput(maxRedeemable);
                        }}
                      />
                      <span>Use up to <strong>{maxRedeemable} pts</strong> (₹{maxRedeemable} off)</span>
                    </label>
                    {usePoints && (
                      <div className="rw-redeem-input-row">
                        <input
                          type="number"
                          min={1}
                          max={maxRedeemable}
                          aria-label="Points to redeem"
                          className="form-input rw-num-input"
                          value={redeemInput}
                          onChange={(e) => {
                            const v = Math.floor(Number(e.target.value) || 0);
                            setRedeemInput(Math.max(0, Math.min(v, maxRedeemable)));
                          }}
                        />
                        <button
                          type="button"
                          className="rw-max-btn"
                          onClick={() => setRedeemInput(maxRedeemable)}
                        >
                          Max
                        </button>
                      </div>
                    )}
                    <p className="rw-redeem-hint">
                      Max {rewardPreview.rules?.max_redeem_pct || 20}% off (cap ₹{rewardPreview.rules?.max_redeem_cap || 100}). Auto-refunded if cancelled.
                    </p>
                  </>
                ) : (
                  <p className="rw-redeem-hint" style={{ marginTop: 4 }}>
                    {rewardPreview.available_balance < (rewardPreview.rules?.min_redeem_balance || 50)
                      ? `Redeem unlocks at ${rewardPreview.rules?.min_redeem_balance || 50} pts (need ${(rewardPreview.rules?.min_redeem_balance || 50) - rewardPreview.available_balance} more).`
                      : `Redemption applies on bookings of ₹${rewardPreview.rules?.min_redeem_booking || 250} or more.`}
                  </p>
                )}
              </div>
            )}

            <div className="bk-summary-total">
              <span>Estimated Payable</span>
              <strong>
                <IndianRupee size={18} aria-hidden="true" />
                {payableTotal.toFixed(2)}
              </strong>
            </div>

            {selectedService && (estimatedEarn > 0 || repeatBonusPts > 0) && (
              <div className="rw-earn-preview">
                <Gift size={14} aria-hidden="true" />
                <span>
                  Earn <strong>+{estimatedEarn + repeatBonusPts} pts</strong> on completion
                  {repeatBonusPts > 0 ? ` (${estimatedEarn} base + ${repeatBonusPts} repeat)` : ''}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedService || !selectedAddress}
              className="prov-primary-btn bk-submit-btn"
            >
              {submitting ? (
                <><Loader2 size={16} className="spin" aria-hidden="true" /> Confirming…</>
              ) : (
                <>Confirm Booking</>
              )}
            </button>

            <p className="bk-summary-note">
              Includes 7-day re-service guarantee. Full address and contact are shared only after acceptance.
            </p>
          </aside>
        </form>
      </div>
    </main>
  );
};

export default NewBooking;
