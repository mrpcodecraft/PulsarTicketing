import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, setAccessToken, setUnauthorizedHandler } from '../api/client';
import { AuthResponse, OrganizationSummary, UserSummary } from '../types';

interface SignupInput {
  fullName: string;
  email: string;
  password: string;
  organizationName: string;
  organizationSlug?: string;
}

interface LoginInput {
  email: string;
  password: string;
  organizationSlug?: string;
}

interface AuthContextValue {
  user: UserSummary | null;
  organization: OrganizationSummary | null;
  organizations: OrganizationSummary[];
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (input: LoginInput) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
  createOrganization: (input: { name: string; slug?: string }) => Promise<OrganizationSummary>;
  switchOrganization: (organizationId: string) => Promise<void>;
  updateCurrentOrganizationState: (org: OrganizationSummary) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [organization, setOrganization] = useState<OrganizationSummary | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);

  const applySession = useCallback((data: AuthResponse) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
    setOrganization(data.organization);
    setOrganizations(data.organizations);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setOrganization(null);
    setOrganizations([]);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);

    let active = true;
    async function bootstrapSession() {
      try {
        const res = await apiClient.post<AuthResponse>('/auth/refresh');
        if (active) {
          applySession(res.data);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    bootstrapSession();
    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async (input: LoginInput) => {
      const res = await apiClient.post<AuthResponse>('/auth/login', input);
      applySession(res.data);
    },
    [applySession]
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const res = await apiClient.post<AuthResponse>('/auth/signup', input);
      applySession(res.data);
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const createOrganization = useCallback(
    async (input: { name: string; slug?: string }) => {
      const res = await apiClient.post<AuthResponse>('/organizations', input);
      applySession(res.data);
      return res.data.organization;
    },
    [applySession]
  );

  const switchOrganization = useCallback(
    async (organizationId: string) => {
      const res = await apiClient.post<AuthResponse>(`/organizations/${organizationId}/switch`);
      applySession(res.data);
    },
    [applySession]
  );

  const updateCurrentOrganizationState = useCallback((updatedOrg: OrganizationSummary) => {
    setOrganization(updatedOrg);
    setOrganizations((prev) => prev.map((o) => (o.id === updatedOrg.id ? updatedOrg : o)));
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await apiClient.get<{
      user: UserSummary;
      organization: OrganizationSummary;
      organizations: OrganizationSummary[];
    }>('/auth/me');
    setUser(res.data.user);
    setOrganization(res.data.organization);
    setOrganizations(res.data.organizations);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        organizations,
        isAuthenticated: Boolean(user && organization),
        isInitializing,
        login,
        signup,
        logout,
        createOrganization,
        switchOrganization,
        updateCurrentOrganizationState,
        refreshProfile,
      }}
    >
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
