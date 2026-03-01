import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Create axios instance without auth interceptors for public onboarding
const onboardingApi = axios.create({
  baseURL: `${API_BASE_URL}/onboarding`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types
export interface Industry {
  value: string;
  label: string;
  description: string;
}

export interface IndustryPreset {
  contactTypes: Array<{ value: string; label: string }>;
  lifecycleStatuses: Array<{ value: string; label: string }>;
  pipelineStages: Array<{ name: string; description: string }>;
  eventTypes: Array<{ name: string; duration: number; color: string }>;
  documentTypes: Array<{ name: string; label: string }>;
  workflowTemplates: Array<{ name: string; description: string; trigger: string }>;
  assetTypes: Array<{ name: string; attributes: string[] }>;
}

export interface PricingPlan {
  name: string;
  basePrice: number;
  includedUsers: number;
  pricePerAdditionalUser: number;
  features: string[];
}

export interface BusinessConfiguration {
  industry?: string;
  businessName?: string;
  legalName?: string;
  timezone?: string;
  estimatedUsers?: number;
  estimatedContacts?: number;
  modules?: {
    crm?: { enabled: boolean; priority: string };
    sales?: { enabled: boolean; priority: string };
    workflows?: { enabled: boolean; priority: string };
    tasks?: { enabled: boolean; priority: string };
    scheduling?: { enabled: boolean; priority: string };
    documents?: { enabled: boolean; priority: string };
    communication?: { enabled: boolean; priority: string };
    financial?: { enabled: boolean; priority: string };
    assets?: { enabled: boolean; priority: string };
    portal?: { enabled: boolean; priority: string };
  };
  contactTypes?: Array<{ value: string; label: string }>;
  lifecycleStatuses?: Array<{ value: string; label: string }>;
  pipelineStages?: Array<{ name: string; description: string }>;
  teamRoles?: Array<{ name: string; permissions: string }>;
  branding?: {
    primaryColor?: string;
    secondaryColor?: string;
    logoUrl?: string;
  };
}

export interface OnboardingSession {
  sessionId: string;
  email?: string;
  phone?: string;
  currentStep: number;
  completedSteps: number[];
  configuration: BusinessConfiguration;
  selectedPlan: string;
  monthlyPrice: number;
  status: string;
  expiresAt: string;
  agreementAcceptedAt?: string;
  agreementVersion?: string;
}

export interface ProvisioningResult {
  success: boolean;
  organization: {
    id: string;
    displayName: string;
  };
  adminUser: {
    id: string;
    email: string;
  };
  temporaryPassword: string;
  message: string;
}

// API Functions
export async function createSession(params?: {
  email?: string;
  referralSource?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}): Promise<{ sessionId: string; currentStep: number; expiresAt: string }> {
  const response = await onboardingApi.post('/sessions', params || {});
  return response.data;
}

export async function getSession(sessionId: string): Promise<OnboardingSession> {
  const response = await onboardingApi.get(`/sessions/${sessionId}`);
  return response.data;
}

export async function updateSession(
  sessionId: string,
  updates: {
    email?: string;
    phone?: string;
    currentStep?: number;
    configuration?: Partial<BusinessConfiguration>;
    selectedPlan?: string;
  }
): Promise<OnboardingSession> {
  const response = await onboardingApi.patch(`/sessions/${sessionId}`, updates);
  return response.data;
}

export async function getIndustries(): Promise<Industry[]> {
  const response = await onboardingApi.get('/industries');
  return response.data;
}

export async function getIndustryPreset(industry: string): Promise<IndustryPreset> {
  const response = await onboardingApi.get(`/industries/${industry}/preset`);
  return response.data;
}

export async function getPricingPlans(): Promise<Record<string, PricingPlan>> {
  const response = await onboardingApi.get('/pricing');
  return response.data;
}

export async function calculatePrice(
  planId: string,
  userCount: number,
  billingInterval: 'month' | 'year' = 'month'
): Promise<{ planId: string; userCount: number; billingInterval: string; monthlyPrice: number; totalPrice: number }> {
  const response = await onboardingApi.post('/pricing/calculate', { planId, userCount, billingInterval });
  return response.data;
}

export async function acceptAgreement(
  sessionId: string
): Promise<{ sessionId: string; status: string; agreementAcceptedAt: string; agreementVersion: string }> {
  const response = await onboardingApi.post(`/sessions/${sessionId}/agreement`);
  return response.data;
}

export async function createCheckoutSession(
  sessionId: string,
  billingInterval: 'month' | 'year' = 'month'
): Promise<{ checkoutUrl: string; checkoutSessionId: string }> {
  const response = await onboardingApi.post(`/sessions/${sessionId}/checkout`, { billingInterval });
  return response.data;
}

export async function processPayment(
  sessionId: string,
  paymentDetails?: { stripePaymentMethodId?: string; checkoutSessionId?: string }
): Promise<{ sessionId: string; status: string; stripeCustomerId: string; stripeSubscriptionId: string }> {
  const response = await onboardingApi.post(`/sessions/${sessionId}/payment`, paymentDetails || {});
  return response.data;
}

export async function provisionOrganization(sessionId: string, userPassword?: string): Promise<ProvisioningResult> {
  const response = await onboardingApi.post(`/sessions/${sessionId}/provision`, { userPassword });
  return response.data;
}
