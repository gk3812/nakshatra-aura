import { apiRequest } from '../api/client.js';

export const accountModel = {
  getMe: () => apiRequest('/auth/me'),

  updateProfile: (payload) =>
    apiRequest('/auth/profile', { method: 'PUT', body: payload }),

  getPlans: () => apiRequest('/subscriptions/plans'),

  getMySubscriptions: () => apiRequest('/subscriptions/my'),

  purchaseSubscription: (planId, autoRenew = true) =>
    apiRequest('/subscriptions/purchase', {
      method: 'POST',
      body: { planId, autoRenew }
    }),

  getReferralWallet: () => apiRequest('/referrals/wallet')
};
