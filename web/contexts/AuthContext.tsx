'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { accountApi, authApi } from '@/lib/api';

interface User {
  contactId: string;
  email: string;
  name: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Rehydrate session on mount by fetching current user
  useEffect(() => {
    const rehydrate = async () => {
      try {
        const data = await accountApi.getMe();
        setUser({
          contactId: data.contactId ?? data.id ?? '',
          email: data.email ?? '',
          name: data.name ?? '',
        });
      } catch {
        // 401 or network error — user is not logged in
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    rehydrate();
  }, []);

  const login = useCallback((token: string, userData: User) => {
    if (token) {
      // Store token in cookie so Next.js Middleware can read it
      document.cookie = `auth_token=${token}; path=/; max-age=604800; SameSite=Strict; Secure`;
      // Backup in localStorage for API requests
      localStorage.setItem('auth_token', token);
    }
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore errors on logout
    } finally {
      // Clear cookie
      document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict; Secure';
      // Clear backup
      localStorage.removeItem('auth_token');
      setUser(null);
      router.push('/login');
    }
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
