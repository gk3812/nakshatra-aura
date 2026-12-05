import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async () => {
    const token = localStorage.getItem('na_token');
    if (!token) {
      setCartCount(0);
      return;
    }
    try {
      const data = await apiRequest('/shop/cart');
      const totalQty = (data.items || []).reduce((sum, i) => sum + Number(i.quantity || 1), 0);
      setCartCount(totalQty);
    } catch {
      setCartCount(0);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('na_token');
    if (!token) {
      setUser(null);
      setProfileData(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
      setProfileData(data);
      await refreshCart();
    } catch {
      localStorage.removeItem('na_token');
      setUser(null);
      setProfileData(null);
    } finally {
      setLoading(false);
    }
  }, [refreshCart]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const loginSuccess = async (token, userObj) => {
    localStorage.setItem('na_token', token);
    setUser(userObj);
    await refreshMe();
  };

  const logout = () => {
    localStorage.removeItem('na_token');
    setUser(null);
    setProfileData(null);
    setCartCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profileData,
        cartCount,
        loading,
        refreshMe,
        refreshCart,
        loginSuccess,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
