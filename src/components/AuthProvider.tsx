"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  authApi,
  getActiveOrgId,
  setActiveOrgId,
  type SessionMembership,
  type SessionUser,
} from "@/lib/api";

interface AuthState {
  loading: boolean;
  isLiveBackend: boolean;
  user: SessionUser | null;
  memberships: SessionMembership[];
  activeOrgId: string | null;
  activeRole: SessionMembership["role"] | null;
  switchOrg: (orgId: string) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  loading: false,
  isLiveBackend: false,
  user: null,
  memberships: [],
  activeOrgId: null,
  activeRole: null,
  switchOrg: () => {},
  refresh: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [isLiveBackend, setIsLiveBackend] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [memberships, setMemberships] = useState<SessionMembership[]>([]);
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<SessionMembership["role"] | null>(null);

  const refresh = useCallback(async () => {
    const storedOrg = getActiveOrgId();
    // Only probe /me when a live backend URL is configured
    if (!process.env.NEXT_PUBLIC_API_URL) {
      setLoading(false);
      return;
    }

    try {
      const res = await authApi.me(storedOrg);
      setIsLiveBackend(true);
      setUser(res.data.user);
      setMemberships(res.data.memberships);
      setActiveOrgIdState(res.data.active_org_id);
      setActiveOrgId(res.data.active_org_id);
      setActiveRole(res.data.active_role);
    } catch {
      setUser(null);
      setMemberships([]);
      setActiveOrgIdState(null);
      setActiveRole(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const switchOrg = useCallback(
    (orgId: string) => {
      setActiveOrgId(orgId);
      setActiveOrgIdState(orgId);
      const found = memberships.find((m) => m.org_id === orgId);
      if (found) setActiveRole(found.role);
    },
    [memberships]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore if backend unreachable
    }
    setActiveOrgId(null);
    setUser(null);
    setMemberships([]);
    setActiveOrgIdState(null);
    setActiveRole(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        loading,
        isLiveBackend,
        user,
        memberships,
        activeOrgId,
        activeRole,
        switchOrg,
        refresh,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
