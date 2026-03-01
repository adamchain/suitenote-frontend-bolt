import { Router } from 'express';
import { integrationService } from '../services/integration.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Integration Configuration ============

// Get all integrations
router.get(
  '/',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const integrations = await integrationService.getIntegrations(req.user!.organizationId);
      sendSuccess(res, integrations);
    } catch (error) {
      next(error);
    }
  }
);

// Setup/connect integration (alternative to /:provider/setup)
router.post(
  '/',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const { provider, credentials, scope, settings } = req.body;
      const integration = await integrationService.setupIntegration(
        {
          organizationId: req.user!.organizationId,
          provider,
          credentials,
          scope,
          settings,
        },
        req.user!.userId
      );
      sendCreated(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// Get integration status summary
router.get(
  '/status',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const status = await integrationService.getIntegrationStatus(req.user!.organizationId);
      sendSuccess(res, status);
    } catch (error) {
      next(error);
    }
  }
);

// Get specific integration
router.get(
  '/:provider',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const integration = await integrationService.getIntegrationByProvider(
        req.user!.organizationId,
        req.params.provider as any
      );
      if (!integration) {
        sendSuccess(res, { configured: false, provider: req.params.provider });
      } else {
        sendSuccess(res, { configured: true, ...integration.toJSON() });
      }
    } catch (error) {
      next(error);
    }
  }
);

// Setup/connect integration
router.post(
  '/:provider/setup',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const { credentials, scope, settings } = req.body;
      const integration = await integrationService.setupIntegration(
        {
          organizationId: req.user!.organizationId,
          provider: req.params.provider as any,
          credentials,
          scope,
          settings,
        },
        req.user!.userId
      );
      sendCreated(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// Update integration settings
router.patch(
  '/:provider/settings',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const integration = await integrationService.updateIntegrationSettings(
        req.user!.organizationId,
        req.params.provider as any,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// Disable integration
router.post(
  '/:provider/disable',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      const integration = await integrationService.disableIntegration(
        req.user!.organizationId,
        req.params.provider as any,
        req.user!.userId
      );
      sendSuccess(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// Delete integration
router.delete(
  '/:provider',
  requireCapabilities([CAPABILITIES.INTEGRATIONS_MANAGE]),
  async (req, res, next) => {
    try {
      await integrationService.deleteIntegration(
        req.user!.organizationId,
        req.params.provider as any,
        req.user!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Data Export ============

// Request data export
router.post(
  '/exports',
  requireCapabilities([CAPABILITIES.REPORTS_EXPORT]),
  async (req, res, next) => {
    try {
      const { exportType, format, filters, dateRange } = req.body;
      const dataExport = await integrationService.requestExport({
        organizationId: req.user!.organizationId,
        exportType,
        format: format || 'csv',
        filters,
        dateRange: dateRange
          ? {
              startDate: new Date(dateRange.startDate),
              endDate: new Date(dateRange.endDate),
            }
          : undefined,
        requestedBy: req.user!.userId,
      });
      sendCreated(res, dataExport);
    } catch (error) {
      next(error);
    }
  }
);

// List exports
router.get(
  '/exports',
  requireCapabilities([CAPABILITIES.REPORTS_EXPORT]),
  async (req, res, next) => {
    try {
      const { limit } = req.query;
      const exports = await integrationService.getExports(
        req.user!.organizationId,
        limit ? parseInt(limit as string, 10) : undefined
      );
      sendSuccess(res, exports);
    } catch (error) {
      next(error);
    }
  }
);

// Get export details
router.get(
  '/exports/:id',
  requireCapabilities([CAPABILITIES.REPORTS_EXPORT]),
  async (req, res, next) => {
    try {
      const dataExport = await integrationService.getExportById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, dataExport);
    } catch (error) {
      next(error);
    }
  }
);

// Download export
router.get(
  '/exports/:id/download',
  requireCapabilities([CAPABILITIES.REPORTS_EXPORT]),
  async (req, res, next) => {
    try {
      const { content, fileName, mimeType } = await integrationService.getExportContent(
        req.params.id,
        req.user!.organizationId
      );
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(content);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
