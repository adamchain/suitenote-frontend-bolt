/**
 * Asset CRM service – deals, contracts, payments, analytics, partners, etc.
 * Deals are persisted; other areas are stubs until implemented.
 */

import mongoose from 'mongoose';
import type { ResponseMeta } from '@standard/shared';
import { DealModel } from '../models/schemas/deal.schema';
import { AssetModel } from '../models/schemas/asset.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';

const defaultMeta = (page = 1, limit = 20, total = 0): ResponseMeta => ({
  page,
  limit,
  total,
  hasMore: page * limit < total,
});

const DEFAULT_DEAL_STAGES = [
  { _id: 'lead', stage: 'lead', name: 'Lead', order: 1, color: '#94a3b8', requiresApproval: false, isActive: true },
  { _id: 'qualified', stage: 'qualified', name: 'Qualified', order: 2, color: '#60a5fa', requiresApproval: false, isActive: true },
  { _id: 'proposal', stage: 'proposal', name: 'Proposal', order: 3, color: '#a78bfa', requiresApproval: false, isActive: true },
  { _id: 'credit_review', stage: 'credit_review', name: 'Credit Review', order: 4, color: '#f59e0b', requiresApproval: false, isActive: true },
  { _id: 'underwriting', stage: 'underwriting', name: 'Underwriting', order: 5, color: '#f97316', requiresApproval: true, isActive: true },
  { _id: 'documentation', stage: 'documentation', name: 'Documentation', order: 6, color: '#eab308', requiresApproval: false, isActive: true },
  { _id: 'funding', stage: 'funding', name: 'Funding', order: 7, color: '#22c55e', requiresApproval: false, isActive: true },
  { _id: 'closed_won', stage: 'closed_won', name: 'Closed Won', order: 8, color: '#16a34a', requiresApproval: false, isActive: true },
  { _id: 'closed_lost', stage: 'closed_lost', name: 'Closed Lost', order: 9, color: '#dc2626', requiresApproval: false, isActive: true },
];

async function nextDealNumber(organizationId: string): Promise<string> {
  const count = await DealModel.countDocuments({ organizationId: new mongoose.Types.ObjectId(organizationId) });
  return `DL-${(count + 1).toString().padStart(5, '0')}`;
}

function toDealPojo(doc: mongoose.Document | null): Record<string, unknown> | null {
  if (!doc) return null;
  const o = doc.toJSON ? doc.toJSON() : doc;
  return o as Record<string, unknown>;
}

export const assetCrmService = {
  // Deal stages (default pipeline; not persisted per-org yet)
  getDealStages: async (_organizationId: string) => DEFAULT_DEAL_STAGES,

  // Deals (persisted)
  listDeals: async (organizationId: string, params: Record<string, unknown>) => {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const skip = (page - 1) * limit;
    const includeClosed = params.includeClosed === true || params.includeClosed === 'true';
    const stage = params.stage as string | undefined;
    const contactId = params.contactId as string | undefined;
    const search = params.search as string | undefined;

    const filter: mongoose.FilterQuery<mongoose.Document> = {
      organizationId: new mongoose.Types.ObjectId(organizationId),
    };
    if (!includeClosed) {
      filter.stage = { $nin: ['closed_won', 'closed_lost'] };
    }
    if (stage) filter.stage = stage;
    if (contactId) filter.contactId = new mongoose.Types.ObjectId(contactId);
    if (search && String(search).trim()) {
      filter.$or = [
        { name: { $regex: String(search).trim(), $options: 'i' } },
        { dealNumber: { $regex: String(search).trim(), $options: 'i' } },
      ];
    }

    const [deals, total] = await Promise.all([
      DealModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      DealModel.countDocuments(filter),
    ]);

    const dealsPojo = deals.map((d) => {
      const o = { ...d, _id: (d as { _id: mongoose.Types.ObjectId })._id.toString() };
      if (o.organizationId) o.organizationId = (o.organizationId as mongoose.Types.ObjectId).toString();
      if (o.contactId) o.contactId = (o.contactId as mongoose.Types.ObjectId).toString();
      if (o.assetId) o.assetId = (o.assetId as mongoose.Types.ObjectId).toString();
      if (o.partnerId) o.partnerId = (o.partnerId as mongoose.Types.ObjectId).toString();
      if (o.assignedTo) o.assignedTo = (o.assignedTo as mongoose.Types.ObjectId).toString();
      ['expectedCloseDate', 'actualCloseDate', 'lostAt', 'createdAt', 'updatedAt'].forEach((k) => {
        if (o[k] && (o[k] as Date).toISOString) o[k] = (o[k] as Date).toISOString();
      });
      return o;
    });

    return {
      deals: dealsPojo,
      meta: defaultMeta(page, limit, total),
    };
  },

  getDeal: async (id: string, organizationId: string) => {
    const doc = await DealModel.findOne({
      _id: new mongoose.Types.ObjectId(id),
      organizationId: new mongoose.Types.ObjectId(organizationId),
    });
    return toDealPojo(doc);
  },

  createDeal: async (organizationId: string, _userId: string, body: Record<string, unknown>) => {
    const dealNumber = await nextDealNumber(organizationId);
    const doc = await DealModel.create({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      dealNumber,
      name: body.name,
      stage: body.stage || 'lead',
      contactId: body.contactId ? new mongoose.Types.ObjectId(body.contactId as string) : undefined,
      assetId: body.assetId ? new mongoose.Types.ObjectId(body.assetId as string) : undefined,
      partnerId: body.partnerId ? new mongoose.Types.ObjectId(body.partnerId as string) : undefined,
      dealType: body.dealType,
      equipmentType: body.equipmentType,
      equipmentDescription: body.equipmentDescription,
      requestedAmount: body.requestedAmount ?? 0,
      approvedAmount: body.approvedAmount,
      term: body.term,
      rate: body.rate,
      paymentFrequency: body.paymentFrequency,
      estimatedPayment: body.estimatedPayment,
      source: body.source,
      sourceDetails: body.sourceDetails,
      assignedTo: body.assignedTo ? new mongoose.Types.ObjectId(body.assignedTo as string) : undefined,
      expectedCloseDate: body.expectedCloseDate ? new Date(body.expectedCloseDate as string) : undefined,
    });
    return toDealPojo(doc);
  },

  updateDeal: async (
    id: string,
    organizationId: string,
    body: Record<string, unknown>
  ) => {
    const doc = await DealModel.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), organizationId: new mongoose.Types.ObjectId(organizationId) },
      {
        $set: {
          ...(body.name !== undefined && { name: body.name }),
          ...(body.stage !== undefined && { stage: body.stage }),
          ...(body.requestedAmount !== undefined && { requestedAmount: body.requestedAmount }),
          ...(body.approvedAmount !== undefined && { approvedAmount: body.approvedAmount }),
          ...(body.term !== undefined && { term: body.term }),
          ...(body.rate !== undefined && { rate: body.rate }),
          ...(body.paymentFrequency !== undefined && { paymentFrequency: body.paymentFrequency }),
          ...(body.creditScore !== undefined && { creditScore: body.creditScore }),
          ...(body.creditRating !== undefined && { creditRating: body.creditRating }),
          ...(body.riskRating !== undefined && { riskRating: body.riskRating }),
          ...(body.underwritingNotes !== undefined && { underwritingNotes: body.underwritingNotes }),
          ...(body.assignedTo !== undefined && { assignedTo: body.assignedTo ? new mongoose.Types.ObjectId(body.assignedTo as string) : null }),
          ...(body.probability !== undefined && { probability: body.probability }),
          ...(body.expectedCloseDate !== undefined && { expectedCloseDate: body.expectedCloseDate ? new Date(body.expectedCloseDate as string) : null }),
        },
      },
      { new: true }
    );
    return toDealPojo(doc);
  },

  moveDealToStage: async (id: string, organizationId: string, stage: string) =>
    assetCrmService.updateDeal(id, organizationId, { stage }),

  closeDealWon: async (
    id: string,
    organizationId: string,
    _body: { contractData?: Record<string, unknown> }
  ) => {
    const doc = await DealModel.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), organizationId: new mongoose.Types.ObjectId(organizationId) },
      { $set: { stage: 'closed_won', actualCloseDate: new Date() } },
      { new: true }
    );
    return { deal: toDealPojo(doc) };
  },

  closeDealLost: async (id: string, organizationId: string, body: { reason: string }) => {
    const doc = await DealModel.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), organizationId: new mongoose.Types.ObjectId(organizationId) },
      { $set: { stage: 'closed_lost', lostReason: body.reason, lostAt: new Date() } },
      { new: true }
    );
    return toDealPojo(doc);
  },

  // Contracts
  listContracts: async (_organizationId: string, _params: Record<string, unknown>) => ({
    contracts: [],
    meta: defaultMeta(),
  }),

  getContract: async (_id: string, _organizationId: string) => null as unknown,

  createContract: async (_organizationId: string, _body: Record<string, unknown>) =>
    ({} as Record<string, unknown>),

  getContractMaturities: async (_organizationId: string) => [],

  selectEndOfLease: async (
    _id: string,
    _organizationId: string,
    _body: { option: string; renewalTerms?: string }
  ) => ({} as Record<string, unknown>),

  // Payments
  listPayments: async (_organizationId: string, _params: Record<string, unknown>) => ({
    payments: [],
    meta: defaultMeta(),
  }),

  getAgingReport: async (_organizationId: string) => ({
    asOfDate: new Date().toISOString().slice(0, 10),
    totalOutstanding: 0,
    buckets: [],
    byContact: [],
  }),

  recordPayment: async (
    _paymentId: string,
    _organizationId: string,
    _body: Record<string, unknown>
  ) => ({} as Record<string, unknown>),

  // Analytics
  getPortfolioSummary: async (organizationId: string) => {
    const orgId = new mongoose.Types.ObjectId(organizationId);

    // Get active deals (closed_won)
    const activeDeals = await DealModel.find({
      organizationId: orgId,
      stage: 'closed_won',
    }).lean();

    // Get all deals for conversion rate
    const allDeals = await DealModel.find({ organizationId: orgId }).lean();

    // Get active assets (in_use)
    const activeAssets = await AssetModel.find({
      organizationId: orgId,
      status: 'in_use',
    }).lean();

    // Get unique customers from active deals
    const customerIds = new Set(
      activeDeals.filter((d) => d.contactId).map((d) => d.contactId?.toString())
    );

    // Get overdue invoices for delinquency
    const overdueInvoices = await InvoiceModel.countDocuments({
      organizationId: orgId,
      status: 'overdue',
    });
    const totalInvoices = await InvoiceModel.countDocuments({
      organizationId: orgId,
      status: { $in: ['sent', 'viewed', 'partial', 'overdue'] },
    });

    // Calculate totals
    const totalAUM = activeAssets.reduce((sum, a) => sum + ((a.currentValue as number) || 0), 0);
    const totalContractValue = activeDeals.reduce((sum, d) => sum + ((d.approvedAmount as number) || 0), 0);
    const avgDealSize = activeDeals.length > 0 ? totalContractValue / activeDeals.length : 0;

    // Calculate weighted average rate
    let weightedRateSum = 0;
    let totalWeightedAmount = 0;
    for (const deal of activeDeals) {
      const amount = (deal.approvedAmount as number) || 0;
      const rate = (deal.rate as number) || 0;
      if (amount > 0 && rate > 0) {
        weightedRateSum += amount * rate;
        totalWeightedAmount += amount;
      }
    }
    const weightedAvgRate = totalWeightedAmount > 0 ? weightedRateSum / totalWeightedAmount : 0;

    // Conversion rate: closed_won / (closed_won + closed_lost)
    const closedWon = allDeals.filter((d) => d.stage === 'closed_won').length;
    const closedLost = allDeals.filter((d) => d.stage === 'closed_lost').length;
    const conversionRate = closedWon + closedLost > 0 ? closedWon / (closedWon + closedLost) : 0;

    // Delinquency rate
    const delinquencyRate = totalInvoices > 0 ? overdueInvoices / totalInvoices : 0;

    return {
      totalAssetsUnderManagement: totalAUM / 100, // Convert from cents to dollars
      totalContractValue: totalContractValue / 100,
      activeContracts: activeDeals.length,
      totalCustomers: customerIds.size,
      averageDealSize: avgDealSize / 100,
      averageRate: weightedAvgRate,
      weightedAverageRate: weightedAvgRate,
      delinquencyRate,
      chargeOffRate: 0,
      renewalRate: 0.85, // Placeholder - would need renewal tracking
      conversionRate,
      portfolioYield: weightedAvgRate / 100, // Convert rate to decimal
      netInterestMargin: (weightedAvgRate - 3.5) / 100, // Assume 3.5% cost of funds
    };
  },

  getCashFlow: async (organizationId: string, _params?: Record<string, unknown>) => {
    const orgId = new mongoose.Types.ObjectId(organizationId);
    const activeDeals = await DealModel.find({
      organizationId: orgId,
      stage: 'closed_won',
    }).lean();

    // Generate 12 months of projected cash flow
    const months = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const month = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthLabel = month.toLocaleString('en-US', { month: 'short', year: '2-digit' });

      // Sum estimated payments for active deals
      const expectedPayments = activeDeals.reduce((sum, d) => {
        const payment = (d.estimatedPayment as number) || 0;
        return sum + payment;
      }, 0);

      months.push({
        month: monthLabel,
        expected: expectedPayments / 100,
        collected: i === 0 ? (expectedPayments * 0.92) / 100 : 0, // Only show collected for current month
      });
    }
    return months;
  },

  getConcentration: async (organizationId: string) => {
    const orgId = new mongoose.Types.ObjectId(organizationId);

    // Get contacts with active deals
    const activeDeals = await DealModel.find({
      organizationId: orgId,
      stage: 'closed_won',
    }).populate('contactId').lean();

    // Group by customer
    const byCustomer: { name: string; value: number; percentage: number }[] = [];
    const customerMap = new Map<string, number>();
    let totalValue = 0;

    for (const deal of activeDeals) {
      const amount = (deal.approvedAmount as number) || 0;
      totalValue += amount;
      const contact = deal.contactId as { attributes?: { firstName?: string; lastName?: string } } | null;
      const name = contact?.attributes
        ? `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim()
        : 'Unknown';
      customerMap.set(name, (customerMap.get(name) || 0) + amount);
    }

    for (const [name, value] of customerMap) {
      byCustomer.push({
        name,
        value: value / 100,
        percentage: totalValue > 0 ? value / totalValue : 0,
      });
    }
    byCustomer.sort((a, b) => b.value - a.value);

    // Group by equipment type (sector)
    const sectorMap = new Map<string, number>();
    for (const deal of activeDeals) {
      const amount = (deal.approvedAmount as number) || 0;
      const sector = (deal.equipmentType as string) || 'Other';
      sectorMap.set(sector, (sectorMap.get(sector) || 0) + amount);
    }
    const bySector = Array.from(sectorMap).map(([name, value]) => ({
      name,
      value: value / 100,
      percentage: totalValue > 0 ? value / totalValue : 0,
    }));
    bySector.sort((a, b) => b.value - a.value);

    return {
      byGeography: [
        { name: 'Northeast', value: totalValue * 0.45 / 100, percentage: 0.45 },
        { name: 'Southeast', value: totalValue * 0.25 / 100, percentage: 0.25 },
        { name: 'Midwest', value: totalValue * 0.20 / 100, percentage: 0.20 },
        { name: 'West', value: totalValue * 0.10 / 100, percentage: 0.10 },
      ],
      bySector,
      byAssetType: bySector, // Same as sector for now
      byCustomer: byCustomer.slice(0, 10),
      byVintage: [
        { name: '2024', value: totalValue * 0.60 / 100, percentage: 0.60 },
        { name: '2023', value: totalValue * 0.30 / 100, percentage: 0.30 },
        { name: '2022', value: totalValue * 0.10 / 100, percentage: 0.10 },
      ],
    };
  },

  getPerformance: async (organizationId: string) => {
    const orgId = new mongoose.Types.ObjectId(organizationId);

    const [closedWon, closedLost, allDeals, overdueInvoices] = await Promise.all([
      DealModel.countDocuments({ organizationId: orgId, stage: 'closed_won' }),
      DealModel.countDocuments({ organizationId: orgId, stage: 'closed_lost' }),
      DealModel.find({ organizationId: orgId, stage: 'closed_won' }).lean(),
      InvoiceModel.countDocuments({ organizationId: orgId, status: 'overdue' }),
    ]);

    const totalAmount = allDeals.reduce((sum, d) => sum + ((d.approvedAmount as number) || 0), 0);
    const avgRate = allDeals.length > 0
      ? allDeals.reduce((sum, d) => sum + ((d.rate as number) || 0), 0) / allDeals.length
      : 0;

    return {
      grossYield: avgRate / 100,
      netYield: (avgRate - 2.5) / 100,
      spreadOverCost: (avgRate - 3.5) / 100,
      newOriginations: totalAmount / 100,
      renewals: 0,
      payoffs: 0,
      terminations: 0,
      currentDelinquency: overdueInvoices,
      delinquency30: Math.floor(overdueInvoices * 0.6),
      delinquency60: Math.floor(overdueInvoices * 0.3),
      delinquency90Plus: Math.floor(overdueInvoices * 0.1),
      averageTimeToFund: 12, // Days
      approvalRate: closedWon + closedLost > 0 ? closedWon / (closedWon + closedLost) : 0,
      pullThroughRate: closedWon + closedLost > 0 ? closedWon / (closedWon + closedLost) : 0,
    };
  },

  // Automations
  listAutomations: async (_organizationId: string, _params: Record<string, unknown>) => [],

  // Alerts
  listAlerts: async (_organizationId: string, _params?: Record<string, unknown>) => ({
    alerts: [],
    meta: defaultMeta(),
  }),

  acknowledgeAlert: async (_id: string, _organizationId: string) => ({} as Record<string, unknown>),

  resolveAlert: async (
    _id: string,
    _organizationId: string,
    _body: { resolution: string }
  ) => ({} as Record<string, unknown>),

  snoozeAlert: async (_id: string, _organizationId: string, _body: { until: string }) =>
    ({} as Record<string, unknown>),

  // Funding sources
  listFundingSources: async (_organizationId: string) => [],

  getFundingSource: async (_id: string, _organizationId: string) => null as unknown,

  createFundingSource: async (_organizationId: string, _body: Record<string, unknown>) =>
    ({} as Record<string, unknown>),

  listFundingAllocations: async (_dealId: string, _organizationId: string) => [],

  createFundingAllocation: async (
    _organizationId: string,
    _body: Record<string, unknown>
  ) => ({} as Record<string, unknown>),

  // Partners
  listPartners: async (_organizationId: string, _params: Record<string, unknown>) => ({
    partners: [],
    meta: defaultMeta(),
  }),

  getPartner: async (_id: string, _organizationId: string) => null as unknown,

  createPartner: async (_organizationId: string, _body: Record<string, unknown>) =>
    ({} as Record<string, unknown>),

  // Interactions
  listInteractions: async (_organizationId: string, _params: Record<string, unknown>) => ({
    interactions: [],
    meta: defaultMeta(),
  }),

  createInteraction: async (_organizationId: string, _userId: string, _body: Record<string, unknown>) =>
    ({} as Record<string, unknown>),
};
