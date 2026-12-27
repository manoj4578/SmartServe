import api from './api';

export const bookingService = {
  // Customer
  create: (data) => api.post('/bookings', data),
  getMyBookings: (status) => api.get('/bookings/my', { params: status ? { status } : undefined }),
  confirmCompletion: (id, note) => api.post(`/bookings/${id}/confirm-completion`, { note }),
  cancel: (id, reason) => api.patch(`/bookings/${id}/cancel`, { reason }),

  // Provider
  getProviderBookings: (status) => api.get('/bookings/provider', { params: status ? { status } : undefined }),
  accept: (id, note) => api.patch(`/bookings/${id}/accept`, { note }),
  reject: (id, reason) => api.patch(`/bookings/${id}/reject`, { reason }),
  updateStatus: (id, status, note) => api.patch(`/bookings/${id}/status`, { status, note }),
  requestCompletion: (id, note) => api.post(`/bookings/${id}/request-completion`, { note }),

  // Shared (owner customer / assigned provider / admin)
  getById: (id) => api.get(`/bookings/${id}`),
};

export default bookingService;
