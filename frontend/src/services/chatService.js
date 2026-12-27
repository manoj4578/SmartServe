import api from './api';

export const chatService = {
  /**
   * Load chat metadata and message history for a booking
   */
  getMessages: (bookingId) => api.get(`/chat/${bookingId}/messages`),

  /**
   * Send a text message for a booking
   */
  sendMessage: (bookingId, message) => api.post(`/chat/${bookingId}/messages`, { message }),

  /**
   * Upload an image attachment (JPEG/PNG/WebP <= 5 MB) with optional caption
   */
  uploadAttachment: (bookingId, file, message = '', onUploadProgress = null) => {
    const formData = new FormData();
    formData.append('image', file);
    if (message && message.trim()) {
      formData.append('message', message.trim());
    }

    return api.post(`/chat/${bookingId}/attachments`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress,
    });
  },

  /**
   * Fetch a private image attachment using the Axios JWT interceptor.
   * Note: api interceptor returns response.data directly, which is a Blob here.
   */
  fetchAttachmentBlob: (bookingId, attachmentId) =>
    api.get(`/chat/${bookingId}/attachments/${attachmentId}`, {
      responseType: 'blob',
    }),
};

export default chatService;
