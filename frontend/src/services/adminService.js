import api from './api';

export const adminService = {
  // 1. Overview counts
  getStats: () => api.get('/admin/stats'),

  // 2. Providers
  getPendingProviders: () => api.get('/admin/providers/pending'),
  getApprovedProviders: () => api.get('/admin/providers/approved'),
  approveProvider: (id) => api.patch(`/admin/providers/${id}/approve`),
  rejectProvider: (id, reason) => api.patch(`/admin/providers/${id}/reject`, { reason }),

  // 3. Customers
  getCustomers: () => api.get('/admin/customers'),

  // 4. Service Categories
  getCategories: () => api.get('/admin/categories'),
  createCategory: (data) => api.post('/admin/categories', data),
  toggleCategory: (id) => api.patch(`/admin/categories/${id}/toggle`),

  // 5. Bookings
  getBookings: () => api.get('/admin/bookings'),

  // 6. Suspicious Review Flags Moderation (Step 13)
  getReviewFlags: (status = '') =>
    api.get('/admin/review-flags', status ? { params: { status } } : undefined),
  decideReviewFlag: (id, status, admin_note = '') =>
    api.patch(`/admin/review-flags/${id}/decision`, { status, admin_note }),
};

export default adminService;

