import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import adminService from '../services/adminService';
import {
  Shield,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Users,
  Layers,
  Calendar,
  Clock,
  MapPin,
  Phone,
  Mail,
  Plus,
  Search,
  RefreshCw,
  Briefcase,
  X,
  FileText,
  DollarSign,
  ChevronRight,
  Flag,
  EyeOff,
  Star,
} from 'lucide-react';

export const AdminDashboard = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  // Data states
  const [stats, setStats] = useState(null);
  const [pendingProviders, setPendingProviders] = useState([]);
  const [approvedProviders, setApprovedProviders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [reviewFlags, setReviewFlags] = useState([]);
  const [flagFilter, setFlagFilter] = useState('all');

  // UI / Loading states
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }
  const [searchTerm, setSearchTerm] = useState('');

  // Rejection modal state
  const [rejectModal, setRejectModal] = useState({ open: false, provider: null, reason: '' });

  // Add Category modal state
  const [categoryModal, setCategoryModal] = useState({
    open: false,
    name: '',
    description: '',
    icon: 'Wrench',
  });

  const setTab = (tab) => {
    setSearchParams({ tab });
    setSearchTerm('');
    setFeedback(null);
  };

  // ── Load All Data ──────────────────────────────────────────────────────────
  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, pendingRes, approvedRes, customersRes, categoriesRes, bookingsRes, flagsRes] =
        await Promise.all([
          adminService.getStats(),
          adminService.getPendingProviders(),
          adminService.getApprovedProviders(),
          adminService.getCustomers(),
          adminService.getCategories(),
          adminService.getBookings(),
          adminService.getReviewFlags().catch(() => ({ data: { flags: [] } })),
        ]);

      setStats(statsRes.data);
      setPendingProviders(pendingRes.data.providers || []);
      setApprovedProviders(approvedRes.data.providers || []);
      setCustomers(customersRes.data.customers || []);
      setCategories(categoriesRes.data.categories || []);
      setBookings(bookingsRes.data.bookings || []);
      setReviewFlags(flagsRes.data?.flags || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to load admin records. Please check database connectivity.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ── Provider Approval / Rejection ──────────────────────────────────────────
  const handleApprove = async (provider) => {
    if (!window.confirm(`Approve service provider "${provider.name}"? They will become eligible to receive customer bookings.`)) {
      return;
    }

    setActionLoading(true);
    try {
      await adminService.approveProvider(provider.profile_id);
      setFeedback({
        type: 'success',
        message: `✔ Service Provider "${provider.name}" approved successfully!`,
      });
      // Move from pending to approved in state immediately
      setPendingProviders((prev) => prev.filter((p) => p.profile_id !== provider.profile_id));
      setApprovedProviders((prev) => [
        { ...provider, approval_status: 'approved', approved_at: new Date().toISOString() },
        ...prev,
      ]);
      setStats((prev) =>
        prev
          ? {
              ...prev,
              pendingProviders: Math.max(0, prev.pendingProviders - 1),
              approvedProviders: prev.approvedProviders + 1,
            }
          : prev
      );
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to approve provider.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenRejectModal = (provider) => {
    setRejectModal({
      open: true,
      provider,
      reason: 'Application does not meet current verification requirements.',
    });
  };

  const handleConfirmReject = async () => {
    if (!rejectModal.provider) return;

    setActionLoading(true);
    try {
      await adminService.rejectProvider(rejectModal.provider.profile_id, rejectModal.reason);
      setFeedback({
        type: 'success',
        message: `Provider "${rejectModal.provider.name}" application was rejected.`,
      });
      setPendingProviders((prev) =>
        prev.filter((p) => p.profile_id !== rejectModal.provider.profile_id)
      );
      setStats((prev) =>
        prev
          ? {
              ...prev,
              pendingProviders: Math.max(0, prev.pendingProviders - 1),
            }
          : prev
      );
      setRejectModal({ open: false, provider: null, reason: '' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to reject provider.' });
    } finally {
      setActionLoading(false);
    }
  };

  // ── Category Toggle & Create ───────────────────────────────────────────────
  const handleToggleCategory = async (cat) => {
    try {
      await adminService.toggleCategory(cat.id);
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, is_active: !c.is_active } : c))
      );
      setFeedback({
        type: 'success',
        message: `Category "${cat.name}" status updated to ${!cat.is_active ? 'Active' : 'Inactive'}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update category.' });
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!categoryModal.name.trim()) return;

    setActionLoading(true);
    try {
      const res = await adminService.createCategory({
        name: categoryModal.name.trim(),
        description: categoryModal.description.trim(),
        icon: categoryModal.icon.trim() || 'Wrench',
      });
      setCategories((prev) => [...prev, { ...res.data, services_count: 0 }]);
      setFeedback({
        type: 'success',
        message: `✔ Category "${categoryModal.name}" created successfully.`,
      });
      setCategoryModal({ open: false, name: '', description: '', icon: 'Wrench' });
      setStats((prev) => (prev ? { ...prev, totalCategories: prev.totalCategories + 1 } : prev));
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to create category.' });
    } finally {
      setActionLoading(false);
    }
  };

  // ── Filter helpers ─────────────────────────────────────────────────────────
  const handleReviewFlagDecision = async (flag, decision) => {
    const confirmMsg =
      decision === 'hidden'
        ? `Manually hide this review on booking ${flag.booking_reference} from public profiles? The review record remains saved.`
        : decision === 'cleared'
          ? `Clear this flag and keep the review visible as legitimate?`
          : `Mark this flag on booking ${flag.booking_reference} as reviewed?`;

    if (!window.confirm(confirmMsg)) return;

    setActionLoading(true);
    try {
      const res = await adminService.decideReviewFlag(flag.id, decision);
      const updated = res?.data?.flag;
      setReviewFlags((prev) =>
        prev.map((f) =>
          f.id === flag.id
            ? {
                ...f,
                status: updated?.status || decision,
                reviewed_by_name: updated?.reviewed_by_name || f.reviewed_by_name,
                reviewed_at: updated?.reviewed_at || new Date().toISOString(),
              }
            : f
        )
      );
      setFeedback({
        type: 'success',
        message: `Flag for booking ${flag.booking_reference} marked as "${decision}".`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update review flag.' });
    } finally {
      setActionLoading(false);
    }
  };

  const openFlagsCount = reviewFlags.filter((f) => f.status === 'open').length;

  const filterList = (list, keys) => {
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase();
    return list.filter((item) =>
      keys.some((k) => String(item[k] || '').toLowerCase().includes(term))
    );
  };

  return (
    <div className="admin-page">
      <div className="admin-container">

        {/* ── Admin Top Header ────────────────────────────────────────────── */}
        <div className="admin-header">
          <div className="admin-header-title">
            <div className="admin-shield-icon">
              <Shield size={22} />
            </div>
            <div>
              <div className="admin-subhead">SmartServe Administration</div>
              <h1 className="admin-title">Admin Control Center</h1>
            </div>
          </div>

          <div className="admin-header-actions">
            <button
              onClick={loadData}
              disabled={loading || actionLoading}
              className="admin-btn admin-btn--outline"
              title="Refresh all data"
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
            <Link to="/dashboard" className="admin-btn admin-btn--subtle">
              My Profile
            </Link>
          </div>
        </div>

        {/* ── Status Feedback Banner ──────────────────────────────────────── */}
        {feedback && (
          <div className={`admin-alert admin-alert--${feedback.type}`}>
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.message}</span>
            <button
              className="admin-alert-close"
              onClick={() => setFeedback(null)}
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* ── Navigation Tabs ─────────────────────────────────────────────── */}
        <nav className="admin-nav-tabs">
          <button
            className={`admin-tab-btn ${currentTab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            <Briefcase size={16} />
            <span>Overview</span>
          </button>

          <button
            className={`admin-tab-btn ${currentTab === 'pending-providers' ? 'active' : ''}`}
            onClick={() => setTab('pending-providers')}
          >
            <AlertCircle size={16} />
            <span>Pending Approvals</span>
            {pendingProviders.length > 0 && (
              <span className="admin-tab-count admin-tab-count--warning">
                {pendingProviders.length}
              </span>
            )}
          </button>

          <button
            className={`admin-tab-btn ${currentTab === 'approved-providers' ? 'active' : ''}`}
            onClick={() => setTab('approved-providers')}
          >
            <ShieldCheck size={16} />
            <span>Approved Providers</span>
            <span className="admin-tab-count">{approvedProviders.length}</span>
          </button>

          <button
            className={`admin-tab-btn ${currentTab === 'customers' ? 'active' : ''}`}
            onClick={() => setTab('customers')}
          >
            <Users size={16} />
            <span>Customers</span>
            <span className="admin-tab-count">{customers.length}</span>
          </button>

          <button
            className={`admin-tab-btn ${currentTab === 'categories' ? 'active' : ''}`}
            onClick={() => setTab('categories')}
          >
            <Layers size={16} />
            <span>Categories</span>
            <span className="admin-tab-count">{categories.length}</span>
          </button>

          <button
            className={`admin-tab-btn ${currentTab === 'bookings' ? 'active' : ''}`}
            onClick={() => setTab('bookings')}
          >
            <Calendar size={16} />
            <span>Bookings</span>
            <span className="admin-tab-count">{bookings.length}</span>
          </button>

          <button
            className={`admin-tab-btn ${currentTab === 'suspicious-reviews' ? 'active' : ''}`}
            onClick={() => setTab('suspicious-reviews')}
          >
            <Flag size={16} />
            <span>Suspicious Reviews</span>
            {openFlagsCount > 0 && (
              <span className="admin-tab-count admin-tab-count--warning">
                {openFlagsCount}
              </span>
            )}
          </button>
        </nav>

        {/* ── TAB 1: OVERVIEW ─────────────────────────────────────────────── */}
        {currentTab === 'overview' && (
          <div className="admin-tab-content">
            {/* Stat Cards */}
            <div className="admin-stat-grid">
              <div
                className="admin-stat-card card-lift"
                onClick={() => setTab('pending-providers')}
                style={{ cursor: 'pointer' }}
              >
                <div className="admin-stat-top">
                  <span className="admin-stat-label">Pending Providers</span>
                  <div className="admin-stat-badge admin-stat-badge--amber">
                    <AlertCircle size={18} />
                  </div>
                </div>
                <div className="admin-stat-number" style={{ color: pendingProviders.length > 0 ? '#b45309' : '#09090b' }}>
                  {loading ? '…' : pendingProviders.length}
                </div>
                <div className="admin-stat-footer">
                  {pendingProviders.length > 0 ? (
                    <span style={{ color: '#b45309', fontWeight: 600 }}>Needs review & approval →</span>
                  ) : (
                    <span>All applications cleared</span>
                  )}
                </div>
              </div>

              <div
                className="admin-stat-card card-lift"
                onClick={() => setTab('approved-providers')}
                style={{ cursor: 'pointer' }}
              >
                <div className="admin-stat-top">
                  <span className="admin-stat-label">Approved Providers</span>
                  <div className="admin-stat-badge admin-stat-badge--green">
                    <ShieldCheck size={18} />
                  </div>
                </div>
                <div className="admin-stat-number">
                  {loading ? '…' : approvedProviders.length}
                </div>
                <div className="admin-stat-footer">
                  <span>Verified & active for jobs</span>
                </div>
              </div>

              <div
                className="admin-stat-card card-lift"
                onClick={() => setTab('customers')}
                style={{ cursor: 'pointer' }}
              >
                <div className="admin-stat-top">
                  <span className="admin-stat-label">Registered Customers</span>
                  <div className="admin-stat-badge admin-stat-badge--obsidian">
                    <Users size={18} />
                  </div>
                </div>
                <div className="admin-stat-number">
                  {loading ? '…' : customers.length}
                </div>
                <div className="admin-stat-footer">
                  <span>Customer base accounts</span>
                </div>
              </div>

              <div
                className="admin-stat-card card-lift"
                onClick={() => setTab('categories')}
                style={{ cursor: 'pointer' }}
              >
                <div className="admin-stat-top">
                  <span className="admin-stat-label">Service Categories</span>
                  <div className="admin-stat-badge admin-stat-badge--gold">
                    <Layers size={18} />
                  </div>
                </div>
                <div className="admin-stat-number">
                  {loading ? '…' : categories.length}
                </div>
                <div className="admin-stat-footer">
                  <span>Active platform offerings</span>
                </div>
              </div>

              <div
                className="admin-stat-card card-lift"
                onClick={() => setTab('bookings')}
                style={{ cursor: 'pointer' }}
              >
                <div className="admin-stat-top">
                  <span className="admin-stat-label">Total Bookings</span>
                  <div className="admin-stat-badge admin-stat-badge--obsidian">
                    <Calendar size={18} />
                  </div>
                </div>
                <div className="admin-stat-number">
                  {loading ? '…' : bookings.length}
                </div>
                <div className="admin-stat-footer">
                  <span>Customer job transactions</span>
                </div>
              </div>
            </div>


            {/* Pending quick list preview */}
            {pendingProviders.length > 0 && (
              <div className="admin-card">
                <div className="admin-card-header">
                  <div>
                    <h2 className="admin-card-title">Pending Provider Applications Requiring Review</h2>
                    <p className="admin-card-desc">
                      Review provider credentials, skills, and pricing before granting booking access.
                    </p>
                  </div>
                  <button onClick={() => setTab('pending-providers')} className="admin-btn admin-btn--primary">
                    Review All ({pendingProviders.length})
                  </button>
                </div>

                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Provider</th>
                        <th>Location</th>
                        <th>Experience</th>
                        <th>Rate</th>
                        <th>Services</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingProviders.slice(0, 3).map((p) => (
                        <tr key={p.profile_id}>
                          <td>
                            <strong>{p.name}</strong>
                            <div className="admin-cell-sub">{p.email} • {p.phone}</div>
                          </td>
                          <td>{p.city}</td>
                          <td>{p.experience_years} yrs</td>
                          <td>₹{p.hourly_rate}/hr</td>
                          <td>{p.services_offered || '—'}</td>
                          <td>
                            <div className="admin-action-row">
                              <button
                                onClick={() => handleApprove(p)}
                                disabled={actionLoading}
                                className="admin-btn-action admin-btn-action--approve"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleOpenRejectModal(p)}
                                disabled={actionLoading}
                                className="admin-btn-action admin-btn-action--reject"
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: PENDING SERVICE PROVIDERS ────────────────────────────── */}
        {currentTab === 'pending-providers' && (
          <div className="admin-tab-content">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">Pending Provider Registrations</h2>
                  <p className="admin-card-desc">
                    These providers have completed registration and are awaiting Admin approval before they can accept bookings.
                  </p>
                </div>

                <div className="admin-search-wrap">
                  <Search size={15} className="admin-search-icon" />
                  <input
                    type="text"
                    placeholder="Search by name, city, email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-search-input"
                  />
                </div>
              </div>

              {pendingProviders.length === 0 ? (
                <div className="admin-empty-state">
                  <CheckCircle2 size={44} style={{ color: '#10b981' }} />
                  <h3>No Pending Applications</h3>
                  <p>All service provider applications have been reviewed. New submissions will appear here.</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Provider Name</th>
                        <th>Contact</th>
                        <th>Location</th>
                        <th>Experience</th>
                        <th>Rate</th>
                        <th>Services Offered</th>
                        <th>Applied On</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filterList(pendingProviders, ['name', 'email', 'phone', 'city', 'services_offered']).map((p) => (
                        <tr key={p.profile_id}>
                          <td>
                            <strong>{p.name}</strong>
                            {p.bio && <div className="admin-cell-bio">"{p.bio}"</div>}
                          </td>
                          <td>
                            <div>{p.email}</div>
                            <div className="admin-cell-sub">{p.phone}</div>
                          </td>
                          <td>
                            <span className="admin-tag">{p.city}</span>
                          </td>
                          <td>{p.experience_years} years</td>
                          <td>
                            <strong>₹{p.hourly_rate}</strong>/hr
                          </td>
                          <td>
                            <div className="admin-cell-services">{p.services_offered || 'None specified'}</div>
                          </td>
                          <td>
                            <span className="admin-cell-date">
                              {p.applied_at ? new Date(p.applied_at).toLocaleDateString() : 'Recent'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-action-row">
                              <button
                                onClick={() => handleApprove(p)}
                                disabled={actionLoading}
                                className="admin-btn-action admin-btn-action--approve"
                                title="Approve provider to begin taking bookings"
                              >
                                <CheckCircle2 size={14} /> Approve
                              </button>
                              <button
                                onClick={() => handleOpenRejectModal(p)}
                                disabled={actionLoading}
                                className="admin-btn-action admin-btn-action--reject"
                                title="Reject application"
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 3: APPROVED SERVICE PROVIDERS ───────────────────────────── */}
        {currentTab === 'approved-providers' && (
          <div className="admin-tab-content">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">Approved Service Providers</h2>
                  <p className="admin-card-desc">
                    Verified providers who are authorized to receive and fulfill customer bookings.
                  </p>
                </div>

                <div className="admin-search-wrap">
                  <Search size={15} className="admin-search-icon" />
                  <input
                    type="text"
                    placeholder="Search by name, city, service..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-search-input"
                  />
                </div>
              </div>

              {approvedProviders.length === 0 ? (
                <div className="admin-empty-state">
                  <AlertCircle size={44} style={{ color: '#71717a' }} />
                  <h3>No Approved Providers Found</h3>
                  <p>Approve providers from the Pending Approvals tab to activate them.</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Provider</th>
                        <th>Contact</th>
                        <th>City</th>
                        <th>Experience</th>
                        <th>Rate</th>
                        <th>Services</th>
                        <th>Status</th>
                        <th>Approved By</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filterList(approvedProviders, ['name', 'email', 'phone', 'city', 'services_offered']).map((p) => (
                        <tr key={p.profile_id}>
                          <td>
                            <strong>{p.name}</strong>
                          </td>
                          <td>
                            <div>{p.email}</div>
                            <div className="admin-cell-sub">{p.phone}</div>
                          </td>
                          <td>{p.city}</td>
                          <td>{p.experience_years} yrs</td>
                          <td>₹{p.hourly_rate}/hr</td>
                          <td>
                            <div className="admin-cell-services">{p.services_offered || 'Standard Services'}</div>
                          </td>
                          <td>
                            <span className="admin-badge admin-badge--success">
                              <ShieldCheck size={12} /> Approved
                            </span>
                          </td>
                          <td>
                            <div className="admin-cell-sub">
                              {p.approved_by_name || 'Admin'}
                              {p.approved_at && (
                                <div>{new Date(p.approved_at).toLocaleDateString()}</div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 4: REGISTERED CUSTOMERS ─────────────────────────────────── */}
        {currentTab === 'customers' && (
          <div className="admin-tab-content">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">Registered Customer Accounts</h2>
                  <p className="admin-card-desc">
                    Customer profiles registered to book on-demand home services.
                  </p>
                </div>

                <div className="admin-search-wrap">
                  <Search size={15} className="admin-search-icon" />
                  <input
                    type="text"
                    placeholder="Search customers..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-search-input"
                  />
                </div>
              </div>

              {customers.length === 0 ? (
                <div className="admin-empty-state">
                  <Users size={44} style={{ color: '#71717a' }} />
                  <h3>No Registered Customers</h3>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Customer Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Joined Date</th>
                        <th>Bookings Placed</th>
                        <th>Account Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filterList(customers, ['name', 'email', 'phone']).map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.name}</strong>
                          </td>
                          <td>{c.email}</td>
                          <td>{c.phone}</td>
                          <td>{new Date(c.created_at).toLocaleDateString()}</td>
                          <td>
                            <span className="admin-tag admin-tag--blue">
                              {c.total_bookings} bookings
                            </span>
                          </td>
                          <td>
                            <span className="admin-badge admin-badge--success">Active</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 5: SERVICE CATEGORIES ───────────────────────────────────── */}
        {currentTab === 'categories' && (
          <div className="admin-tab-content">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">Manage Service Categories</h2>
                  <p className="admin-card-desc">
                    Control which service categories are visible to customers and available for providers to register under.
                  </p>
                </div>

                <div className="admin-header-actions">
                  <button
                    onClick={() => setCategoryModal({ open: true, name: '', description: '', icon: 'Wrench' })}
                    className="admin-btn admin-btn--primary"
                  >
                    <Plus size={16} /> Add Category
                  </button>
                </div>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Category Name</th>
                      <th>Slug</th>
                      <th>Description</th>
                      <th>Services Linked</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => (
                      <tr key={cat.id}>
                        <td>
                          <strong>{cat.name}</strong>
                        </td>
                        <td>
                          <code>{cat.slug}</code>
                        </td>
                        <td style={{ maxWidth: 300 }}>
                          <span className="admin-cell-sub">{cat.description || '—'}</span>
                        </td>
                        <td>
                          <span className="admin-tag">{cat.services_count} services</span>
                        </td>
                        <td>
                          <span
                            className={`admin-badge ${
                              cat.is_active ? 'admin-badge--success' : 'admin-badge--muted'
                            }`}
                          >
                            {cat.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => handleToggleCategory(cat)}
                            className="admin-btn admin-btn--subtle admin-btn--sm"
                          >
                            {cat.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 6: BASIC BOOKINGS INFORMATION ───────────────────────────── */}
        {currentTab === 'bookings' && (
          <div className="admin-tab-content">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">Bookings Overview</h2>
                  <p className="admin-card-desc">
                    Basic transactional overview across all customer booking requests.
                  </p>
                </div>

                <div className="admin-search-wrap">
                  <Search size={15} className="admin-search-icon" />
                  <input
                    type="text"
                    placeholder="Search by ref, customer, provider..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-search-input"
                  />
                </div>
              </div>

              {bookings.length === 0 ? (
                <div className="admin-empty-state">
                  <Calendar size={44} style={{ color: '#71717a' }} />
                  <h3>No Bookings Recorded Yet</h3>
                  <p>Customer service requests will appear here once bookings are created.</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Booking Ref</th>
                        <th>Customer</th>
                        <th>Provider</th>
                        <th>Service</th>
                        <th>Scheduled For</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filterList(bookings, [
                        'booking_reference',
                        'customer_name',
                        'provider_name',
                        'service_name',
                        'city_snapshot',
                      ]).map((b) => (
                        <tr key={b.id}>
                          <td>
                            <strong>{b.booking_reference}</strong>
                            <div className="admin-cell-sub">
                              {new Date(b.created_at).toLocaleDateString()}
                            </div>
                          </td>
                          <td>
                            <div>{b.customer_name}</div>
                            <div className="admin-cell-sub">{b.customer_phone}</div>
                          </td>
                          <td>
                            {b.provider_name ? (
                              <div>
                                <div>{b.provider_name}</div>
                                <div className="admin-cell-sub">{b.provider_phone}</div>
                              </div>
                            ) : (
                              <span className="admin-cell-sub">Pending assignment</span>
                            )}
                          </td>
                          <td>
                            <div>{b.service_name}</div>
                            <div className="admin-cell-sub">{b.category_name} • {b.city_snapshot}</div>
                          </td>
                          <td>
                            <div>{b.scheduled_date}</div>
                            <div className="admin-cell-sub">{b.scheduled_time}</div>
                          </td>
                          <td>
                            <strong>₹{b.total_amount}</strong>
                          </td>
                          <td>
                            <span
                              className={`admin-badge ${
                                b.status === 'completed'
                                  ? 'admin-badge--success'
                                  : b.status === 'accepted'
                                  ? 'admin-badge--blue'
                                  : b.status === 'pending'
                                  ? 'admin-badge--warning'
                                  : 'admin-badge--muted'
                              }`}
                            >
                              {b.status?.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 7: SUSPICIOUS REVIEWS MODERATION (STEP 13) ──────────────── */}
        {currentTab === 'suspicious-reviews' && (
          <div className="admin-tab-content">
            <div className="admin-card">
              <div className="admin-card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h2 className="admin-card-title">Suspicious Reviews</h2>
                  <p className="admin-card-desc">
                    Rule-based alerts for manual inspection. A flag indicates unusual activity — not proven fraud. Reviews are never deleted or hidden automatically.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {['all', 'open', 'reviewed', 'cleared', 'hidden'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`admin-tab-btn ${flagFilter === st ? 'active' : ''}`}
                      onClick={() => setFlagFilter(st)}
                      style={{ padding: '0.35rem 0.8rem', fontSize: '0.82rem' }}
                    >
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {reviewFlags.filter((f) => flagFilter === 'all' || f.status === flagFilter).length === 0 ? (
                <div className="admin-empty">
                  <ShieldCheck size={36} color="#16a34a" />
                  <p>No flagged reviews matching this filter.</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Booking / Rating</th>
                        <th>Customer &amp; Provider</th>
                        <th>Review &amp; Flag Reason</th>
                        <th>Status / Decision</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reviewFlags
                        .filter((f) => flagFilter === 'all' || f.status === flagFilter)
                        .map((f) => (
                          <tr key={f.id}>
                            <td>
                              <strong>{f.booking_reference}</strong>
                              <div className="admin-cell-sub" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                                <Star size={12} fill="#f59e0b" color="#f59e0b" /> {f.rating} / 5
                              </div>
                              <div className="admin-cell-sub">{f.service_name}</div>
                            </td>
                            <td>
                              <div><strong>C:</strong> {f.customer_name}</div>
                              <div className="admin-cell-sub">{f.customer_email}</div>
                              <div style={{ marginTop: 4 }}><strong>P:</strong> {f.provider_name}</div>
                            </td>
                            <td style={{ maxWidth: 320 }}>
                              <div style={{ fontSize: '0.86rem', color: '#18181b', marginBottom: 4 }}>
                                {f.comment ? `"${f.comment}"` : <em style={{ color: '#71717a' }}>No written comment</em>}
                              </div>
                              <span className="admin-badge admin-badge--warning" style={{ marginRight: 6 }}>
                                {f.rule_code.replace(/_/g, ' ')}
                              </span>
                              <div className="admin-cell-sub" style={{ marginTop: 4 }}>{f.reason}</div>
                            </td>
                            <td>
                              <span
                                className={`admin-badge ${
                                  f.status === 'cleared'
                                    ? 'admin-badge--success'
                                    : f.status === 'hidden'
                                      ? 'admin-badge--muted'
                                      : f.status === 'reviewed'
                                        ? 'admin-badge--blue'
                                        : 'admin-badge--warning'
                                }`}
                              >
                                {f.status?.toUpperCase()}
                              </span>
                              {f.reviewed_by_name && (
                                <div className="admin-cell-sub" style={{ marginTop: 4 }}>
                                  By {f.reviewed_by_name}
                                  {f.reviewed_at ? ` · ${new Date(f.reviewed_at).toLocaleDateString()}` : ''}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="admin-action-row" style={{ flexWrap: 'wrap' }}>
                                {f.status !== 'reviewed' && (
                                  <button
                                    type="button"
                                    disabled={actionLoading}
                                    className="admin-btn admin-btn--outline"
                                    onClick={() => handleReviewFlagDecision(f, 'reviewed')}
                                  >
                                    Mark Reviewed
                                  </button>
                                )}
                                {f.status !== 'cleared' && (
                                  <button
                                    type="button"
                                    disabled={actionLoading}
                                    className="admin-btn-action admin-btn-action--approve"
                                    onClick={() => handleReviewFlagDecision(f, 'cleared')}
                                  >
                                    Clear Flag
                                  </button>
                                )}
                                {f.status !== 'hidden' && (
                                  <button
                                    type="button"
                                    disabled={actionLoading}
                                    className="admin-btn-action admin-btn-action--reject"
                                    onClick={() => handleReviewFlagDecision(f, 'hidden')}
                                  >
                                    <EyeOff size={13} /> Hide Review
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ── MODAL: REJECT PROVIDER ────────────────────────────────────────── */}
      {rejectModal.open && (
        <div className="admin-modal-backdrop" onClick={() => setRejectModal({ open: false, provider: null, reason: '' })}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Reject Provider Application</h3>
              <button
                className="admin-modal-close"
                onClick={() => setRejectModal({ open: false, provider: null, reason: '' })}
              >
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p>
                Are you sure you want to reject the application for{' '}
                <strong>{rejectModal.provider?.name}</strong>?
              </p>
              <label className="admin-modal-label">
                Reason for Rejection (Visible to Provider):
              </label>
              <textarea
                rows={3}
                className="admin-modal-textarea"
                value={rejectModal.reason}
                onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="Specify rejection reason..."
              />
            </div>
            <div className="admin-modal-footer">
              <button
                className="admin-btn admin-btn--subtle"
                onClick={() => setRejectModal({ open: false, provider: null, reason: '' })}
              >
                Cancel
              </button>
              <button
                className="admin-btn admin-btn--danger"
                onClick={handleConfirmReject}
                disabled={actionLoading}
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD CATEGORY ───────────────────────────────────────────── */}
      {categoryModal.open && (
        <div className="admin-modal-backdrop" onClick={() => setCategoryModal({ ...categoryModal, open: false })}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Add New Service Category</h3>
              <button
                className="admin-modal-close"
                onClick={() => setCategoryModal({ ...categoryModal, open: false })}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateCategory}>
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-modal-label">Category Name *</label>
                  <input
                    type="text"
                    required
                    className="admin-modal-input"
                    placeholder="e.g. Pest Control, Salon at Home"
                    value={categoryModal.name}
                    onChange={(e) => setCategoryModal({ ...categoryModal, name: e.target.value })}
                  />
                </div>

                <div className="admin-form-group">
                  <label className="admin-modal-label">Description</label>
                  <textarea
                    rows={2}
                    className="admin-modal-textarea"
                    placeholder="Brief summary of services covered..."
                    value={categoryModal.description}
                    onChange={(e) => setCategoryModal({ ...categoryModal, description: e.target.value })}
                  />
                </div>

                <div className="admin-form-group">
                  <label className="admin-modal-label">Icon Identifier</label>
                  <select
                    className="admin-modal-input"
                    value={categoryModal.icon}
                    onChange={(e) => setCategoryModal({ ...categoryModal, icon: e.target.value })}
                  >
                    <option value="Wrench">Wrench</option>
                    <option value="Zap">Zap (Electrical)</option>
                    <option value="Droplets">Droplets (Plumbing)</option>
                    <option value="Sparkles">Sparkles (Cleaning)</option>
                    <option value="Wind">Wind (AC)</option>
                    <option value="Hammer">Hammer (Carpentry)</option>
                    <option value="Cpu">Cpu (Appliance)</option>
                    <option value="Home">Home (Maid)</option>
                    <option value="Paintbrush">Paintbrush (Painting)</option>
                  </select>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="admin-btn admin-btn--subtle"
                  onClick={() => setCategoryModal({ ...categoryModal, open: false })}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn admin-btn--primary"
                  disabled={actionLoading}
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;

