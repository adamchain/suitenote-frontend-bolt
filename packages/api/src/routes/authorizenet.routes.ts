import { Router, Request, Response, NextFunction } from 'express';
import { config } from '../config';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { IntegrationConfigModel } from '../models/schemas/integrationConfig.schema';
import { PaymentModel } from '../models/schemas/payment.schema';
import { authorizeNetService } from '../services/authorizenet.service';
import { financialService } from '../services/financial.service';
import { NotFoundError, ValidationError } from '../utils/errors';
import { authenticatePortal, authenticate } from '../middleware/auth';
import { sendSuccess } from '../utils/response';

const router = Router();

// Get Authorize.Net configuration for an organization (public endpoint for Accept.js)
router.get('/config/:organizationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId } = req.params;

    const integration = await IntegrationConfigModel.findOne({
      organizationId,
      provider: 'authorize_net',
      status: 'active',
    });

    if (integration?.credentials?.apiLoginId && integration?.credentials?.publicClientKey) {
      res.json({
        apiLoginId: integration.credentials.apiLoginId,
        clientKey: integration.credentials.publicClientKey,
        isSandbox: integration.settings?.isSandbox ?? false,
        connected: true,
      });
      return;
    }

    res.json({
      connected: false,
    });
  } catch (error) {
    next(error);
  }
});

// Check if Authorize.Net is connected for the current user's organization
router.get('/status', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;

    const integration = await IntegrationConfigModel.findOne({
      organizationId,
      provider: 'authorize_net',
      status: 'active',
    });

    sendSuccess(res, {
      connected: !!integration?.credentials?.apiLoginId,
      hasTransactionKey: !!integration?.credentials?.transactionKey,
      hasClientKey: !!integration?.credentials?.publicClientKey,
      isSandbox: integration?.settings?.isSandbox ?? false,
    });
  } catch (error) {
    next(error);
  }
});

// Create a hosted payment page session for an invoice (portal users)
router.post(
  '/hosted-payment/:invoiceId',
  authenticatePortal,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { invoiceId } = req.params;
      const organizationId = req.portalUser!.organizationId;
      const contactId = req.portalUser!.contactId;

      // Get the invoice
      const invoice = await InvoiceModel.findOne({
        _id: invoiceId,
        organizationId,
        contactId,
      }).populate('contactId', 'attributes.firstName attributes.lastName attributes.email');

      if (!invoice) {
        throw new NotFoundError('Invoice');
      }

      // Verify invoice can be paid
      if (!['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status)) {
        throw new ValidationError('This invoice cannot be paid');
      }

      if (invoice.amountDue <= 0) {
        throw new ValidationError('Invoice is already paid');
      }

      // Get organization for metadata
      const org = await OrganizationModel.findById(organizationId);
      const orgName = org?.displayName || org?.legalName || 'Invoice Payment';

      // Get contact info
      const contact = invoice.contactId as any;
      const customerEmail = contact?.attributes?.email;

      // Create hosted payment page
      const result = await authorizeNetService.createHostedPaymentPage(organizationId, {
        amount: invoice.amountDue,
        invoiceNumber: invoice.invoiceNumber,
        description: `Invoice #${invoice.invoiceNumber} - ${orgName}`,
        customerEmail,
        returnUrl: `${config.webUrl}/portal/invoices/${invoiceId}?payment=success&provider=authorizenet`,
        cancelUrl: `${config.webUrl}/portal/invoices/${invoiceId}?payment=cancelled`,
      });

      if (!result.success) {
        throw new ValidationError(result.message || 'Failed to create payment page');
      }

      res.json({
        token: result.token,
        formUrl: result.formUrl,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create a hosted payment page for external invoices (no portal auth required)
// This endpoint is for invoices sent to external recipients (non-contacts)
router.post(
  '/hosted-payment-external/:invoiceId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { invoiceId } = req.params;

      // Get the invoice - must have recipientEmail (external invoice)
      const invoice = await InvoiceModel.findOne({
        _id: invoiceId,
        recipientEmail: { $exists: true, $ne: null },
      });

      if (!invoice) {
        throw new NotFoundError('Invoice');
      }

      const organizationId = invoice.organizationId.toString();

      // Verify invoice can be paid
      if (!['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status)) {
        throw new ValidationError('This invoice cannot be paid');
      }

      if (invoice.amountDue <= 0) {
        throw new ValidationError('Invoice is already paid');
      }

      const org = await OrganizationModel.findById(organizationId);
      const orgName = org?.displayName || org?.legalName || 'Invoice Payment';

      const customerEmail = invoice.recipientEmail;

      const result = await authorizeNetService.createHostedPaymentPage(organizationId, {
        amount: invoice.amountDue,
        invoiceNumber: invoice.invoiceNumber,
        description: `Invoice #${invoice.invoiceNumber} - ${orgName}`,
        customerEmail,
        returnUrl: `${config.webUrl}/invoices/${invoiceId}/external?payment=success&provider=authorizenet`,
        cancelUrl: `${config.webUrl}/invoices/${invoiceId}/external?payment=cancelled`,
      });

      if (!result.success) {
        throw new ValidationError(result.message || 'Failed to create payment page');
      }

      res.json({
        token: result.token,
        formUrl: result.formUrl,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Process payment with Accept.js token (opaque data) - Portal users
router.post(
  '/charge/:invoiceId',
  authenticatePortal,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { invoiceId } = req.params;
      const { dataDescriptor, dataValue } = req.body;
      const organizationId = req.portalUser!.organizationId;
      const contactId = req.portalUser!.contactId;

      if (!dataDescriptor || !dataValue) {
        throw new ValidationError('Payment token data is required');
      }

      // Get the invoice
      const invoice = await InvoiceModel.findOne({
        _id: invoiceId,
        organizationId,
        contactId,
      }).populate('contactId', 'attributes.firstName attributes.lastName attributes.email');

      if (!invoice) {
        throw new NotFoundError('Invoice');
      }

      if (!['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status)) {
        throw new ValidationError('This invoice cannot be paid');
      }

      if (invoice.amountDue <= 0) {
        throw new ValidationError('Invoice is already paid');
      }

      const org = await OrganizationModel.findById(organizationId);
      const contact = invoice.contactId as any;
      const customerEmail = contact?.attributes?.email;
      const customerName = `${contact?.attributes?.firstName || ''} ${contact?.attributes?.lastName || ''}`.trim();

      // Process the charge
      const result = await authorizeNetService.chargeWithOpaqueData(organizationId, {
        amount: invoice.amountDue,
        dataDescriptor,
        dataValue,
        invoiceNumber: invoice.invoiceNumber,
        description: `Invoice #${invoice.invoiceNumber} - ${org?.displayName || 'Invoice Payment'}`,
        customerEmail,
        customerName,
      });

      if (!result.success) {
        throw new ValidationError(result.message || 'Payment failed');
      }

      // Record the payment
      await financialService.recordPayment(
        {
          organizationId,
          invoiceId,
          contactId,
          amount: invoice.amountDue,
          method: 'card',
          paymentProvider: 'authorize_net',
          authorizeNetTransactionId: result.transactionId,
          isPortalPayment: true,
        },
        'system'
      );

      res.json({
        success: true,
        transactionId: result.transactionId,
        authCode: result.authCode,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Process payment with Accept.js token - External invoices
// This endpoint is for invoices sent to external recipients (non-contacts)
router.post(
  '/charge-external/:invoiceId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { invoiceId } = req.params;
      const { dataDescriptor, dataValue } = req.body;

      if (!dataDescriptor || !dataValue) {
        throw new ValidationError('Payment token data is required');
      }

      // Get the invoice - must have recipientEmail (external invoice)
      const invoice = await InvoiceModel.findOne({
        _id: invoiceId,
        recipientEmail: { $exists: true, $ne: null },
      });

      if (!invoice) {
        throw new NotFoundError('Invoice');
      }

      const organizationId = invoice.organizationId.toString();
      const contactId = invoice.contactId?.toString() || 'external';

      if (!['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status)) {
        throw new ValidationError('This invoice cannot be paid');
      }

      if (invoice.amountDue <= 0) {
        throw new ValidationError('Invoice is already paid');
      }

      const org = await OrganizationModel.findById(organizationId);
      const customerEmail = invoice.recipientEmail;
      const customerName = invoice.recipientName || '';

      // Process the charge
      const result = await authorizeNetService.chargeWithOpaqueData(organizationId, {
        amount: invoice.amountDue,
        dataDescriptor,
        dataValue,
        invoiceNumber: invoice.invoiceNumber,
        description: `Invoice #${invoice.invoiceNumber} - ${org?.displayName || 'Invoice Payment'}`,
        customerEmail,
        customerName,
      });

      if (!result.success) {
        throw new ValidationError(result.message || 'Payment failed');
      }

      // Record the payment
      await financialService.recordPayment(
        {
          organizationId,
          invoiceId,
          contactId,
          amount: invoice.amountDue,
          method: 'card',
          paymentProvider: 'authorize_net',
          authorizeNetTransactionId: result.transactionId,
          isPortalPayment: true,
        },
        'system'
      );

      res.json({
        success: true,
        transactionId: result.transactionId,
        authCode: result.authCode,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Webhook handler for Authorize.Net notifications
router.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.headers['x-anet-signature'] as string;
    const payload = JSON.stringify(req.body);

    // Note: In production, you'd verify the webhook signature
    // For now, we'll process without signature verification
    // The signature key would need to be stored per-organization or as a platform setting

    const { eventType, payload: eventPayload } = req.body;

    console.log(`[Authorize.Net Webhook] Received event: ${eventType}`);

    switch (eventType) {
      case 'net.authorize.payment.authcapture.created':
      case 'net.authorize.payment.capture.created': {
        // Payment was captured
        const transactionId = eventPayload?.id;
        const invoiceNumber = eventPayload?.invoiceNumber;

        if (transactionId) {
          console.log(`[Authorize.Net Webhook] Payment captured: ${transactionId}`);
          // The payment should already be recorded via our charge endpoints
          // This is mainly for reconciliation purposes
        }
        break;
      }

      case 'net.authorize.payment.refund.created': {
        // Refund was processed
        const transactionId = eventPayload?.id;
        const refTransId = eventPayload?.refTransId;

        if (transactionId && refTransId) {
          console.log(`[Authorize.Net Webhook] Refund processed: ${transactionId} for original: ${refTransId}`);

          // Find the original payment and update it
          const payment = await PaymentModel.findOne({
            authorizeNetTransactionId: refTransId,
          });

          if (payment) {
            payment.status = 'refunded';
            payment.refundedAt = new Date();
            payment.authorizeNetRefundTransactionId = transactionId;
            await payment.save();

            // Update invoice
            const invoice = await InvoiceModel.findById(payment.invoiceId);
            if (invoice) {
              invoice.amountPaid -= payment.amount;
              invoice.amountDue = invoice.total - invoice.amountPaid;
              invoice.status = invoice.amountPaid === 0 ? 'refunded' : 'partial';
              await invoice.save();
            }
          }
        }
        break;
      }

      case 'net.authorize.payment.void.created': {
        // Transaction was voided
        const transactionId = eventPayload?.id;

        if (transactionId) {
          console.log(`[Authorize.Net Webhook] Transaction voided: ${transactionId}`);

          const payment = await PaymentModel.findOne({
            authorizeNetTransactionId: transactionId,
          });

          if (payment) {
            payment.status = 'failed';
            payment.failedAt = new Date();
            payment.failureReason = 'Transaction voided';
            await payment.save();

            // Revert invoice
            const invoice = await InvoiceModel.findById(payment.invoiceId);
            if (invoice) {
              invoice.amountPaid -= payment.amount;
              invoice.amountDue = invoice.total - invoice.amountPaid;
              if (invoice.status === 'paid') {
                invoice.status = invoice.amountPaid > 0 ? 'partial' : 'sent';
              }
              await invoice.save();
            }
          }
        }
        break;
      }

      default:
        console.log(`[Authorize.Net Webhook] Unhandled event type: ${eventType}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('[Authorize.Net Webhook] Error:', error);
    // Return 200 to prevent retries even on error
    res.json({ received: true, error: true });
  }
});

// Admin: Process refund
router.post(
  '/refund/:paymentId',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { paymentId } = req.params;
      const { amount } = req.body;
      const organizationId = req.user!.organizationId;

      const payment = await PaymentModel.findOne({
        _id: paymentId,
        organizationId,
      });

      if (!payment) {
        throw new NotFoundError('Payment');
      }

      if (!payment.authorizeNetTransactionId) {
        throw new ValidationError('This payment was not processed through Authorize.Net');
      }

      if (payment.status !== 'succeeded') {
        throw new ValidationError('Only successful payments can be refunded');
      }

      const refundAmount = amount || payment.amount;

      if (refundAmount > payment.amount) {
        throw new ValidationError('Refund amount exceeds payment amount');
      }

      // Try to void first (if unsettled), otherwise refund
      let result = await authorizeNetService.voidTransaction(
        organizationId,
        payment.authorizeNetTransactionId
      );

      if (!result.success) {
        // Void failed, try refund (transaction already settled)
        result = await authorizeNetService.refundTransaction(organizationId, {
          transactionId: payment.authorizeNetTransactionId,
          amount: refundAmount,
          cardLast4: payment.cardLast4 || '0000',
        });
      }

      if (!result.success) {
        throw new ValidationError(result.message || 'Refund failed');
      }

      // Update payment
      payment.status = refundAmount === payment.amount ? 'refunded' : 'partially_refunded';
      payment.refundedAt = new Date();
      payment.refundAmount = refundAmount;
      payment.authorizeNetRefundTransactionId = result.transactionId;
      await payment.save();

      // Update invoice
      const invoice = await InvoiceModel.findById(payment.invoiceId);
      if (invoice) {
        invoice.amountPaid -= refundAmount;
        invoice.amountDue = invoice.total - invoice.amountPaid;
        invoice.status = invoice.amountPaid === 0 ? 'refunded' : 'partial';
        await invoice.save();
      }

      sendSuccess(res, {
        success: true,
        transactionId: result.transactionId,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get transaction details
router.get(
  '/transaction/:transactionId',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { transactionId } = req.params;
      const organizationId = req.user!.organizationId;

      const result = await authorizeNetService.getTransactionDetails(
        organizationId,
        transactionId
      );

      if (!result.success) {
        throw new NotFoundError('Transaction');
      }

      sendSuccess(res, result.transaction);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
