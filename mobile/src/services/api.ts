import axios from 'axios';
import { API_URL, CLIENT_HEADER } from '../config';
import { getToken, clearSession } from './storage';
import { Order, OrderDetail, ContactProfile, RecoveryOption } from '../types';

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'X-Client': CLIENT_HEADER,
  },
});

// Request Interceptor to automatically add JWT Token
api.interceptors.request.use(
  async (config) => {
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor to handle session expiration (401)
export const setupResponseInterceptor = (onSessionExpired: () => void) => {
  api.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401) {
        await clearSession();
        onSessionExpired();
      }
      return Promise.reject(error);
    }
  );
};

export const authApi = {
  signupCheck: async (email: string, phone?: string) => {
    const res = await api.post<{ path: 'new' | 'already_exists' | 'conflict' }>(
      '/auth/signup/check',
      { email, phone }
    );
    return res.data;
  },

  signup: async (data: Record<string, any>) => {
    const res = await api.post<{
      token: string;
      user: { contactId: string; email: string; name: string };
    }>('/auth/signup', data);
    return res.data;
  },

  login: async (data: Record<string, any>) => {
    const res = await api.post<{
      token?: string;
      user?: { contactId: string; email: string; name: string };
      path?: 'needs_password_setup';
      setupToken?: string;
    }>('/auth/login', data);
    return res.data;
  },

  forgotPassword: async (identifier: string) => {
    const res = await api.post<{
      recoveryToken: string;
      options: RecoveryOption[];
      path?: 'case_required';
    }>('/auth/password/forgot', { identifier });
    return res.data;
  },

  sendOTP: async (recoveryToken: string, sendTo: 'primary' | 'alternate') => {
    const res = await api.post<{ message: string }>(
      '/auth/password/otp/send',
      { recoveryToken, sendTo }
    );
    return res.data;
  },

  resetPassword: async (data: Record<string, any>) => {
    const res = await api.post<{ message: string }>(
      '/auth/password/reset',
      data
    );
    return res.data;
  },

  setupPassword: async (data: Record<string, any>) => {
    const res = await api.post<{ message: string }>(
      '/auth/password/setup',
      data
    );
    return res.data;
  },
};

export const accountApi = {
  getMe: async () => {
    const res = await api.get<{ contact: ContactProfile }>('/account/me');
    return res.data;
  },

  addAlternateEmail: async (newAlternateEmail: string) => {
    const res = await api.post<{ message: string }>('/account/alternate-email', {
      newAlternateEmail,
    });
    return res.data;
  },

  confirmAlternateEmail: async (otp: string) => {
    const res = await api.post<{ message: string }>(
      '/account/alternate-email/confirm',
      { otp }
    );
    return res.data;
  },
};

export const ordersApi = {
  list: async () => {
    const res = await api.get<{ orders: Order[] }>('/orders');
    return res.data;
  },

  getById: async (id: string) => {
    const res = await api.get<{ order: OrderDetail }>(`/orders/${id}`);
    return res.data;
  },
};

export const supportApi = {
  createCase: async (data: {
    identifier: string;
    description: string;
    subcategory?: string;
  }) => {
    const res = await api.post<{ caseNumber: string; message: string }>(
      '/support/case',
      data
    );
    return res.data;
  },
};

export default api;
