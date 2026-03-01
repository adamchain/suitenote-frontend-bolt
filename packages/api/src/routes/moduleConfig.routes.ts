import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { moduleConfigService } from '../services/moduleConfig.service';
import { validate } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// ==========================================
// Validation Schemas
// ==========================================

const customFieldOptionSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  color: z.string().optional(),
});

const customFieldDefinitionSchema = z.object({
  key: z.string().min(1).max(50).regex(/^[a-z][a-z0-9_]*$/),
  label: z.string().min(1).max(100),
  type: z.enum([
    'text', 'textarea', 'number', 'currency', 'email', 'phone', 'url',
    'date', 'datetime', 'boolean', 'select', 'multiselect',
    'user', 'contact', 'asset', 'file', 'image',
  ]),
  required: z.boolean().default(false),
  placeholder: z.string().max(200).optional(),
  helpText: z.string().max(500).optional(),
  options: z.array(customFieldOptionSchema).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  minLength: z.number().optional(),
  maxLength: z.number().optional(),
  pattern: z.string().optional(),
  showWhen: z.object({
    field: z.string(),
    operator: z.enum(['equals', 'not_equals', 'contains', 'is_empty', 'is_not_empty']),
    value: z.any().optional(),
  }).optional(),
  sortOrder: z.number().default(0),
  section: z.string().max(100).optional(),
  width: z.enum(['full', 'half', 'third']).default('full'),
});

const relatedConfigSchema = z.object({
  relatedModuleId: z.string().min(1),
  relationshipType: z.string().min(1),
  displayFields: z.array(z.string()).default([]),
  allowCreate: z.boolean().default(false),
  allowLink: z.boolean().default(true),
});

const customTabDefinitionSchema = z.object({
  key: z.string().min(1).max(50).regex(/^[a-z][a-z0-9_]*$/),
  label: z.string().min(1).max(100),
  icon: z.string().optional(),
  sortOrder: z.number().default(0),
  enabled: z.boolean().default(true),
  type: z.enum(['fields', 'related_list', 'activity_log', 'custom']),
  fieldKeys: z.array(z.string()).optional(),
  relatedConfig: relatedConfigSchema.optional(),
});

const customRelationshipConfigSchema = z.object({
  targetModuleId: z.string().min(1),
  relationshipType: z.string().min(1).max(50),
  label: z.string().min(1).max(100),
  reverseLabel: z.string().max(100).optional(),
  cardinality: z.enum(['one_to_one', 'one_to_many', 'many_to_many']),
});

const updateModuleConfigSchema = z.object({
  enabled: z.boolean().optional(),
  singularLabel: z.string().min(1).max(50).optional(),
  pluralLabel: z.string().min(1).max(50).optional(),
  icon: z.string().max(50).optional(),
  sortOrder: z.number().optional(),
  customFields: z.array(customFieldDefinitionSchema).optional(),
  customTabs: z.array(customTabDefinitionSchema).optional(),
});

const bulkUpdateModuleConfigSchema = z.object({
  updates: z.array(z.object({
    moduleId: z.enum([
      'dashboard', 'emails', 'crm', 'messages', 'tools', 'forms', 'financials',
      'contacts', 'assets', 'tasks', 'calendar', 'files', 'invoices',
      'workflows', 'reports', 'portal', 'appointments', 'signatures'
    ]),
    sortOrder: z.number(),
    enabled: z.boolean().optional(),
  })),
});

const createCustomModuleSchema = z.object({
  name: z.string().min(1).max(50).regex(/^[a-z][a-z0-9_]*$/),
  singularLabel: z.string().min(1).max(50),
  pluralLabel: z.string().min(1).max(50),
  description: z.string().max(500).optional(),
  icon: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  sortOrder: z.number().optional(),
  fields: z.array(customFieldDefinitionSchema).optional(),
  allowedRelationships: z.array(customRelationshipConfigSchema).optional(),
  tabs: z.array(customTabDefinitionSchema).optional(),
});

const updateCustomModuleSchema = createCustomModuleSchema.partial().extend({
  enabled: z.boolean().optional(),
});

const updateLabelConfigSchema = z.object({
  labels: z.record(z.string(), z.object({
    singular: z.string().min(1).max(50),
    plural: z.string().min(1).max(50),
  })).optional(),
  statusLabels: z.record(z.string(), z.record(z.string(), z.string())).optional(),
  fieldLabels: z.record(z.string(), z.record(z.string(), z.string())).optional(),
});

// ==========================================
// MODULE CONFIG ROUTES (Core Modules)
// ==========================================

// Get all module configs
router.get(
  '/modules',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const configs = await moduleConfigService.getModuleConfigs(req.auth!.organizationId);
      sendSuccess(res, { modules: configs });
    } catch (error) {
      next(error);
    }
  }
);

// Get specific module config
router.get(
  '/modules/:moduleId',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await moduleConfigService.getModuleConfig(
        req.auth!.organizationId,
        req.params.moduleId as any
      );
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Update module config
router.patch(
  '/modules/:moduleId',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: updateModuleConfigSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await moduleConfigService.updateModuleConfig(
        req.auth!.organizationId,
        req.params.moduleId as any,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Bulk update module configs (for reordering)
router.patch(
  '/modules',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: bulkUpdateModuleConfigSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const configs = await moduleConfigService.bulkUpdateModuleConfigs(
        req.auth!.organizationId,
        req.body.updates,
        req.auth!.userId
      );
      sendSuccess(res, { modules: configs });
    } catch (error) {
      next(error);
    }
  }
);

// Get enabled modules for navigation
router.get(
  '/modules/enabled/navigation',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const modules = await moduleConfigService.getEnabledModules(req.auth!.organizationId);
      sendSuccess(res, { modules });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// CUSTOM MODULE ROUTES
// ==========================================

// Get all custom modules
router.get(
  '/custom-modules',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const modules = await moduleConfigService.getCustomModules(req.auth!.organizationId);
      sendSuccess(res, { modules });
    } catch (error) {
      next(error);
    }
  }
);

// Get custom module by ID
router.get(
  '/custom-modules/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const module = await moduleConfigService.getCustomModuleById(
        req.auth!.organizationId,
        req.params.id
      );
      sendSuccess(res, module);
    } catch (error) {
      next(error);
    }
  }
);

// Create custom module
router.post(
  '/custom-modules',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: createCustomModuleSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const module = await moduleConfigService.createCustomModule(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendCreated(res, module);
    } catch (error) {
      next(error);
    }
  }
);

// Update custom module
router.patch(
  '/custom-modules/:id',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: updateCustomModuleSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const module = await moduleConfigService.updateCustomModule(
        req.auth!.organizationId,
        req.params.id,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, module);
    } catch (error) {
      next(error);
    }
  }
);

// Delete custom module
router.delete(
  '/custom-modules/:id',
  requireAuth,
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await moduleConfigService.deleteCustomModule(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// LABEL CONFIG ROUTES
// ==========================================

// Get label config
router.get(
  '/labels',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await moduleConfigService.getLabelConfig(req.auth!.organizationId);
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Update label config
router.patch(
  '/labels',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: updateLabelConfigSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await moduleConfigService.updateLabelConfig(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
