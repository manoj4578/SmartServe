import api from './api';

export const addressService = {
  getAll: () => api.get('/addresses'),
  getById: (id) => api.get(`/addresses/${id}`),
  create: (data) => api.post('/addresses', data),
  update: (id, data) => api.put(`/addresses/${id}`, data),
  setDefault: (id) => api.patch(`/addresses/${id}/default`),
  remove: (id) => api.delete(`/addresses/${id}`),
};

export default addressService;
