import api from './api';

export const ratingService = {
  /**
   * Submit a 1-5 star rating and optional comment for a completed booking
   */
  submitReview: ({ bookingId, rating, comment }) =>
    api.post('/ratings', {
      bookingId: Number(bookingId),
      rating: Number(rating),
      comment: comment ? comment.trim() : '',
    }),

  /**
   * Retrieve all reviews submitted by the logged-in customer
   */
  getMyReviews: () => api.get('/ratings/my'),

  /**
   * Check whether a booking is eligible for review by the logged-in customer
   */
  checkBookingEligibility: (bookingId) =>
    api.get(`/ratings/booking/${bookingId}/eligibility`),

  /**
   * Public provider rating summary, 1-5 distribution, and written reviews
   */
  getProviderReviews: (providerId) => api.get(`/ratings/provider/${providerId}`),
};

export default ratingService;
