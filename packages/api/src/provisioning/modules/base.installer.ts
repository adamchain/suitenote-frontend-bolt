import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';

/**
 * Base installer interface for all module installers
 */
export interface ModuleInstaller {
  /** Unique module key */
  readonly moduleKey: string;

  /** Human-readable module name */
  readonly moduleName: string;

  /**
   * Install the module for an organization
   * @param organizationId The organization to install the module for
   * @param config Optional configuration from onboarding
   * @param industry Optional industry type for presets
   * @returns Installation result with seed data counts
   */
  install(
    organizationId: Types.ObjectId,
    config?: ModuleInstallConfig,
    industry?: IndustryType
  ): Promise<ModuleInstallResult>;
}

export interface ModuleInstallConfig {
  // Contact module config - supports both `name` and `value` formats
  contactTypes?: Array<{ name?: string; value?: string; label: string; states?: string[] }>;
  lifecycleStatuses?: Array<{ value: string; label: string }>;

  // CRM/Pipeline module config
  pipelineStages?: Array<{ name: string; description?: string }>;

  // Calendar module config
  eventTypes?: Array<{ name: string; duration?: number; color?: string }>;

  // Files module config
  documentTypes?: Array<{ name: string; label: string; description?: string }>;

  // Workflows module config
  workflows?: Array<{ name: string; description?: string; triggerType?: string }>;

  // Portal module config
  portalEnabled?: boolean;

  // Generic custom config
  [key: string]: unknown;
}

export interface ModuleInstallResult {
  success: boolean;
  moduleKey: string;
  seedData: {
    pipelineStagesCount?: number;
    lifecycleStatesCount?: number;
    eventTypesCount?: number;
    documentTypesCount?: number;
    workflowTemplatesCount?: number;
    rolesCreated?: number;
    [key: string]: number | undefined;
  };
  error?: string;
}

/**
 * Pipeline stage colors by index
 */
export function getStageColor(index: number): string {
  const colors = [
    '#3B82F6', // blue
    '#6366F1', // indigo
    '#8B5CF6', // violet
    '#A855F7', // purple
    '#D946EF', // fuchsia
    '#EC4899', // pink
    '#10B981', // emerald
    '#F59E0B', // amber
  ];
  return colors[index % colors.length];
}

/**
 * Status/lifecycle colors by index
 */
export function getStatusColor(index: number): string {
  const colors = [
    '#6B7280', // gray
    '#3B82F6', // blue
    '#10B981', // green
    '#F59E0B', // amber
    '#EF4444', // red
    '#8B5CF6', // purple
  ];
  return colors[index % colors.length];
}
