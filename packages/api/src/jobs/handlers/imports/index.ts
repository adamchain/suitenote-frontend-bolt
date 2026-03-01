/**
 * Import Handlers Index
 * Export all handlers and provide handler lookup
 */

import { BaseImportHandler } from './baseHandler';
import { contactImportHandler } from './contactImport.handler';
import { dealImportHandler } from './dealImport.handler';
import { taskImportHandler } from './taskImport.handler';
import { leadImportHandler } from './leadImport.handler';
import { serviceImportHandler } from './serviceImport.handler';
import { assetImportHandler } from './assetImport.handler';

// Export all handlers
export { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
export { contactImportHandler } from './contactImport.handler';
export { dealImportHandler } from './dealImport.handler';
export { taskImportHandler } from './taskImport.handler';
export { leadImportHandler } from './leadImport.handler';
export { serviceImportHandler } from './serviceImport.handler';
export { assetImportHandler } from './assetImport.handler';

// Handler registry
const handlers: Record<string, BaseImportHandler> = {
  contacts: contactImportHandler,
  deals: dealImportHandler,
  tasks: taskImportHandler,
  leads: leadImportHandler,
  services: serviceImportHandler,
  assets: assetImportHandler,
};

/**
 * Get the appropriate handler for an entity type
 */
export function getImportHandler(entityType: string): BaseImportHandler | null {
  return handlers[entityType] || null;
}

/**
 * Get list of supported entity types
 */
export function getSupportedEntityTypes(): string[] {
  return Object.keys(handlers);
}
