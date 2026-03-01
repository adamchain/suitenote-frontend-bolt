import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, del } from './api';
import type { Invoice, Payment, InvoiceStatus, PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const financialKeys = {
  all: ['financial'] as const,
  invoices: () => [...financialKeys.all, 'invoices'] as const,
  invoiceList: (params: InvoiceListParams) => [...financialKeys.invoices(), 'list', params] as const,
  invoice: (id: string) => [...financialKeys.invoices(), id] as const,
  invoicePayments: (id: string) => [...financialKeys.invoice(id), 'payments'] as const,
  payments: () => [...financialKeys.all, 'payments'] as const,
  summary: () => [...financialKeys.all, 'summary'] as const,
  stripeStatus: () => [...financialKeys.all, 'stripe-status'] as const,
};

// Types
export interface InvoiceListParams extends PaginationParams {
  search?: string;
  status?: InvoiceStatus | InvoiceStatus[];
  contactId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface InvoiceListResponse {
  invoices: Invoice[];
  meta: ResponseMeta;
}

export interface CreateInvoiceInput {
  contactId?: string; // Either contactId or recipientEmail is required
  recipientEmail?: string; // For external recipients (non-contacts)
  recipientName?: string; // Optional name for external recipients
  issueDate: string;
  dueDate: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
  }>;
  discountAmount?: number;
  discountDescription?: string;
  paymentTerms?: string;
  notes?: string;
  portalVisible?: boolean;
}

export interface UpdateInvoiceInput extends Partial<CreateInvoiceInput> {
  _id: string;
}

export interface RecordPaymentInput {
  invoiceId: string;
  amount: number;
  method: 'card' | 'bank_transfer' | 'cash' | 'check' | 'other';
  notes?: string;
}

export interface FinancialSummary {
  totalOutstanding: number;
  totalOverdue: number;
  totalPaidThisMonth: number;
  invoiceCount: {
    draft: number;
    sent: number;
    overdue: number;
    paid: number;
  };
}

// Invoice Hooks
export function useInvoices(params: InvoiceListParams = {}) {
  return useQuery({
    queryKey: financialKeys.invoiceList(params),
    queryFn: () => get<InvoiceListResponse>('/invoices', params),
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: financialKeys.invoice(id),
    queryFn: () => get<Invoice>(`/invoices/${id}`),
    enabled: !!id,
  });
}

export function useInvoicePayments(invoiceId: string) {
  return useQuery({
    queryKey: financialKeys.invoicePayments(invoiceId),
    queryFn: () => get<Payment[]>(`/invoices/${invoiceId}/payments`),
    enabled: !!invoiceId,
  });
}

export function useFinancialSummary() {
  return useQuery({
    queryKey: financialKeys.summary(),
    queryFn: () => get<FinancialSummary>('/invoices/summary'),
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateInvoiceInput) => post<Invoice>('/invoices', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financialKeys.invoices() });
      queryClient.invalidateQueries({ queryKey: financialKeys.summary() });
    },
  });
}

export function useUpdateInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateInvoiceInput) => put<Invoice>(`/invoices/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: financialKeys.invoices() });
      queryClient.setQueryData(financialKeys.invoice(data._id), data);
    },
  });
}

export function useSendInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invoiceId: string) => post<Invoice>(`/invoices/${invoiceId}/send`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: financialKeys.invoices() });
      queryClient.invalidateQueries({ queryKey: financialKeys.summary() });
      queryClient.setQueryData(financialKeys.invoice(data._id), data);
    },
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: RecordPaymentInput) => post<Payment>(`/invoices/${data.invoiceId}/payments`, data),
    onSuccess: (_, { invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: financialKeys.invoices() });
      queryClient.invalidateQueries({ queryKey: financialKeys.invoice(invoiceId) });
      queryClient.invalidateQueries({ queryKey: financialKeys.invoicePayments(invoiceId) });
      queryClient.invalidateQueries({ queryKey: financialKeys.summary() });
    },
  });
}

export function useVoidInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ invoiceId, reason }: { invoiceId: string; reason?: string }) =>
      post<Invoice>(`/invoices/${invoiceId}/void`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: financialKeys.invoices() });
      queryClient.invalidateQueries({ queryKey: financialKeys.summary() });
      queryClient.setQueryData(financialKeys.invoice(data._id), data);
    },
  });
}

export function useDeleteInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/invoices/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financialKeys.invoices() });
      queryClient.invalidateQueries({ queryKey: financialKeys.summary() });
    },
  });
}

// Helper for calculating invoice totals
export function calculateInvoiceTotals(lineItems: Array<{ quantity: number; unitPrice: number; taxRate?: number }>) {
  let subtotal = 0;
  let taxTotal = 0;

  for (const item of lineItems) {
    const amount = item.quantity * item.unitPrice;
    subtotal += amount;
    if (item.taxRate) {
      taxTotal += Math.round(amount * (item.taxRate / 100));
    }
  }

  return {
    subtotal,
    taxTotal,
    total: subtotal + taxTotal,
  };
}

// Stripe status check - doesn't require manage_integrations capability
export interface StripeStatus {
  connected: boolean;
  hasSecretKey: boolean;
}

export function useStripeStatus() {
  return useQuery({
    queryKey: financialKeys.stripeStatus(),
    queryFn: () => get<StripeStatus>('/stripe/status'),
  });
}
