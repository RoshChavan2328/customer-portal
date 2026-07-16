import axios from 'axios';

// Helper to read a cookie value by name (client-side only)
function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Send cookies on every request
  headers: {
    'Content-Type': 'application/json',
    'X-Client': 'web',
  },
});

// ── Request interceptor: inject CSRF token from cookie ──────────────────────
api.interceptors.request.use((config) => {
  config.headers['X-Client'] = 'web';
  
  // Attach Authorization header if auth_token exists (cookie or localStorage fallback)
  const token = getCookie('auth_token') || (typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null);
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }

  const csrfToken = getCookie('csrf-token');
  if (csrfToken) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});


// ── Response interceptor: handle 401 by redirecting to login ────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Don't redirect if we're already on auth pages
      if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname;
        const authPaths = ['/login', '/signup', '/forgot-password', '/support'];
        if (!authPaths.some((p) => currentPath.startsWith(p))) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// ── Helper to extract error message ─────────────────────────────────────────
export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (typeof data === 'string') return data;
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred';
}

// ══════════════════════════════════════════════════════════════════
// AUTH API
// ══════════════════════════════════════════════════════════════════
export const authApi = {
  /** Check if email/phone already has an account */
  signupCheck: async (email: string, phone?: string) => {
    const res = await api.post('/auth/signup/check', { email, phone });
    return {
      status: res.data.path as 'new' | 'already_exists' | 'conflict',
      message: res.data.message as string | undefined,
    };
  },

  /** Complete signup */
  signup: async (data: {
    firstName: string;
    lastName: string;
    companyName: string;
    email: string;
    phone?: string;
    password: string;
  }) => {
    const res = await api.post('/auth/signup', data);
    return res.data as {
      user: { contactId: string; email: string; name: string };
      token?: string;
    };
  },

  /** Login with email or phone + password */
  login: async (identifier: string, password: string) => {
    try {
      const res = await api.post('/auth/login', { identifier, password });
      if (res.data.path === 'needs_password_setup') {
        return {
          status: 'needs_password_setup' as const,
          setupToken: res.data.setupToken as string,
        };
      }
      return {
        status: 'success' as const,
        user: res.data.user as { contactId: string; email: string; name: string },
        token: res.data.token as string | undefined,
      };
    } catch (error: any) {
      if (error.response?.status === 423) {
        return {
          status: 'locked' as const,
          retryAfter: error.response.data.retryAfterSeconds as number | undefined,
        };
      }
      throw error;
    }
  },

  /** Logout */
  logout: async () => {
    const res = await api.post('/auth/logout');
    return res.data;
  },

  /** Request password reset — returns available delivery options */
  forgotPassword: async (identifier: string) => {
    const res = await api.post('/auth/password/forgot', { identifier });
    const data = res.data;

    if (data.path === 'case_required' || !data.options || data.options.length === 0) {
      return {
        recoveryToken: '',
        options: [],
        caseRequired: true,
      };
    }

    return {
      recoveryToken: data.recoveryToken as string,
      options: data.options.map((opt: any) => ({
        id: opt.type, // Map 'primary' / 'alternate' as the ID for sendOTP
        type: opt.type === 'primary' ? ('primary_email' as const) : ('alternate_email' as const),
        maskedValue: opt.masked as string,
      })),
      caseRequired: false,
    };
  },

  /** Send OTP to chosen option */
  sendOTP: async (recoveryToken: string, sendTo: string) => {
    const res = await api.post('/auth/password/otp/send', { recoveryToken, sendTo });
    return res.data as { message: string };
  },

  /** Verify OTP and set new password */
  resetPassword: async (recoveryToken: string, otp: string, newPassword: string) => {
    const res = await api.post('/auth/password/reset', { recoveryToken, otp, newPassword });
    return res.data as { message: string };
  },
};

// ══════════════════════════════════════════════════════════════════
// ACCOUNT API
// ══════════════════════════════════════════════════════════════════
export const accountApi = {
  /** Get current user profile */
  getMe: async () => {
    const res = await api.get('/account/me');
    const contact = res.data.contact;
    return {
      contactId: contact.id as string,
      id: contact.id as string,
      email: contact.email as string,
      name: contact.name as string,
      alternateEmail: contact.alternateEmail as string | null,
      pendingAlternateEmail: contact.pendingAlternateEmail as string | null,
    };
  },

  /** Add or change alternate/recovery email */
  addAlternateEmail: async (email: string) => {
    const res = await api.post('/account/alternate-email', { newAlternateEmail: email });
    return res.data as { message: string; maskedEmail?: string };
  },

  /** Confirm alternate email with OTP */
  confirmAlternateEmail: async (otp: string) => {
    const res = await api.post('/account/alternate-email/confirm', { otp });
    return res.data as { message: string; alternateEmail?: string };
  },
};

// ══════════════════════════════════════════════════════════════════
// ORDERS API
// ══════════════════════════════════════════════════════════════════
export interface OrderLineItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: 'Draft' | 'Activated' | 'Delivered' | 'Cancelled' | 'Suspended';
  totalAmount: number;
  currency: string;
  createdAt: string;
  lineItems?: OrderLineItem[];
}

export const ordersApi = {
  /** List all orders for the current user */
  list: async () => {
    const res = await api.get('/orders');
    const data = res.data;
    const ordersList = Array.isArray(data.orders) ? data.orders : [];

    return ordersList.map((order: any) => ({
      id: order.Id,
      orderNumber: order.OrderNumber,
      status: order.Status,
      totalAmount: order.TotalAmount,
      currency: 'USD',
      createdAt: order.CreatedDate,
    })) as Order[];
  },

  /** Get a single order by ID */
  getById: async (id: string) => {
    const res = await api.get(`/orders/${id}`);
    const data = res.data;
    const order = data.order;

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: order.totalAmount,
      currency: 'USD',
      createdAt: order.createdDate,
      lineItems: (order.lineItems || []).map((item: any) => ({
        id: item.id,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.quantity * item.unitPrice,
      })),
    } as Order;
  },
};

// ══════════════════════════════════════════════════════════════════
// SUPPORT API
// ══════════════════════════════════════════════════════════════════
export const supportApi = {
  /** Create a support case */
  createCase: async (data: {
    identifier: string;
    subcategory: string;
    description: string;
  }) => {
    const res = await api.post('/support/case', data);
    return res.data as { caseNumber: string; message: string };
  },
};

export default api;
