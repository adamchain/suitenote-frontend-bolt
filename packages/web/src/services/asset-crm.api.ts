import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch } from './api';
import type { PaginationParams, ResponseMeta, Asset, Contact } from '@standard/shared';

// ============================================================
// QUERY KEYS
// ============================================================

export const assetCrmKeys = {
  all: ['asset-crm'] as const,
  // Deals/Pipeline
  deals: () => [...assetCrmKeys.all, 'deals'] as const,
  dealsList: (params: DealListParams) => [...assetCrmKeys.deals(), 'list', params] as const,
  deal: (id: string) => [...assetCrmKeys.deals(), id] as const,
  dealStages: () => [...assetCrmKeys.deals(), 'stages'] as const,
  // Contracts/Leases
  contracts: () => [...assetCrmKeys.all, 'contracts'] as const,
  contractsList: (params: ContractListParams) => [...assetCrmKeys.contracts(), 'list', params] as const,
  contract: (id: string) => [...assetCrmKeys.contracts(), id] as const,
  contractMaturities: () => [...assetCrmKeys.contracts(), 'maturities'] as const,
  // Financial Operations
  payments: () => [...assetCrmKeys.all, 'payments'] as const,
  paymentsList: (params: PaymentListParams) => [...assetCrmKeys.payments(), 'list', params] as const,
  aging: () => [...assetCrmKeys.payments(), 'aging'] as const,
  // Portfolio Analytics
  analytics: () => [...assetCrmKeys.all, 'analytics'] as const,
  portfolioSummary: () => [...assetCrmKeys.analytics(), 'portfolio-summary'] as const,
  cashFlow: (params?: CashFlowParams) => [...assetCrmKeys.analytics(), 'cash-flow', params] as const,
  concentration: () => [...assetCrmKeys.analytics(), 'concentration'] as const,
  performance: () => [...assetCrmKeys.analytics(), 'performance'] as const,
  // Lifecycle/Automation
  automations: () => [...assetCrmKeys.all, 'automations'] as const,
  automationsList: (params: AutomationListParams) => [...assetCrmKeys.automations(), 'list', params] as const,
  alerts: () => [...assetCrmKeys.all, 'alerts'] as const,
  alertsList: (params?: AlertListParams) => [...assetCrmKeys.alerts(), 'list', params] as const,
  // Funding Sources
  fundingSources: () => [...assetCrmKeys.all, 'funding-sources'] as const,
  fundingSourcesList: () => [...assetCrmKeys.fundingSources(), 'list'] as const,
  fundingSource: (id: string) => [...assetCrmKeys.fundingSources(), id] as const,
  fundingAllocations: (dealId: string) => [...assetCrmKeys.fundingSources(), 'allocations', dealId] as const,
  // Partners
  partners: () => [...assetCrmKeys.all, 'partners'] as const,
  partnersList: (params: PartnerListParams) => [...assetCrmKeys.partners(), 'list', params] as const,
  partner: (id: string) => [...assetCrmKeys.partners(), id] as const,
  // Interactions
  interactions: () => [...assetCrmKeys.all, 'interactions'] as const,
  interactionsList: (params: InteractionListParams) => [...assetCrmKeys.interactions(), 'list', params] as const,
};

// ============================================================
// TYPES - ORIGINATION & PIPELINE
// ============================================================

export type DealStage =
  | 'lead'
  | 'qualified'
  | 'proposal'
  | 'credit_review'
  | 'underwriting'
  | 'documentation'
  | 'funding'
  | 'closed_won'
  | 'closed_lost';

export interface DealStageConfig {
  _id: string;
  stage: DealStage;
  name: string;
  order: number;
  color: string;
  requiresApproval: boolean;
  approvalRoles?: string[];
  isActive: boolean;
}

export interface Deal {
  _id: string;
  organizationId: string;
  dealNumber: string;
  name: string;
  stage: DealStage;
  // Related entities
  contactId?: string;
  contact?: Contact;
  assetId?: string;
  asset?: Asset;
  partnerId?: string;
  // Deal details
  dealType: string;
  equipmentType?: string;
  equipmentDescription?: string;
  // Financials
  requestedAmount: number;
  approvedAmount?: number;
  term?: number; // months
  rate?: number; // percentage
  paymentFrequency?: 'monthly' | 'quarterly' | 'annual';
  estimatedPayment?: number;
  // Credit/Underwriting
  creditScore?: number;
  creditRating?: string;
  riskRating?: 'low' | 'medium' | 'high';
  underwritingNotes?: string;
  // Tracking
  source?: string;
  sourceDetails?: string;
  assignedTo?: string;
  probability?: number;
  expectedCloseDate?: string;
  actualCloseDate?: string;
  lostReason?: string;
  lostAt?: string;
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

export interface DealListParams extends PaginationParams {
  stage?: DealStage;
  dealType?: string;
  assignedTo?: string;
  contactId?: string;
  partnerId?: string;
  search?: string;
  includeClosed?: boolean;
}

export interface DealListResponse {
  deals: Deal[];
  meta: ResponseMeta;
}

export interface CreateDealInput {
  name: string;
  dealType: string;
  contactId?: string;
  assetId?: string;
  partnerId?: string;
  requestedAmount: number;
  term?: number;
  equipmentType?: string;
  equipmentDescription?: string;
  source?: string;
  assignedTo?: string;
  expectedCloseDate?: string;
}

export interface UpdateDealInput {
  name?: string;
  stage?: DealStage;
  requestedAmount?: number;
  approvedAmount?: number;
  term?: number;
  rate?: number;
  paymentFrequency?: 'monthly' | 'quarterly' | 'annual';
  creditScore?: number;
  creditRating?: string;
  riskRating?: 'low' | 'medium' | 'high';
  underwritingNotes?: string;
  assignedTo?: string;
  probability?: number;
  expectedCloseDate?: string;
}

// ============================================================
// TYPES - CONTRACT & LEASE ADMINISTRATION
// ============================================================

export type ContractStatus =
  | 'draft'
  | 'pending_signatures'
  | 'active'
  | 'expired'
  | 'terminated'
  | 'renewed';

export type EndOfLeaseOption = 'return' | 'renew' | 'purchase' | 'upgrade' | 'extend';

export interface Contract {
  _id: string;
  organizationId: string;
  contractNumber: string;
  dealId?: string;
  deal?: Deal;
  contactId: string;
  contact?: Contact;
  assetId?: string;
  asset?: Asset;
  // Contract details
  status: ContractStatus;
  contractType: 'lease' | 'loan' | 'service' | 'rental';
  // Term structure
  startDate: string;
  endDate: string;
  term: number; // months
  // Payment structure
  paymentAmount: number;
  paymentFrequency: 'monthly' | 'quarterly' | 'annual';
  paymentDay?: number; // Day of month
  rate: number; // Annual rate percentage
  residualValue?: number;
  // End of lease
  endOfLeaseOptions: EndOfLeaseOption[];
  selectedEndOption?: EndOfLeaseOption;
  renewalTerms?: string;
  purchasePrice?: number;
  // Tracking
  lastPaymentDate?: string;
  nextPaymentDate?: string;
  paymentsRemaining?: number;
  totalPaid?: number;
  outstandingBalance?: number;
  // Documents
  documentIds?: string[];
  // Amendment history
  amendments?: ContractAmendment[];
  // Timestamps
  signedAt?: string;
  terminatedAt?: string;
  terminationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContractAmendment {
  _id: string;
  amendmentNumber: number;
  effectiveDate: string;
  description: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  documentId?: string;
  createdAt: string;
  createdBy: string;
}

export interface ContractListParams extends PaginationParams {
  status?: ContractStatus;
  contractType?: string;
  contactId?: string;
  assetId?: string;
  search?: string;
  expiringBefore?: string;
  expiringAfter?: string;
}

export interface ContractListResponse {
  contracts: Contract[];
  meta: ResponseMeta;
}

export interface CreateContractInput {
  dealId?: string;
  contactId: string;
  assetId?: string;
  contractType: 'lease' | 'loan' | 'service' | 'rental';
  startDate: string;
  term: number;
  paymentAmount: number;
  paymentFrequency: 'monthly' | 'quarterly' | 'annual';
  rate: number;
  residualValue?: number;
  endOfLeaseOptions?: EndOfLeaseOption[];
}

export interface ContractMaturity {
  contractId: string;
  contractNumber: string;
  contactName: string;
  assetName?: string;
  endDate: string;
  daysUntilExpiry: number;
  outstandingBalance: number;
  endOfLeaseOptions: EndOfLeaseOption[];
  selectedEndOption?: EndOfLeaseOption;
}

// ============================================================
// TYPES - FINANCIAL OPERATIONS
// ============================================================

export type LeasePaymentStatus = 'scheduled' | 'pending' | 'paid' | 'partial' | 'late' | 'written_off';

export interface LeasePayment {
  _id: string;
  organizationId: string;
  contractId: string;
  contract?: Contract;
  // Payment details
  paymentNumber: number;
  dueDate: string;
  amount: number;
  principal?: number;
  interest?: number;
  fees?: number;
  // Status
  status: LeasePaymentStatus;
  paidAmount?: number;
  paidDate?: string;
  daysLate?: number;
  // Tracking
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentListParams extends PaginationParams {
  contractId?: string;
  contactId?: string;
  status?: LeasePaymentStatus;
  dueBefore?: string;
  dueAfter?: string;
}

export interface PaymentListResponse {
  payments: LeasePayment[];
  meta: ResponseMeta;
}

export interface AgingBucket {
  label: string;
  range: string;
  count: number;
  amount: number;
  percentage: number;
}

export interface AgingReport {
  asOfDate: string;
  totalOutstanding: number;
  buckets: AgingBucket[];
  byContact: Array<{
    contactId: string;
    contactName: string;
    current: number;
    days30: number;
    days60: number;
    days90: number;
    days90Plus: number;
    total: number;
  }>;
}

export interface FeeCommission {
  _id: string;
  organizationId: string;
  type: 'origination_fee' | 'documentation_fee' | 'commission' | 'referral_fee' | 'service_fee';
  dealId?: string;
  contractId?: string;
  partnerId?: string;
  recipientId?: string;
  recipientType: 'internal' | 'partner' | 'external';
  description: string;
  amount: number;
  percentage?: number;
  basisAmount?: number;
  status: 'pending' | 'approved' | 'paid' | 'cancelled';
  dueDate?: string;
  paidDate?: string;
  createdAt: string;
}

// ============================================================
// TYPES - PORTFOLIO ANALYTICS
// ============================================================

export interface PortfolioSummary {
  totalAssetsUnderManagement: number;
  totalContractValue: number;
  activeContracts: number;
  totalCustomers: number;
  averageDealSize: number;
  averageRate: number;
  weightedAverageRate: number;
  // Performance
  delinquencyRate: number;
  chargeOffRate: number;
  renewalRate: number;
  conversionRate: number;
  // Yield
  portfolioYield: number;
  netInterestMargin: number;
}

export interface CashFlowParams {
  startDate?: string;
  endDate?: string;
  groupBy?: 'day' | 'week' | 'month' | 'quarter';
}

export interface CashFlowProjection {
  period: string;
  expectedInflows: number;
  actualInflows: number;
  expectedOutflows: number;
  actualOutflows: number;
  netCashFlow: number;
  cumulativeCashFlow: number;
}

export interface ConcentrationAnalysis {
  byGeography: Array<{ name: string; value: number; percentage: number; count: number }>;
  bySector: Array<{ name: string; value: number; percentage: number; count: number }>;
  byAssetType: Array<{ name: string; value: number; percentage: number; count: number }>;
  byCustomer: Array<{ name: string; value: number; percentage: number; count: number }>;
  byVintage: Array<{ name: string; value: number; percentage: number; count: number }>;
}

export interface ResidualExposure {
  totalResidualValue: number;
  expiringNext30Days: number;
  expiringNext90Days: number;
  expiringNext180Days: number;
  expiringNext365Days: number;
  byAssetType: Array<{
    assetType: string;
    residualValue: number;
    bookValue: number;
    expectedRealizedValue: number;
    gainLoss: number;
  }>;
}

export interface PerformanceMetrics {
  // Yield metrics
  grossYield: number;
  netYield: number;
  spreadOverCost: number;
  // Volume metrics
  newOriginations: number;
  renewals: number;
  payoffs: number;
  terminations: number;
  // Quality metrics
  currentDelinquency: number;
  delinquency30: number;
  delinquency60: number;
  delinquency90Plus: number;
  // Efficiency
  averageTimeToFund: number;
  approvalRate: number;
  pullThroughRate: number;
}

// ============================================================
// TYPES - LIFECYCLE AUTOMATION
// ============================================================

export type AutomationType =
  | 'renewal_reminder'
  | 'payment_reminder'
  | 'expiration_alert'
  | 'compliance_check'
  | 'insurance_renewal'
  | 'maintenance_due'
  | 'upgrade_offer'
  | 'cross_sell';

export type AlertPriority = 'low' | 'medium' | 'high' | 'critical';
export type AlertStatus = 'pending' | 'acknowledged' | 'resolved' | 'snoozed' | 'dismissed';

export interface AutomationRule {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  type: AutomationType;
  isActive: boolean;
  // Trigger configuration
  trigger: {
    event: string;
    conditions: Array<{
      field: string;
      operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'days_before' | 'days_after';
      value: unknown;
    }>;
  };
  // Actions
  actions: Array<{
    type: 'create_alert' | 'send_email' | 'create_task' | 'update_field' | 'notify_user';
    config: Record<string, unknown>;
  }>;
  // Tracking
  lastTriggeredAt?: string;
  triggerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Alert {
  _id: string;
  organizationId: string;
  type: AutomationType;
  priority: AlertPriority;
  status: AlertStatus;
  title: string;
  message: string;
  // Related entities
  contractId?: string;
  contract?: Contract;
  assetId?: string;
  asset?: Asset;
  contactId?: string;
  contact?: Contact;
  dealId?: string;
  // Action required
  actionRequired?: string;
  actionDueDate?: string;
  // Resolution
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolution?: string;
  snoozedUntil?: string;
  // Automation
  automationRuleId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationListParams extends PaginationParams {
  type?: AutomationType;
  isActive?: boolean;
}

export interface AlertListParams extends PaginationParams {
  type?: AutomationType;
  priority?: AlertPriority;
  status?: AlertStatus;
  contractId?: string;
  assetId?: string;
  contactId?: string;
}

export interface AlertListResponse {
  alerts: Alert[];
  meta: ResponseMeta;
}

// ============================================================
// TYPES - FUNDING SOURCES
// ============================================================

export type FundingSourceType = 'warehouse' | 'investor' | 'bank_line' | 'internal' | 'subsidy';

export interface FundingSource {
  _id: string;
  organizationId: string;
  name: string;
  type: FundingSourceType;
  // Capacity
  totalCommitment: number;
  availableCapacity: number;
  utilizedAmount: number;
  utilizationRate: number;
  // Terms
  costOfFunds?: number; // percentage
  advanceRate?: number; // percentage
  covenants?: string[];
  maturityDate?: string;
  // Contact
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  // Status
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FundingAllocation {
  _id: string;
  organizationId: string;
  fundingSourceId: string;
  fundingSource?: FundingSource;
  dealId: string;
  deal?: Deal;
  contractId?: string;
  // Allocation
  allocatedAmount: number;
  fundedAmount: number;
  fundedDate?: string;
  // Tracking
  status: 'pending' | 'funded' | 'repaid' | 'written_off';
  repaidAmount?: number;
  repaidDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFundingSourceInput {
  name: string;
  type: FundingSourceType;
  totalCommitment: number;
  costOfFunds?: number;
  advanceRate?: number;
  maturityDate?: string;
  contactName?: string;
  contactEmail?: string;
}

export interface CreateFundingAllocationInput {
  fundingSourceId: string;
  dealId: string;
  contractId?: string;
  allocatedAmount: number;
}

// ============================================================
// TYPES - RELATIONSHIP MANAGEMENT
// ============================================================

export type PartnerType = 'broker' | 'vendor' | 'referral_source' | 'co_lender' | 'service_provider';

export interface Partner {
  _id: string;
  organizationId: string;
  name: string;
  type: PartnerType;
  // Contact info
  primaryContactName?: string;
  primaryContactEmail?: string;
  primaryContactPhone?: string;
  // Business details
  company?: string;
  address?: string;
  website?: string;
  // Agreement
  commissionRate?: number;
  agreementStartDate?: string;
  agreementEndDate?: string;
  // Performance
  totalDeals: number;
  totalVolume: number;
  conversionRate: number;
  // Portal access
  hasPortalAccess: boolean;
  portalUserId?: string;
  // Status
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerListParams extends PaginationParams {
  type?: PartnerType;
  isActive?: boolean;
  search?: string;
}

export interface PartnerListResponse {
  partners: Partner[];
  meta: ResponseMeta;
}

export interface CreatePartnerInput {
  name: string;
  type: PartnerType;
  primaryContactName?: string;
  primaryContactEmail?: string;
  primaryContactPhone?: string;
  company?: string;
  commissionRate?: number;
}

export type InteractionType =
  | 'call'
  | 'email'
  | 'meeting'
  | 'note'
  | 'site_visit'
  | 'document_sent'
  | 'document_received';

export interface Interaction {
  _id: string;
  organizationId: string;
  type: InteractionType;
  subject: string;
  description?: string;
  // Related entities
  contactId?: string;
  contact?: Contact;
  dealId?: string;
  partnerId?: string;
  contractId?: string;
  // Details
  date: string;
  duration?: number; // minutes
  outcome?: string;
  nextSteps?: string;
  // Tracking
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InteractionListParams extends PaginationParams {
  contactId?: string;
  dealId?: string;
  partnerId?: string;
  type?: InteractionType;
}

export interface InteractionListResponse {
  interactions: Interaction[];
  meta: ResponseMeta;
}

export interface CreateInteractionInput {
  type: InteractionType;
  subject: string;
  description?: string;
  contactId?: string;
  dealId?: string;
  partnerId?: string;
  contractId?: string;
  date: string;
  duration?: number;
  outcome?: string;
  nextSteps?: string;
}

// ============================================================
// HOOKS - DEALS / PIPELINE
// ============================================================

export function useDealStages() {
  return useQuery({
    queryKey: assetCrmKeys.dealStages(),
    queryFn: () => get<DealStageConfig[]>('/asset-crm/deal-stages'),
  });
}

export function useDeals(params: DealListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.dealsList(params),
    queryFn: () => get<DealListResponse>('/asset-crm/deals', params),
  });
}

export function useDeal(id: string) {
  return useQuery({
    queryKey: assetCrmKeys.deal(id),
    queryFn: () => get<Deal>(`/asset-crm/deals/${id}`),
    enabled: !!id,
  });
}

export function useCreateDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateDealInput) => post<Deal>('/asset-crm/deals', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.deals() });
    },
  });
}

export function useUpdateDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateDealInput & { id: string }) =>
      patch<Deal>(`/asset-crm/deals/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.deals() });
      queryClient.setQueryData(assetCrmKeys.deal(data._id), data);
    },
  });
}

export function useMoveDealToStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: DealStage }) =>
      patch<Deal>(`/asset-crm/deals/${id}/stage`, { stage }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.deals() });
      queryClient.setQueryData(assetCrmKeys.deal(data._id), data);
    },
  });
}

export function useCloseDealWon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, contractData }: { id: string; contractData?: CreateContractInput }) =>
      post<{ deal: Deal; contract?: Contract }>(`/asset-crm/deals/${id}/close-won`, { contractData }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.deals() });
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.contracts() });
    },
  });
}

export function useCloseDealLost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      post<Deal>(`/asset-crm/deals/${id}/close-lost`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.deals() });
      queryClient.setQueryData(assetCrmKeys.deal(data._id), data);
    },
  });
}

// ============================================================
// HOOKS - CONTRACTS
// ============================================================

export function useContracts(params: ContractListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.contractsList(params),
    queryFn: () => get<ContractListResponse>('/asset-crm/contracts', params),
  });
}

export function useContract(id: string) {
  return useQuery({
    queryKey: assetCrmKeys.contract(id),
    queryFn: () => get<Contract>(`/asset-crm/contracts/${id}`),
    enabled: !!id,
  });
}

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateContractInput) => post<Contract>('/asset-crm/contracts', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.contracts() });
    },
  });
}

export function useContractMaturities() {
  return useQuery({
    queryKey: assetCrmKeys.contractMaturities(),
    queryFn: () => get<ContractMaturity[]>('/asset-crm/contracts/maturities'),
  });
}

export function useSelectEndOfLeaseOption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, option, renewalTerms }: { id: string; option: EndOfLeaseOption; renewalTerms?: string }) =>
      post<Contract>(`/asset-crm/contracts/${id}/end-of-lease`, { option, renewalTerms }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.contracts() });
      queryClient.setQueryData(assetCrmKeys.contract(data._id), data);
    },
  });
}

// ============================================================
// HOOKS - FINANCIAL OPERATIONS
// ============================================================

export function useLeasePayments(params: PaymentListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.paymentsList(params),
    queryFn: () => get<PaymentListResponse>('/asset-crm/payments', params),
  });
}

export function useAgingReport() {
  return useQuery({
    queryKey: assetCrmKeys.aging(),
    queryFn: () => get<AgingReport>('/asset-crm/payments/aging'),
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { paymentId: string; amount: number; paymentMethod: string; referenceNumber?: string }) =>
      post<LeasePayment>(`/asset-crm/payments/${data.paymentId}/record`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.payments() });
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.contracts() });
    },
  });
}

// ============================================================
// HOOKS - PORTFOLIO ANALYTICS
// ============================================================

export function usePortfolioSummary() {
  return useQuery({
    queryKey: assetCrmKeys.portfolioSummary(),
    queryFn: () => get<PortfolioSummary>('/asset-crm/analytics/portfolio-summary'),
  });
}

export function useCashFlowProjection(params?: CashFlowParams) {
  return useQuery({
    queryKey: assetCrmKeys.cashFlow(params),
    queryFn: () => get<CashFlowProjection[]>('/asset-crm/analytics/cash-flow', params),
  });
}

export function useConcentrationAnalysis() {
  return useQuery({
    queryKey: assetCrmKeys.concentration(),
    queryFn: () => get<ConcentrationAnalysis>('/asset-crm/analytics/concentration'),
  });
}

export function usePerformanceMetrics() {
  return useQuery({
    queryKey: assetCrmKeys.performance(),
    queryFn: () => get<PerformanceMetrics>('/asset-crm/analytics/performance'),
  });
}

// ============================================================
// HOOKS - LIFECYCLE AUTOMATION
// ============================================================

export function useAutomationRules(params: AutomationListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.automationsList(params),
    queryFn: () => get<AutomationRule[]>('/asset-crm/automations', params),
  });
}

export function useAlerts(params: AlertListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.alertsList(params),
    queryFn: () => get<AlertListResponse>('/asset-crm/alerts', params),
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<Alert>(`/asset-crm/alerts/${id}/acknowledge`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.alerts() });
    },
  });
}

export function useResolveAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) =>
      post<Alert>(`/asset-crm/alerts/${id}/resolve`, { resolution }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.alerts() });
    },
  });
}

export function useSnoozeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, until }: { id: string; until: string }) =>
      post<Alert>(`/asset-crm/alerts/${id}/snooze`, { until }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.alerts() });
    },
  });
}

// ============================================================
// HOOKS - FUNDING SOURCES
// ============================================================

export function useFundingSources() {
  return useQuery({
    queryKey: assetCrmKeys.fundingSourcesList(),
    queryFn: () => get<FundingSource[]>('/asset-crm/funding-sources'),
  });
}

export function useFundingSource(id: string) {
  return useQuery({
    queryKey: assetCrmKeys.fundingSource(id),
    queryFn: () => get<FundingSource>(`/asset-crm/funding-sources/${id}`),
    enabled: !!id,
  });
}

export function useCreateFundingSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFundingSourceInput) => post<FundingSource>('/asset-crm/funding-sources', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.fundingSources() });
    },
  });
}

export function useFundingAllocations(dealId: string) {
  return useQuery({
    queryKey: assetCrmKeys.fundingAllocations(dealId),
    queryFn: () => get<FundingAllocation[]>(`/asset-crm/deals/${dealId}/funding-allocations`),
    enabled: !!dealId,
  });
}

export function useCreateFundingAllocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFundingAllocationInput) =>
      post<FundingAllocation>('/asset-crm/funding-allocations', data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.fundingSources() });
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.fundingAllocations(variables.dealId) });
    },
  });
}

// ============================================================
// HOOKS - PARTNERS
// ============================================================

export function usePartners(params: PartnerListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.partnersList(params),
    queryFn: () => get<PartnerListResponse>('/asset-crm/partners', params),
  });
}

export function usePartner(id: string) {
  return useQuery({
    queryKey: assetCrmKeys.partner(id),
    queryFn: () => get<Partner>(`/asset-crm/partners/${id}`),
    enabled: !!id,
  });
}

export function useCreatePartner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePartnerInput) => post<Partner>('/asset-crm/partners', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.partners() });
    },
  });
}

// ============================================================
// HOOKS - INTERACTIONS
// ============================================================

export function useInteractions(params: InteractionListParams = {}) {
  return useQuery({
    queryKey: assetCrmKeys.interactionsList(params),
    queryFn: () => get<InteractionListResponse>('/asset-crm/interactions', params),
  });
}

export function useCreateInteraction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateInteractionInput) => post<Interaction>('/asset-crm/interactions', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetCrmKeys.interactions() });
    },
  });
}
