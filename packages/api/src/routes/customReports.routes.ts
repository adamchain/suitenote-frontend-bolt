import { Router, Request, Response } from 'express';
import { customReportsService } from '../services/customReports.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import type { ReportConfig } from '../models/schemas/savedReport.schema';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get all available data sources and their fields
router.get(
  '/data-sources',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const dataSources = customReportsService.getAllDataSources();
      sendSuccess(res, dataSources);
    } catch (error) {
      console.error('Error getting data sources:', error);
      sendError(res, 'Failed to get data sources');
    }
  }
);

// Get fields for a specific data source
router.get(
  '/data-sources/:dataSource/fields',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const { dataSource } = req.params;
      const fields = customReportsService.getFieldsForDataSource(dataSource as any);
      sendSuccess(res, fields);
    } catch (error) {
      console.error('Error getting fields:', error);
      sendError(res, 'Failed to get fields');
    }
  }
);

// Execute a report configuration (without saving)
router.post(
  '/execute',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const config: ReportConfig = req.body;
      const result = await customReportsService.executeReport(
        req.auth!.organizationId,
        config
      );
      sendSuccess(res, result);
    } catch (error) {
      console.error('Error executing report:', error);
      sendError(res, 'Failed to execute report');
    }
  }
);

// Get all saved reports for the current user
router.get(
  '/',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const { includeShared, pinnedOnly } = req.query;
      const reports = await customReportsService.getReports(
        req.auth!.organizationId,
        req.auth!.userId,
        {
          includeShared: includeShared === 'true',
          pinnedOnly: pinnedOnly === 'true',
        }
      );
      sendSuccess(res, reports);
    } catch (error) {
      console.error('Error getting reports:', error);
      sendError(res, 'Failed to get reports');
    }
  }
);

// Create a new saved report
router.post(
  '/',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const { name, description, config, isShared, isPinned } = req.body;
      const report = await customReportsService.createReport(
        req.auth!.organizationId,
        req.auth!.userId,
        { name, description, config, isShared, isPinned }
      );
      sendCreated(res, report);
    } catch (error) {
      console.error('Error creating report:', error);
      sendError(res, 'Failed to create report');
    }
  }
);

// Get a specific saved report
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const report = await customReportsService.getReportById(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId
      );
      if (!report) {
        return sendError(res, 'Report not found', 404, 'NOT_FOUND');
      }
      return sendSuccess(res, report);
    } catch (error) {
      console.error('Error getting report:', error);
      return sendError(res, 'Failed to get report');
    }
  }
);

// Update a saved report
router.put(
  '/:id',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const { name, description, config, isShared, isPinned } = req.body;
      const report = await customReportsService.updateReport(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId,
        { name, description, config, isShared, isPinned }
      );
      if (!report) {
        return sendError(res, 'Report not found or not authorized', 404, 'NOT_FOUND');
      }
      return sendSuccess(res, report);
    } catch (error) {
      console.error('Error updating report:', error);
      return sendError(res, 'Failed to update report');
    }
  }
);

// Delete a saved report
router.delete(
  '/:id',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const deleted = await customReportsService.deleteReport(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId
      );
      if (!deleted) {
        return sendError(res, 'Report not found or not authorized', 404, 'NOT_FOUND');
      }
      return sendNoContent(res);
    } catch (error) {
      console.error('Error deleting report:', error);
      return sendError(res, 'Failed to delete report');
    }
  }
);

// Run a saved report
router.post(
  '/:id/run',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req: Request, res: Response) => {
    try {
      const result = await customReportsService.runSavedReport(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId
      );
      sendSuccess(res, result);
    } catch (error) {
      console.error('Error running report:', error);
      sendError(res, 'Failed to run report');
    }
  }
);

export default router;
