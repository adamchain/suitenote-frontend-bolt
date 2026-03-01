import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated } from '../utils/response';
import { quickbooksService } from '../services/quickbooks.service';
import { QuickBooksConnectionModel } from '../models/schemas/quickbooksConnection.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import crypto from 'crypto';

const router = Router();

router.use(authenticate);

// Token refresh locks to prevent race conditions when multiple requests try to refresh simultaneously
const tokenRefreshLocks = new Map<string, Promise<any>>();

// ============ QuickBooks Integration ============

// Check if QuickBooks is configured and connected
router.get('/quickbooks/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const connection = await QuickBooksConnectionModel.findOne({
      organizationId: req.auth!.organizationId,
      isActive: true,
    });

    sendSuccess(res, {
      isConfigured: quickbooksService.isConfigured,
      isConnected: !!connection,
      companyName: connection?.companyName,
      lastSyncAt: connection?.lastSyncAt,
      expiresAt: connection?.expiresAt,
    });
  } catch (error) {
    next(error);
  }
});

// Get QuickBooks authorization URL
router.get('/quickbooks/auth-url', requireCapability('manage_integrations'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!quickbooksService.isConfigured) {
      return res.status(400).json({
        success: false,
        error: { message: 'QuickBooks integration is not configured' },
      });
    }

    // Generate state token for CSRF protection
    const state = crypto.randomBytes(32).toString('hex');
    // In production, store this state in session or Redis

    const authUrl = quickbooksService.getAuthorizationUrl(state);

    sendSuccess(res, { authUrl, state });
  } catch (error) {
    next(error);
  }
});

// QuickBooks OAuth callback
router.post('/quickbooks/callback', requireCapability('manage_integrations'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { code, realmId } = req.body;

    if (!code || !realmId) {
      return res.status(400).json({
        success: false,
        error: { message: 'Missing authorization code or realm ID' },
      });
    }

    // Exchange code for tokens
    const tokens = await quickbooksService.exchangeCodeForTokens(code, realmId);

    // Get company info
    let companyName: string | undefined;
    try {
      const companyInfo = await quickbooksService.getCompanyInfo(tokens);
      companyName = companyInfo?.CompanyInfo?.CompanyName;
    } catch (e) {
      console.error('Failed to get company info:', e);
    }

    // Save or update connection
    await QuickBooksConnectionModel.findOneAndUpdate(
      { organizationId: req.auth!.organizationId },
      {
        realmId: tokens.realmId,
        companyName,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
        isActive: true,
      },
      { upsert: true, new: true }
    );

    sendSuccess(res, { connected: true, companyName });
  } catch (error) {
    next(error);
  }
});

// Disconnect QuickBooks
router.post('/quickbooks/disconnect', requireCapability('manage_integrations'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    await QuickBooksConnectionModel.findOneAndUpdate(
      { organizationId: req.auth!.organizationId },
      { isActive: false }
    );

    sendSuccess(res, { disconnected: true });
  } catch (error) {
    next(error);
  }
});

// Helper to get valid tokens (refreshes if needed)
// Uses locking to prevent race conditions when multiple requests try to refresh simultaneously
async function getValidTokens(organizationId: string, forceRefresh = false) {
  // Check if there's an ongoing refresh for this org
  const existingRefresh = tokenRefreshLocks.get(organizationId);
  if (existingRefresh && forceRefresh) {
    // Wait for the existing refresh to complete, then re-fetch from DB
    console.log('[QuickBooks] Waiting for existing token refresh to complete...');
    await existingRefresh;
    // After the refresh completes, fetch the updated connection
    const connection = await QuickBooksConnectionModel.findOne({
      organizationId,
      isActive: true,
    });
    if (!connection) {
      throw new Error('QuickBooks not connected');
    }
    return {
      accessToken: connection.accessToken,
      refreshToken: connection.refreshToken,
      realmId: connection.realmId,
      expiresAt: connection.expiresAt,
    };
  }

  const connection = await QuickBooksConnectionModel.findOne({
    organizationId,
    isActive: true,
  });

  if (!connection) {
    throw new Error('QuickBooks not connected');
  }

  // Check if token is expired or about to expire (5 min buffer)
  const now = new Date();
  const expiresAt = new Date(connection.expiresAt);
  const bufferMs = 5 * 60 * 1000;

  if (forceRefresh || now.getTime() + bufferMs >= expiresAt.getTime()) {
    // Check again if another request started refreshing while we were checking
    const ongoingRefresh = tokenRefreshLocks.get(organizationId);
    if (ongoingRefresh) {
      console.log('[QuickBooks] Another refresh in progress, waiting...');
      await ongoingRefresh;
      // Re-fetch from DB after refresh
      const updatedConnection = await QuickBooksConnectionModel.findOne({
        organizationId,
        isActive: true,
      });
      if (!updatedConnection) {
        throw new Error('QuickBooks not connected');
      }
      return {
        accessToken: updatedConnection.accessToken,
        refreshToken: updatedConnection.refreshToken,
        realmId: updatedConnection.realmId,
        expiresAt: updatedConnection.expiresAt,
      };
    }

    // Create refresh promise and store it
    const refreshPromise = (async () => {
      console.log('[QuickBooks] Token expired or force refresh requested, refreshing...');
      const newTokens = await quickbooksService.refreshTokens(
        connection.refreshToken,
        connection.realmId
      );

      await QuickBooksConnectionModel.findByIdAndUpdate(connection._id, {
        accessToken: newTokens.accessToken,
        refreshToken: newTokens.refreshToken,
        expiresAt: newTokens.expiresAt,
      });

      return newTokens;
    })();

    tokenRefreshLocks.set(organizationId, refreshPromise);

    try {
      const newTokens = await refreshPromise;
      return newTokens;
    } finally {
      // Clear the lock after a short delay to handle near-simultaneous requests
      setTimeout(() => {
        tokenRefreshLocks.delete(organizationId);
      }, 1000);
    }
  }

  return {
    accessToken: connection.accessToken,
    refreshToken: connection.refreshToken,
    realmId: connection.realmId,
    expiresAt: connection.expiresAt,
  };
}

// Helper to execute QuickBooks API call with automatic retry on 401
async function withTokenRetry<T>(
  organizationId: string,
  apiCall: (tokens: { accessToken: string; refreshToken: string; realmId: string; expiresAt: Date }) => Promise<T>
): Promise<T> {
  try {
    const tokens = await getValidTokens(organizationId);
    return await apiCall(tokens);
  } catch (error: any) {
    // If we get a 401, try refreshing the token and retry once
    if (error.response?.status === 401) {
      console.log('[QuickBooks] Got 401, refreshing token and retrying...');
      const tokens = await getValidTokens(organizationId, true);
      return await apiCall(tokens);
    }
    throw error;
  }
}

// ============ QuickBooks Report Parsers ============

// Parse QuickBooks P&L report to extract totals
function parseProfitLossReport(report: any): { totalIncome: number; totalExpenses: number; netIncome: number; raw: any } {
  let totalIncome = 0;
  let totalExpenses = 0;
  let netIncome = 0;

  try {
    const rows = report?.Rows?.Row || [];

    for (const row of rows) {
      const group = row?.group;
      const summary = row?.Summary;

      if (group === 'Income' && summary?.ColData) {
        // Find the value column (usually index 1)
        const valueCol = summary.ColData.find((col: any) => col.value && !isNaN(parseFloat(col.value)));
        if (valueCol) {
          totalIncome = parseFloat(valueCol.value) || 0;
        }
      } else if (group === 'Expenses' && summary?.ColData) {
        const valueCol = summary.ColData.find((col: any) => col.value && !isNaN(parseFloat(col.value)));
        if (valueCol) {
          totalExpenses = parseFloat(valueCol.value) || 0;
        }
      } else if (row?.type === 'Section' && row?.group === 'NetIncome' && summary?.ColData) {
        const valueCol = summary.ColData.find((col: any) => col.value && !isNaN(parseFloat(col.value)));
        if (valueCol) {
          netIncome = parseFloat(valueCol.value) || 0;
        }
      }
    }

    // If we couldn't find NetIncome row, calculate it
    if (netIncome === 0 && (totalIncome !== 0 || totalExpenses !== 0)) {
      netIncome = totalIncome - totalExpenses;
    }

    console.log('[QuickBooks P&L Parsed]', { totalIncome, totalExpenses, netIncome });
  } catch (e) {
    console.error('[QuickBooks] Error parsing P&L report:', e);
  }

  return { totalIncome, totalExpenses, netIncome, raw: report };
}

// Parse QuickBooks AR Aging report
function parseARAgingReport(report: any): {
  rows: Array<{ customerName: string; current: number; days1to30: number; days31to60: number; days61to90: number; over90: number; total: number }>;
  totals: { current: number; days1to30: number; days31to60: number; days61to90: number; over90: number; total: number };
  raw: any;
} {
  const rows: Array<{ customerName: string; current: number; days1to30: number; days31to60: number; days61to90: number; over90: number; total: number }> = [];
  const totals = { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, over90: 0, total: 0 };

  try {
    const reportRows = report?.Rows?.Row || [];
    const columns = report?.Columns?.Column || [];

    // Map column indices to aging buckets
    const colMap: Record<number, string> = {};
    columns.forEach((col: any, idx: number) => {
      const title = (col.ColTitle || '').toLowerCase();
      if (title.includes('current')) colMap[idx] = 'current';
      else if (title.includes('1-30') || title.includes('1 - 30')) colMap[idx] = 'days1to30';
      else if (title.includes('31-60') || title.includes('31 - 60')) colMap[idx] = 'days31to60';
      else if (title.includes('61-90') || title.includes('61 - 90')) colMap[idx] = 'days61to90';
      else if (title.includes('91') || title.includes('over 90') || title.includes('>90')) colMap[idx] = 'over90';
      else if (title.includes('total')) colMap[idx] = 'total';
    });

    for (const row of reportRows) {
      if (row.type === 'Data' && row.ColData) {
        const customerName = row.ColData[0]?.value || 'Unknown';
        const rowData: any = { customerName, current: 0, days1to30: 0, days31to60: 0, days61to90: 0, over90: 0, total: 0 };

        row.ColData.forEach((col: any, idx: number) => {
          const bucket = colMap[idx];
          if (bucket && col.value) {
            rowData[bucket] = parseFloat(col.value) || 0;
          }
        });

        rows.push(rowData);
      } else if (row.type === 'Section' && row.Summary?.ColData) {
        // This might be the totals row
        row.Summary.ColData.forEach((col: any, idx: number) => {
          const bucket = colMap[idx];
          if (bucket && col.value) {
            (totals as any)[bucket] = parseFloat(col.value) || 0;
          }
        });
      }
    }

    // Calculate totals if not found
    if (totals.total === 0 && rows.length > 0) {
      rows.forEach(r => {
        totals.current += r.current;
        totals.days1to30 += r.days1to30;
        totals.days31to60 += r.days31to60;
        totals.days61to90 += r.days61to90;
        totals.over90 += r.over90;
        totals.total += r.total;
      });
    }

    console.log('[QuickBooks AR Aging Parsed]', { rowCount: rows.length, totals });
  } catch (e) {
    console.error('[QuickBooks] Error parsing AR Aging report:', e);
  }

  return { rows, totals, raw: report };
}

// ============ QuickBooks Reports ============

// Get Profit & Loss
router.get('/quickbooks/profit-loss', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    const report = await withTokenRetry(req.auth!.organizationId, (tokens) =>
      quickbooksService.getProfitAndLoss(
        tokens,
        startDate as string || getDefaultStartDate(),
        endDate as string || getDefaultEndDate()
      )
    );
    // Parse the report to extract totals
    const parsed = parseProfitLossReport(report);
    sendSuccess(res, parsed);
  } catch (error: any) {
    // Handle QuickBooks API errors more gracefully
    if (error.response?.status === 400) {
      const fault = error.response?.data?.Fault;
      res.status(400).json({
        success: false,
        error: {
          message: fault?.Error?.[0]?.Message || 'QuickBooks API error',
          detail: fault?.Error?.[0]?.Detail,
          code: 'QUICKBOOKS_ERROR',
        },
      });
      return;
    }
    next(error);
  }
});

// Get Balance Sheet
router.get('/quickbooks/balance-sheet', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { asOfDate } = req.query;
    const report = await withTokenRetry(req.auth!.organizationId, (tokens) =>
      quickbooksService.getBalanceSheet(
        tokens,
        asOfDate as string || getDefaultEndDate()
      )
    );
    sendSuccess(res, report);
  } catch (error: any) {
    if (error.response?.status === 400) {
      const fault = error.response?.data?.Fault;
      res.status(400).json({
        success: false,
        error: {
          message: fault?.Error?.[0]?.Message || 'QuickBooks API error',
          detail: fault?.Error?.[0]?.Detail,
          code: 'QUICKBOOKS_ERROR',
        },
      });
      return;
    }
    next(error);
  }
});

// Get Cash Flow
router.get('/quickbooks/cash-flow', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    const report = await withTokenRetry(req.auth!.organizationId, (tokens) =>
      quickbooksService.getCashFlow(
        tokens,
        startDate as string || getDefaultStartDate(),
        endDate as string || getDefaultEndDate()
      )
    );
    sendSuccess(res, report);
  } catch (error: any) {
    if (error.response?.status === 400) {
      const fault = error.response?.data?.Fault;
      res.status(400).json({
        success: false,
        error: {
          message: fault?.Error?.[0]?.Message || 'QuickBooks API error',
          detail: fault?.Error?.[0]?.Detail,
          code: 'QUICKBOOKS_ERROR',
        },
      });
      return;
    }
    next(error);
  }
});

// Get AR Aging
router.get('/quickbooks/ar-aging', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const report = await withTokenRetry(req.auth!.organizationId, (tokens) =>
      quickbooksService.getARAgingSummary(tokens)
    );
    // Parse the report to extract rows and totals
    const parsed = parseARAgingReport(report);
    sendSuccess(res, parsed);
  } catch (error: any) {
    if (error.response?.status === 400) {
      const fault = error.response?.data?.Fault;
      res.status(400).json({
        success: false,
        error: {
          message: fault?.Error?.[0]?.Message || 'QuickBooks API error',
          detail: fault?.Error?.[0]?.Detail,
          code: 'QUICKBOOKS_ERROR',
        },
      });
      return;
    }
    next(error);
  }
});

// Get AP Aging
router.get('/quickbooks/ap-aging', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const report = await withTokenRetry(req.auth!.organizationId, (tokens) =>
      quickbooksService.getAPAgingSummary(tokens)
    );
    sendSuccess(res, report);
  } catch (error: any) {
    if (error.response?.status === 400) {
      const fault = error.response?.data?.Fault;
      res.status(400).json({
        success: false,
        error: {
          message: fault?.Error?.[0]?.Message || 'QuickBooks API error',
          detail: fault?.Error?.[0]?.Detail,
          code: 'QUICKBOOKS_ERROR',
        },
      });
      return;
    }
    next(error);
  }
});

// ============ Internal Financial Metrics ============

// Get overview metrics (from internal data)
router.get('/overview', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    // Get invoice metrics
    const [
      totalOutstanding,
      totalPaidThisMonth,
      totalPaidLastMonth,
      totalRevenueYTD,
      overdueInvoices,
      invoicesByStatus,
      recentPayments,
      topCustomers,
      monthlyRevenue,
    ] = await Promise.all([
      // Outstanding invoices total
      InvoiceModel.aggregate([
        { $match: { organizationId, status: { $in: ['sent', 'viewed', 'partial', 'overdue'] } } },
        { $group: { _id: null, total: { $sum: '$balanceDue' } } },
      ]),
      // Paid this month
      InvoiceModel.aggregate([
        { $match: { organizationId, status: 'paid', paidAt: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      // Paid last month
      InvoiceModel.aggregate([
        { $match: { organizationId, status: 'paid', paidAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      // YTD revenue
      InvoiceModel.aggregate([
        { $match: { organizationId, status: 'paid', paidAt: { $gte: startOfYear } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      // Overdue count and amount
      InvoiceModel.aggregate([
        { $match: { organizationId, status: 'overdue' } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$balanceDue' } } },
      ]),
      // Invoices by status
      InvoiceModel.aggregate([
        { $match: { organizationId } },
        { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$total' } } },
      ]),
      // Recent payments (last 10)
      InvoiceModel.find({ organizationId, status: 'paid' })
        .sort({ paidAt: -1 })
        .limit(10)
        .populate('contactId', 'attributes')
        .lean(),
      // Top customers by revenue
      InvoiceModel.aggregate([
        { $match: { organizationId, status: 'paid' } },
        { $group: { _id: '$contactId', total: { $sum: '$total' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 5 },
      ]),
      // Monthly revenue for last 12 months
      InvoiceModel.aggregate([
        { $match: { organizationId, status: 'paid', paidAt: { $gte: new Date(now.getFullYear() - 1, now.getMonth(), 1) } } },
        {
          $group: {
            _id: { year: { $year: '$paidAt' }, month: { $month: '$paidAt' } },
            total: { $sum: '$total' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    // Get contact names for top customers
    const topCustomerIds = topCustomers.map((c: any) => c._id);
    const customerContacts = await ContactModel.find({ _id: { $in: topCustomerIds } })
      .select('attributes')
      .lean();
    const contactMap = new Map(customerContacts.map((c: any) => [c._id.toString(), c]));

    const topCustomersWithNames = topCustomers.map((c: any) => {
      const contact = contactMap.get(c._id?.toString());
      const attrs = contact?.attributes || {};
      const name = [attrs.firstName, attrs.lastName].filter(Boolean).join(' ') || attrs.company || 'Unknown';
      return { ...c, name };
    });

    // Calculate month-over-month change
    const paidThisMonth = totalPaidThisMonth[0]?.total || 0;
    const paidLastMonth = totalPaidLastMonth[0]?.total || 0;
    const momChange = paidLastMonth > 0 ? ((paidThisMonth - paidLastMonth) / paidLastMonth) * 100 : 0;

    sendSuccess(res, {
      outstanding: {
        total: totalOutstanding[0]?.total || 0,
      },
      revenue: {
        thisMonth: paidThisMonth,
        lastMonth: paidLastMonth,
        ytd: totalRevenueYTD[0]?.total || 0,
        momChange: Math.round(momChange * 10) / 10,
      },
      overdue: {
        count: overdueInvoices[0]?.count || 0,
        total: overdueInvoices[0]?.total || 0,
      },
      invoicesByStatus: invoicesByStatus.reduce((acc: any, item: any) => {
        acc[item._id] = { count: item.count, total: item.total };
        return acc;
      }, {}),
      recentPayments: recentPayments.map((p: any) => ({
        id: p._id,
        invoiceNumber: p.invoiceNumber,
        amount: p.total,
        paidAt: p.paidAt,
        contact: p.contactId?.attributes
          ? [p.contactId.attributes.firstName, p.contactId.attributes.lastName].filter(Boolean).join(' ') ||
            p.contactId.attributes.company
          : 'Unknown',
      })),
      topCustomers: topCustomersWithNames,
      monthlyRevenue: monthlyRevenue.map((m: any) => ({
        year: m._id.year,
        month: m._id.month,
        total: m.total,
        count: m.count,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Get revenue by period
router.get('/revenue', requireCapability('view_financials'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const period = (req.query.period as string) || 'month'; // day, week, month, quarter, year
    const months = parseInt(req.query.months as string) || 12;

    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    let groupBy: any;
    switch (period) {
      case 'day':
        groupBy = {
          year: { $year: '$paidAt' },
          month: { $month: '$paidAt' },
          day: { $dayOfMonth: '$paidAt' },
        };
        break;
      case 'week':
        groupBy = {
          year: { $year: '$paidAt' },
          week: { $week: '$paidAt' },
        };
        break;
      case 'quarter':
        groupBy = {
          year: { $year: '$paidAt' },
          quarter: { $ceil: { $divide: [{ $month: '$paidAt' }, 3] } },
        };
        break;
      case 'year':
        groupBy = { year: { $year: '$paidAt' } };
        break;
      default: // month
        groupBy = {
          year: { $year: '$paidAt' },
          month: { $month: '$paidAt' },
        };
    }

    const data = await InvoiceModel.aggregate([
      { $match: { organizationId, status: 'paid', paidAt: { $gte: startDate } } },
      { $group: { _id: groupBy, total: { $sum: '$total' }, count: { $sum: 1 } } },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.week': 1, '_id.quarter': 1 } },
    ]);

    sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
});

// Helpers
function getDefaultStartDate(): string {
  // Start of current fiscal year (Jan 1)
  const date = new Date();
  return `${date.getFullYear()}-01-01`;
}

function getDefaultEndDate(): string {
  return new Date().toISOString().split('T')[0];
}

export default router;
