import api from './api';

export const rewardService = {
  /**
   * Customer's reward balance, tier, rules, and recent ledger entries
   */
  getMyRewards: () => api.get('/rewards/my'),

  /**
   * Server-authoritative preview for a booking (repeat bonus, max redeem, estimated earn)
   */
  getBookingPreview: (providerId, serviceId) =>
    api.get('/rewards/booking-preview', {
      params: {
        providerId: Number(providerId),
        serviceId: Number(serviceId),
      },
    }),

  /**
   * Provider retention summary (earnings, 0% repeat clients, milestone, ranking breakdown)
   */
  getProviderSummary: () => api.get('/rewards/provider-summary'),
};

export default rewardService;
