import api from './api';

/**
 * Fetches all active service categories from the backend.
 * Used on the provider registration form.
 */
export const categoryService = {
  getAll: async () => {
    return await api.get('/categories');
  },
  getWithServices: async () => {
    return await api.get('/categories/with-services');
  },
  searchServices: async (q, categoryId) => {
    return await api.get('/categories/services', { params: { q, categoryId } });
  },
};

export default categoryService;

