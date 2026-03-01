import { Router } from 'express';
import { reportingService } from '../services/reporting.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Helper to parse date range from query params
function parseDateRange(startDate?: string, endDate?: string) {
  if (!startDate || !endDate) return undefined;
  return {
    startDate: new Date(startDate),
    endDate: new Date(endDate),
  };
}

// ============ Dashboard ============

// Get dashboard summary (key metrics)
router.get(
  '/dashboard',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const summary = await reportingService.getDashboardSummary(req.user!.organizationId);
      res.json(summary);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Pipeline & Sales Reports ============

// Get pipeline report
router.get(
  '/pipeline',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate, locationId } = req.query;
      const report = await reportingService.getPipelineReport({
        organizationId: req.user!.organizationId,
        dateRange: parseDateRange(startDate as string, endDate as string),
        locationId: locationId as string,
      });
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Workflow Reports ============

// Get workflow health report
router.get(
  '/workflows',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate } = req.query;
      const report = await reportingService.getWorkflowHealthReport({
        organizationId: req.user!.organizationId,
        dateRange: parseDateRange(startDate as string, endDate as string),
      });
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Task Reports ============

// Get task performance report
router.get(
  '/tasks',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate, userId } = req.query;
      const report = await reportingService.getTaskPerformanceReport({
        organizationId: req.user!.organizationId,
        dateRange: parseDateRange(startDate as string, endDate as string),
        userId: userId as string,
      });
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Scheduling Reports ============

// Get scheduling report
router.get(
  '/scheduling',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate, locationId } = req.query;
      const report = await reportingService.getSchedulingReport({
        organizationId: req.user!.organizationId,
        dateRange: parseDateRange(startDate as string, endDate as string),
        locationId: locationId as string,
      });
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Financial Reports ============

// Get financial summary report
router.get(
  '/financial',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate } = req.query;
      const report = await reportingService.getFinancialSummaryReport({
        organizationId: req.user!.organizationId,
        dateRange: parseDateRange(startDate as string, endDate as string),
      });
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Contact Reports ============

// Get contact report
router.get(
  '/contacts',
  requireCapabilities([CAPABILITIES.REPORTS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate } = req.query;
      const report = await reportingService.getContactReport({
        organizationId: req.user!.organizationId,
        dateRange: parseDateRange(startDate as string, endDate as string),
      });
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// ============ CSV Exports ============

// Export contacts as CSV
router.get(
  '/export/contacts',
  requireCapabilities([CAPABILITIES.REPORTS_EXPORT]),
  async (req, res, next) => {
    try {
      const csv = await reportingService.exportContactsCsv(req.user!.organizationId);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
      res.send(csv);
    } catch (error) {
      next(error);
    }
  }
);

// Export invoices as CSV
router.get(
  '/export/invoices',
  requireCapabilities([CAPABILITIES.REPORTS_EXPORT]),
  async (req, res, next) => {
    try {
      const csv = await reportingService.exportInvoicesCsv(req.user!.organizationId);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="invoices.csv"');
      res.send(csv);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
