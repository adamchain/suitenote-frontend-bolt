import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';
import api from './api';
import { useAuthStore } from '../stores/authStore';
import type {
  Organization,
  User,
  Role,
  Capability,
  IntegrationConfig,
  ContactLifecycleConfig,
  PipelineStage,
  EventTypeConfig,
  DocumentTypeConfig,
  BrandingConfig,
  PaginationParams,
  ResponseMeta,
  ModuleConfig,
  CustomModule,
  LabelConfig,
  CoreModuleId,
  CustomFieldDefinition,
  CustomTabDefinition,
  CustomRelationshipConfig,
  Team,
  TeamInvitation,
  TeamSettings,
} from '@standard/shared';

// Query keys
export const settingsKeys = {
  all: ['settings'] as const,
  organization: () => [...settingsKeys.all, 'organization'] as const,
  branding: () => [...settingsKeys.all, 'branding'] as const,
  users: () => [...settingsKeys.all, 'users'] as const,
  userList: (params: UserListParams) => [...settingsKeys.users(), 'list', params] as const,
  user: (id: string) => [...settingsKeys.users(), id] as const,
  roles: () => [...settingsKeys.all, 'roles'] as const,
  role: (id: string) => [...settingsKeys.roles(), id] as const,
  teams: () => [...settingsKeys.all, 'teams'] as const,
  teamList: (params: TeamListParams) => [...settingsKeys.teams(), 'list', params] as const,
  team: (id: string) => [...settingsKeys.teams(), id] as const,
  invitations: () => [...settingsKeys.all, 'invitations'] as const,
  invitationList: (params: InvitationListParams) => [...settingsKeys.invitations(), 'list', params] as const,
  integrations: () => [...settingsKeys.all, 'integrations'] as const,
  integration: (provider: string) => [...settingsKeys.integrations(), provider] as const,
  lifecycleConfigs: () => [...settingsKeys.all, 'lifecycle-configs'] as const,
  pipelineStages: () => [...settingsKeys.all, 'pipeline-stages'] as const,
  eventTypes: () => [...settingsKeys.all, 'event-types'] as const,
  documentTypes: () => [...settingsKeys.all, 'document-types'] as const,
  // Module configuration keys
  moduleConfigs: () => [...settingsKeys.all, 'module-configs'] as const,
  moduleConfig: (moduleId: string) => [...settingsKeys.moduleConfigs(), moduleId] as const,
  customModules: () => [...settingsKeys.all, 'custom-modules'] as const,
  customModule: (id: string) => [...settingsKeys.customModules(), id] as const,
  labelConfig: () => [...settingsKeys.all, 'label-config'] as const,
  enabledModules: () => [...settingsKeys.all, 'enabled-modules'] as const,
};

// Types
export interface UserListParams extends PaginationParams {
  search?: string;
  status?: string;
  roleId?: string;
}

export interface UserListResponse {
  users: User[];
  meta: ResponseMeta;
}

export interface CreateUserInput {
  email: string;
  phone: string;
  password?: string;
  firstName: string;
  lastName: string;
  roleId: string;
  locationIds?: string[];
}

export interface UpdateUserInput extends Partial<CreateUserInput> {
  _id: string;
}

export interface CreateRoleInput {
  name: string;
  description?: string;
  capabilities: Capability[];
  isPortalRole?: boolean;
}

export interface UpdateRoleInput extends Partial<CreateRoleInput> {
  _id: string;
}

export interface UpdateOrganizationInput {
  displayName?: string;
  settings?: {
    timezone?: string;
    currency?: string;
    dateFormat?: string;
    fiscalYearStart?: number;
    emailSignature?: string;
    preferredPaymentGateway?: 'stripe' | 'authorize_net';
  };
}

export interface UpdateBrandingInput {
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  emailSenderName?: string;
  emailReplyTo?: string;
}

// Organization Hooks - uses /organizations/current
export function useOrganization() {
  return useQuery({
    queryKey: settingsKeys.organization(),
    queryFn: () => get<Organization>('/organizations/current'),
  });
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateOrganizationInput) => patch<Organization>('/organizations/current', data),
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.organization(), data);
      // Also invalidate to refetch in case of stale data
      queryClient.invalidateQueries({ queryKey: settingsKeys.organization() });
      // Also invalidate user-organizations to update org switcher dropdown
      queryClient.invalidateQueries({ queryKey: ['user-organizations'] });
      // Update the auth store organization
      useAuthStore.getState().setOrganization(data);
    },
  });
}

export function useDeleteOrganization() {
  return useMutation({
    mutationFn: () => del<{ message: string }>('/organizations/current'),
    onSuccess: () => {
      // Clear auth and redirect - will be handled by the component
      useAuthStore.getState().logout();
    },
  });
}

// Get all organizations the current user has accounts in
export interface UserOrganization {
  organizationId: string;
  organizationName: string;
  roleName: string;
  isCurrent: boolean;
  logoUrl?: string;
}

export function useUserOrganizations() {
  return useQuery({
    queryKey: ['user-organizations'],
    queryFn: () => get<{ organizations: UserOrganization[] }>('/auth/organizations').then(r => r.organizations),
  });
}

// Switch to a different organization
export function useSwitchOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (organizationId: string) =>
      post<{
        user: any;
        organization: Organization;
        tokens: any;
        capabilities: any[];
      }>('/auth/switch-organization', { organizationId }),
    onSuccess: () => {
      // Clear all cached data when switching organizations
      queryClient.clear();
    },
  });
}

// Branding Hooks
export function useBranding() {
  return useQuery({
    queryKey: settingsKeys.branding(),
    queryFn: () => get<BrandingConfig>('/organizations/current/branding'),
    retry: false, // Don't retry if branding config doesn't exist
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
}

export function useUpdateBranding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateBrandingInput) => patch<BrandingConfig>('/organizations/current/branding', data),
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.branding(), data);
      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: settingsKeys.branding() });
    },
  });
}

// Upload logo
export function useUploadLogo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('logo', file);
      const response = await api.post<{ success: boolean; data: BrandingConfig }>(
        '/organizations/current/branding/logo',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      // The API returns { success: true, data: BrandingConfig }
      if (!response.data.success) {
        throw new Error('Upload failed');
      }
      return response.data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.branding(), data);
      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: settingsKeys.branding() });
    },
  });
}

// Delete logo
export function useDeleteLogo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => del<BrandingConfig>('/organizations/current/branding/logo'),
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.branding(), data);
      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: settingsKeys.branding() });
    },
  });
}

// User Hooks - uses /users
export function useUsers(params: UserListParams = {}) {
  const hasCapability = useAuthStore((state) => state.hasCapability);
  const canManageUsers = hasCapability('manage_users');

  return useQuery({
    queryKey: settingsKeys.userList(params),
    queryFn: () => get<UserListResponse>('/users', params),
    enabled: canManageUsers,
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: settingsKeys.user(id),
    queryFn: () => get<User>(`/users/${id}`),
    enabled: !!id,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateUserInput) => {
      // Normalize phone number to 10 digits only (no +1 prefix)
      // This matches the format expected by auth.service.ts for phone lookup
      const digitsOnly = data.phone.replace(/\D/g, '');
      const normalizedPhone = digitsOnly.startsWith('1') && digitsOnly.length === 11
        ? digitsOnly.slice(1)
        : digitsOnly;
      const userData = {
        ...data,
        phone: normalizedPhone,
      };
      return post<User>('/users', userData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.users() });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateUserInput) => patch<User>(`/users/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.users() });
      queryClient.setQueryData(settingsKeys.user(data._id), data);
    },
  });
}

export function useDeactivateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => patch<User>(`/users/${id}`, { status: 'inactive' }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.users() });
      queryClient.setQueryData(settingsKeys.user(data._id), data);
    },
  });
}

export function useReactivateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => patch<User>(`/users/${id}`, { status: 'active' }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.users() });
      queryClient.setQueryData(settingsKeys.user(data._id), data);
    },
  });
}

export function useResetUserPassword() {
  return useMutation({
    mutationFn: (id: string) => post<void>(`/users/${id}/reset-password`),
  });
}

// Delete user (admin only - for inactive users)
export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/users/${id}`),
    onSuccess: () => {
      // Invalidate all user-related queries (including userList with any params)
      queryClient.invalidateQueries({ queryKey: settingsKeys.users(), refetchType: 'all' });
    },
  });
}

// Request OTP for account deletion
export function useRequestDeleteOtp() {
  return useMutation({
    mutationFn: () => post<{ message: string; expiresIn: number }>('/users/me/request-delete-otp', {}),
  });
}

// Delete own account with OTP verification
export function useDeleteAccount() {
  return useMutation({
    mutationFn: (otp: string) => del<{ message: string }>('/users/me', { data: { otp } }),
  });
}

// Get own profile
export function useMyProfile() {
  return useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => get<User>('/users/me'),
  });
}

// Update own profile
export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  const { setAuth, organization, tokens, capabilities } = useAuthStore.getState();

  return useMutation({
    mutationFn: (input: UpdateProfileInput) => patch<User>('/users/me', input),
    onSuccess: (updatedUser) => {
      // Update the cache
      queryClient.setQueryData(['users', 'me'], updatedUser);
      // Update auth store with new user data
      if (organization && tokens && capabilities) {
        setAuth(updatedUser, organization, tokens, capabilities);
      }
    },
  });
}

// Change own password
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      post<{ message: string }>('/users/me/password', input),
  });
}

// Sidebar config types
export interface SidebarCustomSection {
  id: string;
  name: string;
  items: string[];
}

export type DockSize = 'small' | 'medium' | 'large';
export type ItemPlacement = 'sidebar' | 'dock' | 'both' | 'hidden';

export interface DockConfig {
  enabled: boolean;
  items: string[];
  size: DockSize;
  autoHide: boolean;
}

export interface SidebarConfig {
  moduleVisibility: Record<string, boolean>;
  navOrder: Record<string, string[]>;
  customSections: SidebarCustomSection[];
  collapsedSections: Record<string, boolean>;
  dock?: DockConfig;
  itemPlacement?: Record<string, ItemPlacement>;
  topbarItems?: string[]; // Customizable top bar icons
}

// Sidebar configuration hooks
export function useSidebarConfig() {
  return useQuery({
    queryKey: ['users', 'me', 'sidebar-config'],
    queryFn: () => get<SidebarConfig>('/users/me/sidebar-config'),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useUpdateSidebarConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Partial<SidebarConfig>) =>
      patch<SidebarConfig>('/users/me/sidebar-config', input),
    onSuccess: (updatedConfig) => {
      // Update cache and invalidate to ensure all components get fresh data
      queryClient.setQueryData(['users', 'me', 'sidebar-config'], updatedConfig);
      // Invalidate to trigger refetch for any components that might have stale data
      queryClient.invalidateQueries({ queryKey: ['users', 'me', 'sidebar-config'] });
    },
  });
}

export function useResetSidebarConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => post<SidebarConfig>('/users/me/sidebar-config/reset', {}),
    onSuccess: (defaultConfig) => {
      queryClient.setQueryData(['users', 'me', 'sidebar-config'], defaultConfig);
    },
  });
}

// Role Hooks - uses /roles
export function useRoles() {
  return useQuery({
    queryKey: settingsKeys.roles(),
    queryFn: () => get<Role[]>('/roles'),
  });
}

export function useRole(id: string) {
  return useQuery({
    queryKey: settingsKeys.role(id),
    queryFn: () => get<Role>(`/roles/${id}`),
    enabled: !!id,
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateRoleInput) => post<Role>('/roles', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() });
    },
  });
}

export function useUpdateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateRoleInput) => patch<Role>(`/roles/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() });
      queryClient.setQueryData(settingsKeys.role(data._id), data);
    },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/roles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() });
    },
  });
}

// Sync admin roles to have all capabilities (useful after new capabilities are added)
export function useSyncAdminCapabilities() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => post<{ message: string; updatedRoles: number }>('/roles/sync-admin-capabilities', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() });
    },
  });
}

// Get all available capabilities
export function useCapabilities() {
  return useQuery({
    queryKey: ['capabilities'],
    queryFn: () => get<Capability[]>('/roles/capabilities'),
  });
}

// ==========================================
// TEAM HOOKS
// ==========================================

export interface TeamListParams extends PaginationParams {
  search?: string;
  isActive?: boolean;
  memberId?: string;
}

export interface TeamListResponse {
  teams: Team[];
  meta: ResponseMeta;
}

export interface CreateTeamInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  memberIds?: string[];
  leaderId?: string;
  settings?: Partial<TeamSettings>;
}

export interface UpdateTeamInput extends Partial<CreateTeamInput> {
  _id: string;
  isActive?: boolean;
}

export function useTeams(params: TeamListParams = {}) {
  return useQuery({
    queryKey: settingsKeys.teamList(params),
    queryFn: () => get<TeamListResponse>('/teams', params),
  });
}

export function useTeam(id: string) {
  return useQuery({
    queryKey: settingsKeys.team(id),
    queryFn: () => get<Team>(`/teams/${id}`),
    enabled: !!id,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTeamInput) => post<Team>('/teams', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateTeamInput) => patch<Team>(`/teams/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
      queryClient.setQueryData(settingsKeys.team(data._id), data);
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/teams/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
    },
  });
}

export function useAddTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, userId }: { teamId: string; userId: string }) =>
      post<Team>(`/teams/${teamId}/members`, { userId }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
      queryClient.setQueryData(settingsKeys.team(data._id), data);
    },
  });
}

export function useRemoveTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, userId }: { teamId: string; userId: string }) =>
      del<Team>(`/teams/${teamId}/members/${userId}`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
      queryClient.setQueryData(settingsKeys.team(data._id), data);
    },
  });
}

export function useSetTeamLeader() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, userId }: { teamId: string; userId: string | null }) =>
      put<Team>(`/teams/${teamId}/leader`, { userId }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
      queryClient.setQueryData(settingsKeys.team(data._id), data);
    },
  });
}

export function useUpdateTeamCalendarSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      teamId,
      ...settings
    }: {
      teamId: string;
      sharedCalendarEnabled: boolean;
      adminCalendarUserId?: string;
    }) => put<Team>(`/teams/${teamId}/settings/calendar`, settings),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
      queryClient.setQueryData(settingsKeys.team(data._id), data);
    },
  });
}

export function useUpdateTeamPortalSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      teamId,
      ...settings
    }: {
      teamId: string;
      canSharePortals: boolean;
      sharedPortalContactIds?: string[];
    }) => put<Team>(`/teams/${teamId}/settings/portal`, settings),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.teams() });
      queryClient.setQueryData(settingsKeys.team(data._id), data);
    },
  });
}

// ==========================================
// INVITATION HOOKS
// ==========================================

export interface InvitationListParams extends PaginationParams {
  status?: string;
  teamId?: string;
  email?: string;
}

export interface InvitationListResponse {
  invitations: TeamInvitation[];
  meta: ResponseMeta;
}

export interface CreateInvitationInput {
  email: string;
  phone?: string; // Optional phone for direct login support
  roleId: string;
  teamId?: string;
  message?: string;
  expiresInDays?: number;
}

export function useInvitations(params: InvitationListParams = {}) {
  return useQuery({
    queryKey: settingsKeys.invitationList(params),
    queryFn: () => get<InvitationListResponse>('/invitations', params),
  });
}

export function useCreateInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateInvitationInput) => post<TeamInvitation>('/invitations', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.invitations() });
    },
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/invitations/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.invitations() });
    },
  });
}

export function useResendInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<TeamInvitation>(`/invitations/${id}/resend`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.invitations() });
    },
  });
}

// Integration Hooks - uses /integrations
export function useIntegrations() {
  return useQuery({
    queryKey: settingsKeys.integrations(),
    queryFn: () => get<IntegrationConfig[]>('/integrations'),
  });
}

export function useSetupIntegration() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { provider: string; credentials: Record<string, unknown>; settings?: Record<string, unknown> }) =>
      post<IntegrationConfig>('/integrations', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.integrations() });
    },
  });
}

export function useConfigureIntegration() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ provider, config }: { provider: string; config: Record<string, unknown> }) =>
      post<IntegrationConfig>(`/integrations/${provider}/configure`, config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.integrations() });
    },
  });
}

export function useDisableIntegration() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (provider: string) => post<IntegrationConfig>(`/integrations/${provider}/disable`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.integrations() });
    },
  });
}

export function useTestIntegration() {
  return useMutation({
    mutationFn: (provider: string) => post<{ success: boolean; message?: string }>(`/integrations/${provider}/test`),
  });
}

// Configuration Hooks - uses /forms endpoints
export function useLifecycleConfigs() {
  return useQuery({
    queryKey: settingsKeys.lifecycleConfigs(),
    queryFn: () => get<ContactLifecycleConfig[]>('/forms/lifecycle-configs'),
  });
}

export function useUpdateLifecycleConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ContactLifecycleConfig) => put<ContactLifecycleConfig>(`/forms/lifecycle-configs/${data._id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.lifecycleConfigs() });
    },
  });
}

export function usePipelineStages() {
  return useQuery({
    queryKey: settingsKeys.pipelineStages(),
    queryFn: () => get<PipelineStage[]>('/forms/pipeline-stages'),
  });
}

export function useEventTypeConfigs() {
  return useQuery({
    queryKey: settingsKeys.eventTypes(),
    queryFn: () => get<EventTypeConfig[]>('/forms/event-types'),
  });
}

export function useDocumentTypeConfigs() {
  return useQuery({
    queryKey: settingsKeys.documentTypes(),
    queryFn: () => get<DocumentTypeConfig[]>('/forms/document-types'),
  });
}

// ==========================================
// MODULE CONFIGURATION HOOKS
// ==========================================

export interface ModuleConfigListResponse {
  modules: ModuleConfig[];
}

export interface CustomModuleListResponse {
  modules: CustomModule[];
}

export interface EnabledModulesResponse {
  modules: Array<{
    id: string;
    type: 'core' | 'custom';
    singularLabel: string;
    pluralLabel: string;
    icon?: string;
    sortOrder: number;
  }>;
}

export interface UpdateModuleConfigInput {
  enabled?: boolean;
  singularLabel?: string;
  pluralLabel?: string;
  icon?: string;
  sortOrder?: number;
  customFields?: CustomFieldDefinition[];
  customTabs?: CustomTabDefinition[];
}

export interface BulkUpdateModuleConfigInput {
  updates: Array<{
    moduleId: CoreModuleId;
    sortOrder: number;
    enabled?: boolean;
  }>;
}

export interface CreateCustomModuleInput {
  name: string;
  singularLabel: string;
  pluralLabel: string;
  description?: string;
  icon?: string;
  color?: string;
  sortOrder?: number;
  fields?: CustomFieldDefinition[];
  allowedRelationships?: CustomRelationshipConfig[];
  tabs?: CustomTabDefinition[];
}

export interface UpdateCustomModuleInput extends Partial<CreateCustomModuleInput> {
  enabled?: boolean;
}

export interface UpdateLabelConfigInput {
  labels?: Record<string, { singular: string; plural: string }>;
  statusLabels?: Record<string, Record<string, string>>;
  fieldLabels?: Record<string, Record<string, string>>;
}

// Get all module configs
export function useModuleConfigs() {
  return useQuery({
    queryKey: settingsKeys.moduleConfigs(),
    queryFn: () => get<ModuleConfigListResponse>('/config/modules'),
  });
}

// Get specific module config
export function useModuleConfig(moduleId: CoreModuleId) {
  return useQuery({
    queryKey: settingsKeys.moduleConfig(moduleId),
    queryFn: () => get<ModuleConfig>(`/config/modules/${moduleId}`),
    enabled: !!moduleId,
  });
}

// Update module config
export function useUpdateModuleConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ moduleId, ...data }: UpdateModuleConfigInput & { moduleId: CoreModuleId }) =>
      patch<ModuleConfig>(`/config/modules/${moduleId}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.moduleConfigs() });
      queryClient.setQueryData(settingsKeys.moduleConfig(data.moduleId), data);
      queryClient.invalidateQueries({ queryKey: settingsKeys.enabledModules() });
    },
  });
}

// Bulk update module configs (for reordering)
export function useBulkUpdateModuleConfigs() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: BulkUpdateModuleConfigInput) =>
      patch<ModuleConfigListResponse>('/config/modules', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.moduleConfigs() });
      queryClient.invalidateQueries({ queryKey: settingsKeys.enabledModules() });
    },
  });
}

// Get enabled modules for navigation
export function useEnabledModules() {
  return useQuery({
    queryKey: settingsKeys.enabledModules(),
    queryFn: () => get<EnabledModulesResponse>('/config/modules/enabled/navigation'),
  });
}

// Get all custom modules
export function useCustomModules() {
  return useQuery({
    queryKey: settingsKeys.customModules(),
    queryFn: () => get<CustomModuleListResponse>('/config/custom-modules'),
  });
}

// Get custom module by ID
export function useCustomModule(id: string) {
  return useQuery({
    queryKey: settingsKeys.customModule(id),
    queryFn: () => get<CustomModule>(`/config/custom-modules/${id}`),
    enabled: !!id,
  });
}

// Create custom module
export function useCreateCustomModule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCustomModuleInput) =>
      post<CustomModule>('/config/custom-modules', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.customModules() });
      queryClient.invalidateQueries({ queryKey: settingsKeys.enabledModules() });
    },
  });
}

// Update custom module
export function useUpdateCustomModule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateCustomModuleInput & { id: string }) =>
      patch<CustomModule>(`/config/custom-modules/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.customModules() });
      queryClient.setQueryData(settingsKeys.customModule(data._id), data);
      queryClient.invalidateQueries({ queryKey: settingsKeys.enabledModules() });
    },
  });
}

// Delete custom module
export function useDeleteCustomModule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/config/custom-modules/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.customModules() });
      queryClient.invalidateQueries({ queryKey: settingsKeys.enabledModules() });
    },
  });
}

// Get label config
export function useLabelConfig() {
  return useQuery({
    queryKey: settingsKeys.labelConfig(),
    queryFn: () => get<LabelConfig>('/config/labels'),
  });
}

// Update label config
export function useUpdateLabelConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateLabelConfigInput) =>
      patch<LabelConfig>('/config/labels', data),
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.labelConfig(), data);
    },
  });
}

// ==========================================
// CUSTOM MODULE RECORDS HOOKS
// ==========================================

export const customRecordKeys = {
  all: ['custom-records'] as const,
  module: (moduleName: string) => [...customRecordKeys.all, moduleName] as const,
  list: (moduleName: string, params?: { page?: number; search?: string }) =>
    [...customRecordKeys.module(moduleName), 'list', params] as const,
  record: (moduleName: string, id: string) => [...customRecordKeys.module(moduleName), id] as const,
};

export interface CustomModuleRecord {
  _id: string;
  organizationId: string;
  moduleId: string;
  moduleName: string;
  data: Record<string, unknown>;
  createdBy: { _id: string; firstName: string; lastName: string } | string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomRecordListResponse {
  records: CustomModuleRecord[];
  total: number;
}

export interface CustomRecordListParams {
  page?: number;
  limit?: number;
  search?: string;
}

// List records for a module
export function useCustomModuleRecords(moduleName: string, params: CustomRecordListParams = {}) {
  return useQuery({
    queryKey: customRecordKeys.list(moduleName, params),
    queryFn: () => get<CustomRecordListResponse>(`/custom/${moduleName}`, params),
    enabled: !!moduleName,
  });
}

// Get a single record
export function useCustomModuleRecord(moduleName: string, id: string) {
  return useQuery({
    queryKey: customRecordKeys.record(moduleName, id),
    queryFn: () => get<CustomModuleRecord>(`/custom/${moduleName}/${id}`),
    enabled: !!moduleName && !!id,
  });
}

// Create a record
export function useCreateCustomModuleRecord(moduleName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      post<CustomModuleRecord>(`/custom/${moduleName}`, { data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customRecordKeys.module(moduleName) });
    },
  });
}

// Update a record
export function useUpdateCustomModuleRecord(moduleName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      patch<CustomModuleRecord>(`/custom/${moduleName}/${id}`, { data }),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: customRecordKeys.module(moduleName) });
      queryClient.setQueryData(customRecordKeys.record(moduleName, record._id), record);
    },
  });
}

// Delete a record
export function useDeleteCustomModuleRecord(moduleName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/custom/${moduleName}/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customRecordKeys.module(moduleName) });
    },
  });
}

// ============ Custom Module Relationships ============

export interface CustomModuleRelationship {
  _id: string;
  organizationId: string;
  fromEntityType: string;
  fromEntityId: string;
  toEntityType: string;
  toEntityId: string;
  relationshipType: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// Get relationships for a custom module record
export function useCustomModuleRecordRelationships(moduleName: string, recordId: string) {
  return useQuery({
    queryKey: ['custom', moduleName, recordId, 'relationships'],
    queryFn: () => get<CustomModuleRelationship[]>(`/custom/${moduleName}/${recordId}/relationships`),
    enabled: !!moduleName && !!recordId,
  });
}

// Create relationship for a custom module record
export function useCreateCustomModuleRelationship(moduleName: string, recordId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { toEntityType: string; toEntityId: string; relationshipType: string }) =>
      post<CustomModuleRelationship>(`/custom/${moduleName}/${recordId}/relationships`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom', moduleName, recordId, 'relationships'] });
    },
  });
}

// Delete relationship for a custom module record
export function useDeleteCustomModuleRelationship(moduleName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (relationshipId: string) =>
      del<void>(`/custom/${moduleName}/relationships/${relationshipId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom'] });
    },
  });
}
