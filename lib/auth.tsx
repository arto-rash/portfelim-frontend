"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, api, clearToken, getToken, setToken, type Role, type User } from "./api";
import { setIgnored } from "@/components/analytics/PageViewTracker";
import { endImpersonation, isImpersonating } from "./impersonation";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<User>;
  /**
   * Sign in or sign up with a Google ID token. `created` distinguishes a brand
   * new account from a returning one, which is what decides whether the caller
   * sends them into onboarding.
   */
  loginWithGoogle: (credential: string, ref?: string, remember?: boolean) => Promise<{ user: User; created: boolean }>;
  register: (data: {
    name: string;
    email: string;
    role: Role;
    password: string;
    passwordConfirmation: string;
    school?: string;
    organization?: string;
    ref?: string;
  }) => Promise<void>;
  updateProfile: (data: {
    name: string;
    school?: string | null;
    organization?: string | null;
    password?: string;
    password_confirmation?: string;
    current_password?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

/** Read once by AccountRestoredBanner: this sign-in cancelled a pending deletion. */
const RESTORED_KEY = "jb_account_restored";

function markAccountRestored() {
  try {
    sessionStorage.setItem(RESTORED_KEY, "1");
  } catch {
    // Storage blocked: the account is restored either way, only the notice is lost.
  }
}

export function takeAccountRestored(): boolean {
  try {
    const set = sessionStorage.getItem(RESTORED_KEY) === "1";
    sessionStorage.removeItem(RESTORED_KEY);

    return set;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return;
    }
    // A phone coming back from another app often has no network for a
    // moment, and that used to sign people out mid-work. Only the API saying
    // the token is no good (401) ends the session; anything else is retried,
    // and if it keeps failing the token is kept for the next load.
    for (let attempt = 0; ; attempt++) {
      try {
        setUser(await api.me());
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          // An admin's "log in as" session ran out: back to their own.
          if (isImpersonating()) return endImpersonation();
          clearToken();
          setUser(null);
          return;
        }
        if (attempt >= 3) return;
        await new Promise((resolve) => setTimeout(resolve, [600, 1500, 3000][attempt]));
      }
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  // A team account marks this browser for both sites' analytics. Signing out
  // leaves the mark: the device is still the team's.
  useEffect(() => {
    if (user?.analytics_ignore) setIgnored(true);
  }, [user]);

  const login = useCallback(async (email: string, password: string, remember = true) => {
    const { user, token, deletion_cancelled } = await api.login({ email, password, remember });
    if (deletion_cancelled) markAccountRestored();
    setToken(token, remember);
    setUser(user);
    return user;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string, ref?: string, remember = true) => {
    const { user, token, created, deletion_cancelled } = await api.googleSignIn({ credential, ref, remember });
    if (deletion_cancelled) markAccountRestored();
    setToken(token, remember);
    setUser(user);

    return { user, created };
  }, []);

  const register = useCallback<AuthContextType["register"]>(async (data) => {
    const { user, token } = await api.register({
      name: data.name,
      email: data.email,
      role: data.role,
      school: data.school || null,
      organization: data.organization || null,
      password: data.password,
      password_confirmation: data.passwordConfirmation,
      ref: data.ref,
    });
    setToken(token);
    setUser(user);
  }, []);

  const updateProfile = useCallback<AuthContextType["updateProfile"]>(async (data) => {
    const updated = await api.updateProfile(data);
    setUser(updated);
  }, []);

  const logout = useCallback(async () => {
    // Signing out of a "log in as" session ends it, not the admin's own.
    if (isImpersonating()) return endImpersonation();
    try {
      await api.logout();
    } catch {
      // ignore
    }
    clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, register, updateProfile, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
