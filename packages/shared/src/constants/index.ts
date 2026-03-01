// ============================================================
// Suitenote - SHARED CONSTANTS
// ============================================================

// Preset module library (modules = business objects; presets = templates)
export * from './presetModules.js';

// All capability constants
export const CAPABILITIES = {
  // Contacts
  CONTACTS_READ: 'view_contacts',
  CONTACTS_CREATE: 'create_contacts',
  CONTACTS_UPDATE: 'edit_contacts',
  CONTACTS_DELETE: 'delete_contacts',

  // Documents
  DOCUMENTS_READ: 'view_documents',
  DOCUMENTS_UPLOAD: 'upload_documents',
  DOCUMENTS_DELETE: 'delete_documents',

  // Schedule
  SCHEDULE_READ: 'view_schedule',
  EVENTS_CREATE: 'create_events',
  EVENTS_UPDATE: 'edit_events',
  EVENTS_DELETE: 'delete_events',

  // Financial
  FINANCIALS_READ: 'view_financials',
  INVOICES_CREATE: 'create_invoices',
  INVOICES_READ: 'view_financials',
  INVOICES_UPDATE: 'edit_invoices',
  INVOICES_DELETE: 'delete_invoices',
  PAYMENTS_CREATE: 'record_payments',
  PAYMENTS_READ: 'view_financials',
  PAYMENTS_DELETE: 'delete_payments',

  // Messages
  MESSAGES_SEND: 'send_messages',
  MESSAGES_READ: 'view_messages',
  BROADCASTS_SEND: 'send_broadcasts',

  // Workflows
  WORKFLOWS_READ: 'view_workflows',
  WORKFLOWS_MANAGE: 'manage_workflows',
  WORKFLOWS_EXECUTE: 'execute_workflow_steps',

  // Tasks
  TASKS_READ: 'view_tasks',
  TASKS_MANAGE: 'manage_tasks',
  TASKS_COMPLETE: 'complete_tasks',

  // Assets
  ASSETS_READ: 'view_assets',
  ASSETS_MANAGE: 'manage_assets',

  // Reports
  REPORTS_READ: 'view_reports',
  REPORTS_EXPORT: 'export_reports',

  // Admin
  USERS_MANAGE: 'manage_users',
  ROLES_MANAGE: 'manage_roles',
  ORG_MANAGE: 'manage_organization',
  AUDIT_READ: 'view_audit_log',
  INTEGRATIONS_MANAGE: 'manage_integrations',
} as const;

// Default roles with their capabilities
export const DEFAULT_ROLES = {
  OWNER_ADMIN: {
    name: 'Owner / Admin',
    capabilities: [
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
      'view_assets',
      'manage_assets',
      'view_reports',
      'export_reports',
      'view_meetings',
      'manage_meetings',
      'manage_users',
      'manage_roles',
      'manage_organization',
      'view_audit_log',
      'manage_integrations',
    ],
  },
  MANAGER: {
    name: 'Manager',
    capabilities: [
      'view_contacts',
      'create_contacts',
      'edit_contacts',
      'view_documents',
      'upload_documents',
      'view_schedule',
      'create_events',
      'edit_events',
      'view_financials',
      'create_invoices',
      'send_messages',
      'view_messages',
      'view_workflows',
      'execute_workflow_steps',
      'view_tasks',
      'manage_tasks',
      'complete_tasks',
      'view_assets',
      'view_reports',
      'view_meetings',
      'manage_meetings',
    ],
  },
  STAFF: {
    name: 'Staff',
    capabilities: [
      'view_contacts',
      'edit_contacts',
      'view_documents',
      'upload_documents',
      'view_schedule',
      'create_events',
      'send_messages',
      'view_messages',
      'view_tasks',
      'complete_tasks',
      'view_assets',
      'view_meetings',
    ],
  },
  CONTRACTOR: {
    name: 'Contractor',
    capabilities: [
      'view_contacts',
      'view_documents',
      'view_schedule',
      'view_tasks',
      'complete_tasks',
    ],
  },
  PORTAL_USER: {
    name: 'Portal User',
    capabilities: [
      'view_contacts',
      'view_documents',
      'upload_documents',
      'view_schedule',
      'send_messages',
      'view_messages',
      'view_financials',
    ],
  },
} as const;

// Industry-specific labels
export const INDUSTRY_LABELS = {
  property_management: {
    contact: 'Tenant',
    contactPlural: 'Tenants',
    contactTypes: ['Tenant', 'Owner', 'Applicant', 'Vendor'],
    lifecycleStates: ['applicant', 'tenant', 'former_tenant'],
    assetTypes: ['Property', 'Unit'],
  },
  real_estate: {
    contact: 'Client',
    contactPlural: 'Clients',
    contactTypes: ['Lead', 'Buyer', 'Seller', 'Past Client'],
    lifecycleStates: ['lead', 'active_client', 'past_client'],
    assetTypes: ['Listing', 'Property'],
  },
  home_services: {
    contact: 'Customer',
    contactPlural: 'Customers',
    contactTypes: ['Customer', 'Lead'],
    lifecycleStates: ['new', 'active', 'inactive'],
    assetTypes: ['Vehicle', 'Equipment'],
  },
  professional_services: {
    contact: 'Client',
    contactPlural: 'Clients',
    contactTypes: ['Prospect', 'Client', 'Former Client'],
    lifecycleStates: ['prospect', 'engaged', 'former_client'],
    assetTypes: [],
  },
  behavioral_health: {
    contact: 'Patient',
    contactPlural: 'Patients',
    contactTypes: ['Patient', 'Prospective'],
    lifecycleStates: ['prospective', 'admitted', 'active', 'discharged', 'inactive'],
    assetTypes: ['Room', 'Facility'],
  },
  legal: {
    contact: 'Client',
    contactPlural: 'Clients',
    contactTypes: ['Prospect', 'Client', 'Former Client'],
    lifecycleStates: ['prospect', 'engaged', 'former_client'],
    assetTypes: [],
  },
  accounting: {
    contact: 'Client',
    contactPlural: 'Clients',
    contactTypes: ['Prospect', 'Client', 'Former Client'],
    lifecycleStates: ['prospect', 'engaged', 'former_client'],
    assetTypes: [],
  },
  fitness_wellness: {
    contact: 'Member',
    contactPlural: 'Members',
    contactTypes: ['Lead', 'Member', 'Former Member'],
    lifecycleStates: ['lead', 'active_member', 'former_member'],
    assetTypes: ['Studio', 'Room', 'Equipment'],
  },
  auto_repair: {
    contact: 'Customer',
    contactPlural: 'Customers',
    contactTypes: ['Customer', 'Vehicle Owner'],
    lifecycleStates: ['new', 'active', 'inactive'],
    assetTypes: ['Service Bay', 'Vehicle'],
  },
  other: {
    contact: 'Contact',
    contactPlural: 'Contacts',
    contactTypes: ['Contact', 'Lead', 'Client'],
    lifecycleStates: ['new', 'active', 'inactive'],
    assetTypes: [],
  },
} as const;

// HTTP Status Codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
} as const;

// Error Codes
export const ERROR_CODES = {
  // Auth errors
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',

  // Validation errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_INPUT: 'INVALID_INPUT',

  // Resource errors
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  CONFLICT: 'CONFLICT',

  // Limit errors
  LIMIT_EXCEEDED: 'LIMIT_EXCEEDED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',

  // AI errors
  AI_QUOTA_EXCEEDED: 'AI_QUOTA_EXCEEDED',
  AI_RATE_LIMITED: 'AI_RATE_LIMITED',
  AI_SERVICE_UNAVAILABLE: 'AI_SERVICE_UNAVAILABLE',

  // Server errors
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

// JWT Configuration
export const JWT_CONFIG = {
  ACCESS_TOKEN_EXPIRY: '15m',
  REFRESH_TOKEN_EXPIRY: '7d',
  ALGORITHM: 'HS256',
} as const;

// Pagination defaults
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

// Rate limiting
export const RATE_LIMITS = {
  DEFAULT_WINDOW_MS: 60 * 1000, // 1 minute window
  DEFAULT_MAX_REQUESTS: 300, // 300 requests per minute (5 req/sec average)
  AUTH_MAX_REQUESTS: 20, // 20 auth attempts per minute
  EMAIL_MAX_PER_MINUTE: 10,
  SMS_MAX_PER_MINUTE: 5,
} as const;

// File upload limits
export const FILE_LIMITS = {
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10 MB
  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/csv',
  ],
} as const;

// Audit log actions
export const AUDIT_ACTIONS = {
  // Auth
  LOGIN: 'auth.login',
  LOGOUT: 'auth.logout',
  PASSWORD_CHANGE: 'auth.password_change',

  // Organization
  ORG_UPDATE: 'organization.update',
  ORG_SETTINGS_UPDATE: 'organization.settings_update',

  // Users
  USER_CREATE: 'user.create',
  USER_UPDATE: 'user.update',
  USER_DELETE: 'user.delete',
  USER_ROLE_CHANGE: 'user.role_change',

  // Contacts
  CONTACT_CREATE: 'contact.create',
  CONTACT_UPDATE: 'contact.update',
  CONTACT_DELETE: 'contact.delete',
  CONTACT_STATE_CHANGE: 'contact.state_change',

  // Documents
  DOCUMENT_UPLOAD: 'document.upload',
  DOCUMENT_DELETE: 'document.delete',
  DOCUMENT_VIEW: 'document.view',

  // Workflows
  WORKFLOW_START: 'workflow.start',
  WORKFLOW_COMPLETE: 'workflow.complete',
  WORKFLOW_CANCEL: 'workflow.cancel',

  // Tasks
  TASK_CREATE: 'task.create',
  TASK_COMPLETE: 'task.complete',
  TASK_ASSIGN: 'task.assign',

  // Events
  EVENT_CREATE: 'event.create',
  EVENT_UPDATE: 'event.update',
  EVENT_CANCEL: 'event.cancel',

  // Invoices
  INVOICE_CREATE: 'invoice.create',
  INVOICE_SEND: 'invoice.send',
  INVOICE_CANCEL: 'invoice.cancel',

  // Payments
  PAYMENT_RECORD: 'payment.record',
  PAYMENT_REFUND: 'payment.refund',

  // Messages
  MESSAGE_SEND: 'message.send',
  BROADCAST_SEND: 'broadcast.send',
} as const;

// Workflow step defaults
export const WORKFLOW_DEFAULTS = {
  TASK_DUE_DAYS: 3,
  WAIT_HOURS: 24,
  EVENT_DURATION_MINUTES: 60,
} as const;

// Reminder defaults (in minutes before event)
export const REMINDER_DEFAULTS = {
  EMAIL: 1440, // 24 hours
  SMS: 60, // 1 hour
  IN_APP: 30, // 30 minutes
} as const;
