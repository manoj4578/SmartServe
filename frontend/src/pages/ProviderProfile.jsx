import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import providerService from '../services/providerService';
import {
  User, Briefcase, MapPin, Clock, CheckCircle2,
  AlertCircle, Layers, Save, ToggleLeft, ToggleRight,
  Star, ChevronDown, ChevronUp, Eye, IndianRupee, ShieldCheck, XCircle, Info
} from 'lucide-react';

export const ProviderProfile = () => {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('info'); // 'info' | 'services' | 'availability'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Profile Form State
  const [profileData, setProfileData] = useState({
    bio: '',
    experience_years: 0,
    hourly_rate: 499,
    city: '',
    state: '',
    pincode: '',
    is_available: true,
    availability_note: 'Mon - Sat, 9:00 AM - 7:00 PM',
  });

  const [approvalStatus, setApprovalStatus] = useState('pending');
  const [rejectionReason, setRejectionReason] = useState('');
  const [pincodeError, setPincodeError] = useState('');

  // Services State
  const [categoriesWithServices, setCategoriesWithServices] = useState([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState(new Set());
  const [openCategories, setOpenCategories] = useState({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      // 1. Fetch categories with services
      const catRes = await providerService.getAllServices();
      const catList = catRes?.data?.categories || [];
      setCategoriesWithServices(catList);

      // Default expand all categories
      const initialOpen = {};
      catList.forEach((c) => { initialOpen[c.id] = true; });
      setOpenCategories(initialOpen);

      // 2. Fetch current provider profile
      try {
        const profRes = await providerService.getMyProfile();
        const profile = profRes?.data?.profile;
        const currentServices = profRes?.data?.services || [];

        if (profile) {
          setProfileData({
            bio: profile.bio || '',
            experience_years: profile.experience_years ?? 0,
            hourly_rate: profile.hourly_rate ?? 499,
            city: profile.city || '',
            state: profile.state || '',
            pincode: profile.pincode || '',
            is_available: Boolean(profile.is_available),
            availability_note: profile.availability_note || '',
          });
          setApprovalStatus(profile.approval_status || 'pending');
          setRejectionReason(profile.rejection_reason || '');
        }

        const currentIds = new Set(currentServices.map((s) => s.service_id));
        setSelectedServiceIds(currentIds);
      } catch (err) {
        // If 404 (no profile created yet), leave defaults
        if (err.statusCode !== 404) {
          console.warn('Could not load existing profile:', err.message);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load profile details.');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();

    if (profileData.pincode && profileData.pincode.length !== 6) {
      setPincodeError('Pincode must be exactly 6 digits');
      setErrorMsg('Please enter a valid 6-digit pincode.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const res = await providerService.saveProfile(profileData);
      showToast('Profile information saved successfully!');
      if (res?.data?.profile) {
        setApprovalStatus(res.data.profile.approval_status || approvalStatus);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCategoryOpen = (catId) => {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleServiceToggle = (serviceId) => {
    setSelectedServiceIds((prev) => {
      const next = new Set(prev);
      if (next.has(serviceId)) {
        next.delete(serviceId);
      } else {
        next.add(serviceId);
      }
      return next;
    });
  };

  const handleSaveServices = async () => {
    if (selectedServiceIds.size === 0) {
      setErrorMsg('Please select at least one service that you offer.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await providerService.updateServices(Array.from(selectedServiceIds));
      showToast(`Successfully updated! You are now offering ${selectedServiceIds.size} service(s).`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update services.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async () => {
    setSaving(true);
    try {
      const res = await providerService.toggleAvailability();
      const updated = res?.data?.is_available;
      setProfileData((prev) => ({ ...prev, is_available: updated }));
      showToast(updated ? 'Status set to AVAILABLE for bookings' : 'Status set to BUSY (not taking new requests)');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to toggle availability.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-container" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
          <div className="lf-spinner" style={{ width: 36, height: 36, margin: '0 auto 1rem' }} />
          <p style={{ color: '#71717a' }}>Loading your provider profile...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">

        {/* ── Top Header ─────────────────────────────────────────── */}
        <div className="provider-prof-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h1 className="provider-prof-title">Service Partner Profile</h1>

              {/* Status Badge */}
              {approvalStatus === 'approved' && (
                <span className="prov-status-pill approved">
                  <ShieldCheck size={14} /> Approved &amp; Verified
                </span>
              )}
              {approvalStatus === 'pending' && (
                <span className="prov-status-pill pending">
                  <Clock size={14} /> Pending Admin Approval
                </span>
              )}
              {approvalStatus === 'rejected' && (
                <span className="prov-status-pill rejected">
                  <XCircle size={14} /> Application Rejected
                </span>
              )}
            </div>
            <p className="provider-prof-sub">
              Manage your professional services, coverage location, pricing, and availability.
            </p>
          </div>

          {approvalStatus === 'approved' && (
            <Link to={`/providers/${user?.id}`} className="prov-preview-btn">
              <Eye size={16} /> View Public Profile
            </Link>
          )}
        </div>

        {/* Approval Notice / Feedback */}
        {approvalStatus === 'pending' && (
          <div className="prov-notice-box pending">
            <Clock size={20} className="prov-notice-icon" />
            <div>
              <strong>Profile is Under Review</strong>
              <p>
                SmartServe administrators verify all new partners before making profiles publicly searchable.
                Fill out your services and city details below so your application can be approved quickly!
              </p>
            </div>
          </div>
        )}

        {approvalStatus === 'rejected' && (
          <div className="prov-notice-box rejected">
            <AlertCircle size={20} className="prov-notice-icon" />
            <div>
              <strong>Application Needs Attention</strong>
              <p>{rejectionReason || 'Your application was rejected by admin. Please update your details and re-submit.'}</p>
            </div>
          </div>
        )}

        {/* Success / Error Banners */}
        {successMsg && (
          <div className="prov-alert-box success">
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="prov-alert-box error">
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ── Navigation Tabs ────────────────────────────────────── */}
        <div className="prov-tabs-bar">
          <button
            type="button"
            className={`prov-tab-item ${activeTab === 'info' ? 'active' : ''}`}
            onClick={() => setActiveTab('info')}
          >
            <User size={16} /> 1. Profile Info &amp; Location
          </button>
          <button
            type="button"
            className={`prov-tab-item ${activeTab === 'services' ? 'active' : ''}`}
            onClick={() => setActiveTab('services')}
          >
            <Layers size={16} /> 2. Offered Services ({selectedServiceIds.size})
          </button>
          <button
            type="button"
            className={`prov-tab-item ${activeTab === 'availability' ? 'active' : ''}`}
            onClick={() => setActiveTab('availability')}
          >
            <Clock size={16} /> 3. Availability &amp; Rates
          </button>
        </div>

        {/* ── TAB 1: Profile Info ─────────────────────────────────── */}
        {activeTab === 'info' && (
          <form onSubmit={handleProfileSubmit} className="prov-card-panel">
            <div className="prov-card-title-row">
              <div>
                <h2 className="prov-card-heading">Professional Information</h2>
                <p className="prov-card-subheading">Tell customers who you are and where you serve.</p>
              </div>
              <button type="submit" className="prov-primary-btn" disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>

            <div className="prov-form-grid">
              {/* Full Name & Phone (Read Only from User) */}
              <div className="lf-group">
                <label className="lf-label">Registered Name</label>
                <input type="text" className="lf-input" value={user?.name || ''} disabled style={{ background: '#f4f4f5' }} />
              </div>

              <div className="lf-group">
                <label className="lf-label">Phone Number</label>
                <input type="text" className="lf-input" value={user?.phone || ''} disabled style={{ background: '#f4f4f5' }} />
              </div>

              {/* Bio */}
              <div className="lf-group" style={{ gridColumn: '1 / -1' }}>
                <label className="lf-label">Professional Bio / About You</label>
                <textarea
                  className="lf-input"
                  rows={4}
                  placeholder="e.g. Certified master electrician with 8+ years of residential & commercial wiring experience. Specialized in rapid fault diagnosis and safety certifications."
                  value={profileData.bio}
                  onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                />
              </div>

              {/* Experience & Rate */}
              <div className="lf-group">
                <label className="lf-label">Years of Experience</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  className="lf-input"
                  value={profileData.experience_years}
                  onChange={(e) => setProfileData({ ...profileData, experience_years: Number(e.target.value) })}
                />
              </div>

              <div className="lf-group">
                <label className="lf-label">Hourly Consultation / Visit Rate (₹)</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: 10, color: '#71717a', fontWeight: 600 }}>₹</span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    style={{ paddingLeft: '28px' }}
                    className="lf-input"
                    value={profileData.hourly_rate}
                    onChange={(e) => setProfileData({ ...profileData, hourly_rate: Number(e.target.value) })}
                  />
                </div>
              </div>

              {/* Location details */}
              <div className="lf-group">
                <label className="lf-label">City / Service Area *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bareilly, New Delhi, Lucknow"
                  className="lf-input"
                  value={profileData.city}
                  onChange={(e) => setProfileData({ ...profileData, city: e.target.value })}
                />
              </div>

              <div className="lf-group">
                <label className="lf-label">State</label>
                <input
                  type="text"
                  placeholder="e.g. Uttar Pradesh, Delhi"
                  className="lf-input"
                  value={profileData.state}
                  onChange={(e) => setProfileData({ ...profileData, state: e.target.value })}
                />
              </div>

              <div className="lf-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="lf-label">Pincode</label>
                  {profileData.pincode && profileData.pincode.length === 6 && (
                    <span style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>✓ 6 digits valid</span>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="e.g. 243001 (6 digits)"
                  className={`lf-input ${pincodeError ? 'input-error' : ''}`}
                  value={profileData.pincode}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setProfileData({ ...profileData, pincode: val });
                    if (val.length > 0 && val.length < 6) {
                      setPincodeError(`Pincode must be exactly 6 digits (${val.length}/6)`);
                    } else {
                      setPincodeError('');
                    }
                  }}
                />
                {pincodeError && (
                  <span style={{ color: '#dc2626', fontSize: '0.78rem', marginTop: '0.25rem', display: 'block' }}>
                    {pincodeError}
                  </span>
                )}
              </div>

              <div className="lf-group">
                <label className="lf-label">Working Hours Note</label>
                <input
                  type="text"
                  placeholder="e.g. Mon-Sat, 9 AM - 7 PM"
                  className="lf-input"
                  value={profileData.availability_note}
                  onChange={(e) => setProfileData({ ...profileData, availability_note: e.target.value })}
                />
              </div>
            </div>

            <div style={{ marginTop: '1.5rem', textAlign: 'right' }}>
              <button type="submit" className="prov-primary-btn" disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Save Profile Information'}
              </button>
            </div>
          </form>
        )}

        {/* ── TAB 2: Offered Services ────────────────────────────── */}
        {activeTab === 'services' && (
          <div className="prov-card-panel">
            <div className="prov-card-title-row">
              <div>
                <h2 className="prov-card-heading">Select Services You Provide</h2>
                <p className="prov-card-subheading">
                  Check all services you are qualified to perform. You have selected <strong>{selectedServiceIds.size}</strong> service(s).
                </p>
              </div>
              <button type="button" className="prov-primary-btn" onClick={handleSaveServices} disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Update My Services'}
              </button>
            </div>

            {categoriesWithServices.length === 0 ? (
              <p style={{ color: '#71717a', padding: '1rem' }}>No categories found in system.</p>
            ) : (
              <div className="prov-category-accordion-list">
                {categoriesWithServices.map((cat) => {
                  const isOpen = Boolean(openCategories[cat.id]);
                  const catServices = cat.services || [];
                  const selectedInCat = catServices.filter((s) => selectedServiceIds.has(s.id)).length;

                  return (
                    <div key={cat.id} className="prov-cat-box">
                      <div className="prov-cat-box-header" onClick={() => toggleCategoryOpen(cat.id)}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span className="prov-cat-badge">{cat.name}</span>
                          <span style={{ fontSize: '0.85rem', color: '#71717a' }}>
                            {selectedInCat} / {catServices.length} selected
                          </span>
                        </div>
                        <button type="button" className="prov-cat-chevron-btn" aria-label="Toggle Category">
                          {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="prov-service-checklist">
                          {catServices.length === 0 ? (
                            <p style={{ fontSize: '0.85rem', color: '#a1a1aa' }}>No specific services listed under {cat.name}.</p>
                          ) : (
                            catServices.map((svc) => {
                              const isChecked = selectedServiceIds.has(svc.id);
                              return (
                                <label
                                  key={svc.id}
                                  className={`prov-service-item ${isChecked ? 'selected' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleServiceToggle(svc.id)}
                                    className="prov-service-checkbox"
                                  />
                                  <div className="prov-service-item-info">
                                    <div className="prov-service-item-title-row">
                                      <span className="prov-service-name">{svc.name}</span>
                                      <span className="prov-service-price">Base: ₹{svc.base_price}</span>
                                    </div>
                                    {svc.description && (
                                      <p className="prov-service-desc">{svc.description}</p>
                                    )}
                                  </div>
                                </label>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.9rem', color: '#71717a' }}>
                Total Selected: <strong>{selectedServiceIds.size} service(s)</strong>
              </span>
              <button type="button" className="prov-primary-btn" onClick={handleSaveServices} disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Update My Services'}
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 3: Availability ────────────────────────────────── */}
        {activeTab === 'availability' && (
          <div className="prov-card-panel">
            <h2 className="prov-card-heading">Availability &amp; Booking Dispatch</h2>
            <p className="prov-card-subheading">
              Control whether your profile is shown as open to receive customer job inquiries.
            </p>

            <div className={`prov-avail-card ${profileData.is_available ? 'active' : 'inactive'}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div className={`prov-avail-indicator ${profileData.is_available ? 'green' : 'gray'}`}>
                  {profileData.is_available ? <CheckCircle2 size={24} /> : <Clock size={24} />}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                    {profileData.is_available ? 'You are Available for Bookings' : 'You are Currently Busy / Offline'}
                  </h3>
                  <p style={{ margin: '0.3rem 0 0', color: '#71717a', fontSize: '0.88rem' }}>
                    {profileData.is_available
                      ? 'Customers in your city can find you in search results and request home service visits.'
                      : 'Your profile is temporarily marked busy. Customers will see you as unavailable for new jobs.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className={`prov-toggle-action-btn ${profileData.is_available ? 'busy' : 'avail'}`}
                onClick={handleToggleAvailability}
                disabled={saving}
              >
                {profileData.is_available ? (
                  <><ToggleRight size={20} /> Switch to Busy</>
                ) : (
                  <><ToggleLeft size={20} /> Switch to Available</>
                )}
              </button>
            </div>

            <div className="prov-info-callout">
              <Info size={18} style={{ flexShrink: 0, color: '#0284c7' }} />
              <div>
                <strong>Schedule Reminder:</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem' }}>
                  Working Note: <em>"{profileData.availability_note || 'Standard working hours'}"</em>.
                  You can update this note anytime from the <strong>Profile Info</strong> tab.
                </p>
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
};

export default ProviderProfile;

