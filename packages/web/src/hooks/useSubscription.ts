import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

export type PlanId = 'launch' | 'business' | 'enterprise';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid' | 'paused' | 'incomplete';

export interface SubscriptionInfo {
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  planId: PlanId;
  status: SubscriptionStatus;
  billingInterval: 'month' | 'year';
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  trialEnd?: string;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: string;
  quantity: number;
  monthlyPrice: number;
}

// Plan limits - these should match the backend
export const PLAN_LIMITS = {
  launch: {
    maxUsers: 2,
    maxContacts: 1000,
    maxStorageGB: 5,
    maxESignaturesPerMonth: 10,
    features: {
      advancedAutomations: false,
      customModules: false,
      apiAccess: false,
      prioritySupport: false,
      unlimitedWorkflows: false,
    },
  },
  business: {
    maxUsers: Infinity,
    maxContacts: Infinity,
    maxStorageGB: Infinity,
    maxESignaturesPerMonth: Infinity,
    features: {
      advancedAutomations: true,
      customModules: true,
      apiAccess: true,
      prioritySupport: true,
      unlimitedWorkflows: true,
    },
  },
  enterprise: {
    maxUsers: Infinity,
    maxContacts: Infinity,
    maxStorageGB: Infinity,
    maxESignaturesPerMonth: Infinity,
    features: {
      advancedAutomations: true,
      customModules: true,
      apiAccess: true,
      prioritySupport: true,
      unlimitedWorkflows: true,
      dedicatedSupport: true,
      customIntegrations: true,
      slaGuarantees: true,
    },
  },
};

interface SubscriptionResponse {
  subscription: SubscriptionInfo | null;
  stripeSubscription: {
    id: string;
    status: string;
    currentPeriodEnd: number;
    cancelAtPeriodEnd: boolean;
    trialEnd: number | null;
  } | null;
}

export function useSubscription() {
  const { data, isLoading, error, refetch } = useQuery<SubscriptionResponse>({
    queryKey: ['subscription'],
    queryFn: async () => {
      const res = await api.get('/stripe/subscription');
      return res.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
  });

  const subscription = data?.subscription;
  const planId = subscription?.planId || 'launch';
  const limits = PLAN_LIMITS[planId];
  const isActive = subscription?.status === 'active' || subscription?.status === 'trialing';
  const isTrial = subscription?.status === 'trialing';
  const isPastDue = subscription?.status === 'past_due';
  const isCanceled = subscription?.status === 'canceled' || subscription?.cancelAtPeriodEnd;

  // Check if a feature is available on the current plan
  const hasFeature = (feature: keyof typeof PLAN_LIMITS.business.features): boolean => {
    return limits.features[feature as keyof typeof limits.features] ?? false;
  };

  // Check if approaching or at a limit
  const checkLimit = (type: 'users' | 'contacts' | 'storage' | 'esignatures', currentCount: number) => {
    const limitMap = {
      users: limits.maxUsers,
      contacts: limits.maxContacts,
      storage: limits.maxStorageGB,
      esignatures: limits.maxESignaturesPerMonth,
    };
    const limit = limitMap[type];

    if (limit === Infinity) {
      return { atLimit: false, nearLimit: false, percentage: 0, limit: 'Unlimited' };
    }

    const percentage = (currentCount / limit) * 100;
    return {
      atLimit: currentCount >= limit,
      nearLimit: percentage >= 80,
      percentage,
      limit,
      remaining: limit - currentCount,
    };
  };

  // Get days remaining in trial
  const getTrialDaysRemaining = (): number | null => {
    if (!isTrial || !subscription?.trialEnd) return null;
    const trialEnd = new Date(subscription.trialEnd);
    const now = new Date();
    const diff = trialEnd.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  // Should show upgrade prompt for a feature
  const shouldShowUpgrade = (feature?: keyof typeof PLAN_LIMITS.business.features): boolean => {
    if (!subscription) return true;
    if (planId === 'enterprise') return false;
    if (feature && hasFeature(feature)) return false;
    return true;
  };

  return {
    subscription,
    planId,
    limits,
    isLoading,
    error,
    refetch,
    // Status helpers
    isActive,
    isTrial,
    isPastDue,
    isCanceled,
    // Feature/limit helpers
    hasFeature,
    checkLimit,
    getTrialDaysRemaining,
    shouldShowUpgrade,
    // Plan comparison
    canUpgradeTo: (targetPlan: PlanId): boolean => {
      const planOrder = { launch: 0, business: 1, enterprise: 2 };
      return planOrder[targetPlan] > planOrder[planId];
    },
  };
}

// Trial status for users without a subscription
interface TrialStatusResponse {
  needsSubscription: boolean;
  trialActive: boolean;
  trialExpired: boolean;
  daysRemaining: number | null;
  trialEndDate?: string;
  dismissed: boolean;
}

export function useTrialStatus() {
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery<TrialStatusResponse>({
    queryKey: ['trial-status'],
    queryFn: async () => {
      const res = await api.get('/stripe/trial-status');
      return res.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
  });

  const dismissMutation = useMutation({
    mutationFn: async () => {
      await api.post('/stripe/trial-status/dismiss');
    },
    onSuccess: () => {
      queryClient.setQueryData<TrialStatusResponse>(['trial-status'], (old) =>
        old ? { ...old, dismissed: true } : old
      );
    },
  });

  return {
    needsSubscription: data?.needsSubscription ?? false,
    trialActive: data?.trialActive ?? true,
    trialExpired: data?.trialExpired ?? false,
    daysRemaining: data?.daysRemaining ?? null,
    trialEndDate: data?.trialEndDate,
    dismissed: data?.dismissed ?? false,
    isLoading,
    error,
    refetch,
    dismissBanner: dismissMutation.mutate,
    isDismissing: dismissMutation.isPending,
  };
}
