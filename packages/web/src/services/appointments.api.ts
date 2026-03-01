import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';

// ============ Types ============

export interface ServiceCategory {
  _id: string;
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  color?: string;
  sortOrder: number;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface Service {
  _id: string;
  id: string;
  organizationId: string;
  categoryId?: string;
  name: string;
  description?: string;
  priceType: 'fixed' | 'starting_at' | 'varies' | 'free';
  price: number;
  duration: number;
  bufferBefore: number;
  bufferAfter: number;
  requiresDeposit: boolean;
  depositAmount?: number;
  maxClientsPerSlot: number;
  allowOnlineBooking: boolean;
  status: 'active' | 'inactive';
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderShift {
  start: string;
  end: string;
}

export interface ProviderDaySchedule {
  enabled: boolean;
  shifts: ProviderShift[];
}

export interface ServiceProvider {
  _id: string;
  id: string;
  organizationId: string;
  userId: string;
  displayName: string;
  title?: string;
  bio?: string;
  profileImageUrl?: string;
  specialties: string[];
  credentials: string[];
  locationIds: string[];
  defaultSchedule: Record<string, ProviderDaySchedule>;
  timezone?: string;
  bookingBuffer: number;
  maxDailyAppointments?: number;
  serviceIds: string[];
  status: 'active' | 'inactive' | 'on_leave';
  acceptsNewClients: boolean;
  allowOnlineBooking: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentService {
  serviceId: string;
  serviceName: string;
  price: number;
  duration: number;
}

export interface Appointment {
  _id: string;
  id: string;
  organizationId: string;
  appointmentNumber: string;
  contactId: string | {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
    };
  };
  primaryProviderId?: string | ServiceProvider;
  locationId?: string;
  services: AppointmentService[];
  scheduledStart: string;
  scheduledEnd: string;
  status: 'requested' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  source: 'online' | 'phone' | 'walk_in' | 'internal';
  notes?: string;
  cancellationReason?: string;
  totalPrice: number;
  depositPaid: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookingSettings {
  _id: string;
  organizationId: string;
  allowOnlineBooking: boolean;
  requireApproval: boolean;
  allowCancellation: boolean;
  cancellationPolicyHours: number;
  minAdvanceBooking: number;
  maxAdvanceBooking: number;
  bookingTimeSlotInterval: number;
  defaultBufferBetweenAppointments: number;
  reminderTimes: number[];
  reminderChannels: ('email' | 'sms')[];
  sendConfirmationEmail: boolean;
  sendFollowupEmail: boolean;
  followupDelayHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface AvailableSlot {
  date: string;
  time: string;
  endTime: string;
  providerId: string;
  providerName: string;
  available: boolean;
}

export interface DayAvailability {
  date: string;
  slots: AvailableSlot[];
}

// ============ Query Keys ============

export const appointmentKeys = {
  all: ['appointments'] as const,
  lists: () => [...appointmentKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...appointmentKeys.lists(), params] as const,
  details: () => [...appointmentKeys.all, 'detail'] as const,
  detail: (id: string) => [...appointmentKeys.details(), id] as const,
};

export const serviceKeys = {
  all: ['services'] as const,
  lists: () => [...serviceKeys.all, 'list'] as const,
  list: (params?: Record<string, unknown>) => [...serviceKeys.lists(), params] as const,
  details: () => [...serviceKeys.all, 'detail'] as const,
  detail: (id: string) => [...serviceKeys.details(), id] as const,
  categories: () => [...serviceKeys.all, 'categories'] as const,
};

export const providerKeys = {
  all: ['service-providers'] as const,
  lists: () => [...providerKeys.all, 'list'] as const,
  list: (params?: Record<string, unknown>) => [...providerKeys.lists(), params] as const,
  details: () => [...providerKeys.all, 'detail'] as const,
  detail: (id: string) => [...providerKeys.details(), id] as const,
};

export const bookingSettingsKeys = {
  all: ['booking-settings'] as const,
};

export const availabilityKeys = {
  all: ['availability'] as const,
  slots: (params: Record<string, unknown>) => [...availabilityKeys.all, 'slots', params] as const,
};

// ============ Appointments ============

export interface AppointmentListParams {
  page?: number;
  limit?: number;
  status?: string;
  providerId?: string;
  contactId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export function useAppointments(params: AppointmentListParams = {}) {
  return useQuery({
    queryKey: appointmentKeys.list(params as Record<string, unknown>),
    queryFn: () => get<{
      appointments: Appointment[];
      total: number;
      page: number;
      totalPages: number;
    }>('/appointments', params),
  });
}

export function useAppointment(id: string) {
  return useQuery({
    queryKey: appointmentKeys.detail(id),
    queryFn: async () => {
      const data = await get<{ appointment: Appointment }>(`/appointments/${id}`);
      return data.appointment;
    },
    enabled: !!id,
  });
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (appointmentData: Partial<Appointment>) => {
      const data = await post<{ appointment: Appointment }>('/appointments', appointmentData);
      return data.appointment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<Appointment>) => {
      const data = await patch<{ appointment: Appointment }>(`/appointments/${id}`, updates);
      return data.appointment;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useConfirmAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const data = await post<{ appointment: Appointment }>(`/appointments/${id}/confirm`);
      return data.appointment;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const data = await post<{ appointment: Appointment }>(`/appointments/${id}/cancel`, { reason });
      return data.appointment;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useCompleteAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const data = await post<{ appointment: Appointment }>(`/appointments/${id}/complete`);
      return data.appointment;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useCheckInAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const data = await post<{ appointment: Appointment }>(`/appointments/${id}/check-in`);
      return data.appointment;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useStartAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const data = await post<{ appointment: Appointment }>(`/appointments/${id}/start`);
      return data.appointment;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useMarkNoShow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const data = await post<{ appointment: Appointment }>(`/appointments/${id}/no-show`);
      return data.appointment;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

// ============ Services ============

export function useServices(params: { categoryId?: string; status?: string } = {}) {
  return useQuery({
    queryKey: serviceKeys.list(params),
    queryFn: async () => {
      const data = await get<{ services: Service[] }>('/services', params);
      return data.services;
    },
  });
}

export function useService(id: string) {
  return useQuery({
    queryKey: serviceKeys.detail(id),
    queryFn: async () => {
      const data = await get<{ service: Service }>(`/services/${id}`);
      return data.service;
    },
    enabled: !!id,
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (serviceData: Partial<Service>) => {
      const data = await post<{ service: Service }>('/services', serviceData);
      return data.service;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all });
    },
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<Service>) => {
      const data = await patch<{ service: Service }>(`/services/${id}`, updates);
      return data.service;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: serviceKeys.lists() });
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await del(`/services/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all });
    },
  });
}

// ============ Service Categories ============

export function useServiceCategories() {
  return useQuery({
    queryKey: serviceKeys.categories(),
    queryFn: async () => {
      const data = await get<{ categories: ServiceCategory[] }>('/services/categories');
      return data.categories;
    },
  });
}

export function useCreateServiceCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (categoryData: Partial<ServiceCategory>) => {
      const data = await post<{ category: ServiceCategory }>('/services/categories', categoryData);
      return data.category;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.categories() });
    },
  });
}

export function useUpdateServiceCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<ServiceCategory>) => {
      const data = await patch<{ category: ServiceCategory }>(`/services/categories/${id}`, updates);
      return data.category;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.categories() });
    },
  });
}

export function useDeleteServiceCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await del(`/services/categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.categories() });
    },
  });
}

// ============ Service Providers ============

export function useServiceProviders(params: { status?: string; serviceId?: string } = {}) {
  return useQuery({
    queryKey: providerKeys.list(params),
    queryFn: async () => {
      const data = await get<{ providers: ServiceProvider[] }>('/service-providers', params);
      return data.providers;
    },
  });
}

export function useServiceProvider(id: string) {
  return useQuery({
    queryKey: providerKeys.detail(id),
    queryFn: async () => {
      const data = await get<{ provider: ServiceProvider }>(`/service-providers/${id}`);
      return data.provider;
    },
    enabled: !!id,
  });
}

export function useCreateServiceProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (providerData: Partial<ServiceProvider>) => {
      const data = await post<{ provider: ServiceProvider }>('/service-providers', providerData);
      return data.provider;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: providerKeys.all });
    },
  });
}

export function useUpdateServiceProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<ServiceProvider>) => {
      const data = await patch<{ provider: ServiceProvider }>(`/service-providers/${id}`, updates);
      return data.provider;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: providerKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: providerKeys.lists() });
    },
  });
}

export function useDeleteServiceProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await del(`/service-providers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: providerKeys.all });
    },
  });
}

export function useUpdateProviderSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, schedule }: { id: string; schedule: Record<string, ProviderDaySchedule> }) => {
      const data = await put<{ provider: ServiceProvider }>(`/service-providers/${id}/schedule`, { schedule });
      return data.provider;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: providerKeys.detail(variables.id) });
    },
  });
}

export function useAddProviderTimeOff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...timeOffData
    }: {
      id: string;
      title: string;
      startDate: string;
      endDate: string;
      isAllDay?: boolean;
      reason?: string;
    }) => {
      return post(`/service-providers/${id}/time-off`, timeOffData);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: providerKeys.detail(variables.id) });
    },
  });
}

// ============ Booking Settings ============

export function useBookingSettings() {
  return useQuery({
    queryKey: bookingSettingsKeys.all,
    queryFn: async () => {
      const data = await get<{ settings: BookingSettings }>('/booking-settings');
      return data.settings;
    },
  });
}

export function useUpdateBookingSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: Partial<BookingSettings>) => {
      const data = await patch<{ settings: BookingSettings }>('/booking-settings', settings);
      return data.settings;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bookingSettingsKeys.all });
    },
  });
}

// ============ Availability ============

export interface AvailabilityParams {
  serviceIds: string[];
  providerId?: string;
  locationId?: string;
  startDate: string;
  endDate: string;
}

export function useAvailability(params: AvailabilityParams) {
  return useQuery({
    queryKey: availabilityKeys.slots(params as unknown as Record<string, unknown>),
    queryFn: async () => {
      const data = await get<{ availability: DayAvailability[] }>('/appointments/availability', params);
      return data.availability;
    },
    enabled: params.serviceIds.length > 0,
  });
}
