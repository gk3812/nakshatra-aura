import { apiRequest } from '../api/client.js';

export const astrologyModel = {
  generateKundli: (payload) =>
    apiRequest('/kundli/generate', { method: 'POST', body: payload }),

  getMyKundlis: () => apiRequest('/kundli/my'),

  getKundliById: (id) => apiRequest(`/kundli/${id}`),

  getChatQuota: () => apiRequest('/chat/quota'),

  getChatSessions: () => apiRequest('/chat/sessions'),

  getChatSessionMessages: (sessionId) => apiRequest(`/chat/sessions/${sessionId}`),

  askAstrologer: (payload) =>
    apiRequest('/chat/ask', { method: 'POST', body: payload })
};
