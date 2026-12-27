import api from './api';

const providerService = {
  // Provider managing own profile
  getMyProfile: () => api.get('/providers/provider/profile'),
  saveProfile: (data) => api.post('/providers/provider/profile', data),
  updateServices: (serviceIds) => api.put('/providers/provider/profile/services', { serviceIds }),
  toggleAvailability: () => api.patch('/providers/provider/profile/availability'),

  // Public — customers browsing
  getApprovedProviders: (params) => api.get('/providers', { params }),
  getProviderProfile: (id) => api.get(`/providers/${id}`),

  // Fetch all available services grouped by category for selection
  getAllServices: () => api.get('/categories/with-services'),
};

export default providerService;
