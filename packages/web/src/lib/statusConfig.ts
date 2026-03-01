/**
 * Centralized Status Configuration
 *
 * Consolidates all status color mappings used across the application.
 * Instead of defining STATUS_COLORS in each page/component, import from here.
 *
 * Usage:
 *   import { getStatusClasses, TASK_STATUSES } from '@/lib/statusConfig';
 *   <Badge className={getStatusClasses('task', 'completed')}>Completed</Badge>
 */

export type StatusConfig = {
  bg: string;
  text: string;
  label?: string;
};

export type StatusMap = Record<string, StatusConfig>;

// ============================================
// Task Statuses
// ============================================
export const TASK_STATUSES: StatusMap = {
  pending: { bg: 'bg-muted', text: 'text-foreground', label: 'Pending' },
  in_progress: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'In Progress' },
  completed: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Completed' },
  blocked: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Blocked' },
  cancelled: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Cancelled' },
};

// ============================================
// Appointment Statuses
// ============================================
export const APPOINTMENT_STATUSES: StatusMap = {
  requested: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Requested' },
  confirmed: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Confirmed' },
  checked_in: { bg: 'bg-purple-500/20', text: 'text-purple-600 dark:text-purple-400', label: 'Checked In' },
  in_progress: { bg: 'bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', label: 'In Progress' },
  completed: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Completed' },
  cancelled: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Cancelled' },
  no_show: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'No Show' },
};

// ============================================
// Contact Statuses
// ============================================
export const CONTACT_STATUSES: StatusMap = {
  active: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Active' },
  inactive: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Inactive' },
  lead: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Lead' },
  prospect: { bg: 'bg-purple-500/20', text: 'text-purple-600 dark:text-purple-400', label: 'Prospect' },
  customer: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Customer' },
  churned: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Churned' },
};

// ============================================
// Project Statuses
// ============================================
export const PROJECT_STATUSES: StatusMap = {
  planning: { bg: 'bg-purple-500/20', text: 'text-purple-600 dark:text-purple-400', label: 'Planning' },
  active: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Active' },
  on_hold: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'On Hold' },
  completed: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Completed' },
  cancelled: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Cancelled' },
};

// ============================================
// Ticket Statuses
// ============================================
export const TICKET_STATUSES: StatusMap = {
  new: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'New' },
  open: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Open' },
  in_progress: { bg: 'bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', label: 'In Progress' },
  waiting: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Waiting' },
  resolved: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Resolved' },
  closed: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Closed' },
};

// ============================================
// Invoice Statuses
// ============================================
export const INVOICE_STATUSES: StatusMap = {
  draft: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Draft' },
  pending: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Pending' },
  sent: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Sent' },
  paid: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Paid' },
  overdue: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Overdue' },
  cancelled: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Cancelled' },
};

// ============================================
// Campaign Statuses
// ============================================
export const CAMPAIGN_STATUSES: StatusMap = {
  draft: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Draft' },
  scheduled: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Scheduled' },
  sending: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Sending' },
  sent: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Sent' },
  paused: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Paused' },
  cancelled: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Cancelled' },
};

// ============================================
// Priority Levels
// ============================================
export const PRIORITY_LEVELS: StatusMap = {
  low: { bg: 'bg-secondary', text: 'text-muted-foreground', label: 'Low' },
  normal: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', label: 'Normal' },
  medium: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Medium' },
  high: { bg: 'bg-orange-500/20', text: 'text-orange-600 dark:text-orange-400', label: 'High' },
  urgent: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Urgent' },
  critical: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Critical' },
};

// ============================================
// Entity Type to Status Map
// ============================================
const STATUS_MAPS: Record<string, StatusMap> = {
  task: TASK_STATUSES,
  appointment: APPOINTMENT_STATUSES,
  contact: CONTACT_STATUSES,
  project: PROJECT_STATUSES,
  ticket: TICKET_STATUSES,
  invoice: INVOICE_STATUSES,
  campaign: CAMPAIGN_STATUSES,
  priority: PRIORITY_LEVELS,
};

// ============================================
// Helper Functions
// ============================================

/**
 * Get status configuration for a given entity type and status
 */
export function getStatusConfig(
  entityType: keyof typeof STATUS_MAPS,
  status: string
): StatusConfig {
  const statusMap = STATUS_MAPS[entityType];
  return statusMap?.[status] || { bg: 'bg-secondary', text: 'text-muted-foreground' };
}

/**
 * Get combined className string for status styling
 */
export function getStatusClasses(
  entityType: keyof typeof STATUS_MAPS,
  status: string
): string {
  const config = getStatusConfig(entityType, status);
  return `${config.bg} ${config.text}`;
}

/**
 * Get status label for display
 */
export function getStatusLabel(
  entityType: keyof typeof STATUS_MAPS,
  status: string
): string {
  const config = getStatusConfig(entityType, status);
  return config.label || status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Get all statuses for an entity type as options for select/dropdown
 */
export function getStatusOptions(
  entityType: keyof typeof STATUS_MAPS
): Array<{ value: string; label: string }> {
  const statusMap = STATUS_MAPS[entityType];
  if (!statusMap) return [];

  return Object.entries(statusMap).map(([value, config]) => ({
    value,
    label: config.label || value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
  }));
}

// ============================================
// Generic Semantic Status Classes
// These map to the CSS utility classes in index.css
// ============================================
export const SEMANTIC_STATUS_CLASSES = {
  pending: 'status-pending',
  info: 'status-info',
  'in-progress': 'status-in-progress',
  success: 'status-success',
  completed: 'status-completed',
  warning: 'status-warning',
  requested: 'status-requested',
  danger: 'status-danger',
  cancelled: 'status-cancelled',
  blocked: 'status-blocked',
  confirmed: 'status-confirmed',
  'checked-in': 'status-checked-in',
  draft: 'status-draft',
} as const;

export type SemanticStatus = keyof typeof SEMANTIC_STATUS_CLASSES;

/**
 * Get semantic CSS class for a status
 * Uses the utility classes defined in index.css
 */
export function getSemanticStatusClass(status: SemanticStatus): string {
  return SEMANTIC_STATUS_CLASSES[status] || 'status-pending';
}
