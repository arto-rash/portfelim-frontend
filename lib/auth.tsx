"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, clearToken, getToken, setToken, type User } from "./api";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    passwordConfirmation: string,
    school?: string,
  ) => Promise<void>;
  updateProfile: (data: {
    name: string;
    school?: string | null;
    password?: string;
    password_confirmation?: string;
    current_password?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
    } catch {
      clearToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const { user, token } = await api.login({ email, password });
    setToken(token);
    setUser(user);
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string, passwordConfirmation: string, school?: string) => {
      const { user, token } = await api.register({
        name,
        email,
        school: school || null,
        password,
        password_confirmation: passwordConfirmation,
      });
      setToken(token);
      setUser(user);
    },
    [],
  );

  const updateProfile = useCallback<AuthContextType["updateProfile"]>(async (data) => {
    const updated = await api.updateProfile(data);
    setUser(updated);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateProfile, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
