import { Types } from 'mongoose';
import { InvoiceModel, InvoiceDocument } from '../models/schemas/invoice.schema';
import { PaymentModel, PaymentDocument } from '../models/schemas/payment.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { emailTemplate } from '../utils/emailTemplate';
import { config } from '../config';
import { format } from 'date-fns';
import type { InvoiceStatus, PaymentStatus, PaymentMethod, PaginationParams, LineItem } from '@standard/shared';

// ============ Interfaces ============

// Input type for creating line items (amount is calculated by the service)
interface LineItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
}

interface CreateInvoiceInput {
  organizationId: string;
  contactId?: string; // Either contactId or recipientEmail is required
  recipientEmail?: string; // For external recipients (non-contacts)
  recipientName?: string; // Optional name for external recipients
  workflowInstanceId?: string;
  workflowStepId?: string;
  issueDate: Date;
  dueDate: Date;
  lineItems: LineItemInput[];
  currency?: string;
  paymentTerms?: string;
  notes?: string;
  portalVisible?: boolean;
  createdBy: string;
}

interface UpdateInvoiceInput {
  issueDate?: Date;
  dueDate?: Date;
  lineItems?: LineItemInput[];
  discountAmount?: number;
  discountDescription?: string;
  paymentTerms?: string;
  notes?: string;
}

interface RecordPaymentInput {
  organizationId: string;
  invoiceId: string;
  contactId: string;
  amount: number; // In cents
  method: PaymentMethod;
  paymentProvider?: 'stripe' | 'authorize_net';
  // Stripe fields
  stripePaymentIntentId?: string;
  stripeChargeId?: string;
  // Authorize.Net fields
  authorizeNetTransactionId?: string;
  // Common fields
  cardBrand?: string;
  cardLast4?: string;
  recordedBy?: string;
  isPortalPayment?: boolean;
  notes?: string;
}

interface InvoiceQuery extends PaginationParams {
  organizationId: string;
  contactId?: string;
  status?: InvoiceStatus;
  workflowInstanceId?: string;
  dueBefore?: Date;
  dueAfter?: Date;
  isOverdue?: boolean;
}

interface PaymentQuery extends PaginationParams {
  organizationId: string;
  contactId?: string;
  invoiceId?: string;
  status?: PaymentStatus;
  method?: PaymentMethod;
}

class FinancialService {
  // ============ Invoice Number Generation ============

  private async generateInvoiceNumber(organizationId: string): Promise<string> {
    const org = await OrganizationModel.findById(organizationId);
    const prefix = (org?.settings as any)?.invoicePrefix || 'INV';

    // Find the highest invoice number for this org
    const lastInvoice = await InvoiceModel.findOne({ organizationId })
      .sort({ createdAt: -1 })
      .select('invoiceNumber')
      .lean();

    let nextNum = 1;
    if (lastInvoice?.invoiceNumber) {
      const match = lastInvoice.invoiceNumber.match(/(\d+)$/);
      if (match) {
        nextNum = parseInt(match[1], 10) + 1;
      }
    }

    return `${prefix}-${nextNum.toString().padStart(5, '0')}`;
  }

  // ============ Invoice CRUD ============

  async createInvoice(input: CreateInvoiceInput, actorId: string): Promise<InvoiceDocument> {
    // Validate that we have either a contactId or recipientEmail
    if (!input.contactId && !input.recipientEmail) {
      throw new ValidationError('Either contactId or recipientEmail is required');
    }

    let contactId = input.contactId;

    // If contactId is provided, verify it exists
    if (contactId) {
      const contact = await ContactModel.findOne({
        _id: contactId,
        organizationId: input.organizationId,
      });
      if (!contact) throw new NotFoundError('Contact');
    }

    // If recipientEmail is provided (no contactId), auto-create or find existing contact
    if (!contactId && input.recipientEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(input.recipientEmail)) {
        throw new ValidationError('Invalid recipient email format');
      }

      // Check if a contact with this email already exists
      let existingContact = await ContactModel.findOne({
        organizationId: input.organizationId,
        'attributes.email': input.recipientEmail,
      });

      if (existingContact) {
        // Use the existing contact
        contactId = existingContact._id.toString();
      } else {
        // Parse name into first/last if provided
        let firstName = '';
        let lastName = '';
        if (input.recipientName) {
          const nameParts = input.recipientName.trim().split(/\s+/);
          firstName = nameParts[0] || '';
          lastName = nameParts.slice(1).join(' ') || '';
        }

        // Create a new contact for this email
        const newContact = await ContactModel.create({
          organizationId: input.organizationId,
          attributes: {
            email: input.recipientEmail,
            firstName,
            lastName,
          },
          source: 'invoice',
          metadata: {
            createdFromInvoice: true,
          },
        });
        contactId = newContact._id.toString();
      }
    }

    // Calculate line item amounts
    const processedLineItems = input.lineItems.map((item) => {
      const amount = item.quantity * item.unitPrice;
      const taxAmount = item.taxRate ? Math.round(amount * (item.taxRate / 100)) : 0;
      return { ...item, amount, taxAmount };
    });

    // Calculate totals
    const subtotal = processedLineItems.reduce((sum, item) => sum + item.amount, 0);
    const taxTotal = processedLineItems.reduce((sum, item) => sum + (item.taxAmount || 0), 0);
    const total = subtotal + taxTotal;

    const invoiceNumber = await this.generateInvoiceNumber(input.organizationId);

    const invoice = await InvoiceModel.create({
      organizationId: input.organizationId,
      contactId, // Always set contactId (either provided or auto-created)
      workflowInstanceId: input.workflowInstanceId,
      workflowStepId: input.workflowStepId,
      invoiceNumber,
      status: 'draft',
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      lineItems: processedLineItems,
      subtotal,
      taxTotal,
      total,
      amountPaid: 0,
      amountDue: total,
      currency: input.currency || 'USD',
      paymentTerms: input.paymentTerms,
      notes: input.notes,
      portalVisible: input.portalVisible ?? true,
      createdBy: input.createdBy,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'invoice.create',
      entityType: 'invoice',
      entityId: invoice._id.toString(),
      metadata: {
        invoiceNumber,
        total,
        contactId,
      },
    });

    return invoice;
  }

  async getInvoiceById(id: string, organizationId: string): Promise<InvoiceDocument> {
    const invoice = await InvoiceModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email attributes.company')
      .populate('createdBy', 'firstName lastName');
    if (!invoice) throw new NotFoundError('Invoice');
    return invoice;
  }

  async updateInvoice(
    id: string,
    organizationId: string,
    input: UpdateInvoiceInput,
    actorId: string
  ): Promise<InvoiceDocument> {
    const invoice = await InvoiceModel.findOne({ _id: id, organizationId });
    if (!invoice) throw new NotFoundError('Invoice');

    // Only allow editing draft invoices
    if (invoice.status !== 'draft') {
      throw new ValidationError('Only draft invoices can be edited');
    }

    // If line items are being updated, recalculate
    if (input.lineItems) {
      const processedLineItems = input.lineItems.map((item) => {
        const amount = item.quantity * item.unitPrice;
        const taxAmount = item.taxRate ? Math.round(amount * (item.taxRate / 100)) : 0;
        return { ...item, amount, taxAmount };
      });

      invoice.lineItems = processedLineItems;
      invoice.subtotal = processedLineItems.reduce((sum, item) => sum + item.amount, 0);
      invoice.taxTotal = processedLineItems.reduce((sum, item) => sum + (item.taxAmount || 0), 0);
    }

    if (input.discountAmount !== undefined) {
      invoice.discountAmount = input.discountAmount;
    }
    if (input.discountDescription !== undefined) {
      invoice.discountDescription = input.discountDescription;
    }
    if (input.issueDate) invoice.issueDate = input.issueDate;
    if (input.dueDate) invoice.dueDate = input.dueDate;
    if (input.paymentTerms !== undefined) invoice.paymentTerms = input.paymentTerms;
    if (input.notes !== undefined) invoice.notes = input.notes;

    // Recalculate total and amount due
    invoice.total = invoice.subtotal + invoice.taxTotal - (invoice.discountAmount || 0);
    invoice.amountDue = invoice.total - invoice.amountPaid;

    await invoice.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'invoice.update',
      entityType: 'invoice',
      entityId: id,
      metadata: { changes: input },
    });

    return invoice;
  }

  async sendInvoice(id: string, organizationId: string, actorId: string): Promise<InvoiceDocument & { emailSent?: boolean }> {
    const invoice = await InvoiceModel.findOne({ _id: id, organizationId });
    if (!invoice) throw new NotFoundError('Invoice');

    if (invoice.status !== 'draft') {
      throw new ValidationError('Only draft invoices can be sent');
    }

    invoice.status = 'sent';
    invoice.sentAt = new Date();
    await invoice.save();

    // Auto-grant portal access to contact if they don't have it yet
    // This allows them to view and pay the invoice through the portal
    if (invoice.contactId) {
      try {
        await this.ensureContactHasPortalAccess(organizationId, invoice.contactId.toString(), actorId);
      } catch (err) {
        console.error('[FinancialService] Failed to grant portal access:', err);
        // Don't fail the operation if portal access fails
      }
    }

    // Send invoice email to contact
    let emailSent = false;
    try {
      emailSent = await this.sendInvoiceEmail(invoice, organizationId);
    } catch (err) {
      console.error('[FinancialService] Failed to send invoice email:', err);
      // Don't fail the operation if email fails
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'invoice.send',
      entityType: 'invoice',
      entityId: id,
      metadata: { invoiceNumber: invoice.invoiceNumber, emailSent },
    });

    // Send portal notification if contact has portal access
    this.notifyPortalUserOfNewInvoice(organizationId, invoice);

    // Return invoice with email status
    const result = invoice.toObject() as InvoiceDocument & { emailSent?: boolean };
    result.emailSent = emailSent;
    return result;
  }

  // Notify portal user of new invoice (async, non-blocking)
  private async notifyPortalUserOfNewInvoice(
    organizationId: string,
    invoice: InvoiceDocument
  ): Promise<void> {
    // Only notify if invoice is for a contact (not external recipient)
    if (!invoice.contactId) return;

    try {
      const { portalService } = await import('./portal.service');
      await portalService.notifyNewInvoice(
        organizationId,
        invoice.contactId.toString(),
        {
          invoiceNumber: invoice.invoiceNumber,
          total: invoice.total,
          dueDate: invoice.dueDate.toISOString().split('T')[0],
          id: invoice._id.toString(),
          currency: invoice.currency,
        }
      );
    } catch (error) {
      console.error('[FinancialService] Failed to notify portal user of invoice:', error);
    }
  }

  // Ensure contact has portal access - auto-grant when sending invoice
  private async ensureContactHasPortalAccess(
    organizationId: string,
    contactId: string,
    actorId: string
  ): Promise<void> {
    const { ExternalUserModel } = await import('../models/schemas/externalUser.schema');
    const { portalConfigService } = await import('./portalConfig.service');

    // Check if contact already has portal access
    const existingUser = await ExternalUserModel.findOne({
      organizationId,
      contactId,
      status: 'active',
    });

    if (existingUser) {
      // Already has access
      return;
    }

    // Get contact email
    const contact = await ContactModel.findById(contactId);
    if (!contact?.attributes?.email) {
      console.warn('[FinancialService] Cannot grant portal access: contact has no email');
      return;
    }

    // Grant portal access with pay_invoice capability
    await portalConfigService.createPortalUser(
      {
        organizationId,
        contactId,
        email: contact.attributes.email as string,
        sendWelcomeEmail: false, // Don't send welcome email - invoice email is enough
      },
      actorId
    );

    console.log(`[FinancialService] Auto-granted portal access to contact ${contactId} for invoice viewing`);
  }

  private async sendInvoiceEmail(invoice: InvoiceDocument, organizationId: string): Promise<boolean> {
    // Get contact details - all invoices should now have a contactId
    if (!invoice.contactId) {
      console.warn('[FinancialService] Cannot send invoice email: no contact');
      return false;
    }

    const contact = await ContactModel.findById(invoice.contactId);
    if (!contact || !contact.attributes?.email) {
      console.warn('[FinancialService] Cannot send invoice email: no contact email');
      return false;
    }

    const recipientEmail = contact.attributes.email as string;
    const firstName = (contact.attributes?.firstName as string) || 'there';

    // Get organization details
    const org = await OrganizationModel.findById(organizationId);
    if (!org) return false;

    // Get branding if available
    let branding;
    if (org.brandingConfigId) {
      branding = await BrandingConfigModel.findById(org.brandingConfigId);
    }
    const primaryColor = branding?.primaryColor || '#0078d4';

    const companyName = org.displayName || org.legalName || 'Our Company';

    // Generate portal/payment link - works for both contact and external invoices
    const portalUrl = `${config.webUrl}/portal/invoices/${invoice._id}`;

    const dueDate = format(invoice.dueDate, 'MMMM d, yyyy');
    const formattedTotal = this.formatCurrency(invoice.total);
    const formattedDue = this.formatCurrency(invoice.amountDue);

    const subject = `Invoice #${invoice.invoiceNumber} from ${companyName}`;

    // Build invoice details table
    const invoiceDetails = [
      { label: 'Invoice Total', value: `<span style="font-size: 20px; font-weight: 600;">${formattedTotal}</span>` },
      { label: 'Amount Due', value: `<span style="font-size: 20px; font-weight: 600; color: ${invoice.amountDue > 0 ? '#dc2626' : '#16a34a'};">${formattedDue}</span>` },
      { label: 'Due Date', value: dueDate },
    ];

    const content = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph(`Please find your invoice details below. Payment is due by <strong>${dueDate}</strong>.`)}
      ${emailTemplate.detailsTable(invoiceDetails)}
      ${invoice.notes ? `
        ${emailTemplate.divider()}
        ${emailTemplate.paragraph(`<strong>Notes:</strong> ${invoice.notes}`)}
      ` : ''}
      ${emailTemplate.paragraph('If you have any questions about this invoice, please don\'t hesitate to contact us.')}
    `;

    const html = emailTemplate.wrap({
      content,
      title: `Invoice #${invoice.invoiceNumber}`,
      subtitle: `from ${companyName}`,
      ctaButton: {
        text: 'View & Pay Invoice',
        url: portalUrl,
      },
      organizationName: companyName,
      primaryColor,
    });

    await notificationService.sendEmailDirect({
      to: recipientEmail,
      subject,
      html,
    });

    return true;
  }

  private formatCurrency(amountInCents: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amountInCents / 100);
  }

  private async sendPaymentConfirmationEmail(
    invoice: InvoiceDocument,
    payment: PaymentDocument,
    organizationId: string
  ): Promise<boolean> {
    // Get contact/recipient email
    let recipientEmail: string | undefined;
    let firstName = 'there';

    if (invoice.contactId) {
      const contact = await ContactModel.findById(invoice.contactId);
      if (contact?.attributes?.email) {
        recipientEmail = contact.attributes.email as string;
        firstName = (contact.attributes?.firstName as string) || 'there';
      }
    }

    if (!recipientEmail) {
      console.warn('[FinancialService] Cannot send payment confirmation email: no recipient email');
      return false;
    }

    // Get organization details
    const org = await OrganizationModel.findById(organizationId);
    if (!org) return false;

    // Get branding if available
    let branding;
    if (org.brandingConfigId) {
      branding = await BrandingConfigModel.findById(org.brandingConfigId);
    }
    const primaryColor = branding?.primaryColor || '#0078d4';
    const companyName = org.displayName || org.legalName || 'Our Company';

    const formattedAmount = this.formatCurrency(payment.amount);
    const formattedDate = format(payment.processedAt || new Date(), 'MMMM d, yyyy');
    const isPaidInFull = invoice.status === 'paid';

    const portalUrl = `${config.webUrl}/portal/invoices/${invoice._id}`;

    const subject = isPaidInFull
      ? `Payment Received - Invoice #${invoice.invoiceNumber} Paid in Full`
      : `Payment Received - Invoice #${invoice.invoiceNumber}`;

    // Build payment details
    const paymentDetails: Array<{ label: string; value: string }> = [
      { label: 'Invoice Number', value: `#${invoice.invoiceNumber}` },
      { label: 'Payment Amount', value: `<span style="color: #16a34a; font-weight: 600;">${formattedAmount}</span>` },
      { label: 'Payment Date', value: formattedDate },
    ];

    if (payment.cardLast4) {
      const cardBrand = payment.cardBrand ? payment.cardBrand.charAt(0).toUpperCase() + payment.cardBrand.slice(1) : 'Card';
      paymentDetails.push({ label: 'Payment Method', value: `${cardBrand} ending in ${payment.cardLast4}` });
    }

    if (!isPaidInFull) {
      paymentDetails.push({ label: 'Remaining Balance', value: `<span style="color: #dc2626; font-weight: 600;">${this.formatCurrency(invoice.amountDue)}</span>` });
    }

    const content = `
      ${emailTemplate.infoBox('Payment received successfully!', 'success')}
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph(`We've received your payment for invoice #${invoice.invoiceNumber}. ${isPaidInFull ? 'This invoice is now paid in full.' : ''}`)}
      ${emailTemplate.detailsTable(paymentDetails)}
      ${emailTemplate.paragraph('If you have any questions about this payment, please don\'t hesitate to contact us.')}
    `;

    const html = emailTemplate.wrap({
      content,
      title: 'Payment Received',
      subtitle: 'Thank you for your payment!',
      ctaButton: {
        text: 'View Invoice',
        url: portalUrl,
      },
      organizationName: companyName,
      primaryColor,
    });

    await notificationService.sendEmailDirect({
      to: recipientEmail,
      subject,
      html,
    });

    console.log(`[FinancialService] Payment confirmation email sent to ${recipientEmail} for invoice ${invoice.invoiceNumber}`);
    return true;
  }

  async markInvoiceViewed(id: string, organizationId: string): Promise<InvoiceDocument> {
    const invoice = await InvoiceModel.findOne({ _id: id, organizationId });
    if (!invoice) throw new NotFoundError('Invoice');

    if (invoice.status === 'sent' && !invoice.viewedAt) {
      invoice.status = 'viewed';
      invoice.viewedAt = new Date();
      await invoice.save();
    }

    return invoice;
  }

  async cancelInvoice(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<InvoiceDocument> {
    const invoice = await InvoiceModel.findOne({ _id: id, organizationId });
    if (!invoice) throw new NotFoundError('Invoice');

    if (['paid', 'cancelled', 'refunded'].includes(invoice.status)) {
      throw new ValidationError(`Cannot cancel invoice with status: ${invoice.status}`);
    }

    invoice.status = 'cancelled';
    invoice.cancelledAt = new Date();
    invoice.cancelReason = reason;
    await invoice.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'invoice.cancel',
      entityType: 'invoice',
      entityId: id,
      metadata: { reason },
    });

    return invoice;
  }

  async queryInvoices(query: InvoiceQuery): Promise<{ invoices: InvoiceDocument[]; total: number }> {
    const {
      organizationId,
      contactId,
      status,
      workflowInstanceId,
      dueBefore,
      dueAfter,
      isOverdue,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (contactId) filter.contactId = contactId;
    if (status) filter.status = status;
    if (workflowInstanceId) filter.workflowInstanceId = workflowInstanceId;
    if (dueBefore) filter.dueDate = { ...filter.dueDate, $lte: dueBefore };
    if (dueAfter) filter.dueDate = { ...filter.dueDate, $gte: dueAfter };
    if (isOverdue) {
      filter.dueDate = { $lt: new Date() };
      filter.status = { $in: ['sent', 'viewed', 'partial'] };
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [invoices, total] = await Promise.all([
      InvoiceModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'attributes.firstName attributes.lastName attributes.company')
        .exec(),
      InvoiceModel.countDocuments(filter),
    ]);

    return { invoices, total };
  }

  async getInvoicesForContact(organizationId: string, contactId: string): Promise<InvoiceDocument[]> {
    return InvoiceModel.find({ organizationId, contactId })
      .sort({ createdAt: -1 })
      .exec();
  }

  // ============ Overdue Invoice Handling ============

  async getOverdueInvoices(organizationId: string): Promise<InvoiceDocument[]> {
    const now = new Date();
    return InvoiceModel.find({
      organizationId,
      dueDate: { $lt: now },
      status: { $in: ['sent', 'viewed', 'partial'] },
    })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .sort({ dueDate: 1 })
      .exec();
  }

  async markOverdueInvoices(organizationId: string): Promise<number> {
    const now = new Date();
    const result = await InvoiceModel.updateMany(
      {
        organizationId,
        dueDate: { $lt: now },
        status: { $in: ['sent', 'viewed', 'partial'] },
      },
      { $set: { status: 'overdue' } }
    );
    return result.modifiedCount;
  }

  // ============ Payment Recording ============

  async recordPayment(input: RecordPaymentInput, actorId: string): Promise<PaymentDocument> {
    // Verify invoice exists and can accept payment
    const invoice = await InvoiceModel.findOne({
      _id: input.invoiceId,
      organizationId: input.organizationId,
    });
    if (!invoice) throw new NotFoundError('Invoice');

    if (['draft', 'cancelled', 'refunded', 'paid'].includes(invoice.status)) {
      throw new ValidationError(`Cannot record payment for invoice with status: ${invoice.status}`);
    }

    if (input.amount <= 0) {
      throw new ValidationError('Payment amount must be positive');
    }

    if (input.amount > invoice.amountDue) {
      throw new ValidationError('Payment amount exceeds amount due');
    }

    const payment = await PaymentModel.create({
      organizationId: input.organizationId,
      invoiceId: input.invoiceId,
      contactId: input.contactId,
      amount: input.amount,
      currency: invoice.currency,
      method: input.method,
      status: 'succeeded',
      paymentProvider: input.paymentProvider,
      stripePaymentIntentId: input.stripePaymentIntentId,
      stripeChargeId: input.stripeChargeId,
      authorizeNetTransactionId: input.authorizeNetTransactionId,
      cardBrand: input.cardBrand,
      cardLast4: input.cardLast4,
      processedAt: new Date(),
      recordedBy: input.recordedBy,
      isPortalPayment: input.isPortalPayment || false,
      notes: input.notes,
    });

    // Update invoice
    invoice.amountPaid += input.amount;
    invoice.amountDue = invoice.total - invoice.amountPaid;

    if (invoice.amountDue === 0) {
      invoice.status = 'paid';
      invoice.paidAt = new Date();
    } else if (invoice.amountPaid > 0) {
      invoice.status = 'partial';
    }

    await invoice.save();

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: input.isPortalPayment ? 'external_user' : 'user',
      action: 'payment.record',
      entityType: 'payment',
      entityId: payment._id.toString(),
      metadata: {
        invoiceId: input.invoiceId,
        amount: input.amount,
        method: input.method,
        invoiceStatus: invoice.status,
      },
    });

    // Send notification to invoice creator about payment received
    const invoiceCreator = invoice.createdBy?.toString();
    if (invoiceCreator) {
      try {
        const contact = await ContactModel.findById(input.contactId);
        const contactName = contact
          ? `${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim() ||
            contact.attributes?.company || 'A client'
          : 'A client';
        const amountStr = this.formatCurrency(input.amount);
        const isPaid = invoice.status === 'paid';

        await notificationService.send({
          organizationId: input.organizationId,
          userId: invoiceCreator,
          type: isPaid ? 'invoice_paid' : 'payment_received',
          title: isPaid ? 'Invoice Paid in Full' : 'Payment Received',
          message: isPaid
            ? `${contactName} paid invoice #${invoice.invoiceNumber} in full (${amountStr})`
            : `${contactName} made a payment of ${amountStr} on invoice #${invoice.invoiceNumber}`,
          entityType: 'invoice',
          entityId: input.invoiceId,
          link: `/invoices/${input.invoiceId}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[FinancialService] Failed to send payment notification:', err);
      }
    }

    // Send payment confirmation email to the client
    try {
      await this.sendPaymentConfirmationEmail(invoice, payment, input.organizationId);
    } catch (err) {
      console.error('[FinancialService] Failed to send payment confirmation email:', err);
    }

    return payment;
  }

  async getPaymentById(id: string, organizationId: string): Promise<PaymentDocument> {
    const payment = await PaymentModel.findOne({ _id: id, organizationId })
      .populate('invoiceId', 'invoiceNumber total')
      .populate('contactId', 'attributes.firstName attributes.lastName')
      .populate('recordedBy', 'firstName lastName');
    if (!payment) throw new NotFoundError('Payment');
    return payment;
  }

  async queryPayments(query: PaymentQuery): Promise<{ payments: PaymentDocument[]; total: number }> {
    const {
      organizationId,
      contactId,
      invoiceId,
      status,
      method,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (contactId) filter.contactId = contactId;
    if (invoiceId) filter.invoiceId = invoiceId;
    if (status) filter.status = status;
    if (method) filter.method = method;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [payments, total] = await Promise.all([
      PaymentModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('invoiceId', 'invoiceNumber')
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .exec(),
      PaymentModel.countDocuments(filter),
    ]);

    return { payments, total };
  }

  async getPaymentsForInvoice(organizationId: string, invoiceId: string): Promise<PaymentDocument[]> {
    return PaymentModel.find({ organizationId, invoiceId })
      .sort({ createdAt: -1 })
      .populate('recordedBy', 'firstName lastName')
      .exec();
  }

  // ============ Refunds ============

  async refundPayment(
    paymentId: string,
    organizationId: string,
    amount: number,
    reason: string,
    actorId: string
  ): Promise<PaymentDocument> {
    const payment = await PaymentModel.findOne({ _id: paymentId, organizationId });
    if (!payment) throw new NotFoundError('Payment');

    if (payment.status !== 'succeeded') {
      throw new ValidationError('Can only refund succeeded payments');
    }

    const alreadyRefunded = payment.refundAmount || 0;
    if (amount > payment.amount - alreadyRefunded) {
      throw new ValidationError('Refund amount exceeds available amount');
    }

    // Update payment
    payment.refundAmount = alreadyRefunded + amount;
    payment.refundReason = reason;
    payment.refundedAt = new Date();
    payment.status = payment.refundAmount === payment.amount ? 'refunded' : 'partially_refunded';

    await payment.save();

    // Update invoice
    const invoice = await InvoiceModel.findById(payment.invoiceId);
    if (invoice) {
      invoice.amountPaid -= amount;
      invoice.amountDue = invoice.total - invoice.amountPaid;

      if (invoice.amountPaid === 0 && payment.status === 'refunded') {
        invoice.status = 'refunded';
      } else if (invoice.amountDue > 0) {
        invoice.status = 'partial';
      }

      await invoice.save();
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payment.refund',
      entityType: 'payment',
      entityId: paymentId,
      metadata: { amount, reason },
    });

    return payment;
  }

  // ============ Financial Stats ============

  async getFinancialStats(organizationId: string): Promise<{
    totalOutstanding: number;
    totalOverdue: number;
    totalCollectedThisMonth: number;
    invoiceCountByStatus: Record<string, number>;
  }> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const orgId = new Types.ObjectId(organizationId);

    const [outstandingAgg, overdueAgg, collectedAgg, statusCounts] = await Promise.all([
      // Total outstanding (sent, viewed, partial, overdue - NOT draft or cancelled)
      InvoiceModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            status: { $in: ['sent', 'viewed', 'partial', 'overdue'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$amountDue' } } },
      ]),
      // Total overdue (past due date and still unpaid)
      InvoiceModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            dueDate: { $lt: now },
            status: { $in: ['sent', 'viewed', 'partial', 'overdue'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$amountDue' } } },
      ]),
      // Collected this month (succeeded payments)
      PaymentModel.aggregate([
        {
          $match: {
            organizationId: orgId,
            status: 'succeeded',
            $or: [
              { processedAt: { $gte: startOfMonth } },
              { createdAt: { $gte: startOfMonth } },
            ],
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      // Invoice counts by status
      InvoiceModel.aggregate([
        { $match: { organizationId: orgId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const invoiceCountByStatus: Record<string, number> = {};
    statusCounts.forEach((item: { _id: string; count: number }) => {
      invoiceCountByStatus[item._id] = item.count;
    });

    return {
      totalOutstanding: outstandingAgg[0]?.total || 0,
      totalOverdue: overdueAgg[0]?.total || 0,
      totalCollectedThisMonth: collectedAgg[0]?.total || 0,
      invoiceCountByStatus,
    };
  }

  async getRevenueByMonth(
    organizationId: string,
    months: number = 12
  ): Promise<Array<{ year: number; month: number; total: number }>> {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    return PaymentModel.aggregate([
      {
        $match: {
          organizationId: organizationId,
          status: 'succeeded',
          processedAt: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$processedAt' },
            month: { $month: '$processedAt' },
          },
          total: { $sum: '$amount' },
        },
      },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          total: 1,
        },
      },
      { $sort: { year: 1, month: 1 } },
    ]);
  }
}

export const financialService = new FinancialService();
