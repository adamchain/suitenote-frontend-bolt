import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type { PaginationParams } from '@standard/shared';

// ============ Types ============

// Payout Types
export type PayoutStatus = 'pending' | 'approved' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type PayoutMethod = 'bank_transfer' | 'check' | 'cash' | 'paypal' | 'venmo' | 'other';

export interface PayoutLineItem {
  description: string;
  type: 'earning' | 'commission' | 'deduction' | 'adjustment';
  amount: number;
  reference?: string;
}

export interface Payout {
  _id: string;
  organizationId: string;
  recipientId: string | { _id: string; attributes: { firstName?: string; lastName?: string; email?: string } };
  recipientType: string;
  periodStart: string;
  periodEnd: string;
  grossEarnings: number;
  commissionAmount: number;
  deductions: number;
  adjustments: number;
  netAmount: number;
  lineItems: PayoutLineItem[];
  payoutMethod: PayoutMethod;
  status: PayoutStatus;
  approvedBy?: string;
  approvedAt?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutListParams extends PaginationParams {
  recipientId?: string;
  status?: PayoutStatus;
  periodStart?: string;
  periodEnd?: string;
}

export interface PayoutListResponse {
  payouts: Payout[];
  total: number;
}

export interface GeneratePayoutInput {
  recipientId: string;
  recipientType?: string;
  periodStart: string;
  periodEnd: string;
  payoutMethod?: PayoutMethod;
  internalNotes?: string;
  recipientNotes?: string;
}

export interface PayoutSummary {
  totalPaid: number;
  pendingAmount: number;
  unpaidTransactions: number;
  lastPayoutDate: string | null;
}

// Service Transaction Types
export type TransactionStatus = 'pending' | 'completed' | 'refunded' | 'voided';

export interface ServiceTransaction {
  _id: string;
  organizationId: string;
  providerId: string | { _id: string; attributes: { firstName?: string; lastName?: string } };
  providerType: string;
  clientId?: string | { _id: string; attributes: { firstName?: string; lastName?: string } };
  clientName?: string;
  serviceDate: string;
  serviceType: string;
  serviceDescription?: string;
  duration?: number;
  amount: number;
  tip: number;
  productsSold: number;
  commissionRate: number;
  commissionType: 'percentage' | 'flat';
  commissionAmount: number;
  providerEarnings: number;
  paymentMethod: 'cash' | 'card' | 'check' | 'other';
  paymentReference?: string;
  includedInPayout: boolean;
  status: TransactionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceTransactionListParams extends PaginationParams {
  providerId?: string;
  clientId?: string;
  serviceType?: string;
  status?: TransactionStatus;
  includedInPayout?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface ServiceTransactionListResponse {
  transactions: ServiceTransaction[];
  total: number;
}

export interface CreateServiceTransactionInput {
  providerId: string;
  providerType?: string;
  clientId?: string;
  clientName?: string;
  serviceDate: string;
  serviceType: string;
  serviceDescription?: string;
  duration?: number;
  amount: number;
  tip?: number;
  productsSold?: number;
  paymentMethod: 'cash' | 'card' | 'check' | 'other';
  paymentReference?: string;
  locationId?: string;
  assetId?: string;
  notes?: string;
}

export interface EarningsSummary {
  totalServices: number;
  totalRevenue: number;
  totalCommission: number;
  totalEarnings: number;
  totalTips: number;
  avgServiceAmount: number;
}

// Commission Rule Types
export type CommissionRuleType = 'percentage' | 'flat_per_service' | 'tiered' | 'flat_rental';

export interface CommissionTier {
  minAmount: number;
  maxAmount?: number;
  percentage: number;
}

export interface CommissionRule {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  ruleType: CommissionRuleType;
  percentage?: number;
  flatAmount?: number;
  tiers?: CommissionTier[];
  rentalAmount?: number;
  rentalFrequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  serviceTypes: string[];
  providerTypes: string[];
  specificProviderIds: string[];
  priority: number;
  isActive: boolean;
  effectiveFrom?: string;
  effectiveTo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCommissionRuleInput {
  name: string;
  description?: string;
  ruleType: CommissionRuleType;
  percentage?: number;
  flatAmount?: number;
  tiers?: CommissionTier[];
  rentalAmount?: number;
  rentalFrequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  serviceTypes?: string[];
  providerTypes?: string[];
  specificProviderIds?: string[];
  priority?: number;
  effectiveFrom?: string;
  effectiveTo?: string;
}

// Inventory Types
export type InventoryCategory = 'retail' | 'professional' | 'supplies' | 'equipment' | 'other';
export type InventoryTransactionType = 'purchase' | 'sale' | 'adjustment' | 'transfer' | 'usage' | 'return' | 'damaged' | 'expired';

export interface InventoryItem {
  _id: string;
  organizationId: string;
  name: string;
  sku?: string;
  barcode?: string;
  description?: string;
  category: InventoryCategory;
  brand?: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice?: number;
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel: number;
  reorderQuantity: number;
  maxQuantity?: number;
  storageLocation?: string;
  supplierId?: string;
  assignedToProviderId?: string;
  isConsumable: boolean;
  isActive: boolean;
  isDiscontinued: boolean;
  lastRestockedAt?: string;
  lastSoldAt?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItemListParams extends PaginationParams {
  category?: InventoryCategory;
  supplierId?: string;
  assignedToProviderId?: string;
  isActive?: boolean;
  isConsumable?: boolean;
  lowStock?: boolean;
  search?: string;
}

export interface InventoryItemListResponse {
  items: InventoryItem[];
  total: number;
}

export interface CreateInventoryItemInput {
  name: string;
  sku?: string;
  barcode?: string;
  description?: string;
  category: InventoryCategory;
  brand?: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice?: number;
  quantityOnHand?: number;
  reorderLevel?: number;
  reorderQuantity?: number;
  maxQuantity?: number;
  storageLocation?: string;
  supplierId?: string;
  assignedToProviderId?: string;
  isConsumable?: boolean;
  imageUrl?: string;
}

export interface StockAdjustmentInput {
  transactionType: InventoryTransactionType;
  quantity: number;
  unitCost?: number;
  unitPrice?: number;
  reference?: string;
  notes?: string;
}

export interface InventoryStats {
  totalItems: number;
  activeItems: number;
  lowStockCount: number;
  discontinuedCount: number;
  byCategory: Record<string, number>;
}

export interface InventoryValue {
  totalCostValue: number;
  totalRetailValue: number;
  itemCount: number;
  byCategory: Array<{ category: string; costValue: number; retailValue: number; count: number }>;
}

// Chair Rental Types
export type RentalStatus = 'active' | 'pending' | 'suspended' | 'terminated';
export type BillingFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface ChairRental {
  _id: string;
  organizationId: string;
  assetId: string | { _id: string; name: string; code?: string };
  assetName?: string;
  tenantId: string | { _id: string; attributes: { firstName?: string; lastName?: string; email?: string; phone?: string } };
  tenantName?: string;
  startDate: string;
  endDate?: string;
  status: RentalStatus;
  rentalRate: number;
  billingFrequency: BillingFrequency;
  depositAmount?: number;
  depositPaid: boolean;
  depositRefunded: boolean;
  autoBillEnabled: boolean;
  nextBillingDate?: string;
  lastBilledDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChairRentalListParams extends PaginationParams {
  assetId?: string;
  tenantId?: string;
  status?: RentalStatus;
}

export interface ChairRentalListResponse {
  rentals: ChairRental[];
  total: number;
}

export interface CreateChairRentalInput {
  assetId: string;
  tenantId: string;
  startDate: string;
  endDate?: string;
  rentalRate: number;
  billingFrequency: BillingFrequency;
  depositAmount?: number;
  depositPaid?: boolean;
  autoBillEnabled?: boolean;
  contractDocumentId?: string;
  notes?: string;
  internalNotes?: string;
}

export interface RentalSummary {
  totalRentals: number;
  activeRentals: number;
  pendingRentals: number;
  monthlyRevenue: number;
  occupancyRate: number;
}

// ============ Query Keys ============

export const salonKeys = {
  all: ['salon'] as const,
  // Payouts
  payouts: () => [...salonKeys.all, 'payouts'] as const,
  payoutList: (params: PayoutListParams) => [...salonKeys.payouts(), 'list', params] as const,
  payout: (id: string) => [...salonKeys.payouts(), id] as const,
  providerPayoutSummary: (providerId: string) => [...salonKeys.payouts(), 'provider', providerId, 'summary'] as const,
  // Service Transactions
  transactions: () => [...salonKeys.all, 'transactions'] as const,
  transactionList: (params: ServiceTransactionListParams) => [...salonKeys.transactions(), 'list', params] as const,
  transaction: (id: string) => [...salonKeys.transactions(), id] as const,
  providerEarnings: (providerId: string, startDate?: string, endDate?: string) =>
    [...salonKeys.transactions(), 'provider', providerId, 'earnings', startDate, endDate] as const,
  serviceTypeBreakdown: (providerId?: string, startDate?: string, endDate?: string) =>
    [...salonKeys.transactions(), 'breakdown', providerId, startDate, endDate] as const,
  // Commission Rules
  commissionRules: () => [...salonKeys.all, 'commissionRules'] as const,
  commissionRule: (id: string) => [...salonKeys.commissionRules(), id] as const,
  // Inventory
  inventory: () => [...salonKeys.all, 'inventory'] as const,
  inventoryList: (params: InventoryItemListParams) => [...salonKeys.inventory(), 'list', params] as const,
  inventoryItem: (id: string) => [...salonKeys.inventory(), id] as const,
  inventoryStats: () => [...salonKeys.inventory(), 'stats'] as const,
  inventoryValue: () => [...salonKeys.inventory(), 'value'] as const,
  lowStock: () => [...salonKeys.inventory(), 'lowStock'] as const,
  // Chair Rentals
  chairRentals: () => [...salonKeys.all, 'chairRentals'] as const,
  chairRentalList: (params: ChairRentalListParams) => [...salonKeys.chairRentals(), 'list', params] as const,
  chairRental: (id: string) => [...salonKeys.chairRentals(), id] as const,
  rentalSummary: () => [...salonKeys.chairRentals(), 'summary'] as const,
  dueForBilling: () => [...salonKeys.chairRentals(), 'dueForBilling'] as const,
};

// ============ Payout Hooks ============

export function usePayouts(params: PayoutListParams = {}) {
  return useQuery({
    queryKey: salonKeys.payoutList(params),
    queryFn: () => get<PayoutListResponse>('/payouts', params),
  });
}

export function usePayout(id: string) {
  return useQuery({
    queryKey: salonKeys.payout(id),
    queryFn: () => get<Payout>(`/payouts/${id}`),
    enabled: !!id,
  });
}

export function useProviderPayoutSummary(providerId: string) {
  return useQuery({
    queryKey: salonKeys.providerPayoutSummary(providerId),
    queryFn: () => get<PayoutSummary>(`/payouts/provider/${providerId}/summary`),
    enabled: !!providerId,
  });
}

export function useGeneratePayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: GeneratePayoutInput) => post<Payout>('/payouts/generate', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.payouts() });
      queryClient.invalidateQueries({ queryKey: salonKeys.transactions() });
    },
  });
}

export function useApprovePayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<Payout>(`/payouts/${id}/approve`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.payouts() });
      queryClient.setQueryData(salonKeys.payout(data._id), data);
    },
  });
}

export function useProcessPayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, paymentDetails }: { id: string; paymentDetails?: Record<string, string> }) =>
      post<Payout>(`/payouts/${id}/process`, { paymentDetails }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.payouts() });
      queryClient.setQueryData(salonKeys.payout(data._id), data);
    },
  });
}

export function useCompletePayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<Payout>(`/payouts/${id}/complete`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.payouts() });
      queryClient.setQueryData(salonKeys.payout(data._id), data);
    },
  });
}

export function useCancelPayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      post<Payout>(`/payouts/${id}/cancel`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.payouts() });
      queryClient.invalidateQueries({ queryKey: salonKeys.transactions() });
    },
  });
}

export function useAddPayoutAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, description, amount }: { id: string; description: string; amount: number }) =>
      post<Payout>(`/payouts/${id}/adjustment`, { description, amount }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.payouts() });
      queryClient.setQueryData(salonKeys.payout(data._id), data);
    },
  });
}

// ============ Service Transaction Hooks ============

export function useServiceTransactions(params: ServiceTransactionListParams = {}) {
  return useQuery({
    queryKey: salonKeys.transactionList(params),
    queryFn: () => get<ServiceTransactionListResponse>('/service-transactions', params),
  });
}

export function useServiceTransaction(id: string) {
  return useQuery({
    queryKey: salonKeys.transaction(id),
    queryFn: () => get<ServiceTransaction>(`/service-transactions/${id}`),
    enabled: !!id,
  });
}

export function useProviderEarnings(providerId: string, startDate?: string, endDate?: string) {
  return useQuery({
    queryKey: salonKeys.providerEarnings(providerId, startDate, endDate),
    queryFn: () => get<EarningsSummary>(`/service-transactions/provider/${providerId}/summary`, { startDate, endDate }),
    enabled: !!providerId,
  });
}

export function useServiceTypeBreakdown(providerId?: string, startDate?: string, endDate?: string) {
  return useQuery({
    queryKey: salonKeys.serviceTypeBreakdown(providerId, startDate, endDate),
    queryFn: () => get<Array<{ serviceType: string; count: number; revenue: number }>>(
      '/service-transactions/reports/service-types',
      { providerId, startDate, endDate }
    ),
  });
}

export function useCreateServiceTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateServiceTransactionInput) => post<ServiceTransaction>('/service-transactions', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.transactions() });
    },
  });
}

export function useUpdateServiceTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<CreateServiceTransactionInput> & { id: string }) =>
      patch<ServiceTransaction>(`/service-transactions/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.transactions() });
      queryClient.setQueryData(salonKeys.transaction(data._id), data);
    },
  });
}

export function useVoidServiceTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      post<ServiceTransaction>(`/service-transactions/${id}/void`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.transactions() });
    },
  });
}

export function useRefundServiceTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      post<ServiceTransaction>(`/service-transactions/${id}/refund`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.transactions() });
    },
  });
}

// ============ Commission Rule Hooks ============

export function useCommissionRules(activeOnly: boolean = false) {
  return useQuery({
    queryKey: salonKeys.commissionRules(),
    queryFn: () => get<CommissionRule[]>('/commission-rules', { activeOnly: activeOnly ? 'true' : undefined }),
  });
}

export function useCommissionRule(id: string) {
  return useQuery({
    queryKey: salonKeys.commissionRule(id),
    queryFn: () => get<CommissionRule>(`/commission-rules/${id}`),
    enabled: !!id,
  });
}

export function useCreateCommissionRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCommissionRuleInput) => post<CommissionRule>('/commission-rules', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.commissionRules() });
    },
  });
}

export function useUpdateCommissionRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<CreateCommissionRuleInput> & { id: string }) =>
      patch<CommissionRule>(`/commission-rules/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.commissionRules() });
      queryClient.setQueryData(salonKeys.commissionRule(data._id), data);
    },
  });
}

export function useDeleteCommissionRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del(`/commission-rules/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.commissionRules() });
    },
  });
}

export function useToggleCommissionRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      post<CommissionRule>(`/commission-rules/${id}/toggle-active`, { isActive }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.commissionRules() });
      queryClient.setQueryData(salonKeys.commissionRule(data._id), data);
    },
  });
}

// ============ Inventory Hooks ============

export function useInventoryItems(params: InventoryItemListParams = {}) {
  return useQuery({
    queryKey: salonKeys.inventoryList(params),
    queryFn: () => get<InventoryItemListResponse>('/inventory', params),
  });
}

export function useInventoryItem(id: string) {
  return useQuery({
    queryKey: salonKeys.inventoryItem(id),
    queryFn: () => get<InventoryItem>(`/inventory/${id}`),
    enabled: !!id,
  });
}

export function useInventoryStats() {
  return useQuery({
    queryKey: salonKeys.inventoryStats(),
    queryFn: () => get<InventoryStats>('/inventory/stats'),
  });
}

export function useInventoryValue() {
  return useQuery({
    queryKey: salonKeys.inventoryValue(),
    queryFn: () => get<InventoryValue>('/inventory/reports/value'),
  });
}

export function useLowStockItems() {
  return useQuery({
    queryKey: salonKeys.lowStock(),
    queryFn: () => get<InventoryItem[]>('/inventory/low-stock'),
  });
}

export function useCreateInventoryItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateInventoryItemInput) => post<InventoryItem>('/inventory', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.inventory() });
    },
  });
}

export function useUpdateInventoryItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<CreateInventoryItemInput> & { id: string }) =>
      patch<InventoryItem>(`/inventory/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.inventory() });
      queryClient.setQueryData(salonKeys.inventoryItem(data._id), data);
    },
  });
}

export function useAdjustStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: StockAdjustmentInput & { id: string }) =>
      post<InventoryItem>(`/inventory/${id}/adjust`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.inventory() });
      queryClient.setQueryData(salonKeys.inventoryItem(data._id), data);
    },
  });
}

// ============ Chair Rental Hooks ============

export function useChairRentals(params: ChairRentalListParams = {}) {
  return useQuery({
    queryKey: salonKeys.chairRentalList(params),
    queryFn: () => get<ChairRentalListResponse>('/chair-rentals', params),
  });
}

export function useChairRental(id: string) {
  return useQuery({
    queryKey: salonKeys.chairRental(id),
    queryFn: () => get<ChairRental>(`/chair-rentals/${id}`),
    enabled: !!id,
  });
}

export function useRentalSummary() {
  return useQuery({
    queryKey: salonKeys.rentalSummary(),
    queryFn: () => get<RentalSummary>('/chair-rentals/summary'),
  });
}

export function useRentalsDueForBilling() {
  return useQuery({
    queryKey: salonKeys.dueForBilling(),
    queryFn: () => get<ChairRental[]>('/chair-rentals/due-for-billing'),
  });
}

export function useCreateChairRental() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateChairRentalInput) => post<ChairRental>('/chair-rentals', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
    },
  });
}

export function useUpdateChairRental() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<CreateChairRentalInput> & { id: string }) =>
      patch<ChairRental>(`/chair-rentals/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
      queryClient.setQueryData(salonKeys.chairRental(data._id), data);
    },
  });
}

export function useActivateRental() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<ChairRental>(`/chair-rentals/${id}/activate`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
      queryClient.setQueryData(salonKeys.chairRental(data._id), data);
    },
  });
}

export function useSuspendRental() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      post<ChairRental>(`/chair-rentals/${id}/suspend`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
      queryClient.setQueryData(salonKeys.chairRental(data._id), data);
    },
  });
}

export function useReinstateRental() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<ChairRental>(`/chair-rentals/${id}/reinstate`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
      queryClient.setQueryData(salonKeys.chairRental(data._id), data);
    },
  });
}

export function useTerminateRental() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      post<ChairRental>(`/chair-rentals/${id}/terminate`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
    },
  });
}

export function useRecordRentalBilling() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<ChairRental>(`/chair-rentals/${id}/bill`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
      queryClient.setQueryData(salonKeys.chairRental(data._id), data);
    },
  });
}

export function useRefundDeposit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<ChairRental>(`/chair-rentals/${id}/refund-deposit`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salonKeys.chairRentals() });
      queryClient.setQueryData(salonKeys.chairRental(data._id), data);
    },
  });
}
