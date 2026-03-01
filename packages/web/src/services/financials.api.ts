import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post } from './api';

// Types
export interface QuickBooksStatus {
  isConfigured: boolean;
  isConnected: boolean;
  companyName?: string;
  lastSyncAt?: string;
  expiresAt?: string;
}

export interface FinancialOverview {
  outstanding: {
    total: number;
  };
  revenue: {
    thisMonth: number;
    lastMonth: number;
    ytd: number;
    momChange: number;
  };
  overdue: {
    count: number;
    total: number;
  };
  invoicesByStatus: Record<string, { count: number; total: number }>;
  recentPayments: Array<{
    id: string;
    invoiceNumber: string;
    amount: number;
    paidAt: string;
    contact: string;
  }>;
  topCustomers: Array<{
    _id: string;
    name: string;
    total: number;
    count: number;
  }>;
  monthlyRevenue: Array<{
    year: number;
    month: number;
    total: number;
    count: number;
  }>;
}

export interface RevenueDataPoint {
  _id: {
    year: number;
    month?: number;
    day?: number;
    week?: number;
    quarter?: number;
  };
  total: number;
  count: number;
}

// Query keys
export const financialsKeys = {
  all: ['financials'] as const,
  quickbooksStatus: () => [...financialsKeys.all, 'quickbooks-status'] as const,
  overview: () => [...financialsKeys.all, 'overview'] as const,
  revenue: (period: string, months: number) => [...financialsKeys.all, 'revenue', period, months] as const,
  profitLoss: (startDate: string, endDate: string) => [...financialsKeys.all, 'profit-loss', startDate, endDate] as const,
  balanceSheet: (asOfDate: string) => [...financialsKeys.all, 'balance-sheet', asOfDate] as const,
  cashFlow: (startDate: string, endDate: string) => [...financialsKeys.all, 'cash-flow', startDate, endDate] as const,
  arAging: () => [...financialsKeys.all, 'ar-aging'] as const,
  apAging: () => [...financialsKeys.all, 'ap-aging'] as const,
};

// Hooks
export function useQuickBooksStatus() {
  return useQuery({
    queryKey: financialsKeys.quickbooksStatus(),
    queryFn: () => get<QuickBooksStatus>('/financials/quickbooks/status'),
  });
}

export function useQuickBooksAuthUrl() {
  return useMutation({
    mutationFn: () => get<{ authUrl: string; state: string }>('/financials/quickbooks/auth-url'),
  });
}

export function useQuickBooksCallback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { code: string; realmId: string }) =>
      post<{ connected: boolean; companyName?: string }>('/financials/quickbooks/callback', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financialsKeys.quickbooksStatus() });
    },
  });
}

export function useQuickBooksDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => post<{ disconnected: boolean }>('/financials/quickbooks/disconnect'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financialsKeys.quickbooksStatus() });
    },
  });
}

export function useFinancialOverview() {
  return useQuery({
    queryKey: financialsKeys.overview(),
    queryFn: () => get<FinancialOverview>('/financials/overview'),
  });
}

export function useRevenue(period = 'month', months = 12) {
  return useQuery({
    queryKey: financialsKeys.revenue(period, months),
    queryFn: () => get<RevenueDataPoint[]>('/financials/revenue', { period, months }),
  });
}

// QuickBooks report hooks (only work when connected)
export function useQBProfitLoss(startDate: string, endDate: string, enabled = true) {
  return useQuery({
    queryKey: financialsKeys.profitLoss(startDate, endDate),
    queryFn: () => get<any>('/financials/quickbooks/profit-loss', { startDate, endDate }),
    enabled,
  });
}

export function useQBBalanceSheet(asOfDate: string, enabled = true) {
  return useQuery({
    queryKey: financialsKeys.balanceSheet(asOfDate),
    queryFn: () => get<any>('/financials/quickbooks/balance-sheet', { asOfDate }),
    enabled,
  });
}

export function useQBCashFlow(startDate: string, endDate: string, enabled = true) {
  return useQuery({
    queryKey: financialsKeys.cashFlow(startDate, endDate),
    queryFn: () => get<any>('/financials/quickbooks/cash-flow', { startDate, endDate }),
    enabled,
  });
}

export function useQBARAging(enabled = true) {
  return useQuery({
    queryKey: financialsKeys.arAging(),
    queryFn: () => get<any>('/financials/quickbooks/ar-aging'),
    enabled,
  });
}

export function useQBAPAging(enabled = true) {
  return useQuery({
    queryKey: financialsKeys.apAging(),
    queryFn: () => get<any>('/financials/quickbooks/ap-aging'),
    enabled,
  });
}

// Formatting helpers
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCurrencyFull(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatPercentage(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function getMonthName(month: number): string {
  return new Date(2000, month - 1).toLocaleString('en-US', { month: 'short' });
}
