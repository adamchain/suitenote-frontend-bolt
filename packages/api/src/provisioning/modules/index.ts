export * from './base.installer';
export { contactsInstaller } from './contacts.installer';
export { crmInstaller } from './crm.installer';
export { tasksInstaller } from './tasks.installer';
export { calendarInstaller } from './calendar.installer';
export { filesInstaller } from './files.installer';
export { workflowsInstaller } from './workflows.installer';
export { portalInstaller } from './portal.installer';

import type { ModuleInstaller } from './base.installer';
import { contactsInstaller } from './contacts.installer';
import { crmInstaller } from './crm.installer';
import { tasksInstaller } from './tasks.installer';
import { calendarInstaller } from './calendar.installer';
import { filesInstaller } from './files.installer';
import { workflowsInstaller } from './workflows.installer';
import { portalInstaller } from './portal.installer';

/**
 * All available module installers, keyed by module key
 */
export const MODULE_INSTALLERS: Record<string, ModuleInstaller> = {
  contacts: contactsInstaller,
  crm: crmInstaller,
  tasks: tasksInstaller,
  calendar: calendarInstaller,
  files: filesInstaller,
  workflows: workflowsInstaller,
  portal: portalInstaller,
};

/**
 * Default modules to install for a new organization
 * Order matters - contacts should be first as other modules may depend on it
 */
export const DEFAULT_MODULES: string[] = [
  'contacts',
  'crm',
  'tasks',
  'calendar',
  'files',
  'workflows',
  'portal',
];

/**
 * Get installer for a specific module
 */
export function getModuleInstaller(moduleKey: string): ModuleInstaller | undefined {
  return MODULE_INSTALLERS[moduleKey];
}
