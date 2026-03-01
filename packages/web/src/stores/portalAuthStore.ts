import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthTokens, Capability } from '@standard/shared';

export interface PortalUser {
  _id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  contactId: string;
  organizationId: string;
  status: 'active' | 'inactive' | 'pending';
}

export interface PortalFeatures {
  documents: boolean;
  schedule: boolean;
  messages: boolean;
  invoices: boolean;
  assets: boolean;
  forms: boolean;
}

export interface PortalProfile {
  user: PortalUser;
  contact: {
    _id: string;
    contactType?: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      company?: string;
      address?: {
        street?: string;
        city?: string;
        state?: string;
        postalCode?: string;
        country?: string;
      };
    };
  };
  organization: {
    _id: string;
    name: string;
    branding?: {
      primaryColor?: string;
      logoUrl?: string;
    };
  };
}

interface PortalAuthState {
  user: PortalUser | null;
  profile: PortalProfile | null;
  tokens: AuthTokens | null;
  capabilities: Capability[];
  features: PortalFeatures;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setAuth: (profile: PortalProfile, tokens: AuthTokens, capabilities: Capability[], features?: PortalFeatures) => void;
  setTokens: (tokens: AuthTokens) => void;
  setProfile: (profile: PortalProfile) => void;
  setFeatures: (features: PortalFeatures) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  hasCapability: (capability: Capability) => boolean;
  hasFeature: (feature: keyof PortalFeatures) => boolean;
}

const defaultFeatures: PortalFeatures = {
  documents: true,
  schedule: true,
  messages: true,
  invoices: true,
  assets: false,
  forms: false,
};

export const usePortalAuthStore = create<PortalAuthState>()(
  persist(
    (set, get) => ({
      user: null,
      profile: null,
      tokens: null,
      capabilities: [],
      features: defaultFeatures,
      isAuthenticated: false,
      isLoading: true,

      setAuth: (profile, tokens, capabilities, features) => {
        set({
          user: profile.user,
          profile,
          tokens,
          capabilities,
          features: features || defaultFeatures,
          isAuthenticated: true,
          isLoading: false,
        });
      },

      setTokens: (tokens) => {
        set({ tokens });
      },

      setProfile: (profile) => {
        set({ profile, user: profile.user });
      },

      setFeatures: (features) => {
        set({ features });
      },

      logout: () => {
        set({
          user: null,
          profile: null,
          tokens: null,
          capabilities: [],
          features: defaultFeatures,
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

      hasFeature: (feature) => {
        return get().features[feature] ?? false;
      },
    }),
    {
      name: 'portal-auth-storage',
      partialize: (state) => ({
        tokens: state.tokens,
        user: state.user,
        profile: state.profile,
        capabilities: state.capabilities,
        features: state.features,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
