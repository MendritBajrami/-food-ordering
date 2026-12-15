'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '@/lib/types';
import { api } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  login: (phone: string, password: string) => Promise<void>;
  register: (name: string, phone: string, password: string, address?: string) => Promise<void>;
  updateUser: (updatedUser: User) => void;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Legacy key from the old localStorage-token auth. Kept only so we can remove it.
const LEGACY_AUTH_STORAGE_KEY = 'food-ordering-auth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Remove any token previously stored in localStorage by the old auth flow.
    try {
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    } catch {}

    // Session is restored from the HttpOnly cookie by asking the server who we are.
    api.auth.getMe()
      .then((data) => {
        setUser(data.user);
      })
      .catch((err) => {
        const msg = String(err?.message || '').toLowerCase();
        // "No token provided" / "Invalid token" just means not logged in.
        if (msg.includes('no token') || msg.includes('invalid token') || msg.includes('unauthorized') || msg.includes('401')) {
          setUser(null);
        } else {
          // Transient/network failure: keep UI usable; user will be re-checked on next action.
          setUser(null);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (phone: string, password: string) => {
    const data = await api.auth.login({ phone, password });
    setUser(data.user);
  };

  const register = async (name: string, phone: string, password: string, address?: string) => {
    const data = await api.auth.register({ name, phone, password, address });
    setUser(data.user);
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
  };

  const logout = async () => {
    try {
      await api.auth.logout();
    } catch {
      // Even if the request fails, clear local state so the UI is logged out.
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, updateUser, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
