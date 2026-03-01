import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, AuthTokens, Capability, Organization } from '@standard/shared';

interface AuthState {
  user: User | null;
  organization: Organization | null;
  tokens: AuthTokens | null;
  capabilities: Capability[];
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setAuth: (user: User, organization: Organization, tokens: AuthTokens, capabilities: Capability[]) => void;
  setTokens: (tokens: AuthTokens) => void;
  setOrganization: (organization: Organization) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  hasCapability: (capability: Capability) => boolean;
  hasAnyCapability: (capabilities: Capability[]) => boolean;
  hasAllCapabilities: (capabilities: Capability[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      organization: null,
      tokens: null,
      capabilities: [],
      isAuthenticated: false,
      isLoading: true,

      setAuth: (user, organization, tokens, capabilities) => {
        // Reset inactivity timer on login to prevent stale timestamp issues
        localStorage.setItem('lastActivityTimestamp', Date.now().toString());
        set({
          user,
          organization,
          tokens,
          capabilities,
          isAuthenticated: true,
          isLoading: false,
        });
      },

      setTokens: (tokens) => {
        set({ tokens });
      },

      setOrganization: (organization) => {
        set({ organization });
      },

      logout: () => {
        // Clear inactivity timer to prevent stale state on next login
        localStorage.removeItem('lastActivityTimestamp');
        set({
          user: null,
          organization: null,
          tokens: null,
          capabilities: [],
          isAuthenticated: false,
          isLoading: false,
        });
      },

      setLoading: (loading) => {
        set({ isLoading: loading });
      },

      hasCapability: (capability) => {
        return get().capabilities.includes(capability);
      },

      hasAnyCapability: (capabilities) => {
        const userCapabilities = get().capabilities;
        return capabilities.some((cap) => userCapabilities.includes(cap));
      },

      hasAllCapabilities: (capabilities) => {
        const userCapabilities = get().capabilities;
        return capabilities.every((cap) => userCapabilities.includes(cap));
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        tokens: state.tokens,
        user: state.user,
        organization: state.organization,
        capabilities: state.capabilities,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
