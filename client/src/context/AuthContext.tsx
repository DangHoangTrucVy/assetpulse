import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { authApi } from '../api/services';
import type { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: (credential: string) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('assetpulse_access_token'));
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem('assetpulse_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  });

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await authApi.login(identifier, password);
    const { access_token, user: loggedUser } = res.data;
    localStorage.setItem('assetpulse_access_token', access_token);
    localStorage.setItem('assetpulse_user', JSON.stringify(loggedUser));
    setToken(access_token);
    setUser(loggedUser);
    return loggedUser;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    const res = await authApi.loginWithGoogle(credential);
    const { access_token, user: loggedUser } = res.data;
    localStorage.setItem('assetpulse_access_token', access_token);
    localStorage.setItem('assetpulse_user', JSON.stringify(loggedUser));
    setToken(access_token);
    setUser(loggedUser);
    return loggedUser;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('assetpulse_access_token');
    localStorage.removeItem('assetpulse_user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    // Sync user profile if token exists
    if (!token) return;
    authApi
      .getMe()
      .then((res) => {
        const u = res.data;
        if (!u) return;
        const normalized: AuthUser = {
          id: u._id,
          employee_code: u.employee_code,
          username: u.username || '',
          email: u.email || '',
          full_name: u.full_name,
          role: u.role || 'EMPLOYEE',
          department:
            u.department_id && typeof u.department_id === 'object'
              ? {
                  _id: u.department_id._id,
                  code: u.department_id.code,
                  name: u.department_id.name,
                  locations: u.department_id.locations,
                }
              : null,
        };
        setUser(normalized);
        localStorage.setItem('assetpulse_user', JSON.stringify(normalized));
      })
      .catch(() => {
        // Interceptor handles 401
      });
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: Boolean(token && user), login, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
