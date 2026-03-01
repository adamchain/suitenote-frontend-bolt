import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, del } from './api';

// Types
export interface CalculatorField {
  key: string;
  label: string;
  type: 'number' | 'currency' | 'percentage' | 'formula' | 'contact_field';
  formula?: string;
  contactField?: string;
  defaultValue?: number;
  format?: 'currency' | 'percentage' | 'number';
  decimals?: number;
}

export interface CalculatorTemplate {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  category?: string;
  fields: CalculatorField[];
  createdBy: string;
  isShared: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CalculatorPreset {
  id: string;
  name: string;
  description: string;
  category: string;
  fields: CalculatorField[];
}

export interface CreateTemplateInput {
  name: string;
  description?: string;
  category?: string;
  fields: CalculatorField[];
  isShared?: boolean;
}

// Query keys
export const calculatorKeys = {
  all: ['calculator'] as const,
  templates: () => [...calculatorKeys.all, 'templates'] as const,
  template: (id: string) => [...calculatorKeys.all, 'template', id] as const,
  presets: () => [...calculatorKeys.all, 'presets'] as const,
  contactData: (contactId: string) => [...calculatorKeys.all, 'contact', contactId] as const,
};

// Hooks
export function useCalculatorTemplates() {
  return useQuery({
    queryKey: calculatorKeys.templates(),
    queryFn: () => get<CalculatorTemplate[]>('/calculator/templates'),
  });
}

export function useCalculatorTemplate(id: string) {
  return useQuery({
    queryKey: calculatorKeys.template(id),
    queryFn: () => get<CalculatorTemplate>(`/calculator/templates/${id}`),
    enabled: !!id,
  });
}

export function useCalculatorPresets() {
  return useQuery({
    queryKey: calculatorKeys.presets(),
    queryFn: () => get<CalculatorPreset[]>('/calculator/presets'),
  });
}

export function useContactCalculatorData(contactId: string) {
  return useQuery({
    queryKey: calculatorKeys.contactData(contactId),
    queryFn: () => get<Record<string, unknown>>(`/calculator/contact-data/${contactId}`),
    enabled: !!contactId,
  });
}

export function useCreateCalculatorTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTemplateInput) => post<CalculatorTemplate>('/calculator/templates', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: calculatorKeys.templates() });
    },
  });
}

export function useUpdateCalculatorTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: CreateTemplateInput & { id: string }) =>
      put<CalculatorTemplate>(`/calculator/templates/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: calculatorKeys.templates() });
      queryClient.setQueryData(calculatorKeys.template(data._id), data);
    },
  });
}

export function useDeleteCalculatorTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del<void>(`/calculator/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: calculatorKeys.templates() });
    },
  });
}

// Formula evaluation helper
export function evaluateFormula(formula: string, values: Record<string, number>): number {
  try {
    // Create a safe evaluation context with Math functions
    const context = { ...values, Math };
    const keys = Object.keys(context);
    const vals = Object.values(context);

    // Create function that evaluates the formula with the given values
    const fn = new Function(...keys, `return ${formula}`);
    const result = fn(...vals);

    return typeof result === 'number' && !isNaN(result) ? result : 0;
  } catch {
    return 0;
  }
}

// Format value based on type
export function formatCalculatorValue(value: number, format?: string, decimals = 2): string {
  if (isNaN(value) || !isFinite(value)) return '—';

  switch (format) {
    case 'currency':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(value);
    case 'percentage':
      return `${value.toFixed(decimals)}%`;
    default:
      return value.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
  }
}
