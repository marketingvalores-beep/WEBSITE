'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';

export interface AuthUser {
  userId: string;
  companyId: string;
  email: string;
  role: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, twoFactorToken?: string) => Promise<void>;
  register: (companyName: string, name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const stored = window.localStorage.getItem('user');
    if (stored) setUser(JSON.parse(stored));
    setLoading(false);
  }, []);

  function persistSession(accessToken: string, authUser: AuthUser) {
    window.localStorage.setItem('accessToken', accessToken);
    window.localStorage.setItem('user', JSON.stringify(authUser));
    setUser(authUser);
  }

  async function login(email: string, password: string, twoFactorToken?: string) {
    const result = await api.post<{ accessToken: string; user: AuthUser }>('/auth/login', {
      email,
      password,
      twoFactorToken,
    });
    persistSession(result.accessToken, result.user);
    router.push('/dashboard');
  }

  async function register(companyName: string, name: string, email: string, password: string) {
    const result = await api.post<{ accessToken: string; user: AuthUser }>('/auth/register', {
      companyName,
      name,
      email,
      password,
    });
    persistSession(result.accessToken, result.user);
    router.push('/dashboard');
  }

  function logout() {
    window.localStorage.removeItem('accessToken');
    window.localStorage.removeItem('user');
    setUser(null);
    router.push('/login');
  }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
