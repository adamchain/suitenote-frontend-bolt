import { Router } from 'express';
import { financialService } from '../services/financial.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Invoices ============

// Create invoice
router.post(
  '/invoices',
  requireCapabilities([CAPABILITIES.INVOICES_CREATE]),
  async (req, res, next) => {
    try {
      const invoice = await financialService.createInvoice(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
          createdBy: req.user!.userId,
        },
        req.user!.userId
      );
      sendCreated(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// List invoices with filters
router.get(
  '/invoices',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const {
        contactId,
        status,
        workflowInstanceId,
        dueBefore,
        dueAfter,
        isOverdue,
        page,
        limit,
        sortBy,
        sortOrder,
      } = req.query;

      const result = await financialService.queryInvoices({
        organizationId: req.user!.organizationId,
        contactId: contactId as string,
        status: status as any,
        workflowInstanceId: workflowInstanceId as string,
        dueBefore: dueBefore ? new Date(dueBefore as string) : undefined,
        dueAfter: dueAfter ? new Date(dueAfter as string) : undefined,
        isOverdue: isOverdue === 'true',
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc',
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get financial summary (for invoices page top cards; frontend expects /invoices/summary)
router.get(
  '/invoices/summary',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const stats = await financialService.getFinancialStats(req.user!.organizationId);
      sendSuccess(res, {
        totalOutstanding: stats.totalOutstanding,
        totalOverdue: stats.totalOverdue,
        totalPaidThisMonth: stats.totalCollectedThisMonth,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get overdue invoices
router.get(
  '/invoices/overdue',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const invoices = await financialService.getOverdueInvoices(req.user!.organizationId);
      sendSuccess(res, invoices);
    } catch (error) {
      next(error);
    }
  }
);

// Get single invoice
router.get(
  '/invoices/:id',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const invoice = await financialService.getInvoiceById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// Update invoice
router.patch(
  '/invoices/:id',
  requireCapabilities([CAPABILITIES.INVOICES_UPDATE]),
  async (req, res, next) => {
    try {
      const invoice = await financialService.updateInvoice(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// Send invoice
router.post(
  '/invoices/:id/send',
  requireCapabilities([CAPABILITIES.INVOICES_UPDATE]),
  async (req, res, next) => {
    try {
      const invoice = await financialService.sendInvoice(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// Mark invoice as viewed (can be called from portal)
router.post(
  '/invoices/:id/viewed',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const invoice = await financialService.markInvoiceViewed(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel/Void invoice (both routes do the same thing)
router.post(
  '/invoices/:id/cancel',
  requireCapabilities([CAPABILITIES.INVOICES_DELETE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const invoice = await financialService.cancelInvoice(
        req.params.id,
        req.user!.organizationId,
        reason,
        req.user!.userId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// Void invoice (alias for cancel)
router.post(
  '/invoices/:id/void',
  requireCapabilities([CAPABILITIES.INVOICES_DELETE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const invoice = await financialService.cancelInvoice(
        req.params.id,
        req.user!.organizationId,
        reason,
        req.user!.userId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

// Get invoices for contact
router.get(
  '/contacts/:contactId/invoices',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const invoices = await financialService.getInvoicesForContact(
        req.user!.organizationId,
        req.params.contactId
      );
      sendSuccess(res, invoices);
    } catch (error) {
      next(error);
    }
  }
);

// Get payments for invoice
router.get(
  '/invoices/:invoiceId/payments',
  requireCapabilities([CAPABILITIES.PAYMENTS_READ]),
  async (req, res, next) => {
    try {
      const payments = await financialService.getPaymentsForInvoice(
        req.user!.organizationId,
        req.params.invoiceId
      );
      sendSuccess(res, payments);
    } catch (error) {
      next(error);
    }
  }
);

// Record payment for invoice (nested route)
router.post(
  '/invoices/:invoiceId/payments',
  requireCapabilities([CAPABILITIES.PAYMENTS_CREATE]),
  async (req, res, next) => {
    try {
      // Fetch invoice to get contactId
      const invoice = await financialService.getInvoiceById(
        req.params.invoiceId,
        req.user!.organizationId
      );

      // Extract contactId - handle both populated and non-populated cases
      let contactId = req.body.contactId;
      if (invoice.contactId) {
        // If populated, it's an object with _id; if not populated, it's the ObjectId directly
        const contactRef = invoice.contactId as any;
        contactId = contactRef._id?.toString() || contactRef.toString();
      }

      const payment = await financialService.recordPayment(
        {
          organizationId: req.user!.organizationId,
          invoiceId: req.params.invoiceId,
          contactId,
          ...req.body,
        },
        req.user!.userId
      );
      sendSuccess(res, payment);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Payments ============

// Record payment
router.post(
  '/payments',
  requireCapabilities([CAPABILITIES.PAYMENTS_CREATE]),
  async (req, res, next) => {
    try {
      const payment = await financialService.recordPayment(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
          recordedBy: req.user!.userId,
        },
        req.user!.userId
      );
      sendCreated(res, payment);
    } catch (error) {
      next(error);
    }
  }
);

// List payments with filters
router.get(
  '/payments',
  requireCapabilities([CAPABILITIES.PAYMENTS_READ]),
  async (req, res, next) => {
    try {
      const { contactId, invoiceId, status, method, page, limit, sortBy, sortOrder } = req.query;

      const result = await financialService.queryPayments({
        organizationId: req.user!.organizationId,
        contactId: contactId as string,
        invoiceId: invoiceId as string,
        status: status as any,
        method: method as any,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc',
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get single payment
router.get(
  '/payments/:id',
  requireCapabilities([CAPABILITIES.PAYMENTS_READ]),
  async (req, res, next) => {
    try {
      const payment = await financialService.getPaymentById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, payment);
    } catch (error) {
      next(error);
    }
  }
);

// Refund payment
router.post(
  '/payments/:id/refund',
  requireCapabilities([CAPABILITIES.PAYMENTS_DELETE]),
  async (req, res, next) => {
    try {
      const { amount, reason } = req.body;
      const payment = await financialService.refundPayment(
        req.params.id,
        req.user!.organizationId,
        amount,
        reason,
        req.user!.userId
      );
      sendSuccess(res, payment);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Financial Stats ============

// Get financial overview
router.get(
  '/stats',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const stats = await financialService.getFinancialStats(req.user!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Get revenue by month
router.get(
  '/stats/revenue-by-month',
  requireCapabilities([CAPABILITIES.INVOICES_READ]),
  async (req, res, next) => {
    try {
      const { months } = req.query;
      const data = await financialService.getRevenueByMonth(
        req.user!.organizationId,
        months ? parseInt(months as string, 10) : undefined
      );
      sendSuccess(res, data);
    } catch (error) {
      next(error);
    }
  }
);

// Mark overdue invoices (could be called by cron job)
router.post(
  '/invoices/mark-overdue',
  requireCapabilities([CAPABILITIES.INVOICES_UPDATE]),
  async (req, res, next) => {
    try {
      const count = await financialService.markOverdueInvoices(req.user!.organizationId);
      sendSuccess(res, { markedOverdue: count });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
