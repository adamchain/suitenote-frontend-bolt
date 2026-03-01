import { Router, Request, Response, NextFunction } from 'express';
import Stripe from 'stripe';
import { config } from '../config';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { OrganizationModel, PlanId, BillingInterval } from '../models/schemas/organization.schema';
import { UserModel } from '../models/schemas/user.schema';
import { IntegrationConfigModel } from '../models/schemas/integrationConfig.schema';
import { financialService } from '../services/financial.service';
import { subscriptionService } from '../services/subscription.service';
import { NotFoundError, ValidationError } from '../utils/errors';
import { authenticatePortal, authenticate } from '../middleware/auth';
import { sendSuccess } from '../utils/response';

const router = Router();

// Helper to get Stripe instance for an organization
async function getStripeInstance(organizationId: string): Promise<Stripe | null> {
  // First check if org has their own Stripe key configured
  const integration = await IntegrationConfigModel.findOne({
    organizationId,
    provider: 'stripe',
    status: 'active',
  });

  if (integration?.credentials?.secretKey) {
    return new Stripe(integration.credentials.secretKey as string, {
      apiVersion: '2026-01-28.clover',
    });
  }

  // Fall back to platform Stripe key
  if (config.stripe.secretKey) {
    return new Stripe(config.stripe.secretKey, {
      apiVersion: '2026-01-28.clover',
    });
  }

  return null;
}

// Get Stripe publishable key for an organization (public endpoint)
router.get('/config/:organizationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId } = req.params;

    // Check if org has their own Stripe key configured
    const integration = await IntegrationConfigModel.findOne({
      organizationId,
      provider: 'stripe',
      status: 'active',
    });

    if (integration?.credentials?.publishableKey) {
      res.json({
        publishableKey: integration.credentials.publishableKey,
        connected: true,
      });
      return;
    }

    // Fall back to platform key (for demo/testing)
    // In production, you'd require orgs to connect their own Stripe
    res.json({
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
      connected: !!process.env.STRIPE_PUBLISHABLE_KEY,
    });
  } catch (error) {
    next(error);
  }
});

// Check if Stripe is connected for the current user's organization (authenticated endpoint)
router.get('/status', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.user!.organizationId;

    // Check if org has Stripe connected
    const integration = await IntegrationConfigModel.findOne({
      organizationId,
      provider: 'stripe',
      status: 'active',
    });

    sendSuccess(res, {
      connected: !!integration?.credentials?.publishableKey,
      hasSecretKey: !!integration?.credentials?.secretKey,
    });
  } catch (error) {
    next(error);
  }
});

// Create a Stripe Checkout Session for an invoice (portal users)
router.post(
  '/checkout/:invoiceId',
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

      // Get Stripe instance
      const stripe = await getStripeInstance(organizationId);
      if (!stripe) {
        throw new ValidationError('Payment processing is not configured. Please contact the business owner.');
      }

      // Get organization for metadata
      const org = await OrganizationModel.findById(organizationId);
      const orgName = org?.displayName || org?.legalName || 'Invoice Payment';

      // Get contact info
      const contact = invoice.contactId as any;
      const customerEmail = contact?.attributes?.email;
      const customerName = `${contact?.attributes?.firstName || ''} ${contact?.attributes?.lastName || ''}`.trim();

      // Build line items for Stripe
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = invoice.lineItems.map((item) => ({
        price_data: {
          currency: invoice.currency.toLowerCase(),
          product_data: {
            name: item.description,
          },
          unit_amount: item.unitPrice,
        },
        quantity: item.quantity,
      }));

      // If there's already a partial payment, adjust
      if (invoice.amountPaid > 0) {
        // Add a "credit" line item for the amount already paid
        // This ensures the checkout amount matches the amount due
        lineItems.push({
          price_data: {
            currency: invoice.currency.toLowerCase(),
            product_data: {
              name: 'Previous Payment Applied',
            },
            unit_amount: -invoice.amountPaid,
          },
          quantity: 1,
        });
      }

      // Create Checkout Session
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        customer_email: customerEmail,
        client_reference_id: invoiceId,
        line_items: lineItems,
        metadata: {
          invoiceId,
          organizationId,
          contactId,
          invoiceNumber: invoice.invoiceNumber,
        },
        success_url: `${config.webUrl}/portal/invoices/${invoiceId}?payment=success`,
        cancel_url: `${config.webUrl}/portal/invoices/${invoiceId}?payment=cancelled`,
      });

      res.json({
        sessionId: session.id,
        url: session.url,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create a Stripe Checkout Session for external invoices (no portal auth required)
// This endpoint is for invoices sent to external recipients (non-contacts)
router.post(
  '/checkout-external/:invoiceId',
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

      // Get Stripe instance
      const stripe = await getStripeInstance(organizationId);
      if (!stripe) {
        throw new ValidationError('Payment processing is not configured. Please contact the business owner.');
      }

      // Get organization for metadata
      const org = await OrganizationModel.findById(organizationId);
      const orgName = org?.displayName || org?.legalName || 'Invoice Payment';

      // Build line items for Stripe
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = invoice.lineItems.map((item) => ({
        price_data: {
          currency: invoice.currency.toLowerCase(),
          product_data: {
            name: item.description,
          },
          unit_amount: item.unitPrice,
        },
        quantity: item.quantity,
      }));

      // If there's already a partial payment, adjust
      if (invoice.amountPaid > 0) {
        lineItems.push({
          price_data: {
            currency: invoice.currency.toLowerCase(),
            product_data: {
              name: 'Previous Payment Applied',
            },
            unit_amount: -invoice.amountPaid,
          },
          quantity: 1,
        });
      }

      // Create Checkout Session for external invoice
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        customer_email: invoice.recipientEmail || null,
        client_reference_id: invoiceId,
        line_items: lineItems,
        metadata: {
          invoiceId,
          organizationId,
          recipientEmail: invoice.recipientEmail || '',
          invoiceNumber: invoice.invoiceNumber,
          isExternalInvoice: 'true',
        },
        success_url: `${config.webUrl}/portal/invoices/${invoiceId}?payment=success`,
        cancel_url: `${config.webUrl}/portal/invoices/${invoiceId}?payment=cancelled`,
      });

      res.json({
        sessionId: session.id,
        url: session.url,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create Payment Intent for embedded payment (alternative to Checkout)
router.post(
  '/payment-intent/:invoiceId',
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
      });

      if (!invoice) {
        throw new NotFoundError('Invoice');
      }

      if (!['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status)) {
        throw new ValidationError('This invoice cannot be paid');
      }

      if (invoice.amountDue <= 0) {
        throw new ValidationError('Invoice is already paid');
      }

      const stripe = await getStripeInstance(organizationId);
      if (!stripe) {
        throw new ValidationError('Payment processing is not configured');
      }

      const org = await OrganizationModel.findById(organizationId);

      // Create Payment Intent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: invoice.amountDue,
        currency: invoice.currency.toLowerCase(),
        metadata: {
          invoiceId,
          organizationId,
          contactId,
          invoiceNumber: invoice.invoiceNumber,
        },
        description: `Invoice #${invoice.invoiceNumber} - ${org?.displayName || 'Invoice Payment'}`,
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        amount: invoice.amountDue,
        currency: invoice.currency,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Stripe webhook handler
router.post(
  '/webhook',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sig = req.headers['stripe-signature'] as string;

      if (!config.stripe.webhookSecret) {
        console.warn('[Stripe Webhook] No webhook secret configured');
        res.status(400).json({ error: 'Webhook secret not configured' });
        return;
      }

      // Use platform Stripe for webhook verification
      const stripe = new Stripe(config.stripe.secretKey, {
        apiVersion: '2026-01-28.clover',
      });

      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(
          req.body,
          sig,
          config.stripe.webhookSecret
        );
      } catch (err: any) {
        console.error('[Stripe Webhook] Signature verification failed:', err.message);
        res.status(400).json({ error: 'Webhook signature verification failed' });
        return;
      }

      // Handle the event
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          await handleCheckoutCompleted(session);
          break;
        }
        case 'payment_intent.succeeded': {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          await handlePaymentIntentSucceeded(paymentIntent);
          break;
        }
        case 'payment_intent.payment_failed': {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          console.log('[Stripe Webhook] Payment failed:', paymentIntent.id);
          // Could add notification logic here
          break;
        }
        default:
          console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error) {
      next(error);
    }
  }
);

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const invoiceId = session.metadata?.invoiceId;
  const organizationId = session.metadata?.organizationId;
  const contactId = session.metadata?.contactId;
  const isExternalInvoice = session.metadata?.isExternalInvoice === 'true';

  if (!invoiceId || !organizationId) {
    console.error('[Stripe Webhook] Missing metadata in checkout session');
    return;
  }

  // For external invoices, contactId won't be present
  if (!contactId && !isExternalInvoice) {
    console.error('[Stripe Webhook] Missing contactId for non-external invoice');
    return;
  }

  const invoice = await InvoiceModel.findOne({ _id: invoiceId, organizationId });
  if (!invoice) {
    console.error('[Stripe Webhook] Invoice not found:', invoiceId);
    return;
  }

  // Record the payment
  const amountPaid = session.amount_total || invoice.amountDue;

  try {
    await financialService.recordPayment(
      {
        organizationId,
        invoiceId,
        contactId: contactId || invoice.contactId?.toString() || 'external',
        amount: amountPaid,
        method: 'card',
        stripePaymentIntentId: session.payment_intent as string,
        isPortalPayment: true,
      },
      'system'
    );
    console.log(`[Stripe Webhook] Payment recorded for invoice ${invoice.invoiceNumber}`);
  } catch (err) {
    console.error('[Stripe Webhook] Failed to record payment:', err);
  }
}

async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const invoiceId = paymentIntent.metadata?.invoiceId;
  const organizationId = paymentIntent.metadata?.organizationId;
  const contactId = paymentIntent.metadata?.contactId;

  if (!invoiceId || !organizationId || !contactId) {
    // This might be a non-invoice payment
    return;
  }

  const invoice = await InvoiceModel.findOne({ _id: invoiceId, organizationId });
  if (!invoice) {
    console.error('[Stripe Webhook] Invoice not found:', invoiceId);
    return;
  }

  // Check if payment was already recorded (e.g., via checkout.session.completed)
  const existingPayment = await financialService.getPaymentsForInvoice(organizationId, invoiceId);
  const alreadyRecorded = existingPayment.some(
    (p) => p.stripePaymentIntentId === paymentIntent.id
  );

  if (alreadyRecorded) {
    return;
  }

  // Get card details
  const paymentMethod = paymentIntent.payment_method as string;
  let cardBrand: string | undefined;
  let cardLast4: string | undefined;

  if (paymentMethod) {
    try {
      const stripe = await getStripeInstance(organizationId);
      if (stripe) {
        const pm = await stripe.paymentMethods.retrieve(paymentMethod);
        cardBrand = pm.card?.brand;
        cardLast4 = pm.card?.last4;
      }
    } catch (err) {
      // Ignore errors fetching card details
    }
  }

  try {
    await financialService.recordPayment(
      {
        organizationId,
        invoiceId,
        contactId,
        amount: paymentIntent.amount,
        method: 'card',
        stripePaymentIntentId: paymentIntent.id,
        stripeChargeId: paymentIntent.latest_charge as string,
        cardBrand,
        cardLast4,
        isPortalPayment: true,
      },
      'system'
    );
    console.log(`[Stripe Webhook] Payment recorded for invoice ${invoice.invoiceNumber}`);
  } catch (err) {
    console.error('[Stripe Webhook] Failed to record payment:', err);
  }
}

// ============================================
// SUBSCRIPTION MANAGEMENT ENDPOINTS
// ============================================

// Get subscription details for authenticated user's organization
// Also checks billing user's subscription across all their orgs
router.get(
  '/subscription',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;

      const org = await OrganizationModel.findById(organizationId);
      if (!org) throw new NotFoundError('Organization');

      // Check for subscription on this org
      let subscriptionOrg = org;
      let stripeSubscription = null;

      if (org.subscription?.stripeSubscriptionId) {
        stripeSubscription = await subscriptionService.getSubscription(organizationId);
      }

      // If no direct subscription, check billing user's other orgs
      if (!stripeSubscription && org.billingUserId) {
        const billingOrg = await OrganizationModel.findOne({
          billingUserId: org.billingUserId,
          'subscription.stripeSubscriptionId': { $exists: true },
          'subscription.status': { $in: ['active', 'trialing'] },
        });

        if (billingOrg && billingOrg.subscription?.stripeSubscriptionId) {
          subscriptionOrg = billingOrg;
          stripeSubscription = await subscriptionService.getSubscription(billingOrg._id.toString());
        }
      }

      // Count how many orgs are covered by this subscription
      let coveredOrgsCount = 1;
      if (subscriptionOrg.billingUserId) {
        coveredOrgsCount = await OrganizationModel.countDocuments({
          billingUserId: subscriptionOrg.billingUserId,
          status: 'active',
        });
      }

      const stripeSub = stripeSubscription as any;
      res.json({
        subscription: subscriptionOrg.subscription || null,
        coveredOrgsCount, // How many orgs this subscription covers
        stripeSubscription: stripeSubscription
          ? {
              id: stripeSubscription.id,
              status: stripeSubscription.status,
              currentPeriodEnd: stripeSub?.current_period_end,
              cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
              trialEnd: stripeSubscription.trial_end,
            }
          : null,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create checkout session for new subscription or upgrade
router.post(
  '/subscription/checkout',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const { planId, billingInterval, quantity, couponCode } = req.body as {
        planId: PlanId;
        billingInterval: BillingInterval;
        quantity?: number;
        couponCode?: string;
      };

      if (!planId || !billingInterval) {
        throw new ValidationError('planId and billingInterval are required');
      }

      const org = await OrganizationModel.findById(organizationId);
      if (!org) throw new NotFoundError('Organization');

      // Get user email for Stripe customer
      const user = await UserModel.findById(req.user!.userId);
      if (!user) throw new NotFoundError('User');

      const successUrl = `${config.webUrl}/settings/billing?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${config.webUrl}/settings/billing?canceled=true`;

      const session = await subscriptionService.createCheckoutSession({
        organizationId,
        userId: req.user!.userId, // The user creating the subscription becomes the billing owner
        planId,
        billingInterval,
        quantity: quantity || 1,
        email: user.email,
        successUrl,
        cancelUrl,
        couponCode: couponCode?.trim() || undefined,
      });

      res.json({
        sessionId: session.id,
        url: session.url,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create billing portal session for subscription management
router.post(
  '/subscription/portal',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const returnUrl = req.body.returnUrl || `${config.webUrl}/settings/billing`;

      const session = await subscriptionService.createPortalSession(organizationId, returnUrl);

      res.json({
        url: session.url,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update subscription quantity (seats)
router.patch(
  '/subscription/quantity',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const { quantity } = req.body;

      if (typeof quantity !== 'number' || quantity < 1) {
        throw new ValidationError('quantity must be a positive number');
      }

      const subscription = await subscriptionService.updateQuantity(organizationId, quantity);

      res.json({
        success: true,
        subscription: {
          id: subscription.id,
          status: subscription.status,
          quantity: subscription.items.data[0].quantity,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Change subscription plan
router.patch(
  '/subscription/plan',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const { planId, billingInterval } = req.body as {
        planId: PlanId;
        billingInterval?: BillingInterval;
      };

      if (!planId) {
        throw new ValidationError('planId is required');
      }

      const subscription = await subscriptionService.changePlan(
        organizationId,
        planId,
        billingInterval
      );

      res.json({
        success: true,
        subscription: {
          id: subscription.id,
          status: subscription.status,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Cancel subscription
router.post(
  '/subscription/cancel',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const { immediately } = req.body;

      const subscription = await subscriptionService.cancelSubscription(
        organizationId,
        immediately === true
      );

      res.json({
        success: true,
        subscription: {
          id: subscription.id,
          status: subscription.status,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          canceledAt: subscription.canceled_at,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Resume canceled subscription
router.post(
  '/subscription/resume',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;

      const subscription = await subscriptionService.resumeSubscription(organizationId);

      res.json({
        success: true,
        subscription: {
          id: subscription.id,
          status: subscription.status,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get upcoming invoice preview
router.get(
  '/subscription/upcoming-invoice',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;

      const invoice = await subscriptionService.getUpcomingInvoice(organizationId);

      res.json({
        invoice: invoice
          ? {
              amount: invoice.amount_due,
              currency: invoice.currency,
              periodStart: invoice.period_start,
              periodEnd: invoice.period_end,
              lines: invoice.lines.data.map((line) => ({
                description: line.description,
                amount: line.amount,
                quantity: line.quantity,
              })),
            }
          : null,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get billing history
router.get(
  '/subscription/invoices',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const limit = parseInt(req.query.limit as string) || 10;

      const invoices = await subscriptionService.getBillingHistory(organizationId, limit);

      res.json({
        invoices: invoices.map((inv) => ({
          id: inv.id,
          number: inv.number,
          amount: inv.amount_due,
          currency: inv.currency,
          status: inv.status,
          created: inv.created,
          paidAt: inv.status_transitions?.paid_at,
          hostedInvoiceUrl: inv.hosted_invoice_url,
          invoicePdf: inv.invoice_pdf,
        })),
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================
// FREE TRIAL STATUS ENDPOINTS
// ============================================

// Get trial status for users without a subscription
// Trial is per-user, not per-organization, so creating a new org doesn't reset trial
// Also checks if the billing user has an active subscription on ANY of their orgs
router.get(
  '/trial-status',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const userId = req.user!.userId;

      const [org, user] = await Promise.all([
        OrganizationModel.findById(organizationId),
        UserModel.findById(userId),
      ]);
      if (!org) throw new NotFoundError('Organization');
      if (!user) throw new NotFoundError('User');

      // Check 1: Direct subscription on this org
      let hasActiveSubscription = org.subscription?.status === 'active' ||
                                   org.subscription?.status === 'trialing';

      // Check 2: If this org has a billing user, check their other orgs
      if (!hasActiveSubscription && org.billingUserId) {
        const billingOrg = await OrganizationModel.findOne({
          billingUserId: org.billingUserId,
          'subscription.status': { $in: ['active', 'trialing'] },
        });
        if (billingOrg) {
          hasActiveSubscription = true;
        }
      }

      // Check 3: Check if this user is billing owner on any org with subscription
      if (!hasActiveSubscription) {
        const userEmail = user.email.toLowerCase();
        const userInOrgs = await UserModel.find({
          email: userEmail,
          status: 'active',
        }).select('organizationId').lean();

        const orgIds = userInOrgs.map(u => u.organizationId);
        const subscribedOrg = await OrganizationModel.findOne({
          _id: { $in: orgIds },
          'subscription.status': { $in: ['active', 'trialing'] },
        });

        if (subscribedOrg) {
          hasActiveSubscription = true;
          // Link this org to the billing user if not already linked
          if (!org.billingUserId && subscribedOrg.billingUserId) {
            await OrganizationModel.findByIdAndUpdate(organizationId, {
              billingUserId: subscribedOrg.billingUserId,
            });
          }
        }
      }

      if (hasActiveSubscription) {
        return res.json({
          needsSubscription: false,
          trialActive: false,
          trialExpired: false,
          daysRemaining: null,
          dismissed: false,
        });
      }

      // Calculate trial status based on when the USER was created (not org)
      // This ensures creating a new org doesn't reset the trial
      const userDoc = user as any;
      const userCreatedAt = userDoc.createdAt ? new Date(userDoc.createdAt) : null;
      const freeTrialStart = user.freeTrialStartDate ? new Date(user.freeTrialStartDate) : null;
      const trialStartDate = freeTrialStart || userCreatedAt || new Date();
      const trialEndDate = new Date(trialStartDate.getTime());
      trialEndDate.setDate(trialEndDate.getDate() + 7); // 7 day trial

      const now = new Date();
      const diffMs = trialEndDate.getTime() - now.getTime();
      const daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      const trialExpired = now > trialEndDate;
      const trialActive = !trialExpired;

      // Check if banner was dismissed today (per user)
      const dismissed = user.freeTrialDismissedAt ?
        (new Date().toDateString() === new Date(user.freeTrialDismissedAt).toDateString()) :
        false;

      return res.json({
        needsSubscription: true,
        trialActive,
        trialExpired,
        daysRemaining,
        trialEndDate: trialEndDate.toISOString(),
        dismissed,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Dismiss trial banner (for the day) - per user
router.post(
  '/trial-status/dismiss',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.userId;

      await UserModel.findByIdAndUpdate(userId, {
        freeTrialDismissedAt: new Date(),
      });

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================
// SUBSCRIPTION WEBHOOK HANDLER
// ============================================

// Subscription webhook handler (separate from invoice payment webhook)
router.post(
  '/subscription-webhook',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sig = req.headers['stripe-signature'] as string;

      // Use subscription webhook secret (could be same or different from invoice webhook)
      const webhookSecret = process.env.STRIPE_SUBSCRIPTION_WEBHOOK_SECRET || config.stripe.webhookSecret;

      if (!webhookSecret) {
        console.warn('[Stripe Subscription Webhook] No webhook secret configured');
        res.status(400).json({ error: 'Webhook secret not configured' });
        return;
      }

      const stripe = new Stripe(config.stripe.secretKey, {
        apiVersion: '2026-01-28.clover',
      });

      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } catch (err: any) {
        console.error('[Stripe Subscription Webhook] Signature verification failed:', err.message);
        res.status(400).json({ error: 'Webhook signature verification failed' });
        return;
      }

      console.log(`[Stripe Subscription Webhook] Received event: ${event.type}`);

      // Handle subscription events
      switch (event.type) {
        case 'customer.subscription.created': {
          const subscription = event.data.object as Stripe.Subscription;
          await subscriptionService.handleSubscriptionCreated(subscription);
          break;
        }
        case 'customer.subscription.updated': {
          const subscription = event.data.object as Stripe.Subscription;
          await subscriptionService.handleSubscriptionUpdated(subscription);
          break;
        }
        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          await subscriptionService.handleSubscriptionDeleted(subscription);
          break;
        }
        case 'customer.subscription.trial_will_end': {
          const subscription = event.data.object as Stripe.Subscription;
          await subscriptionService.handleTrialWillEnd(subscription);
          break;
        }
        case 'invoice.paid': {
          const invoice = event.data.object as Stripe.Invoice;
          // Only handle subscription invoices here
          if ((invoice as any).subscription) {
            await subscriptionService.handleInvoicePaid(invoice);
          }
          break;
        }
        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice;
          if ((invoice as any).subscription) {
            await subscriptionService.handleInvoicePaymentFailed(invoice);
          }
          break;
        }
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          // Handle subscription checkout completion
          if (session.mode === 'subscription' && session.subscription) {
            const subscription = await stripe.subscriptions.retrieve(
              session.subscription as string
            );
            await subscriptionService.handleSubscriptionCreated(subscription);
          } else if (session.metadata?.invoiceId) {
            // Handle invoice payment checkout (existing logic)
            await handleCheckoutCompleted(session);
          }
          break;
        }
        default:
          console.log(`[Stripe Subscription Webhook] Unhandled event type: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
