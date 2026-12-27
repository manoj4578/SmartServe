import React, { useState, useEffect } from 'react';
import addressService from '../../services/addressService';
import {
  MapPin, Plus, Pencil, Trash2, Star, Check, X,
  AlertCircle, Home, Briefcase, MapPinned, Loader2
} from 'lucide-react';

const EMPTY_FORM = {
  label: 'Home',
  address_line: '',
  city: '',
  state: '',
  pincode: '',
  is_default: false,
};

const LABEL_ICONS = {
  Home,
  Work: Briefcase,
  Other: MapPinned,
};

/**
 * Reusable Customer Address Manager & Location Selector
 * - Manages saved addresses (view, add, edit, delete, set default)
 * - Emits only { city, state, pincode, label, id } via onSelectLocation (never exposes address_line publicly)
 */
export const AddressManager = ({
  selectedLocation = null,
  onSelectLocation,
  onClearLocation,
  compact = false,
}) => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [panelOpen, setPanelOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [pincodeError, setPincodeError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    fetchAddresses();
  }, []);

  const flashSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const fetchAddresses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await addressService.getAll();
      setAddresses(res?.data?.addresses || []);
    } catch (err) {
      setError(err.message || 'Could not load saved addresses.');
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (e) => {
    const { name, type, checked } = e.target;
    let value = type === 'checkbox' ? checked : e.target.value;

    if (name === 'pincode') {
      value = String(value).replace(/\D/g, '').slice(0, 6);
      if (value.length > 0 && value.length < 6) {
        setPincodeError(`Pincode must be exactly 6 digits (${value.length}/6)`);
      } else {
        setPincodeError('');
      }
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const openAddForm = () => {
    setEditingId(null);
    setFormData({
      ...EMPTY_FORM,
      is_default: addresses.length === 0,
    });
    setPincodeError('');
    setError('');
    setPanelOpen(true);
    setFormOpen(true);
  };

  const openEditForm = (addr) => {
    setEditingId(addr.id);
    setFormData({
      label: addr.label || 'Home',
      address_line: addr.address_line || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      is_default: Boolean(addr.is_default),
    });
    setPincodeError('');
    setError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setPincodeError('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.address_line.trim() || !formData.city.trim()) {
      setError('Address line and city are required.');
      return;
    }
    if (!/^\d{6}$/.test(formData.pincode)) {
      setPincodeError('Pincode must be exactly 6 digits');
      setError('Please enter a valid 6-digit pincode.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        label: formData.label,
        address_line: formData.address_line.trim(),
        city: formData.city.trim(),
        state: formData.state.trim() || undefined,
        pincode: formData.pincode.trim(),
        is_default: Boolean(formData.is_default),
      };

      if (editingId) {
        await addressService.update(editingId, payload);
        flashSuccess('Address updated successfully.');
      } else {
        await addressService.create(payload);
        flashSuccess('Address saved successfully.');
      }

      closeForm();
      await fetchAddresses();
    } catch (err) {
      setError(err.message || 'Failed to save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addrId) => {
    setSaving(true);
    setError('');
    try {
      await addressService.setDefault(addrId);
      flashSuccess('Default address updated.');
      await fetchAddresses();
    } catch (err) {
      setError(err.message || 'Failed to set default address.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addrId) => {
    setSaving(true);
    setError('');
    try {
      await addressService.remove(addrId);
      setConfirmDeleteId(null);
      if (selectedLocation?.id === addrId && onClearLocation) {
        onClearLocation();
      }
      flashSuccess('Address deleted.');
      await fetchAddresses();
    } catch (err) {
      setError(err.message || 'Failed to delete address.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyAddress = (addr) => {
    if (onSelectLocation) {
      onSelectLocation({
        id: addr.id,
        label: addr.label,
        city: addr.city || '',
        state: addr.state || '',
        pincode: addr.pincode || '',
      });
    }
    setPanelOpen(false);
  };

  const activeLabel = selectedLocation
    ? [selectedLocation.city, selectedLocation.state, selectedLocation.pincode].filter(Boolean).join(', ')
    : null;

  const defaultAddress = addresses.find((a) => a.is_default) || addresses[0] || null;

  return (
    <div className={`addr-widget ${compact ? 'addr-widget--compact' : ''}`}>
      {/* ── Top Location Bar ──────────────────────────────────── */}
      <div className="addr-bar">
        <div className="addr-bar-info">
          <div className="addr-bar-icon" aria-hidden="true">
            <MapPin size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="addr-bar-eyebrow">Service Location</div>
            {activeLabel ? (
              <div className="addr-bar-value">
                {selectedLocation.label ? <strong>{selectedLocation.label}: </strong> : null}
                <span>{activeLabel}</span>
              </div>
            ) : (
              <div className="addr-bar-placeholder">
                {loading
                  ? 'Loading saved addresses...'
                  : defaultAddress
                    ? `All locations (Default saved: ${defaultAddress.city}, ${defaultAddress.pincode})`
                    : 'No location filter applied'}
              </div>
            )}
          </div>
        </div>

        <div className="addr-bar-actions">
          {defaultAddress && !activeLabel && onSelectLocation && (
            <button
              type="button"
              onClick={() => handleApplyAddress(defaultAddress)}
              className="addr-btn addr-btn--accent"
            >
              Use Default ({defaultAddress.label})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPanelOpen((v) => !v);
              if (panelOpen) closeForm();
            }}
            className="addr-btn addr-btn--outline"
            aria-expanded={panelOpen}
          >
            {panelOpen ? 'Close' : activeLabel ? 'Change Location' : 'Saved Addresses'}
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="addr-btn addr-btn--primary"
          >
            <Plus size={14} aria-hidden="true" /> Add Address
          </button>
          {activeLabel && onClearLocation && (
            <button
              type="button"
              onClick={onClearLocation}
              className="addr-btn addr-btn--ghost"
              title="Clear location filter"
            >
              <X size={14} aria-hidden="true" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Expandable Saved Addresses & Form Panel ───────────── */}
      {panelOpen && (
        <div className="addr-panel">
          {error && (
            <div className="prov-alert-box error" role="alert" style={{ marginBottom: '0.85rem' }}>
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="prov-alert-box success" role="status" style={{ marginBottom: '0.85rem' }}>
              <Check size={16} aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Add / Edit Form */}
          {formOpen ? (
            <form onSubmit={handleSave} className="addr-form" noValidate>
              <div className="addr-form-header">
                <h3 className="addr-form-title">{editingId ? 'Edit Address' : 'Add New Address'}</h3>
                <button type="button" onClick={closeForm} className="addr-icon-btn" aria-label="Cancel">
                  <X size={16} />
                </button>
              </div>

              <div className="addr-label-row" role="group" aria-label="Address label">
                {['Home', 'Work', 'Other'].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    aria-pressed={formData.label === lbl}
                    className={`addr-label-pill ${formData.label === lbl ? 'active' : ''}`}
                    onClick={() => setFormData((prev) => ({ ...prev, label: lbl }))}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="form-group">
                <label htmlFor="addr-line">Address Line <span className="field-required">*</span></label>
                <input
                  id="addr-line"
                  name="address_line"
                  type="text"
                  required
                  maxLength={255}
                  placeholder="House/Flat No., Street, Landmark"
                  value={formData.address_line}
                  onChange={handleFieldChange}
                  className="form-input"
                />
              </div>

              <div className="addr-form-grid">
                <div className="form-group">
                  <label htmlFor="addr-city">City <span className="field-required">*</span></label>
                  <input
                    id="addr-city"
                    name="city"
                    type="text"
                    required
                    maxLength={100}
                    placeholder="e.g. Bareilly"
                    value={formData.city}
                    onChange={handleFieldChange}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="addr-state">State</label>
                  <input
                    id="addr-state"
                    name="state"
                    type="text"
                    maxLength={100}
                    placeholder="e.g. Uttar Pradesh"
                    value={formData.state}
                    onChange={handleFieldChange}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="addr-pincode">Pincode <span className="field-required">*</span></label>
                    {formData.pincode.length === 6 && (
                      <span style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 600 }}>✓ Valid</span>
                    )}
                  </div>
                  <input
                    id="addr-pincode"
                    name="pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="6 digits"
                    value={formData.pincode}
                    onChange={handleFieldChange}
                    className={`form-input ${pincodeError ? 'input-error' : ''}`}
                  />
                  {pincodeError && <span className="field-error-msg">{pincodeError}</span>}
                </div>
              </div>

              <label className="addr-checkbox-row">
                <input
                  type="checkbox"
                  name="is_default"
                  checked={formData.is_default}
                  onChange={handleFieldChange}
                />
                <span>Set as my default service address</span>
              </label>

              <div className="addr-form-actions">
                <button type="button" onClick={closeForm} className="addr-btn addr-btn--outline">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="addr-btn addr-btn--primary">
                  {saving ? <><Loader2 size={14} className="spin" /> Saving...</> : (editingId ? 'Update Address' : 'Save Address')}
                </button>
              </div>
            </form>
          ) : (
            <>
              {loading ? (
                <div style={{ textAlign: 'center', padding: '1.5rem' }} role="status">
                  <div className="lf-spinner" style={{ width: 26, height: 26, margin: '0 auto 0.5rem' }} />
                  <p style={{ color: '#71717a', fontSize: '0.85rem', margin: 0 }}>Loading saved addresses...</p>
                </div>
              ) : addresses.length === 0 ? (
                <div className="addr-empty">
                  <MapPin size={28} color="#a1a1aa" aria-hidden="true" />
                  <p>No saved addresses yet. Add your location to find matching approved providers.</p>
                  <button type="button" onClick={openAddForm} className="addr-btn addr-btn--primary">
                    <Plus size={14} aria-hidden="true" /> Add Your First Address
                  </button>
                </div>
              ) : (
                <div className="addr-list">
                  {addresses.map((addr) => {
                    const LabelIcon = LABEL_ICONS[addr.label] || MapPinned;
                    const isSelected = selectedLocation?.id === addr.id;
                    const isConfirmingDelete = confirmDeleteId === addr.id;

                    return (
                      <div key={addr.id} className={`addr-card ${isSelected ? 'selected' : ''}`}>
                        <div className="addr-card-main">
                          <div className="addr-card-header">
                            <span className="addr-card-label">
                              <LabelIcon size={13} aria-hidden="true" /> {addr.label}
                            </span>
                            {addr.is_default ? (
                              <span className="addr-default-badge">
                                <Star size={11} fill="currentColor" aria-hidden="true" /> Default
                              </span>
                            ) : null}
                          </div>
                          <p className="addr-card-line">{addr.address_line}</p>
                          <p className="addr-card-area">
                            {addr.city}{addr.state ? `, ${addr.state}` : ''} — {addr.pincode}
                          </p>
                        </div>

                        <div className="addr-card-actions">
                          {onSelectLocation && (
                            <button
                              type="button"
                              onClick={() => handleApplyAddress(addr)}
                              className={`addr-btn ${isSelected ? 'addr-btn--accent' : 'addr-btn--primary'}`}
                            >
                              {isSelected ? <><Check size={13} /> Selected</> : 'Use Location'}
                            </button>
                          )}
                          {!addr.is_default && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleSetDefault(addr.id)}
                              className="addr-btn addr-btn--outline"
                            >
                              Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditForm(addr)}
                            className="addr-icon-btn"
                            title="Edit address"
                            aria-label={`Edit ${addr.label} address`}
                          >
                            <Pencil size={14} />
                          </button>

                          {isConfirmingDelete ? (
                            <div style={{ display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleDelete(addr.id)}
                                className="addr-btn addr-btn--danger"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="addr-icon-btn"
                                aria-label="Cancel delete"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(addr.id)}
                              className="addr-icon-btn addr-icon-btn--danger"
                              title="Delete address"
                              aria-label={`Delete ${addr.label} address`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AddressManager;
