// ============================================================
// Suitenote - SHARED TYPES
// Business Operating System Core Types
// ============================================================

// ============================================================
// BASE TYPES
// ============================================================

export type ObjectId = string;

export interface BaseEntity {
  _id: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrgScopedEntity extends BaseEntity {
  organizationId: ObjectId;
}

// ============================================================
// MODULE 1: IDENTITY, ACCESS & ORG CONTROL
// ============================================================

// Organization
export interface Organization extends BaseEntity {
  legalName: string;
  displayName: string;
  industry: IndustryType;
  settings: OrganizationSettings;
  brandingConfigId?: ObjectId;
  status: OrganizationStatus;
}

export type OrganizationStatus = 'active' | 'suspended';

export type IndustryType =
  | 'property_management'
  | 'real_estate'
  | 'home_services'
  | 'professional_services'
  | 'behavioral_health'
  | 'legal'
  | 'accounting'
  | 'fitness_wellness'
  | 'auto_repair'
  | 'coworking'
  | 'financial_services'
  | 'salon'
  | 'other';

export interface OrganizationSettings {
  timezone: string;
  currency: string;
  dateFormat: string;
  fiscalYearStart: number; // Month 1-12
  defaults: Record<string, unknown>;
  emailSignature?: string; // HTML email signature
  // Privacy settings (admin-controlled)
  privacy?: {
    meetingsPrivateByDefault?: boolean; // New meetings are private (only host/attendees can see)
    tasksPrivateByDefault?: boolean; // Tasks only visible to creator and assignee
  };
  // Payment gateway preference
  preferredPaymentGateway?: 'stripe' | 'authorize_net';
}

// Location
export interface Location extends OrgScopedEntity {
  name: string;
  address: Address;
  status: LocationStatus;
}

export type LocationStatus = 'active' | 'inactive';

export interface Address {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

// Branding Configuration
export interface BrandingConfig extends OrgScopedEntity {
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  portalDomain?: string;
  emailSenderName: string;
  emailReplyTo: string;
}

// User (Internal Actor)
// Sidebar configuration - stored per user for cross-device sync
export interface SidebarCustomSection {
  id: string;
  name: string;
  items: string[]; // Module IDs in this section
}

// Dock configuration types
export type DockSize = 'small' | 'medium' | 'large';
export type ItemPlacement = 'sidebar' | 'dock' | 'both' | 'hidden';

export interface DockConfig {
  enabled: boolean;
  items: string[]; // Ordered module IDs in dock
  size: DockSize;
  autoHide: boolean;
}

export interface SidebarConfig {
  moduleVisibility: Record<string, boolean>; // Module ID -> visible
  navOrder: Record<string, string[]>; // Section ID -> ordered module IDs
  customSections: SidebarCustomSection[];
  collapsedSections: Record<string, boolean>; // Section ID -> collapsed
  dock?: DockConfig; // Footer dock configuration
  itemPlacement?: Record<string, ItemPlacement>; // Where each item appears
}

export interface User extends OrgScopedEntity {
  email?: string; // Optional for phone-only signups
  phone?: string; // Primary auth method - phone number (optional for existing users)
  passwordHash?: string; // Optional legacy password
  otpHash?: string; // 6-digit OTP code (hashed)
  otpExpiresAt?: Date;
  otpSentAt?: Date;
  firstName: string;
  lastName: string;
  roleId: ObjectId;
  locationIds: ObjectId[];
  teamIds: ObjectId[];
  status: UserStatus;
  lastLoginAt?: Date;
  sidebarConfig?: SidebarConfig; // User's sidebar preferences (synced across devices)
}

export type UserStatus = 'active' | 'inactive' | 'pending';

// External User (Portal Actor)
// A contact can have multiple portal accesses (to different organizations)
export interface ExternalUser extends OrgScopedEntity {
  email: string;
  passwordHash?: string; // Legacy, kept for backwards compatibility
  accessCodeHash?: string; // 4-digit access code (hashed)
  accessCodeExpiresAt?: Date;
  accessCodeSentAt?: Date;
  contactId: ObjectId; // Always linked to a Contact
  sourceOrganizationId?: ObjectId; // Original org that owns the contact (if different)
  portalRoleId: ObjectId;
  portalName?: string; // Display name for this portal (for multi-portal users)
  status: ExternalUserStatus;
  lastLoginAt?: Date;
}

export type ExternalUserStatus = 'active' | 'inactive' | 'pending';

// Role
export interface Role extends OrgScopedEntity {
  name: string;
  description?: string;
  capabilities: Capability[];
  isSystem: boolean; // System roles cannot be deleted
  isPortalRole: boolean;
}

// Capabilities - Atomic verbs representing permissions
export type Capability =
  // Contact capabilities
  | 'view_contacts'
  | 'create_contacts'
  | 'edit_contacts'
  | 'delete_contacts'
  // Document capabilities
  | 'view_documents'
  | 'upload_documents'
  | 'delete_documents'
  // Scheduling capabilities
  | 'view_schedule'
  | 'create_events'
  | 'edit_events'
  | 'delete_events'
  // Financial capabilities
  | 'view_financials'
  | 'create_invoices'
  | 'edit_invoices'
  | 'record_payments'
  // Communication capabilities
  | 'send_messages'
  | 'view_messages'
  | 'send_broadcasts'
  // Workflow capabilities
  | 'view_workflows'
  | 'manage_workflows'
  | 'execute_workflow_steps'
  // Task capabilities
  | 'view_tasks'
  | 'manage_tasks'
  | 'complete_tasks'
  // Meeting capabilities
  | 'view_meetings'
  | 'manage_meetings'
  // Ticket capabilities
  | 'view_tickets'
  | 'manage_tickets'
  | 'assign_tickets'
  // Project capabilities
  | 'view_projects'
  | 'manage_projects'
  // Asset capabilities
  | 'view_assets'
  | 'manage_assets'
  // Reporting capabilities
  | 'view_reports'
  | 'export_reports'
  // Admin capabilities
  | 'manage_users'
  | 'manage_roles'
  | 'manage_teams'
  | 'manage_organization'
  | 'view_audit_log'
  | 'manage_integrations'
  // Portal capabilities (for external users)
  | 'pay_invoice'
  // HR capabilities
  | 'view_employees'
  | 'create_employees'
  | 'edit_employees'
  | 'delete_employees'
  | 'view_employee_compensation'
  | 'edit_employee_compensation'
  | 'view_employee_sensitive_data'
  | 'view_requisitions'
  | 'create_requisitions'
  | 'approve_requisitions'
  | 'view_candidates'
  | 'manage_candidates'
  | 'make_hiring_decisions'
  | 'view_performance_reviews'
  | 'conduct_reviews'
  | 'calibrate_reviews'
  | 'view_goals'
  | 'manage_goals'
  | 'view_compensation'
  | 'manage_compensation'
  | 'approve_compensation_changes'
  | 'view_benefits'
  | 'manage_benefits'
  | 'manage_benefit_enrollments'
  | 'view_payroll'
  | 'process_payroll'
  | 'approve_payroll'
  | 'view_time'
  | 'submit_time'
  | 'approve_time'
  | 'view_time_off_requests'
  | 'approve_time_off_requests'
  | 'manage_time_off_policies'
  | 'view_courses'
  | 'manage_courses'
  | 'assign_training'
  | 'view_learning_progress'
  | 'view_hr_analytics'
  | 'export_hr_reports'
  | 'manage_hr_settings'
  | 'manage_departments'
  | 'manage_job_profiles'
  | 'manage_org_chart';

// All available capabilities
export const ALL_CAPABILITIES: Capability[] = [
  'view_contacts',
  'create_contacts',
  'edit_contacts',
  'delete_contacts',
  'view_documents',
  'upload_documents',
  'delete_documents',
  'view_schedule',
  'create_events',
  'edit_events',
  'delete_events',
  'view_financials',
  'create_invoices',
  'edit_invoices',
  'record_payments',
  'send_messages',
  'view_messages',
  'send_broadcasts',
  'view_workflows',
  'manage_workflows',
  'execute_workflow_steps',
  'view_tasks',
  'manage_tasks',
  'complete_tasks',
  'view_meetings',
  'manage_meetings',
  'view_tickets',
  'manage_tickets',
  'assign_tickets',
  'view_projects',
  'manage_projects',
  'view_assets',
  'manage_assets',
  'view_reports',
  'export_reports',
  'manage_users',
  'manage_roles',
  'manage_teams',
  'manage_organization',
  'view_audit_log',
  'manage_integrations',
  'pay_invoice',
  // HR capabilities
  'view_employees',
  'create_employees',
  'edit_employees',
  'delete_employees',
  'view_employee_compensation',
  'edit_employee_compensation',
  'view_employee_sensitive_data',
  'view_requisitions',
  'create_requisitions',
  'approve_requisitions',
  'view_candidates',
  'manage_candidates',
  'make_hiring_decisions',
  'view_performance_reviews',
  'conduct_reviews',
  'calibrate_reviews',
  'view_goals',
  'manage_goals',
  'view_compensation',
  'manage_compensation',
  'approve_compensation_changes',
  'view_benefits',
  'manage_benefits',
  'manage_benefit_enrollments',
  'view_payroll',
  'process_payroll',
  'approve_payroll',
  'view_time',
  'submit_time',
  'approve_time',
  'view_time_off_requests',
  'approve_time_off_requests',
  'manage_time_off_policies',
  'view_courses',
  'manage_courses',
  'assign_training',
  'view_learning_progress',
  'view_hr_analytics',
  'export_hr_reports',
  'manage_hr_settings',
  'manage_departments',
  'manage_job_profiles',
  'manage_org_chart',
];

// Portal-specific capabilities (subset for external users)
export const PORTAL_CAPABILITIES: Capability[] = [
  'view_contacts', // Their own only
  'view_documents',
  'upload_documents',
  'view_schedule',
  'send_messages',
  'view_messages',
  'view_financials', // Their own invoices only
  'pay_invoice', // Allow paying invoices from portal
];

// Team
export interface Team extends OrgScopedEntity {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  memberIds: ObjectId[]; // User IDs
  leaderId?: ObjectId; // Team leader user ID
  settings: TeamSettings;
  isActive: boolean;
}

export interface TeamSettings {
  // Calendar sharing - which calendar to use for team scheduling
  sharedCalendarEnabled: boolean;
  adminCalendarUserId?: ObjectId; // User whose calendar is used for staff scheduling
  // Portal sharing settings
  canSharePortals: boolean;
  sharedPortalContactIds?: ObjectId[]; // Contacts whose portals are shared with team
  // Notification settings
  notifyOnMemberJoin: boolean;
  notifyOnMemberLeave: boolean;
}

// Team Invitation
export interface TeamInvitation extends OrgScopedEntity {
  teamId?: ObjectId; // Optional - can invite to org without specific team
  email: string;
  phone?: string; // Optional phone for direct login support
  roleId: ObjectId;
  status: InvitationStatus;
  invitedBy: ObjectId;
  expiresAt: Date;
  token: string; // Unique invitation token
  acceptedAt?: Date;
  acceptedByUserId?: ObjectId;
  message?: string; // Optional personal message
  lastSentAt?: Date; // Last time the invitation email was sent
}

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

// Audit Log
export interface AuditLog extends OrgScopedEntity {
  actorId: ObjectId;
  actorType: 'user' | 'external_user' | 'system';
  action: string;
  entityType: string;
  entityId: ObjectId;
  metadata: Record<string, unknown>;
  ipAddress?: string;
}

// Session
export interface Session extends BaseEntity {
  userId: ObjectId;
  userType: 'user' | 'external_user';
  organizationId: ObjectId;
  refreshToken: string;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

// ============================================================
// MODULE 2: CRM / CONTACT SYSTEM
// ============================================================

// Contact (Canonical Object)
export interface Contact extends OrgScopedEntity {
  contactType: string; // Configurable label (Patient, Tenant, Client, etc.)
  status: string; // Lifecycle state (configurable per org)
  attributes: ContactAttributes;
}

export interface ContactAttributes {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: Address;
  // Additional fields stored as JSON
  customFields?: Record<string, unknown>;
}

// Contact Lifecycle Configuration
export interface ContactLifecycleConfig extends OrgScopedEntity {
  contactType: string;
  states: LifecycleState[];
}

export interface LifecycleState {
  name: string;
  label: string;
  order: number;
  isInitial: boolean;
  isFinal: boolean;
  allowedTransitions: string[]; // State names
}

// Relationship
export interface Relationship extends OrgScopedEntity {
  fromEntityType: string;
  fromEntityId: ObjectId;
  toEntityType: string;
  toEntityId: ObjectId;
  relationshipType: string;
  metadata?: Record<string, unknown>;
}

// Contact Note
export interface ContactNote extends OrgScopedEntity {
  contactId: ObjectId;
  authorId: ObjectId;
  content: string;
  isInternal: boolean;
}

// ============================================================
// MODULE 3: SALES & INTAKE
// ============================================================

// Pipeline Stage (standalone entity for flexibility)
export interface PipelineStage extends OrgScopedEntity {
  name: string;
  order: number;
  isActive: boolean;
  metadata?: Record<string, unknown>;
}

// Deal Value Option (pricing templates)
export type DealValueBillingType = 'monthly' | 'annual' | 'one_time' | 'custom';

export interface DealValueOption extends OrgScopedEntity {
  name: string;
  value: number;
  billingType: DealValueBillingType;
  isActive: boolean;
  order: number;
  description?: string;
}

// Lead (pre-conversion contact)
export interface Lead extends OrgScopedEntity {
  stageId: ObjectId;
  source?: string;
  sourceDetails?: string;
  attributes: ContactAttributes;
  assignedTo?: ObjectId;
  qualificationScore?: number;
  dealValueOptionId?: ObjectId; // Reference to DealValueOption
  dealValue?: number; // Computed/cached value from option OR custom value
  dealValueFrequency?: DealValueBillingType; // For custom values: monthly, annual, one_time
  isCustomDealValue?: boolean; // True if using custom value instead of preset option
  projectedUsers?: number; // Number of projected users for value calculation
  convertedToContactId?: ObjectId;
  convertedAt?: Date;
  lostReason?: string;
  lostAt?: Date;
  metadata?: Record<string, unknown>;
}

// Intake Form (schema for lead capture)
export interface IntakeForm extends OrgScopedEntity {
  name: string;
  description?: string;
  fields: FormField[];
  isActive: boolean;
  defaultStageId?: ObjectId;
  defaultAssignedTo?: ObjectId;
  notifyUsers?: ObjectId[];
  notificationEmails?: string[];
  redirectUrl?: string;
  successMessage?: string;
  metadata?: Record<string, unknown>;
}

// Intake Submission
export interface IntakeSubmission extends OrgScopedEntity {
  formId: ObjectId;
  leadId?: ObjectId;
  data: Record<string, unknown>;
  source?: {
    ip?: string;
    userAgent?: string;
    referrer?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  };
  status: IntakeSubmissionStatus;
  processedAt?: Date;
  processedBy?: ObjectId;
  rejectionReason?: string;
}

export type IntakeSubmissionStatus = 'pending' | 'processed' | 'rejected';

// Form Field Types (used by IntakeForm and FormSchema)
export interface FormField {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[]; // For select fields
  placeholder?: string;
  helpText?: string;
  validation?: FieldValidation;
  order: number;
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'multiselect'
  | 'file'
  | 'checkbox'
  | 'email'
  | 'phone';

export interface FieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
}

// ============================================================
// MODULE 4: WORKFLOW & PROCESS ENGINE
// ============================================================

// Workflow Template
export interface WorkflowTemplate extends OrgScopedEntity {
  name: string;
  description?: string;
  trigger: WorkflowTrigger;
  allowedSubjectTypes: string[]; // Contact, Asset, Invoice, etc.
  steps: WorkflowStep[];
  version: number;
  isActive: boolean;
}

export interface WorkflowTrigger {
  type: WorkflowTriggerType;
  config: Record<string, unknown>;
}

export type WorkflowTriggerType =
  | 'manual'
  | 'scheduled'
  | 'contact_state_change'
  | 'contact_created'
  | 'contact_updated'
  | 'intake_completed'
  | 'form_submitted'
  | 'task_created'
  | 'task_completed'
  | 'task_overdue'
  | 'invoice_created'
  | 'invoice_paid'
  | 'invoice_overdue'
  | 'document_uploaded'
  | 'document_signed'
  | 'event_created'
  | 'event_completed'
  | 'deal_stage_change'
  | 'deal_won'
  | 'deal_lost'
  | 'lead_created'
  | 'meeting_created'
  | 'meeting_completed'
  | 'custom_field_change'
  | 'webhook'
  | 'email_received'
  | 'email_sent'
  | 'project_created'
  | 'project_completed'
  | 'ticket_created'
  | 'ticket_resolved';

export interface WorkflowStep {
  id: string;
  name: string;
  type: WorkflowStepType;
  config: WorkflowStepConfig;
  order: number;
  execution?: 'auto' | 'manual'; // Auto-execute or require manual completion
}

export type WorkflowStepType =
  | 'create_task'
  | 'require_document'
  | 'update_contact_state'
  | 'schedule_event'
  | 'send_message'
  | 'send_document_for_signature'
  | 'create_and_send_invoice'
  | 'create_and_send_quote'
  | 'assign_owner'
  | 'wait'
  | 'conditional'
  | 'invite_to_portal'
  | 'update_custom_field'
  | 'add_tag'
  | 'remove_tag'
  | 'create_note'
  | 'webhook'
  | 'update_deal_stage'
  | 'create_deal'
  | 'send_sms'
  | 'create_calendar_event'
  | 'delay_until'
  | 'split_test'
  | 'go_to_step';

export type WorkflowStepConfig =
  | CreateTaskConfig
  | RequireDocumentConfig
  | UpdateContactStateConfig
  | ScheduleEventConfig
  | SendMessageConfig
  | SendDocumentForSignatureConfig
  | CreateAndSendInvoiceConfig
  | CreateAndSendQuoteConfig
  | AssignOwnerConfig
  | WaitConfig
  | ConditionalConfig
  | InviteToPortalConfig
  | UpdateCustomFieldConfig
  | TagConfig
  | CreateNoteConfig
  | WebhookStepConfig
  | UpdateDealStageConfig
  | CreateDealConfig
  | SendSmsConfig
  | CreateCalendarEventConfig
  | DelayUntilConfig
  | SplitTestConfig
  | GoToStepConfig;

export interface CreateTaskConfig {
  title: string;
  description?: string;
  defaultAssigneeRoleId?: ObjectId;
  dueDaysFromNow: number;
}

export interface RequireDocumentConfig {
  documentType: string;
  description?: string;
}

export interface UpdateContactStateConfig {
  newState: string;
}

export interface ScheduleEventConfig {
  eventType: string;
  defaultDuration: number; // minutes
  description?: string;
}

export interface SendMessageConfig {
  templateId?: ObjectId;
  channel: MessageChannel;
  subject?: string; // For email, can use variables like {{contact.firstName}}
  body?: string; // Can use variables
  recipient?: 'contact' | 'owner' | 'custom';
  customRecipientEmail?: string;
  useGmail?: boolean; // Send via connected Gmail instead of system email
}

export interface AssignOwnerConfig {
  roleId?: ObjectId;
  userId?: ObjectId;
}

export interface WaitConfig {
  days: number;
  hours: number;
}

// DocuSeal signature step
export interface SendDocumentForSignatureConfig {
  docusealTemplateId: string; // Our DocuSeal template ID
  recipient: 'contact' | 'custom';
  customRecipientEmail?: string;
  customRecipientName?: string;
  subject?: string; // Email subject (supports variables)
  message?: string; // Email message (supports variables)
  sendEmail?: boolean;
  expireDays?: number;
}

// Invoice step
export interface CreateAndSendInvoiceConfig {
  lineItems: Array<{
    description: string; // Supports variables
    quantity: number;
    unitPrice: number;
  }>;
  dueDays: number; // Days from now
  notes?: string;
  terms?: string;
  sendEmail?: boolean;
}

// Quote step
export interface CreateAndSendQuoteConfig {
  quoteTemplateId?: string; // Optional quote template
  lineItems?: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
  validDays: number; // Days until expiration
  notes?: string;
  terms?: string;
  sendEmail?: boolean;
}

// Conditional branching step
export interface ConditionalConfig {
  conditions: Array<{
    field: string; // e.g., "contact.state", "previousStep.result.status"
    operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
    value: string | number | boolean;
    nextStepId: string; // Step to go to if condition matches
  }>;
  defaultNextStepId?: string; // If no conditions match
}

// Portal invitation step
export interface InviteToPortalConfig {
  sendWelcomeEmail?: boolean;
  portalRoleId?: ObjectId;
}

// Update custom field step
export interface UpdateCustomFieldConfig {
  fieldKey: string;
  value: string | number | boolean; // Supports variables like {{contact.name}}
  entityType?: 'contact' | 'deal' | 'asset'; // Which entity to update
}

// Tag management step
export interface TagConfig {
  tags: string[]; // Tag names to add or remove
}

// Create note step
export interface CreateNoteConfig {
  content: string; // Supports variables
  visibility?: 'internal' | 'portal'; // Who can see this note
}

// Webhook step - call external API
export interface WebhookStepConfig {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: string; // JSON string, supports variables
  expectedStatusCodes?: number[];
  timeout?: number; // milliseconds
}

// Update deal stage step
export interface UpdateDealStageConfig {
  stageId: string;
  stageType?: string;
}

// Create deal step
export interface CreateDealConfig {
  title: string; // Supports variables
  value?: number;
  pipelineId?: string;
  stageId?: string;
  ownerId?: ObjectId;
}

// Send SMS step (separate from send_message for simpler config)
export interface SendSmsConfig {
  to: 'contact' | 'custom';
  customPhoneNumber?: string;
  message: string; // Supports variables
}

// Create calendar event step
export interface CreateCalendarEventConfig {
  title: string; // Supports variables
  description?: string;
  duration: number; // minutes
  daysFromNow: number;
  timeOfDay?: string; // HH:mm format, e.g., "09:00"
  attendees?: Array<'contact' | 'owner' | 'custom'>;
  customAttendeeEmails?: string[];
}

// Delay until specific condition or date
export interface DelayUntilConfig {
  type: 'date' | 'field_value' | 'time_of_day' | 'day_of_week';
  date?: string; // ISO date for type='date'
  fieldPath?: string; // For type='field_value', e.g., "contact.customFields.contractEndDate"
  timeOfDay?: string; // For type='time_of_day', e.g., "09:00"
  dayOfWeek?: number; // 0-6, Sunday-Saturday
  maxWaitDays?: number; // Maximum days to wait before continuing anyway
}

// A/B split test step
export interface SplitTestConfig {
  variants: Array<{
    name: string;
    weight: number; // Percentage (all should add up to 100)
    nextStepId: string;
  }>;
}

// Go to step (jump to another step)
export interface GoToStepConfig {
  targetStepId: string;
  maxLoops?: number; // Prevent infinite loops
}

// Workflow Instance
export interface WorkflowInstance extends OrgScopedEntity {
  templateId: ObjectId;
  templateVersion: number;
  templateName: string;
  subjectType: string;
  subjectId: ObjectId;
  status: WorkflowInstanceStatus;
  currentStepIndex: number;
  steps: WorkflowStepInstance[];
  startedAt: Date;
  completedAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  ownerId?: ObjectId;
  dueDate?: Date;
  metadata?: Record<string, unknown>;
}

export type WorkflowInstanceStatus =
  | 'active'
  | 'completed'
  | 'cancelled'
  | 'paused'
  | 'failed';

export interface WorkflowStepInstance {
  stepId: string;
  stepName: string;
  stepType: string;
  status: WorkflowStepStatus;
  startedAt?: Date;
  completedAt?: Date;
  completedBy?: ObjectId;
  result?: Record<string, unknown>;
  error?: string;
  metadata?: Record<string, unknown>;
}

export type WorkflowStepStatus = 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';

// ============================================================
// MODULE 5: TASKS & OPERATIONS
// ============================================================

// Subtask (embedded in Task)
export interface Subtask {
  id: string; // UUID for frontend identification
  title: string;
  completed: boolean;
  completedAt?: Date;
  order: number;
}

// Task
export interface Task extends OrgScopedEntity {
  workflowInstanceId?: ObjectId; // Optional for standalone tasks
  workflowStepId?: string; // Optional for standalone tasks
  title: string;
  description?: string;
  assignedTo: ObjectId;
  createdBy: ObjectId; // User who created the task
  status: TaskStatus;
  priority: TaskPriority;
  tags?: TaskTag[]; // Optional tags for categorization
  dueAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  completedBy?: ObjectId;
  blockedReason?: string;
  // Subtasks (checklist items)
  subtasks?: Subtask[];
  // Privacy & team settings
  isPrivate?: boolean; // If true, only assignee and creator can see
  teamId?: ObjectId; // Optional team restriction
  // Context links
  contactId?: ObjectId;
  leadId?: ObjectId;
  eventId?: ObjectId;
  documentId?: ObjectId;
  invoiceId?: ObjectId;
  assetId?: ObjectId;
  metadata?: Record<string, unknown>;
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TaskTag = 'urgent' | 'follow_up' | 'review' | 'waiting';

// All available task tags
export const TASK_TAGS: { value: TaskTag; label: string; color: string }[] = [
  { value: 'urgent', label: 'Urgent', color: 'red' },
  { value: 'follow_up', label: 'Follow-up', color: 'blue' },
  { value: 'review', label: 'Review', color: 'purple' },
  { value: 'waiting', label: 'Waiting', color: 'amber' },
];

// Task Note
export interface TaskNote extends OrgScopedEntity {
  taskId: ObjectId;
  authorId: ObjectId;
  content: string;
  isStarred?: boolean;
  isCompleted?: boolean;
}

// Lead Note
export interface LeadNote extends OrgScopedEntity {
  leadId: ObjectId;
  authorId: ObjectId;
  content: string;
  isStarred?: boolean;
  isCompleted?: boolean;
  author?: {
    _id: ObjectId;
    firstName: string;
    lastName: string;
  };
}

// Meeting
export interface Meeting extends OrgScopedEntity {
  title: string;
  description?: string;
  startTime?: Date; // Optional for impromptu meetings
  endTime?: Date; // Optional for impromptu meetings
  location?: string;
  meetingLink?: string; // Video call URL (Zoom, Google Meet, etc.)
  status: MeetingStatus;
  type: MeetingType;
  hostId: ObjectId;
  attendees: MeetingAttendee[];
  // Privacy & team settings
  isPrivate?: boolean; // If true, only host and attendees can see
  teamId?: ObjectId; // Optional team restriction
  // Context links
  contactId?: ObjectId;
  leadId?: ObjectId;
  taskId?: ObjectId;
  // Notion-like meeting content
  agenda: MeetingAgendaItem[];
  actionItems: MeetingActionItem[];
  notes?: string;
  summary?: string; // AI-generated or manual meeting summary
  reminder?: number; // minutes before meeting
  isRecurring?: boolean;
  recurringPattern?: string;
  templateId?: string; // Meeting template used
  metadata?: Record<string, unknown>;
}

export type MeetingStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type MeetingType = 'video_call' | 'phone_call' | 'in_person' | 'other';

export interface MeetingAttendee {
  type: 'user' | 'contact' | 'external';
  userId?: ObjectId; // For internal users
  contactId?: ObjectId; // For contacts
  email?: string; // For external attendees
  name?: string;
  status: 'pending' | 'accepted' | 'declined' | 'tentative';
}

// Agenda item for structured meeting content (like Notion)
export interface MeetingAgendaItem {
  id: string;
  title: string;
  description?: string;
  duration?: number; // estimated minutes
  presenter?: ObjectId; // User ID
  order: number;
  completed: boolean;
  notes?: string;
}

// Action item for follow-up tasks from meetings
export interface MeetingActionItem {
  id: string;
  title: string;
  description?: string;
  assigneeId?: ObjectId; // User ID
  assigneeName?: string; // For external assignees
  dueDate?: Date;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
  createdAt: Date;
  completedAt?: Date;
}

// Meeting templates for quick creation
export interface MeetingTemplate extends OrgScopedEntity {
  name: string;
  description?: string;
  type: MeetingType;
  defaultDuration: number; // minutes
  defaultAgenda: MeetingAgendaItem[];
  isActive: boolean;
}

// ============================================================
// MODULE 6: SCHEDULING & CALENDAR
// ============================================================

// Event Type Configuration
export interface EventTypeConfig extends OrgScopedEntity {
  name: string;
  label: string;
  defaultDuration: number; // minutes
  allowedParticipantTypes: string[]; // 'internal', 'contact', 'external'
  requiresResource: boolean;
  allowedResourceTypes?: string[];
  reminderDefaults: ReminderConfig[];
  color?: string;
  isActive: boolean;
  metadata?: Record<string, unknown>;
}

export interface ReminderConfig {
  channel: MessageChannel;
  minutesBefore: number;
}

// Event
export interface Event extends OrgScopedEntity {
  workflowInstanceId?: ObjectId;
  workflowStepId?: string;
  eventTypeId: ObjectId;
  title: string;
  description?: string;
  locationId?: ObjectId;
  resourceId?: ObjectId;
  location?: string; // Text location (address, room name, etc.)
  conferenceLink?: string; // Video conference link (Google Meet, Zoom, etc.)
  conferenceType?: 'google_meet' | 'zoom' | 'teams' | 'other'; // Type of video conference
  startAt: Date;
  endAt: Date;
  isAllDay: boolean;
  status: EventStatus;
  participants: EventParticipant[];
  portalVisible?: boolean; // Whether to show in client portal (default true)
  reminders: ReminderConfig[];
  remindersSent?: string[];
  createdBy: ObjectId;
  cancelledAt?: Date;
  cancelledBy?: ObjectId;
  cancelReason?: string;
  completedAt?: Date;
  notes?: string;
  metadata?: Record<string, unknown>;
  // Google Calendar sync fields
  googleCalendarEventId?: string;
  googleCalendarSyncedAt?: Date;
}

// Google Calendar Connection
export interface GoogleCalendarConnection {
  _id: string;
  organizationId: ObjectId;
  email: string;
  calendarId: string;
  syncEnabled: boolean;
  lastSyncAt?: Date;
  webhookExpiration?: Date;
  isActive: boolean;
  connectedBy?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventParticipant {
  type: 'internal' | 'contact' | 'external';
  userId?: ObjectId;
  contactId?: ObjectId;
  externalEmail?: string;
  externalName?: string;
  status: ParticipantStatus;
  respondedAt?: Date;
}

export type EventStatus = 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type ParticipantStatus = 'pending' | 'confirmed' | 'declined' | 'tentative';

// Resource (Room, Vehicle, etc.)
export interface Resource extends OrgScopedEntity {
  locationId?: ObjectId;
  name: string;
  type: string;
  capacity?: number;
  description?: string;
  isActive: boolean;
  metadata?: Record<string, unknown>;
}

// Availability Rule
export interface AvailabilityRule extends OrgScopedEntity {
  locationId?: ObjectId;
  resourceId?: ObjectId;
  userId?: ObjectId;
  name: string;
  slots: TimeSlot[];
  excludeDates?: Date[];
  timezone: string;
  isActive: boolean;
  effectiveFrom?: Date;
  effectiveTo?: Date;
}

export interface TimeSlot {
  dayOfWeek: number; // 0-6, Sunday = 0
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

// ============================================================
// MODULE 7: FILES & E-SIGNATURES (DocuSeal)
// ============================================================

// File Type Configuration
export interface FileTypeConfig extends OrgScopedEntity {
  name: string;
  label: string;
  description?: string;
  requiredForWorkflows?: string[];
  defaultVisibility: FileVisibility;
  allowedMimeTypes?: string[];
  maxFileSizeBytes?: number;
  isActive: boolean;
  // E-signature settings
  allowESignature?: boolean;
  defaultTemplateId?: string; // DocuSeal template ID
  metadata?: Record<string, unknown>;
}

// Alias for backward compatibility
export type DocumentTypeConfig = FileTypeConfig;

export type FileVisibility = 'internal' | 'portal_visible';
export type DocumentVisibility = FileVisibility; // Alias for backward compatibility

// E-Signature Status
export type ESignatureStatus = 'none' | 'pending' | 'awaiting' | 'completed' | 'declined' | 'expired';

// Signer information
export interface FileSigner {
  email: string;
  name?: string;
  phone?: string;
  role: string; // e.g., 'First Party', 'Second Party'
  status: 'pending' | 'opened' | 'signed' | 'declined';
  signedAt?: Date;
  submitterId?: number; // DocuSeal submitter ID
  embedSrc?: string; // DocuSeal embed URL for signing
}

// Folder for organizing files
export interface Folder extends OrgScopedEntity {
  name: string;
  parentId?: ObjectId; // For nested folders
  color?: string; // Optional color for folder icon
  createdBy: ObjectId;
}

// File (renamed from Document)
export interface File extends OrgScopedEntity {
  fileTypeId: ObjectId;
  folderId?: ObjectId; // Optional folder organization
  name: string;
  description?: string;
  // Linked entities (one of these)
  contactId?: ObjectId;
  leadId?: ObjectId;
  workflowInstanceId?: ObjectId;
  eventId?: ObjectId;
  invoiceId?: ObjectId;
  assetId?: ObjectId;
  taskId?: ObjectId;
  projectId?: ObjectId;
  // Current version info
  currentVersion: number;
  storagePath: string; // GCS path
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  // Version history
  versions: FileVersion[];
  visibility: FileVisibility;
  uploadedBy: ObjectId;
  tags?: string[];
  // E-Signature fields (DocuSeal integration)
  eSignatureStatus: ESignatureStatus;
  docusealTemplateId?: number; // DocuSeal template ID if created from this file
  docusealSubmissionId?: number; // DocuSeal submission ID when sent for signature
  signers?: FileSigner[];
  sentForSignatureAt?: Date;
  sentForSignatureBy?: ObjectId;
  signedAt?: Date; // When all signers completed
  signedDocumentPath?: string; // Path to the signed version
  metadata?: Record<string, unknown>;
}

// Alias for backward compatibility
export type Document = File;

// File Version
export interface FileVersion {
  versionNumber: number;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: ObjectId;
  uploadedAt: Date;
  isSignedVersion?: boolean;
}

// Alias for backward compatibility
export type DocumentVersion = FileVersion;

// DocuSeal Template
export interface DocuSealTemplate extends OrgScopedEntity {
  docusealId: number; // DocuSeal's template ID
  name: string;
  description?: string;
  sourceFileId?: ObjectId; // Original file used to create template
  roles: string[]; // Signer roles defined in template
  fields: DocuSealTemplateField[];
  isActive: boolean;
  createdFromPdf?: boolean;
  previewUrl?: string;
}

export interface DocuSealTemplateField {
  name: string;
  type: 'text' | 'signature' | 'initials' | 'date' | 'checkbox' | 'image' | 'stamp';
  role: string;
  required: boolean;
}

// DocuSeal Submitter (individual signer in a submission)
export interface DocuSealSubmitter {
  id: number; // DocuSeal submitter ID
  email: string;
  name?: string;
  phone?: string;
  role: string;
  status: 'pending' | 'opened' | 'sent' | 'completed' | 'declined';
  sentAt?: Date;
  openedAt?: Date;
  completedAt?: Date;
  embedSrc?: string; // URL for embedded signing
  values?: Record<string, unknown>; // Field values submitted
}

// DocuSeal Submission (tracking sent documents)
export interface DocuSealSubmission extends OrgScopedEntity {
  docusealId: number; // DocuSeal's submission ID
  templateId: ObjectId; // Our template reference
  templateName?: string; // Denormalized for display
  docusealTemplateId: number;
  fileId?: ObjectId; // Link back to our file
  status: 'pending' | 'awaiting' | 'completed' | 'expired';
  submitters: DocuSealSubmitter[];
  createdBy: ObjectId;
  expireAt?: Date;
  completedAt?: Date;
  auditLogUrl?: string;
  documentUrls?: string[];
}

// ============================================================
// MODULE 8: COMMUNICATION
// ============================================================

export type MessageChannel = 'email' | 'sms' | 'in_app';

// Message Template
export interface MessageTemplate extends OrgScopedEntity {
  name: string;
  channel: MessageChannel;
  subject?: string; // For email
  body: string;
  variables?: string[]; // Available template variables
  isActive: boolean;
  metadata?: Record<string, unknown>;
}

// Message
export interface Message extends OrgScopedEntity {
  channel: MessageChannel;
  recipientType: 'contact' | 'user' | 'external';
  contactId?: ObjectId;
  userId?: ObjectId;
  externalEmail?: string;
  externalPhone?: string;
  templateId?: ObjectId;
  subject?: string;
  body: string;
  status: MessageStatus;
  sentAt?: Date;
  deliveredAt?: Date;
  readAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  externalId?: string; // SendGrid/Twilio ID
  workflowInstanceId?: ObjectId;
  workflowStepId?: string;
  eventId?: ObjectId;
  broadcastCampaignId?: ObjectId;
  sentBy?: ObjectId;
  isAutomated: boolean;
  metadata?: Record<string, unknown>;
}

export type MessageStatus = 'pending' | 'queued' | 'sent' | 'delivered' | 'failed' | 'bounced' | 'read';

// ============================================================
// MODULE 9: FINANCIAL OPERATIONS
// ============================================================

// Invoice
export interface Invoice extends OrgScopedEntity {
  contactId: ObjectId;
  workflowInstanceId?: ObjectId;
  workflowStepId?: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date;
  lineItems: LineItem[];
  subtotal: number; // In cents
  taxTotal: number;
  discountAmount?: number;
  discountDescription?: string;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  paymentTerms?: string;
  notes?: string;
  sentAt?: Date;
  viewedAt?: Date;
  paidAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  createdBy: ObjectId;
  metadata?: Record<string, unknown>;
}

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number; // In cents
  amount: number;
  taxRate?: number; // Percentage
  taxAmount?: number;
  metadata?: Record<string, unknown>;
}

export type InvoiceStatus = 'draft' | 'sent' | 'viewed' | 'partial' | 'paid' | 'overdue' | 'cancelled' | 'refunded';

// Payment
export type PaymentProvider = 'stripe' | 'authorize_net';

export interface Payment extends OrgScopedEntity {
  invoiceId: ObjectId;
  contactId: ObjectId;
  amount: number; // In cents
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  paymentProvider?: PaymentProvider;
  // Stripe integration
  stripePaymentIntentId?: string;
  stripeChargeId?: string;
  stripeRefundId?: string;
  // Authorize.Net integration
  authorizeNetTransactionId?: string;
  authorizeNetRefundTransactionId?: string;
  // Card details
  cardBrand?: string;
  cardLast4?: string;
  processedAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  refundedAt?: Date;
  refundAmount?: number;
  refundReason?: string;
  recordedBy?: ObjectId;
  isPortalPayment: boolean;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export type PaymentMethod = 'card' | 'bank_transfer' | 'cash' | 'check' | 'other';
export type PaymentStatus = 'pending' | 'processing' | 'succeeded' | 'failed' | 'refunded' | 'partially_refunded';

// ============================================================
// MODULE 10: INVENTORY & ASSETS
// ============================================================

// Asset Type Configuration
export interface AssetType extends OrgScopedEntity {
  name: string;
  description?: string;
  singularLabel: string;
  pluralLabel: string;
  attributeSchema: AssetAttributeField[];
  isSchedulable: boolean;
  defaultDuration?: number;
  trackInventory: boolean;
  color: string;
  icon?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AssetAttributeField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'select';
  required: boolean;
  options?: string[]; // For select type
  defaultValue?: unknown;
}

// Asset Value History Entry (for tracking appreciation/depreciation)
export interface AssetValueHistoryEntry {
  date: Date;
  value: number; // In cents
  reason?: string; // e.g., "appraisal", "market adjustment", "depreciation"
  notes?: string;
  recordedBy?: ObjectId;
}

// Asset
export interface Asset extends OrgScopedEntity {
  assetTypeId: ObjectId;
  locationId?: ObjectId;
  parentAssetId?: ObjectId; // For sub-assets (e.g., Unit belongs to Property)
  name: string;
  code?: string; // Serial number, VIN, etc.
  description?: string;
  attributes: Record<string, unknown>;
  status: AssetStatus;
  assignedToContactId?: ObjectId;
  assignedAt?: Date;
  assignmentNotes?: string;
  isSchedulable: boolean;
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel?: number;
  lastMaintenanceDate?: Date;
  nextMaintenanceDate?: Date;
  maintenanceNotes?: string;
  purchaseDate?: Date;
  purchasePrice?: number;
  currentValue?: number;
  valueHistory?: AssetValueHistoryEntry[]; // Track value changes over time
  currentWorkflowInstanceId?: ObjectId;
  tags?: string[];
  isActive: boolean;
  retiredAt?: Date;
  retiredReason?: string;
  metadata?: Record<string, unknown>;
  // Populated fields
  childAssets?: Asset[]; // Populated when fetching with children
}

export type AssetStatus = 'available' | 'in_use' | 'maintenance' | 'reserved' | 'retired';

// Inventory Item (Optional lightweight)
export interface InventoryItem extends OrgScopedEntity {
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unit: string;
  status: InventoryStatus;
  locationId?: ObjectId;
  reorderLevel?: number;
  costPerUnit?: number;
  category?: string;
  metadata?: Record<string, unknown>;
}

export type InventoryStatus = 'in_stock' | 'low' | 'out_of_stock';

// ============================================================
// MODULE 14: EMAIL MARKETING / BROADCAST
// ============================================================

// Broadcast Campaign
export interface BroadcastCampaign extends OrgScopedEntity {
  name: string;
  channel: 'email'; // Only email in V1
  audienceDefinition: AudienceDefinition;
  templateId: ObjectId;
  status: CampaignStatus;
  scheduledFor?: Date;
  sentAt?: Date;
  recipientCount?: number;
}

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled';

export interface AudienceDefinition {
  filters: AudienceFilter[];
}

export interface AudienceFilter {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than' | 'in';
  value: unknown;
}

// ============================================================
// MODULE 15: INTEGRATIONS
// ============================================================

// Integration Configuration
export interface IntegrationConfig extends OrgScopedEntity {
  provider: IntegrationProvider;
  status: 'active' | 'disabled' | 'error';
  credentials: Record<string, unknown>; // Encrypted
  scope: string[];
  lastSyncAt?: Date;
  lastError?: string;
}

export type IntegrationProvider =
  | 'stripe'
  | 'authorize_net'
  | 'sendgrid'
  | 'twilio'
  | 'google_calendar'
  | 'outlook_calendar';

// ============================================================
// API TYPES
// ============================================================

// API Response
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ResponseMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ResponseMeta {
  page?: number;
  limit?: number;
  total?: number;
  hasMore?: boolean;
}

// Pagination
export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// Auth
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JWTPayload {
  userId: string;
  userType: 'user' | 'external_user';
  organizationId: string;
  roleId: string;
  capabilities: Capability[];
  contactId?: string; // For portal users (external_user)
  iat: number;
  exp: number;
}

// ============================================================
// USAGE LIMITS
// ============================================================

export interface UsageCounters extends OrgScopedEntity {
  emailsSentThisMonth: number;
  smsSentThisMonth: number;
  storageUsedBytes: number;
  activeUsers: number;
  contactCount: number;
  workflowTemplateCount: number;
  monthResetDate: Date;
}

// Global usage limits (fallback defaults)
export const USAGE_LIMITS = {
  maxInternalUsers: 20,
  maxContacts: 30000,
  maxStorageBytes: 10 * 1024 * 1024 * 1024, // 10 GB
  maxEmailsPerMonth: 5000,
  maxSmsPerMonth: 500,
  maxWorkflowTemplates: 10,
} as const;

// Per-plan usage limits
export type PlanId = 'launch' | 'business' | 'enterprise';

export interface PlanLimits {
  maxUsers: number;
  maxContacts: number;
  maxStorageBytes: number;
  maxEmailsPerMonth: number;
  maxSmsPerMonth: number;
  maxWorkflowTemplates: number;
  trialDays: number;
}

export const PLAN_USAGE_LIMITS: Record<PlanId, PlanLimits> = {
  launch: {
    maxUsers: 2,
    maxContacts: 1000,
    maxStorageBytes: 5 * 1024 * 1024 * 1024, // 5 GB
    maxEmailsPerMonth: 1000,
    maxSmsPerMonth: 100,
    maxWorkflowTemplates: 5,
    trialDays: 14,
  },
  business: {
    maxUsers: Infinity,
    maxContacts: 30000,
    maxStorageBytes: 50 * 1024 * 1024 * 1024, // 50 GB
    maxEmailsPerMonth: 10000,
    maxSmsPerMonth: 1000,
    maxWorkflowTemplates: 50,
    trialDays: 14,
  },
  enterprise: {
    maxUsers: Infinity,
    maxContacts: Infinity,
    maxStorageBytes: Infinity,
    maxEmailsPerMonth: Infinity,
    maxSmsPerMonth: Infinity,
    maxWorkflowTemplates: Infinity,
    trialDays: 0,
  },
} as const;

/**
 * Get usage limits for a specific plan
 * Falls back to global USAGE_LIMITS if plan is not recognized
 */
export function getPlanLimits(planId?: PlanId | string | null): PlanLimits {
  if (planId && planId in PLAN_USAGE_LIMITS) {
    return PLAN_USAGE_LIMITS[planId as PlanId];
  }
  // Default to launch plan limits for safety
  return PLAN_USAGE_LIMITS.launch;
}

// ============================================================
// MODULE CONFIGURATION & CUSTOMIZATION
// ============================================================

// Built-in module identifiers
export type CoreModuleId =
  | 'dashboard'
  | 'emails'
  | 'crm'
  | 'messages'
  | 'tools'
  | 'forms'
  | 'financials'
  | 'contacts'
  | 'assets'
  | 'tasks'
  | 'calendar'
  | 'files'
  | 'invoices'
  | 'workflows'
  | 'reports'
  | 'portal' // Client portal (settings/config + optional sidebar link)
  | 'appointments' // Appointment booking & scheduling system
  | 'signatures' // E-signatures with DocuSeal integration
  | 'meetings' // Meeting scheduling and tracking
  | 'tickets' // Support tickets and issue tracking
  | 'projects'; // Project management and tracking

// Module configuration - customize built-in modules
export interface ModuleConfig extends OrgScopedEntity {
  moduleId: CoreModuleId;
  enabled: boolean;
  // Custom labels
  singularLabel: string; // e.g., "Tenant" instead of "Contact"
  pluralLabel: string; // e.g., "Tenants" instead of "Contacts"
  // Custom icon (lucide icon name)
  icon?: string;
  // Navigation order
  sortOrder: number;
  // Custom fields for this module's entities
  customFields: CustomFieldDefinition[];
  // Custom tabs/sections for detail views
  customTabs: CustomTabDefinition[];
}

// View settings for custom modules
export type CustomModuleViewType = 'list' | 'cards';

export interface CustomModuleViewSettings {
  defaultView: CustomModuleViewType;
  cardFields?: string[]; // Field keys to display on cards
  listFields?: string[]; // Field keys to display in list columns
}

// Custom module - user-defined modules
export interface CustomModule extends OrgScopedEntity {
  name: string; // Internal identifier
  singularLabel: string;
  pluralLabel: string;
  description?: string;
  icon?: string;
  color?: string;
  sortOrder: number;
  enabled: boolean;
  // Schema definition
  fields: CustomFieldDefinition[];
  // Relationships to other entities
  allowedRelationships: CustomRelationshipConfig[];
  // Tabs on detail view
  tabs: CustomTabDefinition[];
  // View settings
  viewSettings?: CustomModuleViewSettings;
  // Permissions
  requiredCapability?: Capability;
}

// Custom field definition (reusable across modules)
export interface CustomFieldDefinition {
  key: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  // For select/multiselect types
  options?: CustomFieldOption[];
  // For number type
  min?: number;
  max?: number;
  step?: number;
  // For text type
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  // Conditional visibility
  showWhen?: {
    field: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'is_empty' | 'is_not_empty';
    value?: unknown;
  };
  // Display settings
  sortOrder: number;
  section?: string; // Group fields into sections
  width?: 'full' | 'half' | 'third';
}

export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'email'
  | 'phone'
  | 'url'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'select'
  | 'multiselect'
  | 'user' // User picker
  | 'contact' // Contact picker
  | 'asset' // Asset picker
  | 'file'
  | 'image';

export interface CustomFieldOption {
  value: string;
  label: string;
  color?: string;
}

// Custom tab/section for entity detail views
export interface CustomTabDefinition {
  key: string;
  label: string;
  icon?: string;
  sortOrder: number;
  enabled: boolean;
  // Content type
  type: 'fields' | 'related_list' | 'activity_log' | 'custom';
  // For 'fields' type - which fields to show
  fieldKeys?: string[];
  // For 'related_list' type - relationship config
  relatedConfig?: {
    relatedModuleId: string; // 'contacts', 'assets', or custom module name
    relationshipType: string;
    displayFields: string[];
    allowCreate: boolean;
    allowLink: boolean;
  };
}

// Relationship configuration for custom modules
export interface CustomRelationshipConfig {
  targetModuleId: string; // 'contacts', 'assets', or custom module name
  relationshipType: string; // e.g., 'tenant_of', 'owns', 'assigned_to'
  label: string; // Display label
  reverseLabel?: string; // Label shown on the other side
  cardinality: 'one_to_one' | 'one_to_many' | 'many_to_many';
}

// Label override configuration
export interface LabelConfig extends OrgScopedEntity {
  // Core entity label overrides
  labels: {
    [key: string]: {
      singular: string;
      plural: string;
    };
  };
  // Status/state label overrides
  statusLabels: {
    [entityType: string]: {
      [statusKey: string]: string;
    };
  };
  // Field label overrides
  fieldLabels: {
    [entityType: string]: {
      [fieldKey: string]: string;
    };
  };
}

// Default module configurations by industry
export const INDUSTRY_DEFAULTS: Record<IndustryType, Partial<Record<CoreModuleId, { singular: string; plural: string }>>> = {
  property_management: {
    contacts: { singular: 'Tenant', plural: 'Tenants' },
    assets: { singular: 'Unit', plural: 'Units' },
  },
  real_estate: {
    contacts: { singular: 'Client', plural: 'Clients' },
    assets: { singular: 'Property', plural: 'Properties' },
  },
  behavioral_health: {
    contacts: { singular: 'Patient', plural: 'Patients' },
    calendar: { singular: 'Session', plural: 'Sessions' },
  },
  home_services: {
    contacts: { singular: 'Customer', plural: 'Customers' },
    assets: { singular: 'Equipment', plural: 'Equipment' },
  },
  professional_services: {
    contacts: { singular: 'Client', plural: 'Clients' },
    tasks: { singular: 'Matter', plural: 'Matters' },
  },
  legal: {
    contacts: { singular: 'Client', plural: 'Clients' },
    tasks: { singular: 'Matter', plural: 'Matters' },
  },
  accounting: {
    contacts: { singular: 'Client', plural: 'Clients' },
  },
  fitness_wellness: {
    contacts: { singular: 'Member', plural: 'Members' },
    calendar: { singular: 'Class', plural: 'Classes' },
  },
  auto_repair: {
    contacts: { singular: 'Customer', plural: 'Customers' },
    assets: { singular: 'Vehicle', plural: 'Vehicles' },
  },
  coworking: {
    contacts: { singular: 'Member', plural: 'Members' },
    assets: { singular: 'Space', plural: 'Spaces' },
  },
  financial_services: {
    contacts: { singular: 'Client', plural: 'Clients' },
    assets: { singular: 'Loan', plural: 'Loans' },
  },
  salon: {
    contacts: { singular: 'Client', plural: 'Clients' },
    calendar: { singular: 'Appointment', plural: 'Appointments' },
  },
  other: {},
};

// ============================================================
// MODULE 16: PORTAL CONFIGURATION
// ============================================================

// Portal feature toggles
export interface PortalFeatures {
  documents: boolean;
  schedule: boolean;
  messages: boolean;
  invoices: boolean;
  assets: boolean;
  forms: boolean;
}

// Portal branding customization
export interface PortalBranding {
  welcomeTitle?: string;
  welcomeMessage?: string;
  logoPosition: 'left' | 'center';
  showPoweredBy: boolean;
  customCss?: string;
  // Theme options
  theme: 'dark' | 'light' | 'auto';
  accentColor?: string;
  // Login page
  loginBackgroundUrl?: string;
  loginLogoUrl?: string;
  loginHeadline?: string;
  loginSubheadline?: string;
  // Support info
  supportEmail?: string;
  supportPhone?: string;
  supportUrl?: string;
  // Terms and privacy
  termsUrl?: string;
  privacyUrl?: string;
  // Custom footer text
  footerText?: string;
}

// Portal notification settings
export interface PortalNotifications {
  sendWelcomeEmail: boolean;
  welcomeEmailSubject?: string;
  welcomeEmailBody?: string;
  sendPasswordResetEmail: boolean;
  notifyOnNewDocument: boolean;
  notifyOnNewInvoice: boolean;
  notifyOnEventReminder: boolean;
  notifyOnMessage: boolean;
}

// Portal configuration
export interface PortalConfig extends OrgScopedEntity {
  enabled: boolean;
  subdomain?: string;
  customDomain?: string;
  features: PortalFeatures;
  branding: PortalBranding;
  notifications: PortalNotifications;
  requirePasswordChange: boolean;
  sessionTimeoutMinutes: number;
  allowSelfRegistration: boolean;
  autoCreateOnContactCreate: boolean;
  defaultPortalRoleId?: ObjectId;
}

// ============================================================
// MODULE 17: NOTIFICATIONS
// ============================================================

// Types of notifications
export type NotificationType =
  // Contact/CRM notifications
  | 'new_contact'
  | 'contact_state_change'
  | 'contact_assigned'
  // Sales notifications
  | 'new_lead'
  | 'lead_converted'
  | 'deal_won'
  | 'deal_lost'
  // Task notifications
  | 'task_assigned'
  | 'task_due_soon'
  | 'task_overdue'
  | 'task_completed'
  // Calendar notifications
  | 'event_reminder'
  | 'event_cancelled'
  | 'event_rescheduled'
  // Document notifications
  | 'document_uploaded'
  | 'document_signed'
  | 'signature_requested'
  // Financial notifications
  | 'invoice_created'
  | 'invoice_paid'
  | 'invoice_overdue'
  | 'payment_received'
  // Workflow notifications
  | 'workflow_started'
  | 'workflow_step_ready'
  | 'workflow_completed'
  | 'workflow_failed'
  // Portal notifications
  | 'portal_user_login'
  | 'portal_message_received'
  // System notifications
  | 'daily_digest'
  | 'weekly_report';

// Channel preferences for each notification type
export interface NotificationChannels {
  email: boolean;
  inApp: boolean;
}

// Individual notification setting
export interface NotificationSetting {
  type: NotificationType;
  enabled: boolean;
  channels: NotificationChannels;
}

// User notification preferences
export interface NotificationPreference extends OrgScopedEntity {
  userId: ObjectId;
  globalEmailEnabled: boolean;
  globalInAppEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  timezone: string;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string;
  weeklyReportEnabled: boolean;
  weeklyReportDay: number;
  settings: NotificationSetting[];
}

// In-app notification record
export interface Notification extends OrgScopedEntity {
  userId: ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: ObjectId;
  link?: string;
  read: boolean;
  readAt?: Date;
  emailSent: boolean;
  emailSentAt?: Date;
  triggeredBy?: ObjectId;
  metadata?: Record<string, unknown>;
}

// ============================================================
// MODULE 16: HUMAN RESOURCES (HR)
// ============================================================

// ---------- Common HR Types ----------

export interface HRAddress {
  street1?: string;
  street2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface HREmergencyContact {
  name: string;
  relationship?: string;
  phone: string;
  email?: string;
  isPrimary?: boolean;
}

// ---------- Employee ----------

export type EmploymentType = 'full_time' | 'part_time' | 'contractor' | 'intern' | 'temporary';
export type EmploymentStatus = 'active' | 'inactive' | 'on_leave' | 'terminated' | 'pending';
export type PayFrequency = 'weekly' | 'bi_weekly' | 'semi_monthly' | 'monthly';
export type PayType = 'salary' | 'hourly';
export type Gender = 'male' | 'female' | 'non_binary' | 'prefer_not_to_say' | 'other';
export type MaritalStatus = 'single' | 'married' | 'divorced' | 'widowed' | 'domestic_partnership';
export type TerminationType = 'voluntary' | 'involuntary' | 'retirement' | 'layoff';

export interface EmployeeCompensation {
  baseSalary?: number;
  payFrequency?: PayFrequency;
  currency?: string;
  effectiveDate?: Date;
  payType?: PayType;
  hourlyRate?: number;
}

export interface EmployeeBankAccount {
  bankName?: string;
  accountType?: 'checking' | 'savings';
  routingNumber?: string;
  accountNumberLast4?: string;
  isPrimary?: boolean;
  percentage?: number;
}

export interface EmployeeCertification {
  name: string;
  issuingOrganization?: string;
  issueDate?: Date;
  expirationDate?: Date;
  credentialId?: string;
}

export interface EmployeeEducation {
  institution?: string;
  degree?: string;
  fieldOfStudy?: string;
  graduationDate?: Date;
}

export interface Employee extends OrgScopedEntity {
  employeeNumber: string;
  userId?: ObjectId;
  firstName: string;
  lastName: string;
  middleName?: string;
  preferredName?: string;
  email: string;
  workEmail?: string;
  phone?: string;
  workPhone?: string;
  dateOfBirth?: Date;
  gender?: Gender;
  pronouns?: string;
  nationality?: string;
  maritalStatus?: MaritalStatus;
  photoUrl?: string;
  homeAddress?: HRAddress;
  mailingAddress?: HRAddress;
  emergencyContacts?: HREmergencyContact[];
  employmentType?: EmploymentType;
  employmentStatus?: EmploymentStatus;
  hireDate?: Date;
  startDate?: Date;
  terminationDate?: Date;
  terminationReason?: string;
  terminationType?: TerminationType;
  rehireEligible?: boolean;
  jobProfileId?: ObjectId;
  jobTitle?: string;
  departmentId?: ObjectId;
  locationId?: ObjectId;
  managerId?: ObjectId;
  workSchedule?: {
    type?: 'standard' | 'flexible' | 'shift' | 'compressed';
    hoursPerWeek?: number;
    timezone?: string;
  };
  isRemote?: boolean;
  remoteWorkLocation?: string;
  compensation?: EmployeeCompensation;
  bankAccounts?: EmployeeBankAccount[];
  taxInfo?: {
    ssn?: string;
    federalFilingStatus?: string;
    federalAllowances?: number;
    stateFilingStatus?: string;
    stateAllowances?: number;
    additionalWithholding?: number;
  };
  workAuthorization?: {
    authorized?: boolean;
    type?: string;
    visaType?: string;
    visaExpirationDate?: Date;
    i9Verified?: boolean;
    i9VerifiedDate?: Date;
  };
  skills?: string[];
  certifications?: EmployeeCertification[];
  education?: EmployeeEducation[];
  customFields?: Record<string, unknown>;
  tags?: string[];
  notes?: string;
}

// ---------- Department ----------

export interface HRDepartment extends OrgScopedEntity {
  name: string;
  code?: string;
  description?: string;
  parentDepartmentId?: ObjectId;
  level?: number;
  headId?: ObjectId;
  deputyHeadId?: ObjectId;
  primaryLocationId?: ObjectId;
  costCenterId?: string;
  costCenterName?: string;
  annualBudget?: number;
  headcountBudget?: number;
  color?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
  customFields?: Record<string, unknown>;
}

// ---------- Job Profile ----------

export interface CompensationRange {
  minSalary?: number;
  midSalary?: number;
  maxSalary?: number;
  currency?: string;
}

export type JobCategory = 'individual_contributor' | 'manager' | 'executive';

export interface HRJobProfile extends OrgScopedEntity {
  title: string;
  code?: string;
  description?: string;
  summary?: string;
  jobFamily?: string;
  jobLevel?: string;
  jobCategory?: JobCategory;
  departmentId?: ObjectId;
  requirements?: {
    minEducation?: string;
    minExperience?: number;
    requiredSkills?: string[];
    preferredSkills?: string[];
    certifications?: string[];
    languages?: Array<{
      language: string;
      proficiency: 'basic' | 'intermediate' | 'fluent' | 'native';
    }>;
  };
  responsibilities?: string[];
  keyResults?: string[];
  compensationGrade?: string;
  compensationRange?: CompensationRange;
  bonusEligible?: boolean;
  bonusTargetPercent?: number;
  equityEligible?: boolean;
  equityRange?: { min?: number; max?: number };
  allowedWorkTypes?: Array<'remote' | 'hybrid' | 'onsite'>;
  travelRequired?: boolean;
  travelPercent?: number;
  employmentTypes?: EmploymentType[];
  exemptStatus?: 'exempt' | 'non_exempt';
  approvalRequired?: boolean;
  approverIds?: ObjectId[];
  isActive?: boolean;
  effectiveDate?: Date;
  expirationDate?: Date;
  version?: number;
  previousVersionId?: ObjectId;
  customFields?: Record<string, unknown>;
}

// ---------- Job Requisition ----------

export type RequisitionStatus = 'draft' | 'pending_approval' | 'approved' | 'open' | 'on_hold' | 'filled' | 'cancelled' | 'closed';
export type RequisitionPriority = 'low' | 'medium' | 'high' | 'urgent';
export type RequisitionType = 'new_position' | 'backfill' | 'expansion' | 'reorg';
export type WorkArrangement = 'remote' | 'hybrid' | 'onsite';

export interface HRJobRequisition extends OrgScopedEntity {
  requisitionNumber: string;
  title: string;
  description?: string;
  jobProfileId?: ObjectId;
  departmentId: ObjectId;
  locationId?: ObjectId;
  reportingToId?: ObjectId;
  recruiterId?: ObjectId;
  openPositions?: number;
  filledPositions?: number;
  employmentType?: EmploymentType;
  workArrangement?: WorkArrangement;
  budgetedSalaryMin?: number;
  budgetedSalaryMax?: number;
  compensationGrade?: string;
  currency?: string;
  targetStartDate?: Date;
  targetFillDate?: Date;
  postingDate?: Date;
  closingDate?: Date;
  status?: RequisitionStatus;
  priority?: RequisitionPriority;
  approvals?: Array<{
    approverId: ObjectId;
    approverName?: string;
    status: 'pending' | 'approved' | 'rejected';
    comments?: string;
    approvedAt?: Date;
  }>;
  isPostedInternally?: boolean;
  isPostedExternally?: boolean;
  externalJobBoards?: string[];
  careerPagePublished?: boolean;
  hiringTeam?: Array<{
    employeeId: ObjectId;
    role: 'hiring_manager' | 'recruiter' | 'interviewer' | 'coordinator';
  }>;
  interviewStages?: Array<{
    name: string;
    order: number;
    interviewerIds?: ObjectId[];
    duration?: number;
    type?: 'phone_screen' | 'video' | 'onsite' | 'technical' | 'panel' | 'final';
  }>;
  requisitionType?: RequisitionType;
  justification?: string;
  costCenterId?: string;
  budgetApproved?: boolean;
  totalApplicants?: number;
  totalInterviewed?: number;
  daysOpen?: number;
  createdById?: ObjectId;
  customFields?: Record<string, unknown>;
}

// ---------- Candidate ----------

export type CandidateStage = 'new' | 'screening' | 'phone_screen' | 'interview' | 'technical' | 'final_interview' | 'offer' | 'hired' | 'rejected' | 'withdrawn';
export type InterviewType = 'phone_screen' | 'video' | 'onsite' | 'technical' | 'panel' | 'final';
export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';
export type InterviewRecommendation = 'strong_hire' | 'hire' | 'no_hire' | 'strong_no_hire';
export type OfferStatus = 'pending' | 'extended' | 'accepted' | 'declined' | 'expired' | 'withdrawn';

export interface CandidateInterview {
  scheduledAt?: Date;
  duration?: number;
  type?: InterviewType;
  interviewerIds?: ObjectId[];
  location?: string;
  meetingLink?: string;
  status?: InterviewStatus;
  feedback?: Array<{
    interviewerId: ObjectId;
    rating?: number;
    recommendation?: InterviewRecommendation;
    strengths?: string[];
    concerns?: string[];
    notes?: string;
    submittedAt?: Date;
  }>;
  notes?: string;
}

export interface CandidateOffer {
  status?: OfferStatus;
  salary?: number;
  bonus?: number;
  equity?: number;
  startDate?: Date;
  expirationDate?: Date;
  extendedAt?: Date;
  respondedAt?: Date;
  declineReason?: string;
  offerLetterFileId?: ObjectId;
  signedOfferFileId?: ObjectId;
  notes?: string;
}

export interface HRCandidate extends OrgScopedEntity {
  requisitionId: ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: HRAddress;
  currentTitle?: string;
  currentCompany?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  websiteUrl?: string;
  resumeFileId?: ObjectId;
  resumeText?: string;
  coverLetterFileId?: ObjectId;
  coverLetterText?: string;
  applicationDate?: Date;
  source?: string;
  sourceDetails?: string;
  referredById?: ObjectId;
  stage?: CandidateStage;
  stageChangedAt?: Date;
  recruiterId?: ObjectId;
  interviews?: CandidateInterview[];
  assessments?: Array<{
    name: string;
    type: 'skills' | 'personality' | 'cognitive' | 'coding' | 'custom';
    score?: number;
    maxScore?: number;
    percentile?: number;
    completedAt?: Date;
    externalId?: string;
    results?: Record<string, unknown>;
  }>;
  overallRating?: number;
  skillRatings?: Array<{ skill: string; rating: number }>;
  offer?: CandidateOffer;
  previousStages?: Array<{
    stage?: CandidateStage;
    enteredAt?: Date;
    exitedAt?: Date;
    duration?: number;
  }>;
  rejectionReason?: string;
  rejectionNotes?: string;
  rejectedAt?: Date;
  rejectedById?: ObjectId;
  withdrawalReason?: string;
  withdrawnAt?: Date;
  hiredAt?: Date;
  employeeId?: ObjectId;
  notes?: Array<{
    content: string;
    authorId: ObjectId;
    createdAt: Date;
    isPrivate?: boolean;
  }>;
  tags?: string[];
  addToTalentPool?: boolean;
  talentPoolCategories?: string[];
  totalExperienceYears?: number;
  workHistory?: Array<{
    company: string;
    title: string;
    startDate?: Date;
    endDate?: Date;
    isCurrent?: boolean;
    description?: string;
  }>;
  education?: EmployeeEducation[];
  customFields?: Record<string, unknown>;
}

// ---------- Performance Review ----------

export type ReviewStatus = 'not_started' | 'self_review_pending' | 'self_review_complete' | 'manager_review_pending' | 'manager_review_complete' | 'calibration' | 'acknowledged' | 'completed';

export interface HRPerformanceReview extends OrgScopedEntity {
  reviewCycleId: ObjectId;
  employeeId: ObjectId;
  reviewerId: ObjectId;
  periodStart: Date;
  periodEnd: Date;
  status?: ReviewStatus;
  selfReview?: {
    completedAt?: Date;
    accomplishments?: string;
    challenges?: string;
    developmentAreas?: string;
    careerGoals?: string;
    feedback?: string;
    overallRating?: number;
  };
  managerReview?: {
    completedAt?: Date;
    accomplishments?: string;
    areasForImprovement?: string;
    overallComments?: string;
    overallRating?: number;
    ratingJustification?: string;
  };
  competencyRatings?: Array<{
    competencyId?: ObjectId;
    competencyName?: string;
    selfRating?: number;
    selfComments?: string;
    managerRating?: number;
    managerComments?: string;
    finalRating?: number;
  }>;
  goalRatings?: Array<{
    goalId?: ObjectId;
    goalTitle?: string;
    targetMetric?: string;
    actualResult?: string;
    weight?: number;
    selfRating?: number;
    selfComments?: string;
    managerRating?: number;
    managerComments?: string;
    finalRating?: number;
  }>;
  peerFeedback?: Array<{
    peerId?: ObjectId;
    peerName?: string;
    relationship?: 'peer' | 'direct_report' | 'cross_functional' | 'external';
    ratings?: Array<{ dimension: string; rating: number; comments?: string }>;
    overallComments?: string;
    submittedAt?: Date;
    isAnonymous?: boolean;
  }>;
  finalRating?: {
    overall?: number;
    label?: string;
    calibratedRating?: number;
    calibrationNotes?: string;
    calibratedAt?: Date;
    calibratedById?: ObjectId;
  };
  recommendations?: {
    meritIncrease?: { recommended?: boolean; percentage?: number; justification?: string };
    promotion?: { recommended?: boolean; targetJobProfileId?: ObjectId; justification?: string };
    bonus?: { recommended?: boolean; amount?: number; percentage?: number; justification?: string };
    developmentPlan?: string;
    trainingRecommendations?: string[];
  };
  developmentPlan?: {
    strengthsToLeverage?: string[];
    areasToImprove?: string[];
    developmentActions?: Array<{
      action: string;
      targetDate?: Date;
      resources?: string;
      status?: 'planned' | 'in_progress' | 'completed';
    }>;
    careerPath?: string;
    nextRoleTarget?: string;
  };
  acknowledgment?: {
    employeeAcknowledgedAt?: Date;
    employeeComments?: string;
    managerSignedAt?: Date;
    hrApprovedAt?: Date;
    hrApproverId?: ObjectId;
  };
  dueDate?: Date;
  completedAt?: Date;
  lockedAt?: Date;
  customFields?: Record<string, unknown>;
}

// ---------- Goal ----------

export type GoalType = 'individual' | 'team' | 'department' | 'organization';
export type GoalStatus = 'draft' | 'active' | 'on_track' | 'at_risk' | 'behind' | 'completed' | 'cancelled';
export type GoalVisibility = 'private' | 'manager' | 'team' | 'department' | 'organization';

export interface HRGoal extends OrgScopedEntity {
  employeeId: ObjectId;
  title: string;
  description?: string;
  type?: GoalType;
  category?: string;
  parentGoalId?: ObjectId;
  alignedToObjectiveId?: ObjectId;
  departmentId?: ObjectId;
  keyResults?: Array<{
    title: string;
    targetValue?: number;
    currentValue?: number;
    unit?: string;
    startingValue?: number;
  }>;
  measurementCriteria?: string;
  successCriteria?: string;
  startDate?: Date;
  dueDate: Date;
  completedAt?: Date;
  weight?: number;
  status?: GoalStatus;
  progress?: number;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  visibility?: GoalVisibility;
  reviewCycleId?: ObjectId;
  checkIns?: Array<{
    date: Date;
    progress: number;
    notes?: string;
    createdById?: ObjectId;
    keyResultUpdates?: Array<{
      keyResultIndex: number;
      previousValue: number;
      newValue: number;
    }>;
  }>;
  managerFeedback?: Array<{
    feedback: string;
    rating?: number;
    createdAt: Date;
    createdById?: ObjectId;
  }>;
  finalAssessment?: {
    rating?: number;
    achievementPercent?: number;
    assessorId?: ObjectId;
    comments?: string;
    assessedAt?: Date;
  };
  requiresApproval?: boolean;
  approval?: {
    status?: 'pending' | 'approved' | 'rejected';
    approverId?: ObjectId;
    approvedAt?: Date;
    comments?: string;
  };
  tags?: string[];
  customFields?: Record<string, unknown>;
}

// ---------- Compensation Plan ----------

export type CompensationChangeReason = 'hire' | 'promotion' | 'merit_increase' | 'market_adjustment' | 'transfer' | 'demotion' | 'correction' | 'annual_review' | 'equity_refresh';
export type EquityGrantType = 'stock_option' | 'rsu' | 'espp';
export type EquityGrantStatus = 'pending' | 'active' | 'fully_vested' | 'cancelled' | 'exercised';

export interface HRCompensationPlan extends OrgScopedEntity {
  employeeId: ObjectId;
  effectiveDate: Date;
  endDate?: Date;
  baseSalary: number;
  currency?: string;
  payFrequency?: PayFrequency;
  payType?: PayType;
  hourlyRate?: number;
  compensationGrade?: string;
  compensationStep?: number;
  compaRatio?: number;
  bonusEligible?: boolean;
  bonusTargetPercent?: number;
  bonusMaxPercent?: number;
  bonusPlanName?: string;
  equityEligible?: boolean;
  equityGrants?: Array<{
    type: EquityGrantType;
    grantDate?: Date;
    vestingStartDate?: Date;
    vestingSchedule?: string;
    totalShares?: number;
    vestedShares?: number;
    strikePrice?: number;
    status?: EquityGrantStatus;
  }>;
  changeReason?: CompensationChangeReason;
  changeNotes?: string;
  previousSalary?: number;
  percentChange?: number;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  approvedById?: ObjectId;
  approvedAt?: Date;
  status?: 'active' | 'future' | 'expired';
  createdById?: ObjectId;
  customFields?: Record<string, unknown>;
}

// ---------- Benefit Plan ----------

export type BenefitPlanType = 'medical' | 'dental' | 'vision' | 'life_insurance' | 'disability' | 'retirement_401k' | 'hsa' | 'fsa' | 'commuter' | 'wellness' | 'other';
export type CoverageType = 'employee_only' | 'employee_spouse' | 'employee_children' | 'family';

export interface HRBenefitPlan extends OrgScopedEntity {
  name: string;
  code?: string;
  description?: string;
  type: BenefitPlanType;
  category?: string;
  provider?: string;
  providerPlanId?: string;
  providerContact?: string;
  providerPhone?: string;
  providerWebsite?: string;
  coverageOptions?: Array<{
    name: string;
    code?: string;
    coverageType?: CoverageType;
    employeeCost?: number;
    employerCost?: number;
    annualDeductible?: number;
    outOfPocketMax?: number;
    coinsurance?: number;
    details?: Record<string, unknown>;
  }>;
  eligibility?: {
    waitingPeriodDays?: number;
    minHoursPerWeek?: number;
    employmentTypes?: EmploymentType[];
    jobLevels?: string[];
    departments?: ObjectId[];
  };
  planYear?: number;
  effectiveDate?: Date;
  terminationDate?: Date;
  openEnrollmentStart?: Date;
  openEnrollmentEnd?: Date;
  contributionLimits?: {
    employeeAnnualMax?: number;
    employerMatchPercent?: number;
    employerMatchMaxPercent?: number;
    catchUpAllowed?: boolean;
    catchUpAmount?: number;
    catchUpAge?: number;
  };
  isActive?: boolean;
  summaryPlanDescriptionUrl?: string;
  benefitsGuideUrl?: string;
  customFields?: Record<string, unknown>;
}

// ---------- Benefit Enrollment ----------

export type EnrollmentType = 'new_hire' | 'open_enrollment' | 'qualifying_life_event' | 'late_enrollment';
export type EnrollmentStatus = 'pending' | 'active' | 'terminated' | 'waived' | 'declined';
export type DependentRelationship = 'spouse' | 'domestic_partner' | 'child' | 'other';

export interface HRBenefitEnrollment extends OrgScopedEntity {
  employeeId: ObjectId;
  benefitPlanId: ObjectId;
  coverageOptionCode?: string;
  effectiveDate: Date;
  terminationDate?: Date;
  enrollmentDate?: Date;
  enrollmentType?: EnrollmentType;
  qualifyingEvent?: {
    type?: string;
    eventDate?: Date;
    documentation?: string;
  };
  dependents?: Array<{
    firstName: string;
    lastName: string;
    relationship: DependentRelationship;
    dateOfBirth?: Date;
    ssn?: string;
    effectiveDate?: Date;
    terminationDate?: Date;
  }>;
  employeeCostPerPeriod?: number;
  employerCostPerPeriod?: number;
  contribution?: {
    amount?: number;
    percentage?: number;
    annualAmount?: number;
    employerMatch?: number;
    catchUpAmount?: number;
  };
  status?: EnrollmentStatus;
  waivedReason?: string;
  beneficiaries?: Array<{
    firstName: string;
    lastName: string;
    relationship?: string;
    percentage?: number;
    isPrimary?: boolean;
    contingent?: boolean;
    dateOfBirth?: Date;
    address?: HRAddress;
  }>;
  electionFormFileId?: ObjectId;
  acknowledgedAt?: Date;
  signatureUrl?: string;
  customFields?: Record<string, unknown>;
}

// ---------- Payroll Run ----------

export type PayrollStatus = 'draft' | 'calculating' | 'pending_approval' | 'approved' | 'processing' | 'completed' | 'cancelled';
export type PayrollType = 'regular' | 'off_cycle' | 'bonus' | 'commission' | 'termination' | 'adjustment';

export interface HRPayrollRun extends OrgScopedEntity {
  payPeriodStart: Date;
  payPeriodEnd: Date;
  payDate: Date;
  runNumber: string;
  payrollType?: PayrollType;
  payFrequency: PayFrequency;
  status?: PayrollStatus;
  totals?: {
    grossPay?: number;
    netPay?: number;
    federalTax?: number;
    stateTax?: number;
    localTax?: number;
    socialSecurity?: number;
    medicare?: number;
    totalDeductions?: number;
    employerTaxes?: number;
    employerContributions?: number;
    totalEmployerCost?: number;
  };
  employeeCount?: number;
  entriesProcessed?: number;
  entriesWithErrors?: number;
  calculatedAt?: Date;
  calculatedById?: ObjectId;
  approvedAt?: Date;
  approvedById?: ObjectId;
  processedAt?: Date;
  completedAt?: Date;
  errors?: Array<{
    employeeId?: ObjectId;
    errorCode?: string;
    message?: string;
    field?: string;
  }>;
  notes?: string;
  country?: string;
  taxJurisdiction?: string;
  customFields?: Record<string, unknown>;
}

// ---------- Payroll Entry ----------

export type PayrollEntryStatus = 'pending' | 'calculated' | 'approved' | 'processed' | 'paid' | 'cancelled' | 'error';
export type EarningType = 'regular' | 'overtime' | 'double_time' | 'holiday' | 'pto' | 'sick' | 'bonus' | 'commission' | 'reimbursement' | 'severance' | 'tip' | 'other';
export type PreTaxDeductionType = 'retirement_401k' | 'traditional_ira' | 'hsa' | 'fsa_medical' | 'fsa_dependent' | 'medical_premium' | 'dental_premium' | 'vision_premium' | 'commuter' | 'other';
export type PostTaxDeductionType = 'roth_401k' | 'roth_ira' | 'after_tax_contribution' | 'garnishment' | 'child_support' | 'loan_repayment' | 'union_dues' | 'charitable' | 'other';
export type PayrollPaymentMethod = 'direct_deposit' | 'check' | 'cash' | 'wire';

export interface HRPayrollEntry extends OrgScopedEntity {
  payrollRunId: ObjectId;
  employeeId: ObjectId;
  status?: PayrollEntryStatus;
  hoursWorked?: {
    regular?: number;
    overtime?: number;
    doubleTime?: number;
    holiday?: number;
    pto?: number;
    sick?: number;
    other?: number;
  };
  earnings?: Array<{
    type: EarningType;
    description?: string;
    hours?: number;
    rate?: number;
    amount?: number;
    isTaxable?: boolean;
  }>;
  grossPay?: number;
  netPay?: number;
  taxes?: {
    federalIncome?: number;
    stateIncome?: number;
    localIncome?: number;
    socialSecurity?: number;
    medicare?: number;
    additionalMedicare?: number;
    futa?: number;
    suta?: number;
  };
  preTaxDeductions?: Array<{
    type: PreTaxDeductionType;
    description?: string;
    amount?: number;
    planId?: ObjectId;
  }>;
  postTaxDeductions?: Array<{
    type: PostTaxDeductionType;
    description?: string;
    amount?: number;
    caseNumber?: string;
  }>;
  employerContributions?: Array<{
    type: 'retirement_match' | 'medical_contribution' | 'hsa_contribution' | 'life_insurance' | 'disability_insurance' | 'other';
    description?: string;
    amount?: number;
  }>;
  employerTaxes?: {
    socialSecurity?: number;
    medicare?: number;
    futa?: number;
    suta?: number;
  };
  ytd?: {
    grossPay?: number;
    federalTax?: number;
    stateTax?: number;
    socialSecurity?: number;
    medicare?: number;
    retirement401k?: number;
  };
  directDeposits?: Array<{
    bankName?: string;
    accountType?: 'checking' | 'savings';
    accountLast4?: string;
    amount?: number;
    percentage?: number;
    isPrimary?: boolean;
  }>;
  checkAmount?: number;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  hasErrors?: boolean;
  errors?: Array<{
    code?: string;
    message?: string;
    field?: string;
  }>;
  notes?: string;
  customFields?: Record<string, unknown>;
}

// ---------- Time Entry ----------

export type TimeEntryType = 'work' | 'pto' | 'sick' | 'holiday' | 'bereavement' | 'jury_duty' | 'training' | 'other';
export type TimeEntryStatus = 'pending' | 'submitted' | 'approved' | 'rejected' | 'processed';
export type TimeEntrySource = 'manual' | 'clock' | 'mobile' | 'import' | 'calendar' | 'automatic';

export interface HRTimeEntry extends OrgScopedEntity {
  employeeId: ObjectId;
  date: Date;
  clockIn?: Date;
  clockOut?: Date;
  regularHours?: number;
  overtimeHours?: number;
  doubleTimeHours?: number;
  breakMinutes?: number;
  totalHours?: number;
  entryType?: TimeEntryType;
  projectId?: ObjectId;
  projectName?: string;
  taskDescription?: string;
  billable?: boolean;
  billingRate?: number;
  locationId?: ObjectId;
  isRemote?: boolean;
  clockInLocation?: { latitude?: number; longitude?: number; address?: string };
  clockOutLocation?: { latitude?: number; longitude?: number; address?: string };
  source?: TimeEntrySource;
  status?: TimeEntryStatus;
  submittedAt?: Date;
  approvedAt?: Date;
  approvedById?: ObjectId;
  rejectedAt?: Date;
  rejectedById?: ObjectId;
  rejectionReason?: string;
  isModified?: boolean;
  originalClockIn?: Date;
  originalClockOut?: Date;
  modifiedById?: ObjectId;
  modificationReason?: string;
  notes?: string;
  payrollRunId?: ObjectId;
  processedAt?: Date;
  customFields?: Record<string, unknown>;
}

// ---------- Time Off Policy ----------

export type TimeOffType = 'vacation' | 'sick' | 'personal' | 'bereavement' | 'jury_duty' | 'parental' | 'military' | 'sabbatical' | 'unpaid' | 'other';
export type AccrualType = 'none' | 'annual' | 'monthly' | 'bi_weekly' | 'per_pay_period' | 'hourly';
export type CarryoverType = 'none' | 'all' | 'limited' | 'use_it_or_lose_it';

export interface HRTimeOffPolicy extends OrgScopedEntity {
  name: string;
  code?: string;
  description?: string;
  type: TimeOffType;
  accrualType?: AccrualType;
  accrualRate?: number;
  accrualStartDate?: 'hire_date' | 'calendar_year' | 'anniversary';
  accrualCap?: number;
  annualAllowance?: number;
  allowanceByTenure?: Array<{
    minYears: number;
    maxYears?: number;
    annualHours: number;
  }>;
  carryoverType?: CarryoverType;
  carryoverLimit?: number;
  carryoverExpirationDays?: number;
  waitingPeriodDays?: number;
  probationaryPeriodDays?: number;
  minNoticeRequired?: number;
  maxConsecutiveDays?: number;
  minRequestIncrement?: number;
  allowNegativeBalance?: boolean;
  maxNegativeBalance?: number;
  requiresApproval?: boolean;
  approverType?: 'manager' | 'hr' | 'specific_user' | 'department_head';
  approverIds?: ObjectId[];
  autoApproveThreshold?: number;
  paidOut?: boolean;
  payoutOnTermination?: boolean;
  payoutCap?: number;
  eligibility?: {
    employmentTypes?: EmploymentType[];
    minHoursPerWeek?: number;
    departments?: ObjectId[];
    jobLevels?: string[];
  };
  excludeHolidays?: boolean;
  holidayCalendarId?: ObjectId;
  isActive?: boolean;
  effectiveDate?: Date;
  expirationDate?: Date;
  color?: string;
  icon?: string;
  sortOrder?: number;
  customFields?: Record<string, unknown>;
}

// ---------- Time Off Request ----------

export type TimeOffRequestStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled' | 'withdrawn';

export interface HRTimeOffRequest extends OrgScopedEntity {
  employeeId: ObjectId;
  timeOffPolicyId: ObjectId;
  startDate: Date;
  endDate: Date;
  startTime?: string;
  endTime?: string;
  totalHours: number;
  totalDays?: number;
  status?: TimeOffRequestStatus;
  submittedAt?: Date;
  approvedAt?: Date;
  approvedById?: ObjectId;
  rejectedAt?: Date;
  rejectedById?: ObjectId;
  rejectionReason?: string;
  approvalChain?: Array<{
    approverId: ObjectId;
    approverName?: string;
    level?: number;
    status?: 'pending' | 'approved' | 'rejected';
    respondedAt?: Date;
    comments?: string;
  }>;
  reason?: string;
  employeeNotes?: string;
  managerNotes?: string;
  coveringEmployeeId?: ObjectId;
  balanceBefore?: number;
  balanceAfter?: number;
  attachmentFileIds?: ObjectId[];
  addedToCalendar?: boolean;
  calendarEventId?: ObjectId;
  cancelledAt?: Date;
  cancellationReason?: string;
  customFields?: Record<string, unknown>;
}

// ---------- Learning Types ----------

export type CourseType = 'video' | 'document' | 'scorm' | 'quiz' | 'interactive' | 'live_session' | 'external' | 'mixed';
export type CourseStatus = 'draft' | 'published' | 'archived';
export type ContentType = 'video' | 'document' | 'quiz' | 'assignment' | 'link' | 'scorm' | 'text';
export type CourseVisibility = 'all' | 'departments' | 'job_levels' | 'specific_employees';
export type LearningEnrollmentStatus = 'not_started' | 'in_progress' | 'completed' | 'failed' | 'expired' | 'cancelled';
export type LearningEnrollmentType = 'self' | 'assigned' | 'required' | 'recommended';
export type TrainingProgramType = 'onboarding' | 'compliance' | 'skill_development' | 'leadership' | 'certification' | 'custom';

export interface HRTrainingProgram extends OrgScopedEntity {
  name: string;
  code?: string;
  description?: string;
  objectives?: string[];
  type?: TrainingProgramType;
  category?: string;
  courses?: Array<{
    courseId: ObjectId;
    order?: number;
    isRequired?: boolean;
  }>;
  estimatedDuration?: number;
  validityPeriod?: number;
  prerequisites?: Array<{
    type: 'course' | 'program' | 'certification' | 'job_level';
    referenceId?: ObjectId;
    name?: string;
  }>;
  targetAudience?: {
    departments?: ObjectId[];
    jobLevels?: string[];
    jobProfiles?: ObjectId[];
    employmentTypes?: EmploymentType[];
    isRequired?: boolean;
  };
  autoAssign?: boolean;
  assignOnHire?: boolean;
  dueWithinDays?: number;
  providesCertification?: boolean;
  certificationName?: string;
  certificationValidityMonths?: number;
  isActive?: boolean;
  publishedAt?: Date;
  totalEnrollments?: number;
  totalCompletions?: number;
  averageRating?: number;
  averageCompletionDays?: number;
  customFields?: Record<string, unknown>;
}

export interface HRCourse extends OrgScopedEntity {
  title: string;
  code?: string;
  description?: string;
  objectives?: string[];
  thumbnail?: string;
  type?: CourseType;
  category?: string;
  tags?: string[];
  content?: Array<{
    type: ContentType;
    title?: string;
    description?: string;
    order?: number;
    duration?: number;
    url?: string;
    fileId?: ObjectId;
    isRequired?: boolean;
    passingScore?: number;
    questions?: Array<{
      question: string;
      type: 'multiple_choice' | 'true_false' | 'short_answer';
      options?: string[];
      correctAnswer?: unknown;
      points?: number;
    }>;
  }>;
  estimatedDuration?: number;
  isSelfPaced?: boolean;
  instructorId?: ObjectId;
  instructorName?: string;
  instructorBio?: string;
  liveSessions?: Array<{
    startTime?: Date;
    endTime?: Date;
    location?: string;
    meetingLink?: string;
    maxParticipants?: number;
    registeredCount?: number;
  }>;
  prerequisites?: Array<{
    courseId: ObjectId;
    courseName?: string;
  }>;
  minScore?: number;
  completionCriteria?: 'all_content' | 'quiz_pass' | 'attendance' | 'assignment' | 'manual';
  allowRetakes?: boolean;
  maxRetakes?: number;
  providesCertificate?: boolean;
  certificateTemplateId?: string;
  isComplianceRequired?: boolean;
  complianceCategory?: string;
  renewalPeriodMonths?: number;
  visibility?: CourseVisibility;
  visibleToDepartments?: ObjectId[];
  visibleToJobLevels?: string[];
  visibleToEmployees?: ObjectId[];
  externalProviderId?: string;
  externalCourseId?: string;
  externalUrl?: string;
  status?: CourseStatus;
  publishedAt?: Date;
  archivedAt?: Date;
  totalEnrollments?: number;
  totalCompletions?: number;
  averageRating?: number;
  averageScore?: number;
  allowFeedback?: boolean;
  customFields?: Record<string, unknown>;
}

export interface HRLearningEnrollment extends OrgScopedEntity {
  employeeId: ObjectId;
  courseId?: ObjectId;
  programId?: ObjectId;
  enrollmentType?: LearningEnrollmentType;
  assignedById?: ObjectId;
  enrolledAt?: Date;
  dueDate?: Date;
  status?: LearningEnrollmentStatus;
  progress?: number;
  completedContentIds?: string[];
  startedAt?: Date;
  lastAccessedAt?: Date;
  completedAt?: Date;
  timeSpentMinutes?: number;
  attempts?: Array<{
    attemptNumber: number;
    startedAt?: Date;
    completedAt?: Date;
    score?: number;
    passed?: boolean;
    answers?: unknown[];
  }>;
  bestScore?: number;
  latestScore?: number;
  passed?: boolean;
  registeredSessionId?: string;
  attendedAt?: Date;
  attendanceConfirmed?: boolean;
  certificateIssued?: boolean;
  certificateIssuedAt?: Date;
  certificateUrl?: string;
  certificateExpiresAt?: Date;
  rating?: number;
  feedback?: string;
  feedbackSubmittedAt?: Date;
  remindersSent?: number;
  lastReminderSentAt?: Date;
  customFields?: Record<string, unknown>;
}

// ---------- Review Cycle ----------

export type ReviewCycleType = 'annual' | 'semi_annual' | 'quarterly' | 'probation' | 'project' | 'custom';
export type ReviewCycleStatus = 'draft' | 'scheduled' | 'active' | 'calibration' | 'completed' | 'cancelled';
export type ReviewPhaseType = 'goal_setting' | 'self_review' | 'manager_review' | 'peer_feedback' | 'calibration' | 'acknowledgment';

export interface HRReviewCycle extends OrgScopedEntity {
  name: string;
  description?: string;
  type?: ReviewCycleType;
  periodStart: Date;
  periodEnd: Date;
  phases?: Array<{
    name: string;
    type?: ReviewPhaseType;
    startDate?: Date;
    endDate?: Date;
    isActive?: boolean;
    completionPercent?: number;
  }>;
  settings?: {
    includeSelfReview?: boolean;
    includeManagerReview?: boolean;
    includePeerFeedback?: boolean;
    peerFeedbackCount?: number;
    includeGoals?: boolean;
    includeCompetencies?: boolean;
    requireCalibration?: boolean;
  };
  competencyIds?: ObjectId[];
  ratingScale?: {
    type?: 'numeric' | 'label';
    min?: number;
    max?: number;
    labels?: Array<{
      value: number;
      label: string;
      description?: string;
    }>;
  };
  includeAllEmployees?: boolean;
  departments?: ObjectId[];
  excludedEmployees?: ObjectId[];
  minTenureDays?: number;
  status?: ReviewCycleStatus;
  totalParticipants?: number;
  completedReviews?: number;
  completionPercent?: number;
  customFields?: Record<string, unknown>;
}

// ---------- Competency ----------

export interface HRCompetency extends OrgScopedEntity {
  name: string;
  code?: string;
  description?: string;
  category?: string;
  proficiencyLevels?: Array<{
    level: number;
    name: string;
    description?: string;
    behaviors?: string[];
  }>;
  applicableToAll?: boolean;
  applicableDepartments?: ObjectId[];
  applicableJobLevels?: string[];
  applicableJobProfiles?: ObjectId[];
  defaultWeight?: number;
  isActive?: boolean;
  sortOrder?: number;
  customFields?: Record<string, unknown>;
}

// ---------- Holiday Calendar ----------

export type HolidayType = 'public' | 'company' | 'optional' | 'floating';

export interface HRHolidayCalendar extends OrgScopedEntity {
  name: string;
  description?: string;
  year: number;
  country?: string;
  region?: string;
  holidays?: Array<{
    name: string;
    date: Date;
    type?: HolidayType;
    isPaid?: boolean;
    hoursOff?: number;
    isRecurring?: boolean;
    observedDate?: Date;
  }>;
  isDefault?: boolean;
  departments?: ObjectId[];
  locations?: ObjectId[];
  isActive?: boolean;
  customFields?: Record<string, unknown>;
}

// ---------- Succession Plan ----------

export type SuccessorReadiness = 'ready_now' | 'ready_1_year' | 'ready_2_years' | 'ready_3_plus_years';
export type SuccessionRiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type SuccessionVacancyRisk = 'no_risk' | 'retirement' | 'attrition' | 'immediate';
export type SuccessionPlanStatus = 'active' | 'on_hold' | 'filled' | 'closed';

export interface HRSuccessionPlan extends OrgScopedEntity {
  positionTitle: string;
  jobProfileId?: ObjectId;
  departmentId?: ObjectId;
  currentIncumbentId?: ObjectId;
  isCriticalRole?: boolean;
  riskLevel?: SuccessionRiskLevel;
  vacancyRisk?: SuccessionVacancyRisk;
  expectedVacancyDate?: Date;
  successors?: Array<{
    employeeId: ObjectId;
    readiness?: SuccessorReadiness;
    potential?: 'low' | 'medium' | 'high';
    performance?: 'below' | 'meets' | 'exceeds';
    developmentNeeds?: string[];
    developmentPlan?: string;
    notes?: string;
    addedAt?: Date;
    lastReviewedAt?: Date;
  }>;
  talentPool?: Array<{
    employeeId: ObjectId;
    notes?: string;
  }>;
  status?: SuccessionPlanStatus;
  lastReviewedAt?: Date;
  nextReviewDate?: Date;
  reviewedById?: ObjectId;
  notes?: string;
  customFields?: Record<string, unknown>;
}

// ---------- HR Analytics Types ----------

export interface HRHeadcountMetrics {
  total: number;
  byDepartment: Record<string, number>;
  byLocation: Record<string, number>;
  byEmploymentType: Record<EmploymentType, number>;
  byStatus: Record<EmploymentStatus, number>;
  changeFromPrevious: number;
  percentChange: number;
}

export interface HRTurnoverMetrics {
  totalTerminations: number;
  voluntaryTerminations: number;
  involuntaryTerminations: number;
  turnoverRate: number;
  voluntaryTurnoverRate: number;
  retentionRate: number;
  averageTenure: number;
  byDepartment: Record<string, { count: number; rate: number }>;
  byReason: Record<string, number>;
}

export interface HRRecruitingMetrics {
  openRequisitions: number;
  totalCandidates: number;
  candidatesByStage: Record<CandidateStage, number>;
  timeToFill: number;
  timeToHire: number;
  offerAcceptanceRate: number;
  costPerHire: number;
  sourceEffectiveness: Record<string, { candidates: number; hires: number; rate: number }>;
}

export interface HRCompensationMetrics {
  totalPayroll: number;
  averageSalary: number;
  medianSalary: number;
  salaryByDepartment: Record<string, { average: number; median: number; range: { min: number; max: number } }>;
  compaRatioAverage: number;
  benefitsCost: number;
  totalCompensationCost: number;
}

export interface HRLearningMetrics {
  totalEnrollments: number;
  completedEnrollments: number;
  completionRate: number;
  averageTimeToComplete: number;
  trainingHoursPerEmployee: number;
  complianceCompletionRate: number;
  topCourses: Array<{ courseId: ObjectId; title: string; enrollments: number; completions: number }>;
}

// HR Module Capabilities
export type HRCapability =
  // Employee Management
  | 'view_employees'
  | 'create_employees'
  | 'edit_employees'
  | 'delete_employees'
  | 'view_employee_compensation'
  | 'edit_employee_compensation'
  | 'view_employee_sensitive_data'
  // Recruiting
  | 'view_requisitions'
  | 'create_requisitions'
  | 'approve_requisitions'
  | 'view_candidates'
  | 'manage_candidates'
  | 'make_hiring_decisions'
  // Performance
  | 'view_performance_reviews'
  | 'conduct_reviews'
  | 'calibrate_reviews'
  | 'view_goals'
  | 'manage_goals'
  // Compensation & Benefits
  | 'view_compensation'
  | 'manage_compensation'
  | 'approve_compensation_changes'
  | 'view_benefits'
  | 'manage_benefits'
  | 'manage_benefit_enrollments'
  // Payroll
  | 'view_payroll'
  | 'process_payroll'
  | 'approve_payroll'
  // Time & Attendance
  | 'view_time_entries'
  | 'manage_time_entries'
  | 'approve_time_entries'
  | 'view_time_off_requests'
  | 'approve_time_off_requests'
  | 'manage_time_off_policies'
  // Learning
  | 'view_courses'
  | 'manage_courses'
  | 'assign_training'
  | 'view_learning_progress'
  // Analytics
  | 'view_hr_analytics'
  | 'export_hr_reports'
  // Admin
  | 'manage_hr_settings'
  | 'manage_departments'
  | 'manage_job_profiles'
  | 'manage_org_chart';

// ============================================================
// MODULE 18: AMORTIZATION / TIME VALUE OF MONEY (TVALUE)
// ============================================================

export type CompoundingPeriod = 'daily' | 'monthly' | 'quarterly' | 'semi_annual' | 'annual';
export type DayCountConvention = '30_360' | 'actual_360' | 'actual_365' | 'actual_actual';
export type AmortizationEventType = 'lease' | 'loan' | 'payment' | 'commission' | 'balloon' | 'rate_change' | 'skip';
export type PaymentPeriod = 'monthly' | 'quarterly' | 'semi_annual' | 'annual';
export type SpecialSeries = 'advance' | 'arrears';
export type SolveForVariable = 'payment' | 'rate' | 'term' | 'principal' | 'balloon';

export interface AmortizationEvent {
  id: string;
  eventType: AmortizationEventType;
  date: Date;
  amount: number; // In cents
  numberOfPayments?: number;
  period?: PaymentPeriod;
  endDate?: Date;
  memo?: string;
  newRate?: number; // For rate_change event
  specialSeries?: SpecialSeries;
}

export interface ComputedPayment {
  paymentNumber: number;
  date: Date;
  payment: number; // In cents
  principal: number; // In cents
  interest: number; // In cents
  balance: number; // In cents
  eventType: string;
  memo?: string;
}

export interface AmortizationSchedule extends OrgScopedEntity {
  assetId?: ObjectId;
  contractId?: ObjectId;
  name: string;
  label?: string;
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number; // Percentage (e.g., 4.5)
  dayCountConvention: DayCountConvention;
  events: AmortizationEvent[];
  computedSchedule?: ComputedPayment[];
  totalPayments?: number; // In cents
  totalInterest?: number; // In cents
  totalPrincipal?: number; // In cents
  effectiveRate?: number; // APR/IRR as percentage
  createdBy: ObjectId;
  isActive: boolean;
}

export interface AmortizationScheduleListResponse {
  schedules: AmortizationSchedule[];
  meta: ResponseMeta;
}

export interface CalculatePreviewResponse {
  computedSchedule: ComputedPayment[];
  totalPayments: number;
  totalInterest: number;
  totalPrincipal: number;
  effectiveRate: number;
}

export interface SolveResponse {
  value: number;
  solveFor: SolveForVariable;
}

// ============================================================
// MODULE 19: TICKETING SYSTEM (SUPPORT DESK)
// ============================================================

export type TicketStatus = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TicketSource = 'manual' | 'email' | 'portal' | 'form' | 'api';

export interface TicketCategory extends OrgScopedEntity {
  name: string;
  description?: string;
  color: string;
  icon?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Ticket extends OrgScopedEntity {
  // Basic info
  ticketNumber: string; // Auto-generated: TKT-001, TKT-002, etc.
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  source: TicketSource;

  // Assignment
  assignedTo?: ObjectId;
  teamId?: ObjectId;

  // Requester info
  contactId?: ObjectId; // Linked contact (if exists)
  requesterName?: string; // For unmatched contacts
  requesterEmail?: string;
  requesterPhone?: string;

  // SLA
  slaDueAt?: Date;
  slaBreachedAt?: Date;
  firstResponseAt?: Date;
  resolvedAt?: Date;
  closedAt?: Date;

  // Form integration
  formId?: ObjectId;
  formSubmissionId?: ObjectId;

  // Context links
  projectId?: ObjectId;

  // Tracking
  createdBy: ObjectId;
  lastActivityAt: Date;

  // Tags for organization
  tags?: string[];

  // Category
  categoryId?: ObjectId;

  metadata?: Record<string, unknown>;
}

export interface TicketComment extends OrgScopedEntity {
  ticketId: ObjectId;
  authorId: ObjectId;
  content: string;
  isInternal: boolean; // Internal = private note, not visible to customer
  isSystemGenerated?: boolean; // For auto-generated status change comments
  attachments?: TicketAttachment[];
}

export interface TicketAttachment {
  fileId: ObjectId;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: Date;
  uploadedBy: ObjectId;
}

export interface TicketChecklist extends OrgScopedEntity {
  ticketId: ObjectId;
  items: TicketChecklistItem[];
}

export interface TicketChecklistItem {
  id: string;
  text: string;
  isCompleted: boolean;
  completedAt?: Date;
  completedBy?: ObjectId;
  order: number;
}

export interface TicketActivity extends OrgScopedEntity {
  ticketId: ObjectId;
  actorId: ObjectId;
  actorType: 'user' | 'system' | 'contact';
  action: TicketActivityAction;
  oldValue?: string;
  newValue?: string;
  metadata?: Record<string, unknown>;
}

export type TicketActivityAction =
  | 'created'
  | 'status_changed'
  | 'priority_changed'
  | 'assigned'
  | 'reassigned'
  | 'comment_added'
  | 'comment_internal'
  | 'attachment_added'
  | 'checklist_updated'
  | 'sla_breached'
  | 'resolved'
  | 'closed'
  | 'reopened';

export interface TicketListResponse {
  tickets: Ticket[];
  meta: ResponseMeta;
}

// ============================================================
// MODULE 20: PROJECTS
// ============================================================

export type ProjectStatus = 'planning' | 'active' | 'blocked' | 'completed' | 'archived';

export interface ProjectCategory extends OrgScopedEntity {
  name: string;
  description?: string;
  color: string;
  icon?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Project extends OrgScopedEntity {
  // Basic info
  name: string;
  description?: string;
  status: ProjectStatus;

  // Ownership
  ownerId: ObjectId;
  teamId?: ObjectId;

  // Related records
  contactId?: ObjectId; // Related contact/client
  companyId?: ObjectId; // Related company

  // Timeline
  startDate?: Date;
  targetDate?: Date;
  completedAt?: Date;

  // Organization
  phases: ProjectPhase[];

  // Visibility
  isClientVisible?: boolean; // Show in client portal

  // Tracking
  createdBy: ObjectId;
  lastActivityAt: Date;

  // Progress (computed)
  totalTasks?: number;
  completedTasks?: number;
  progressPercent?: number;

  // Tags for organization
  tags?: string[];

  // Category
  categoryId?: ObjectId;

  metadata?: Record<string, unknown>;
}

export interface ProjectPhase {
  id: string;
  name: string;
  description?: string;
  order: number;
  status: 'pending' | 'in_progress' | 'completed';
  startDate?: Date;
  dueDate?: Date;
  completedAt?: Date;
}

export interface ProjectMilestone extends OrgScopedEntity {
  projectId: ObjectId;
  name: string;
  description?: string;
  dueDate?: Date;
  completedAt?: Date;
  isCompleted: boolean;
  order: number;
}

export interface ProjectTask extends OrgScopedEntity {
  projectId: ObjectId;
  phaseId?: string; // Links to ProjectPhase.id

  // Basic task info (mirrors Task structure for consistency)
  title: string;
  description?: string;
  assignedTo?: ObjectId;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  dueAt?: Date;
  completedAt?: Date;
  completedBy?: ObjectId;

  // Checklist subtasks
  checklist?: ProjectTaskChecklistItem[];

  // Ordering within phase/project
  order: number;

  // Linked ticket (if task came from support)
  ticketId?: ObjectId;

  createdBy: ObjectId;
}

export interface ProjectTaskChecklistItem {
  id: string;
  text: string;
  isCompleted: boolean;
  completedAt?: Date;
}

export interface ProjectComment extends OrgScopedEntity {
  projectId: ObjectId;
  taskId?: ObjectId; // If comment is on a specific task
  authorId: ObjectId;
  content: string;
  isInternal: boolean; // Internal = not visible to client
  attachments?: ProjectAttachment[];
}

export interface ProjectAttachment {
  fileId: ObjectId;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: Date;
  uploadedBy: ObjectId;
}

export interface ProjectActivity extends OrgScopedEntity {
  projectId: ObjectId;
  taskId?: ObjectId;
  actorId: ObjectId;
  actorType: 'user' | 'system' | 'contact';
  action: ProjectActivityAction;
  oldValue?: string;
  newValue?: string;
  metadata?: Record<string, unknown>;
}

export type ProjectActivityAction =
  | 'created'
  | 'status_changed'
  | 'phase_completed'
  | 'milestone_completed'
  | 'task_created'
  | 'task_completed'
  | 'task_assigned'
  | 'comment_added'
  | 'attachment_added'
  | 'client_visibility_changed'
  | 'completed'
  | 'archived';

export interface ProjectListResponse {
  projects: Project[];
  meta: ResponseMeta;
}

// ============================================================
// SHARED: WORK ITEM (Abstract base for Tickets & Project Tasks)
// These interfaces define common behavior for the shared drawer/editor
// ============================================================

export interface WorkItemComment {
  _id: ObjectId;
  authorId: ObjectId;
  author?: {
    _id: ObjectId;
    firstName: string;
    lastName: string;
  };
  content: string;
  isInternal: boolean;
  attachments?: WorkItemAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkItemAttachment {
  fileId: ObjectId;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: Date;
  uploadedBy: ObjectId;
}

export interface WorkItemChecklistItem {
  id: string;
  text: string;
  isCompleted: boolean;
  completedAt?: Date;
  completedBy?: ObjectId;
  order?: number;
}

export interface WorkItemActivity {
  _id: ObjectId;
  actorId: ObjectId;
  actor?: {
    _id: ObjectId;
    firstName: string;
    lastName: string;
  };
  actorType: 'user' | 'system' | 'contact';
  action: string;
  oldValue?: string;
  newValue?: string;
  createdAt: Date;
  metadata?: Record<string, unknown>;
}

// ============================================================
// SPREADSHEETS (FortuneSheet Core Module)
// ============================================================

export type SpreadsheetVisibility = 'internal' | 'portal_visible' | 'shared';
export type SpreadsheetPermission = 'view' | 'edit' | 'admin';

export interface SpreadsheetVersion {
  versionNumber: number;
  data: unknown; // FortuneSheet sheet array
  savedAt: Date;
  savedBy: ObjectId;
  changeDescription?: string;
}

export interface SpreadsheetSharing {
  userId: ObjectId;
  permission: SpreadsheetPermission;
}

export interface SpreadsheetLinkedEntity {
  entityType: string;
  entityId: ObjectId;
}

export interface Spreadsheet extends OrgScopedEntity {
  name: string;
  description?: string;
  folderId?: ObjectId | null; // Folder this spreadsheet belongs to
  data: unknown; // FortuneSheet sheet array
  currentVersion: number;
  versions: SpreadsheetVersion[];
  owner: ObjectId;
  visibility: SpreadsheetVisibility;
  linkedEntities: SpreadsheetLinkedEntity[];
  sharedWith: SpreadsheetSharing[];
  tags: string[];
  lastModifiedBy?: ObjectId;
  metadata: Record<string, unknown>;
}

export interface SpreadsheetListItem extends OrgScopedEntity {
  name: string;
  description?: string;
  folderId?: ObjectId | null;
  currentVersion: number;
  owner: {
    _id: ObjectId;
    firstName: string;
    lastName: string;
    email: string;
  };
  visibility: SpreadsheetVisibility;
  tags: string[];
  lastModifiedBy?: {
    _id: ObjectId;
    firstName: string;
    lastName: string;
    email: string;
  };
}

export interface CreateSpreadsheetInput {
  name: string;
  description?: string;
  folderId?: string | null;
  data?: unknown; // FortuneSheet sheet array
  visibility?: SpreadsheetVisibility;
  tags?: string[];
  linkedEntities?: Array<{ entityType: string; entityId: string }>;
}

export interface UpdateSpreadsheetInput {
  name?: string;
  description?: string;
  folderId?: string | null;
  data?: unknown; // FortuneSheet sheet array
  visibility?: SpreadsheetVisibility;
  tags?: string[];
  linkedEntities?: Array<{ entityType: string; entityId: string }>;
  saveVersion?: boolean;
}

export interface ShareSpreadsheetInput {
  userId: string;
  permission: SpreadsheetPermission;
}

export interface SpreadsheetQueryParams extends PaginationParams {
  search?: string;
  owner?: string;
  visibility?: SpreadsheetVisibility;
  folderId?: string | null;
  tags?: string;
  linkedEntityId?: string;
  linkedEntityType?: string;
}

// ============================================================
// TRASH / RECYCLE BIN
// ============================================================

export type TrashEntityType = 'contact' | 'task' | 'file' | 'document' | 'project' | 'ticket' | 'email' | 'deal';

export interface TrashItem extends OrgScopedEntity {
  entityType: TrashEntityType;
  entityId: ObjectId;
  entityData: Record<string, unknown>;
  relatedData?: Record<string, unknown>;
  deletedBy: ObjectId;
  deletedAt: Date;
  expiresAt: Date;
  displayName: string;
}

export interface TrashItemWithUser extends Omit<TrashItem, 'deletedBy'> {
  deletedBy: {
    _id: ObjectId;
    firstName: string;
    lastName: string;
  };
}

export interface TrashQueryParams extends PaginationParams {
  entityType?: TrashEntityType;
  search?: string;
}
