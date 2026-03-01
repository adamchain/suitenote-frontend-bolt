import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type {
  AmortizationSchedule,
  AmortizationEvent,
  ComputedPayment,
  CompoundingPeriod,
  DayCountConvention,
  PaymentPeriod,
  SpecialSeries,
  SolveForVariable,
  ResponseMeta,
} from '@standard/shared';

// Query keys
export const amortizationKeys = {
  all: ['amortization'] as const,
  lists: () => [...amortizationKeys.all, 'list'] as const,
  list: (params: ScheduleListParams) => [...amortizationKeys.lists(), params] as const,
  details: () => [...amortizationKeys.all, 'detail'] as const,
  detail: (id: string) => [...amortizationKeys.details(), id] as const,
  forAsset: (assetId: string) => [...amortizationKeys.all, 'asset', assetId] as const,
  forContract: (contractId: string) => [...amortizationKeys.all, 'contract', contractId] as const,
};

// Types
export interface ScheduleListParams {
  assetId?: string;
  contractId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ScheduleListResponse {
  schedules: AmortizationSchedule[];
  meta: ResponseMeta;
}

export interface CreateScheduleInput {
  assetId?: string;
  contractId?: string;
  name: string;
  label?: string;
  compoundingPeriod?: CompoundingPeriod;
  nominalAnnualRate?: number;
  dayCountConvention?: DayCountConvention;
  events?: Omit<AmortizationEvent, 'id'>[];
}

export interface UpdateScheduleInput {
  name?: string;
  label?: string;
  assetId?: string | null;
  contractId?: string | null;
  compoundingPeriod?: CompoundingPeriod;
  nominalAnnualRate?: number;
  dayCountConvention?: DayCountConvention;
  events?: Omit<AmortizationEvent, 'id'>[];
}

export interface CalculatePreviewInput {
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number;
  dayCountConvention: DayCountConvention;
  events: Omit<AmortizationEvent, 'id'>[];
}

export interface CalculatePreviewResponse {
  computedSchedule: ComputedPayment[];
  totalPayments: number;
  totalInterest: number;
  totalPrincipal: number;
  effectiveRate: number;
}

export interface SolveInput {
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number;
  dayCountConvention: DayCountConvention;
  events: Omit<AmortizationEvent, 'id'>[];
  solveFor: SolveForVariable;
}

export interface SolveResponse {
  value: number;
  solveFor: SolveForVariable;
}

export interface EventInput {
  eventType: AmortizationEvent['eventType'];
  date: Date | string;
  amount: number;
  numberOfPayments?: number;
  period?: PaymentPeriod;
  endDate?: Date | string;
  memo?: string;
  newRate?: number;
  specialSeries?: SpecialSeries;
}

// ============ Schedule Hooks ============

export function useAmortizationSchedules(params: ScheduleListParams = {}) {
  return useQuery({
    queryKey: amortizationKeys.list(params),
    queryFn: () => get<ScheduleListResponse>('/amortization/schedules', params as Record<string, string>),
  });
}

export function useAmortizationSchedule(id: string) {
  return useQuery({
    queryKey: amortizationKeys.detail(id),
    queryFn: () => get<AmortizationSchedule>(`/amortization/schedules/${id}`),
    enabled: !!id,
  });
}

export function useCreateSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateScheduleInput) => post<AmortizationSchedule>('/amortization/schedules', data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      if (variables.assetId) {
        queryClient.invalidateQueries({ queryKey: amortizationKeys.forAsset(variables.assetId) });
      }
      if (variables.contractId) {
        queryClient.invalidateQueries({ queryKey: amortizationKeys.forContract(variables.contractId) });
      }
    },
  });
}

export function useUpdateSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & UpdateScheduleInput) =>
      patch<AmortizationSchedule>(`/amortization/schedules/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      queryClient.setQueryData(amortizationKeys.detail(data._id), data);
      if (data.assetId) {
        queryClient.invalidateQueries({ queryKey: amortizationKeys.forAsset(data.assetId) });
      }
      if (data.contractId) {
        queryClient.invalidateQueries({ queryKey: amortizationKeys.forContract(data.contractId) });
      }
    },
  });
}

export function useDeleteSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/amortization/schedules/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
    },
  });
}

// ============ Event Hooks ============

export function useAddEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scheduleId, ...event }: { scheduleId: string } & EventInput) =>
      post<AmortizationSchedule>(`/amortization/schedules/${scheduleId}/events`, event),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      queryClient.setQueryData(amortizationKeys.detail(data._id), data);
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      scheduleId,
      eventId,
      ...updates
    }: {
      scheduleId: string;
      eventId: string;
    } & Partial<EventInput>) =>
      patch<AmortizationSchedule>(`/amortization/schedules/${scheduleId}/events/${eventId}`, updates),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      queryClient.setQueryData(amortizationKeys.detail(data._id), data);
    },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scheduleId, eventId }: { scheduleId: string; eventId: string }) =>
      del<AmortizationSchedule>(`/amortization/schedules/${scheduleId}/events/${eventId}`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      queryClient.setQueryData(amortizationKeys.detail(data._id), data);
    },
  });
}

// ============ Calculation Hooks ============

export function useCalculatePreview() {
  return useMutation({
    mutationFn: (data: CalculatePreviewInput) =>
      post<CalculatePreviewResponse>('/amortization/calculate', data),
  });
}

export function useSolveForUnknown() {
  return useMutation({
    mutationFn: (data: SolveInput) => post<SolveResponse>('/amortization/solve', data),
  });
}

// ============ Related Queries ============

export function useSchedulesForAsset(assetId: string) {
  return useQuery({
    queryKey: amortizationKeys.forAsset(assetId),
    queryFn: () => get<AmortizationSchedule[]>(`/amortization/for-asset/${assetId}`),
    enabled: !!assetId,
  });
}

export function useSchedulesForContract(contractId: string) {
  return useQuery({
    queryKey: amortizationKeys.forContract(contractId),
    queryFn: () => get<AmortizationSchedule[]>(`/amortization/for-contract/${contractId}`),
    enabled: !!contractId,
  });
}

// ============ Linking Hooks ============

export function useLinkToAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scheduleId, assetId }: { scheduleId: string; assetId: string }) =>
      post<AmortizationSchedule>(`/amortization/schedules/${scheduleId}/link-asset`, { assetId }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      queryClient.setQueryData(amortizationKeys.detail(data._id), data);
      if (data.assetId) {
        queryClient.invalidateQueries({ queryKey: amortizationKeys.forAsset(data.assetId) });
      }
    },
  });
}

export function useUnlinkFromAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (scheduleId: string) =>
      post<AmortizationSchedule>(`/amortization/schedules/${scheduleId}/unlink-asset`, {}),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: amortizationKeys.lists() });
      queryClient.setQueryData(amortizationKeys.detail(data._id), data);
    },
  });
}

// ============ Utility Functions ============

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

export function formatPercent(rate: number): string {
  return `${rate.toFixed(3)}%`;
}

export const eventTypeLabels: Record<AmortizationEvent['eventType'], string> = {
  lease: 'Lease',
  loan: 'Loan',
  payment: 'Payment',
  commission: 'Commission',
  balloon: 'Balloon',
  rate_change: 'Rate Change',
  skip: 'Skip Payment',
};

export const periodLabels: Record<PaymentPeriod, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Semi-Annual',
  annual: 'Annual',
};

export const compoundingLabels: Record<CompoundingPeriod, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Semi-Annual',
  annual: 'Annual',
};

export const dayCountLabels: Record<DayCountConvention, string> = {
  '30_360': '30/360',
  'actual_360': 'Actual/360',
  'actual_365': 'Actual/365',
  'actual_actual': 'Actual/Actual',
};

export const solveForLabels: Record<SolveForVariable, string> = {
  payment: 'Payment Amount',
  rate: 'Interest Rate',
  term: 'Number of Payments',
  principal: 'Principal Amount',
  balloon: 'Balloon Payment',
};
