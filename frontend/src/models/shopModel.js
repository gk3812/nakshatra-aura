import { apiRequest } from '../api/client.js';

export const shopModel = {
  getCategories: () => apiRequest('/shop/categories'),

  getProducts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/shop/products${qs ? `?${qs}` : ''}`);
  },

  getProductBySlug: (slug) => apiRequest(`/shop/products/${slug}`),

  getCart: () => apiRequest('/shop/cart'),

  addToCart: (productId, quantity = 1, bookingDuration = 'one_time') =>
    apiRequest('/shop/cart', {
      method: 'POST',
      body: { productId, quantity, bookingDuration }
    }),

  previewCheckout: (couponCode, useWalletAmount) =>
    apiRequest('/checkout/preview', {
      method: 'POST',
      body: { couponCode, useWalletAmount }
    }),

  createOrder: (payload) =>
    apiRequest('/checkout/create-order', { method: 'POST', body: payload }),

  getOrders: () => apiRequest('/checkout/orders')
};
