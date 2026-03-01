import { QuoteModel, QuoteDocument, QuoteStatus, QuoteLineItem } from '../models/schemas/quote.schema';
import { QuoteTemplateModel, QuoteTemplateDocument } from '../models/schemas/quoteTemplate.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { communicationService } from './communication.service';
import type { PaginationParams } from '@standard/shared';

// ============ Interfaces ============

interface CreateQuoteInput {
  organizationId: string;
  contactId: string;
  templateId?: string;
  title?: string;
  introduction?: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
  }>;
  validDays?: number;
  notes?: string;
  terms?: string;
  currency?: string;
  workflowInstanceId?: string;
  workflowStepId?: string;
}

interface UpdateQuoteInput {
  title?: string;
  introduction?: string;
  lineItems?: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate?: number;
  }>;
  validUntil?: Date;
  notes?: string;
  terms?: string;
  discountAmount?: number;
  discountDescription?: string;
}

interface QuoteQuery extends PaginationParams {
  organizationId: string;
  contactId?: string;
  status?: QuoteStatus;
  workflowInstanceId?: string;
  validBefore?: Date;
  validAfter?: Date;
}

// ============ Quote Template Interfaces ============

interface CreateQuoteTemplateInput {
  organizationId: string;
  name: string;
  description?: string;
  title?: string;
  introduction?: string;
  lineItems?: Array<{
    description: string;
    defaultQuantity?: number;
    defaultUnitPrice?: number;
    isOptional?: boolean;
  }>;
  validDays?: number;
  notes?: string;
  terms?: string;
  currency?: string;
}

interface UpdateQuoteTemplateInput {
  name?: string;
  description?: string;
  title?: string;
  introduction?: string;
  lineItems?: Array<{
    description: string;
    defaultQuantity?: number;
    defaultUnitPrice?: number;
    isOptional?: boolean;
  }>;
  validDays?: number;
  notes?: string;
  terms?: string;
  currency?: string;
  isActive?: boolean;
}

class QuoteService {
  // ============ Quote Number Generation ============

  private async generateQuoteNumber(organizationId: string): Promise<string> {
    const org = await OrganizationModel.findById(organizationId);
    const prefix = (org?.settings as any)?.quotePrefix || 'QTE';

    // Find the highest quote number for this org
    const lastQuote = await QuoteModel.findOne({ organizationId })
      .sort({ createdAt: -1 })
      .select('quoteNumber')
      .lean();

    let nextNum = 1;
    if (lastQuote?.quoteNumber) {
      const match = lastQuote.quoteNumber.match(/(\d+)$/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `${prefix}-${nextNum.toString().padStart(5, '0')}`;
  }

  // ============ Quote CRUD ============

  async createQuote(input: CreateQuoteInput, actorId: string): Promise<QuoteDocument> {
    // Verify contact exists
    const contact = await ContactModel.findOne({
      _id: input.contactId,
      organizationId: input.organizationId,
    });
    if (!contact) throw new NotFoundError('Contact');

    // If using a template, load its defaults
    let templateName: string | undefined;
    let title = input.title;
    let introduction = input.introduction;
    let notes = input.notes;
    let terms = input.terms;
    let validDays = input.validDays || 30;

    if (input.templateId) {
      const template = await QuoteTemplateModel.findOne({
        _id: input.templateId,
        organizationId: input.organizationId,
        isActive: true,
      });
      if (template) {
        templateName = template.name;
        title = title || template.title;
        introduction = introduction || template.introduction;
        notes = notes || template.notes;
        terms = terms || template.terms;
        validDays = input.validDays || template.validDays;

        // Update template usage
        template.usageCount += 1;
        template.lastUsedAt = new Date();
        await template.save();
      }
    }

    // Calculate line item amounts
    const processedLineItems: QuoteLineItem[] = input.lineItems.map((item) => {
      const amount = item.quantity * item.unitPrice;
      const taxAmount = item.taxRate ? Math.round(amount * (item.taxRate / 100)) : 0;
      return {
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount,
        taxRate: item.taxRate,
        taxAmount,
      };
    });

    // Calculate totals
    const subtotal = processedLineItems.reduce((sum, item) => sum + item.amount, 0);
    const taxTotal = processedLineItems.reduce((sum, item) => sum + (item.taxAmount || 0), 0);
    const total = subtotal + taxTotal;

    const quoteNumber = await this.generateQuoteNumber(input.organizationId);
    const issueDate = new Date();
    const validUntil = new Date(issueDate.getTime() + validDays * 24 * 60 * 60 * 1000);

    const quote = await QuoteModel.create({
      organizationId: input.organizationId,
      contactId: input.contactId,
      quoteNumber,
      status: 'draft',
      templateId: input.templateId,
      templateName,
      issueDate,
      validUntil,
      lineItems: processedLineItems,
      subtotal,
      taxTotal,
      total,
      currency: input.currency || 'USD',
      title,
      introduction,
      notes,
      terms,
      workflowInstanceId: input.workflowInstanceId,
      workflowStepId: input.workflowStepId,
      createdBy: actorId,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'quote.create',
      entityType: 'quote',
      entityId: quote._id.toString(),
      metadata: { quoteNumber, total, contactId: input.contactId },
    });

    return quote;
  }

  async getQuoteById(id: string, organizationId: string): Promise<QuoteDocument> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'firstName lastName email company')
      .populate('createdBy', 'firstName lastName')
      .populate('sentBy', 'firstName lastName');
    if (!quote) throw new NotFoundError('Quote');
    return quote;
  }

  async queryQuotes(query: QuoteQuery): Promise<{ quotes: QuoteDocument[]; total: number }> {
    const {
      organizationId,
      contactId,
      status,
      workflowInstanceId,
      validBefore,
      validAfter,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (contactId) filter.contactId = contactId;
    if (status) filter.status = status;
    if (workflowInstanceId) filter.workflowInstanceId = workflowInstanceId;
    if (validBefore) filter.validUntil = { ...filter.validUntil, $lt: validBefore };
    if (validAfter) filter.validUntil = { ...filter.validUntil, $gt: validAfter };

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [quotes, total] = await Promise.all([
      QuoteModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'firstName lastName email company')
        .exec(),
      QuoteModel.countDocuments(filter),
    ]);

    return { quotes, total };
  }

  async updateQuote(
    id: string,
    organizationId: string,
    input: UpdateQuoteInput,
    actorId: string
  ): Promise<QuoteDocument> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId });
    if (!quote) throw new NotFoundError('Quote');

    if (quote.status !== 'draft') {
      throw new ValidationError('Only draft quotes can be edited');
    }

    // Update basic fields
    if (input.title !== undefined) quote.title = input.title;
    if (input.introduction !== undefined) quote.introduction = input.introduction;
    if (input.notes !== undefined) quote.notes = input.notes;
    if (input.terms !== undefined) quote.terms = input.terms;
    if (input.validUntil) quote.validUntil = input.validUntil;
    if (input.discountAmount !== undefined) quote.discountAmount = input.discountAmount;
    if (input.discountDescription !== undefined) quote.discountDescription = input.discountDescription;

    // Update line items if provided
    if (input.lineItems) {
      const processedLineItems: QuoteLineItem[] = input.lineItems.map((item) => {
        const amount = item.quantity * item.unitPrice;
        const taxAmount = item.taxRate ? Math.round(amount * (item.taxRate / 100)) : 0;
        return {
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount,
          taxRate: item.taxRate,
          taxAmount,
        };
      });

      quote.lineItems = processedLineItems;
      quote.subtotal = processedLineItems.reduce((sum, item) => sum + item.amount, 0);
      quote.taxTotal = processedLineItems.reduce((sum, item) => sum + (item.taxAmount || 0), 0);
    }

    // Recalculate total
    quote.total = quote.subtotal + quote.taxTotal - (quote.discountAmount || 0);

    await quote.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'quote.update',
      entityType: 'quote',
      entityId: id,
      metadata: { changes: input },
    });

    return quote;
  }

  async deleteQuote(id: string, organizationId: string, actorId: string): Promise<void> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId });
    if (!quote) throw new NotFoundError('Quote');

    if (quote.status !== 'draft') {
      throw new ValidationError('Only draft quotes can be deleted');
    }

    await QuoteModel.deleteOne({ _id: id, organizationId });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'quote.delete',
      entityType: 'quote',
      entityId: id,
      metadata: { quoteNumber: quote.quoteNumber },
    });
  }

  // ============ Quote Actions ============

  async sendQuote(id: string, organizationId: string, actorId: string): Promise<QuoteDocument> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'firstName lastName email');
    if (!quote) throw new NotFoundError('Quote');

    if (quote.status !== 'draft') {
      throw new ValidationError('Only draft quotes can be sent');
    }

    const contact = quote.contactId as any;
    if (!contact?.email) {
      throw new ValidationError('Contact has no email address');
    }

    // Send email
    const org = await OrganizationModel.findById(organizationId);
    const orgName = org?.displayName || org?.legalName || 'Our Company';

    const emailResult = await communicationService.sendEmail({
      organizationId,
      to: contact.email,
      subject: `Quote ${quote.quoteNumber} from ${orgName}`,
      html: `
        <p>Hello ${contact.firstName || 'there'},</p>
        <p>Please find attached your quote <strong>${quote.quoteNumber}</strong>.</p>
        ${quote.introduction ? `<p>${quote.introduction}</p>` : ''}
        <p><strong>Total: $${(quote.total / 100).toFixed(2)}</strong></p>
        <p>This quote is valid until ${quote.validUntil.toLocaleDateString()}.</p>
        ${quote.notes ? `<p><em>${quote.notes}</em></p>` : ''}
        <p>Best regards,<br>${orgName}</p>
      `,
      metadata: {
        quoteId: quote._id.toString(),
        quoteNumber: quote.quoteNumber,
      },
    });

    if (!emailResult.success) {
      throw new ValidationError(emailResult.error || 'Failed to send quote email');
    }

    quote.status = 'sent';
    quote.sentAt = new Date();
    quote.sentBy = actorId as any;
    await quote.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'quote.send',
      entityType: 'quote',
      entityId: id,
      metadata: { quoteNumber: quote.quoteNumber, sentTo: contact.email },
    });

    return quote;
  }

  async markQuoteViewed(id: string, organizationId: string): Promise<QuoteDocument> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId });
    if (!quote) throw new NotFoundError('Quote');

    if (!quote.viewedAt) {
      quote.viewedAt = new Date();
      if (quote.status === 'sent') {
        quote.status = 'viewed';
      }
      await quote.save();
    }

    return quote;
  }

  async acceptQuote(id: string, organizationId: string): Promise<QuoteDocument> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId });
    if (!quote) throw new NotFoundError('Quote');

    if (quote.status === 'accepted') {
      return quote;
    }

    if (quote.status === 'declined' || quote.status === 'expired') {
      throw new ValidationError('Quote has already been declined or expired');
    }

    // Check if expired
    if (new Date() > quote.validUntil) {
      quote.status = 'expired';
      await quote.save();
      throw new ValidationError('Quote has expired');
    }

    quote.status = 'accepted';
    quote.acceptedAt = new Date();
    await quote.save();

    await auditService.log({
      organizationId,
      actorId: quote.contactId.toString(),
      actorType: 'external_user',
      action: 'quote.accept',
      entityType: 'quote',
      entityId: id,
      metadata: { quoteNumber: quote.quoteNumber },
    });

    return quote;
  }

  async declineQuote(id: string, organizationId: string): Promise<QuoteDocument> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId });
    if (!quote) throw new NotFoundError('Quote');

    if (quote.status === 'declined') {
      return quote;
    }

    if (quote.status === 'accepted') {
      throw new ValidationError('Quote has already been accepted');
    }

    quote.status = 'declined';
    quote.declinedAt = new Date();
    await quote.save();

    await auditService.log({
      organizationId,
      actorId: quote.contactId.toString(),
      actorType: 'external_user',
      action: 'quote.decline',
      entityType: 'quote',
      entityId: id,
      metadata: { quoteNumber: quote.quoteNumber },
    });

    return quote;
  }

  async convertToInvoice(id: string, organizationId: string, actorId: string): Promise<any> {
    const quote = await QuoteModel.findOne({ _id: id, organizationId });
    if (!quote) throw new NotFoundError('Quote');

    if (quote.status !== 'accepted') {
      throw new ValidationError('Only accepted quotes can be converted to invoices');
    }

    if (quote.convertedToInvoiceId) {
      throw new ValidationError('Quote has already been converted to an invoice');
    }

    // Create invoice from quote
    const { financialService } = await import('./financial.service');

    const invoice = await financialService.createInvoice(
      {
        organizationId,
        contactId: quote.contactId.toString(),
        issueDate: new Date(),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        lineItems: quote.lineItems.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
        })),
        notes: quote.notes,
        paymentTerms: quote.terms,
        createdBy: actorId,
      },
      actorId
    );

    // Link quote to invoice
    quote.convertedToInvoiceId = invoice._id;
    quote.convertedAt = new Date();
    await quote.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'quote.convert_to_invoice',
      entityType: 'quote',
      entityId: id,
      metadata: {
        quoteNumber: quote.quoteNumber,
        invoiceId: invoice._id.toString(),
        invoiceNumber: invoice.invoiceNumber,
      },
    });

    return invoice;
  }

  // ============ Quote Templates ============

  async createQuoteTemplate(
    input: CreateQuoteTemplateInput,
    actorId: string
  ): Promise<QuoteTemplateDocument> {
    const template = await QuoteTemplateModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      title: input.title,
      introduction: input.introduction,
      lineItems: input.lineItems || [],
      validDays: input.validDays || 30,
      notes: input.notes,
      terms: input.terms,
      currency: input.currency || 'USD',
      isActive: true,
      createdBy: actorId,
      usageCount: 0,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'quote_template.create',
      entityType: 'quote_template',
      entityId: template._id.toString(),
      metadata: { name: input.name },
    });

    return template;
  }

  async getQuoteTemplates(
    organizationId: string,
    activeOnly: boolean = true
  ): Promise<QuoteTemplateDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) filter.isActive = true;

    return QuoteTemplateModel.find(filter)
      .sort({ name: 1 })
      .exec();
  }

  async getQuoteTemplateById(id: string, organizationId: string): Promise<QuoteTemplateDocument> {
    const template = await QuoteTemplateModel.findOne({ _id: id, organizationId });
    if (!template) throw new NotFoundError('Quote template');
    return template;
  }

  async updateQuoteTemplate(
    id: string,
    organizationId: string,
    input: UpdateQuoteTemplateInput,
    actorId: string
  ): Promise<QuoteTemplateDocument> {
    const template = await QuoteTemplateModel.findOne({ _id: id, organizationId });
    if (!template) throw new NotFoundError('Quote template');

    Object.assign(template, input);
    await template.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'quote_template.update',
      entityType: 'quote_template',
      entityId: id,
      metadata: { changes: input },
    });

    return template;
  }

  async deleteQuoteTemplate(id: string, organizationId: string, actorId: string): Promise<void> {
    const result = await QuoteTemplateModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Quote template');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'quote_template.delete',
      entityType: 'quote_template',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Stats ============

  async getQuoteStats(organizationId: string): Promise<{
    total: number;
    byStatus: Record<QuoteStatus, number>;
    totalValue: number;
    acceptedValue: number;
  }> {
    const [statusCounts, valueSums] = await Promise.all([
      QuoteModel.aggregate([
        { $match: { organizationId: organizationId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      QuoteModel.aggregate([
        { $match: { organizationId: organizationId } },
        {
          $group: {
            _id: null,
            totalValue: { $sum: '$total' },
            acceptedValue: {
              $sum: { $cond: [{ $eq: ['$status', 'accepted'] }, '$total', 0] },
            },
          },
        },
      ]),
    ]);

    const byStatus: Record<string, number> = {
      draft: 0,
      sent: 0,
      viewed: 0,
      accepted: 0,
      declined: 0,
      expired: 0,
    };
    let total = 0;

    statusCounts.forEach((r) => {
      byStatus[r._id] = r.count;
      total += r.count;
    });

    return {
      total,
      byStatus: byStatus as Record<QuoteStatus, number>,
      totalValue: valueSums[0]?.totalValue || 0,
      acceptedValue: valueSums[0]?.acceptedValue || 0,
    };
  }
}

export const quoteService = new QuoteService();
