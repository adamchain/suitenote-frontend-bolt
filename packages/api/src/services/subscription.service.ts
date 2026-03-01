/**
 * Subscription Service
 *
 * Handles all Stripe subscription operations for Suitenote.
 */

import Stripe from 'stripe';
import { config } from '../config';
import {
  OrganizationModel,
  OrganizationDocument,
  PlanId,
  BillingInterval,
  SubscriptionStatus,
} from '../models/schemas/organization.schema';
import { UserModel } from '../models/schemas/user.schema';
import { NotFoundError, ValidationError } from '../utils/errors';

// Price IDs - these should be set after running setupStripeProducts.ts
const PRICE_IDS: Record<PlanId, { monthly: string; annual: string }> = {
  launch: {
    monthly: process.env.STRIPE_PRICE_LAUNCH_MONTHLY || '',
    annual: process.env.STRIPE_PRICE_LAUNCH_ANNUAL || '',
  },
  business: {
    monthly: process.env.STRIPE_PRICE_BUSINESS_MONTHLY || '',
    annual: process.env.STRIPE_PRICE_BUSINESS_ANNUAL || '',
  },
  enterprise: {
    monthly: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY || '',
    annual: process.env.STRIPE_PRICE_ENTERPRISE_ANNUAL || '',
  },
};

// Plan limits
const PLAN_LIMITS: Record<PlanId, { maxUsers: number; maxOrgs: number; trialDays: number }> = {
  launch: { maxUsers: 2, maxOrgs: 2, trialDays: 14 },
  business: { maxUsers: Infinity, maxOrgs: 10, trialDays: 14 },
  enterprise: { maxUsers: Infinity, maxOrgs: Infinity, trialDays: 0 }, // Enterprise typically doesn't have trial
};

class SubscriptionService {
  private stripe: Stripe | null = null;

  private getStripe(): Stripe {
    if (!this.stripe) {
      if (!config.stripe.secretKey) {
        throw new ValidationError('Stripe is not configured. Please set STRIPE_SECRET_KEY.');
      }
      this.stripe = new Stripe(config.stripe.secretKey, {
        apiVersion: '2026-01-28.clover',
      });
    }
    return this.stripe;
  }

  /**
   * Create a Stripe customer for an organization
   * @param saveToDb - If false, don't persist to database (for checkout sessions that may be abandoned)
   */
  async createCustomer(
    organizationId: string,
    email: string,
    name: string,
    metadata?: Record<string, string>,
    saveToDb: boolean = true
  ): Promise<Stripe.Customer> {
    const stripe = this.getStripe();

    const customer = await stripe.customers.create({
      email,
      name,
      metadata: {
        organizationId,
        ...metadata,
      },
    });

    // Only update organization with customer ID if saveToDb is true
    // For checkout sessions, we defer this until checkout is completed
    if (saveToDb) {
      await OrganizationModel.findByIdAndUpdate(organizationId, {
        'subscription.stripeCustomerId': customer.id,
      });
    }

    return customer;
  }

  /**
   * Create a subscription for an organization
   */
  async createSubscription(params: {
    organizationId: string;
    planId: PlanId;
    billingInterval: BillingInterval;
    quantity?: number;
    email: string;
    name: string;
    paymentMethodId?: string;
    trialDays?: number;
  }): Promise<{
    subscription: Stripe.Subscription;
    clientSecret?: string;
  }> {
    const stripe = this.getStripe();
    const { organizationId, planId, billingInterval, quantity = 1, email, name, paymentMethodId, trialDays } = params;

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');

    // Get or create customer
    let customerId = org.subscription?.stripeCustomerId;
    if (!customerId) {
      const customer = await this.createCustomer(organizationId, email, name);
      customerId = customer.id;
    }

    // Attach payment method if provided
    if (paymentMethodId) {
      await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      });
      await stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });
    }

    // Get the price ID
    const priceId = PRICE_IDS[planId][billingInterval === 'year' ? 'annual' : 'monthly'];
    if (!priceId) {
      throw new ValidationError(`Price not configured for ${planId} ${billingInterval}ly plan`);
    }

    // Calculate trial days
    const effectiveTrialDays = trialDays ?? PLAN_LIMITS[planId].trialDays;

    // Create subscription
    const subscriptionParams: Stripe.SubscriptionCreateParams = {
      customer: customerId,
      items: [
        {
          price: priceId,
          quantity: planId === 'launch' ? 1 : quantity, // Launch is flat-rate
        },
      ],
      payment_behavior: 'default_incomplete',
      payment_settings: {
        save_default_payment_method: 'on_subscription',
      },
      expand: ['latest_invoice.payment_intent'],
      metadata: {
        organizationId,
        planId,
      },
    };

    // Add trial if applicable
    if (effectiveTrialDays > 0 && !paymentMethodId) {
      subscriptionParams.trial_period_days = effectiveTrialDays;
    }

    const subscription = await stripe.subscriptions.create(subscriptionParams);

    // Update organization with subscription info
    await this.syncSubscriptionToOrg(organizationId, subscription);

    // Get client secret for payment if needed
    let clientSecret: string | undefined;
    const invoice = subscription.latest_invoice as any;
    if (invoice?.payment_intent) {
      const paymentIntent = invoice.payment_intent as Stripe.PaymentIntent;
      clientSecret = paymentIntent.client_secret || undefined;
    }

    return { subscription, clientSecret };
  }

  /**
   * Create a checkout session for subscription
   */
  async createCheckoutSession(params: {
    organizationId: string;
    userId: string; // The user who will be the billing owner
    planId: PlanId;
    billingInterval: BillingInterval;
    quantity?: number;
    email: string;
    successUrl: string;
    cancelUrl: string;
    couponCode?: string;
  }): Promise<Stripe.Checkout.Session> {
    const stripe = this.getStripe();
    const { organizationId, userId, planId, billingInterval, quantity = 1, email, successUrl, cancelUrl, couponCode } = params;

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');

    // Get or create customer
    // Don't persist to database yet - wait until checkout completes via webhook
    let customerId = org.subscription?.stripeCustomerId;
    if (!customerId) {
      // Create customer but don't save to DB - will be saved when checkout completes
      const customer = await this.createCustomer(organizationId, email, org.displayName, undefined, false);
      customerId = customer.id;
    }

    // Get the price ID
    const priceId = PRICE_IDS[planId][billingInterval === 'year' ? 'annual' : 'monthly'];
    if (!priceId) {
      throw new ValidationError(`Price not configured for ${planId} ${billingInterval}ly plan`);
    }

    const trialDays = PLAN_LIMITS[planId].trialDays;

    // Validate coupon code if provided
    let discounts: Stripe.Checkout.SessionCreateParams['discounts'] = undefined;
    if (couponCode) {
      try {
        // Try to find the coupon/promotion code in Stripe
        const promotionCodes = await stripe.promotionCodes.list({
          code: couponCode,
          active: true,
          limit: 1,
        });

        if (promotionCodes.data.length > 0) {
          // Use promotion code
          discounts = [{ promotion_code: promotionCodes.data[0].id }];
        } else {
          // Try as a direct coupon ID
          try {
            const coupon = await stripe.coupons.retrieve(couponCode);
            if (coupon && coupon.valid) {
              discounts = [{ coupon: coupon.id }];
            } else {
              throw new ValidationError('Invalid or expired coupon code');
            }
          } catch {
            throw new ValidationError('Invalid coupon code');
          }
        }
      } catch (error: any) {
        if (error instanceof ValidationError) throw error;
        throw new ValidationError('Invalid coupon code');
      }
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      customer_email: customerId ? undefined : email,
      line_items: [
        {
          price: priceId,
          quantity: planId === 'launch' ? 1 : quantity,
        },
      ],
      discounts,
      allow_promotion_codes: !discounts, // Allow entering promo codes at checkout if none pre-applied
      subscription_data: {
        trial_period_days: trialDays > 0 ? trialDays : undefined,
        metadata: {
          organizationId,
          userId, // Track who is the billing owner
          planId,
        },
      },
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        organizationId,
        userId, // Track who is the billing owner
        planId,
      },
    });

    return session;
  }

  /**
   * Create a billing portal session for subscription management
   */
  async createPortalSession(organizationId: string, returnUrl: string): Promise<Stripe.BillingPortal.Session> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');
    if (!org.subscription?.stripeCustomerId) {
      throw new ValidationError('No billing account found for this organization');
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: org.subscription.stripeCustomerId,
      return_url: returnUrl,
    });

    return session;
  }

  /**
   * Update subscription quantity (number of seats)
   */
  async updateQuantity(organizationId: string, newQuantity: number): Promise<Stripe.Subscription> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');
    if (!org.subscription?.stripeSubscriptionId) {
      throw new ValidationError('No active subscription found');
    }

    const subscription = await stripe.subscriptions.retrieve(org.subscription.stripeSubscriptionId);
    const item = subscription.items.data[0];

    const updatedSubscription = await stripe.subscriptions.update(org.subscription.stripeSubscriptionId, {
      items: [
        {
          id: item.id,
          quantity: newQuantity,
        },
      ],
      proration_behavior: 'create_prorations',
    });

    await this.syncSubscriptionToOrg(organizationId, updatedSubscription);

    return updatedSubscription;
  }

  /**
   * Change subscription plan
   */
  async changePlan(
    organizationId: string,
    newPlanId: PlanId,
    billingInterval?: BillingInterval
  ): Promise<Stripe.Subscription> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');
    if (!org.subscription?.stripeSubscriptionId) {
      throw new ValidationError('No active subscription found');
    }

    const subscription = await stripe.subscriptions.retrieve(org.subscription.stripeSubscriptionId);
    const item = subscription.items.data[0];
    const interval = billingInterval || org.subscription.billingInterval || 'month';

    const newPriceId = PRICE_IDS[newPlanId][interval === 'year' ? 'annual' : 'monthly'];
    if (!newPriceId) {
      throw new ValidationError(`Price not configured for ${newPlanId} ${interval}ly plan`);
    }

    const updatedSubscription = await stripe.subscriptions.update(org.subscription.stripeSubscriptionId, {
      items: [
        {
          id: item.id,
          price: newPriceId,
        },
      ],
      proration_behavior: 'create_prorations',
      metadata: {
        organizationId,
        planId: newPlanId,
      },
    });

    await this.syncSubscriptionToOrg(organizationId, updatedSubscription);

    return updatedSubscription;
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(organizationId: string, immediately = false): Promise<Stripe.Subscription> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');
    if (!org.subscription?.stripeSubscriptionId) {
      throw new ValidationError('No active subscription found');
    }

    let subscription: Stripe.Subscription;

    if (immediately) {
      subscription = await stripe.subscriptions.cancel(org.subscription.stripeSubscriptionId);
    } else {
      subscription = await stripe.subscriptions.update(org.subscription.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });
    }

    await this.syncSubscriptionToOrg(organizationId, subscription);

    return subscription;
  }

  /**
   * Resume a canceled subscription (if not yet expired)
   */
  async resumeSubscription(organizationId: string): Promise<Stripe.Subscription> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');
    if (!org.subscription?.stripeSubscriptionId) {
      throw new ValidationError('No subscription found');
    }

    const subscription = await stripe.subscriptions.update(org.subscription.stripeSubscriptionId, {
      cancel_at_period_end: false,
    });

    await this.syncSubscriptionToOrg(organizationId, subscription);

    return subscription;
  }

  /**
   * Get subscription details
   */
  async getSubscription(organizationId: string): Promise<Stripe.Subscription | null> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');
    if (!org.subscription?.stripeSubscriptionId) {
      return null;
    }

    try {
      return await stripe.subscriptions.retrieve(org.subscription.stripeSubscriptionId);
    } catch (error: any) {
      if (error.code === 'resource_missing') {
        return null;
      }
      throw error;
    }
  }

  /**
   * Get upcoming invoice preview
   */
  async getUpcomingInvoice(organizationId: string): Promise<Stripe.Invoice | null> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org?.subscription?.stripeCustomerId) {
      return null;
    }

    try {
      // Use createPreview for upcoming invoice in newer Stripe API versions
      return await stripe.invoices.createPreview({
        customer: org.subscription.stripeCustomerId,
      }) as unknown as Stripe.Invoice;
    } catch (error: any) {
      if (error.code === 'invoice_upcoming_none') {
        return null;
      }
      throw error;
    }
  }

  /**
   * Get billing history (past invoices)
   */
  async getBillingHistory(
    organizationId: string,
    limit = 10
  ): Promise<Stripe.Invoice[]> {
    const stripe = this.getStripe();

    const org = await OrganizationModel.findById(organizationId);
    if (!org?.subscription?.stripeCustomerId) {
      return [];
    }

    const invoices = await stripe.invoices.list({
      customer: org.subscription.stripeCustomerId,
      limit,
    });

    return invoices.data;
  }

  /**
   * Sync Stripe subscription to organization document
   * Also sets billingUserId to link the subscription to a user across orgs
   */
  async syncSubscriptionToOrg(
    organizationId: string,
    subscription: Stripe.Subscription
  ): Promise<OrganizationDocument> {
    const planId = (subscription.metadata.planId as PlanId) || 'launch';
    const userId = subscription.metadata.userId; // Billing owner
    const item = subscription.items.data[0];
    const price = item.price;

    const status = this.mapStripeStatus(subscription.status);

    // Cast to any to handle Stripe API version differences
    const sub = subscription as any;

    const update: Record<string, unknown> = {
      'subscription.stripeSubscriptionId': subscription.id,
      'subscription.stripeCustomerId': subscription.customer as string, // Save customer ID when subscription is created
      'subscription.planId': planId,
      'subscription.status': status,
      'subscription.billingInterval': price.recurring?.interval || 'month',
      'subscription.currentPeriodStart': new Date((sub.current_period_start || Date.now() / 1000) * 1000),
      'subscription.currentPeriodEnd': new Date((sub.current_period_end || Date.now() / 1000 + 30 * 24 * 3600) * 1000),
      'subscription.trialEnd': sub.trial_end ? new Date(sub.trial_end * 1000) : null,
      'subscription.cancelAtPeriodEnd': subscription.cancel_at_period_end,
      'subscription.canceledAt': subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : null,
      'subscription.quantity': item.quantity || 1,
      'subscription.monthlyPrice': price.unit_amount || 0,
    };

    // Set billing user if available in metadata
    if (userId) {
      update.billingUserId = userId;
    }

    const org = await OrganizationModel.findByIdAndUpdate(
      organizationId,
      { $set: update },
      { new: true }
    );

    if (!org) throw new NotFoundError('Organization');

    // If this is an active subscription and we have a billing user,
    // also link any other orgs owned by this user to them
    if (userId && (status === 'active' || status === 'trialing')) {
      // Find all orgs where this user is a member and set billingUserId
      const userInOrgs = await UserModel.find({
        email: (await UserModel.findById(userId).select('email').lean())?.email,
        status: 'active'
      }).select('organizationId').lean();

      const orgIds = userInOrgs.map(u => u.organizationId);

      // Set billingUserId on all orgs where this user is a member (up to plan limit)
      const maxOrgs = PLAN_LIMITS[planId].maxOrgs;
      const orgsToLink = orgIds.slice(0, maxOrgs);

      await OrganizationModel.updateMany(
        { _id: { $in: orgsToLink }, billingUserId: { $exists: false } },
        { $set: { billingUserId: userId } }
      );

      console.log(`[Subscription] Linked ${orgsToLink.length} orgs to billing user ${userId}`);
    }

    return org;
  }

  /**
   * Map Stripe subscription status to our status
   */
  private mapStripeStatus(stripeStatus: Stripe.Subscription.Status): SubscriptionStatus {
    const statusMap: Record<Stripe.Subscription.Status, SubscriptionStatus> = {
      active: 'active',
      canceled: 'canceled',
      incomplete: 'incomplete',
      incomplete_expired: 'canceled',
      past_due: 'past_due',
      paused: 'paused',
      trialing: 'trialing',
      unpaid: 'unpaid',
    };
    return statusMap[stripeStatus] || 'incomplete';
  }

  /**
   * Handle webhook: subscription created
   */
  async handleSubscriptionCreated(subscription: Stripe.Subscription): Promise<void> {
    const organizationId = subscription.metadata.organizationId;
    if (!organizationId) {
      console.warn('[Subscription] No organizationId in subscription metadata:', subscription.id);
      return;
    }

    await this.syncSubscriptionToOrg(organizationId, subscription);
    console.log(`[Subscription] Created for org ${organizationId}:`, subscription.id);
  }

  /**
   * Handle webhook: subscription updated
   */
  async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    const organizationId = subscription.metadata.organizationId;
    if (!organizationId) {
      // Try to find by subscription ID
      const org = await OrganizationModel.findOne({
        'subscription.stripeSubscriptionId': subscription.id,
      });
      if (org) {
        await this.syncSubscriptionToOrg(org._id.toString(), subscription);
        console.log(`[Subscription] Updated for org ${org._id}:`, subscription.id);
      }
      return;
    }

    await this.syncSubscriptionToOrg(organizationId, subscription);
    console.log(`[Subscription] Updated for org ${organizationId}:`, subscription.id);
  }

  /**
   * Handle webhook: subscription deleted/canceled
   */
  async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    const organizationId = subscription.metadata.organizationId;

    // Find org by subscription ID if not in metadata
    const org = organizationId
      ? await OrganizationModel.findById(organizationId)
      : await OrganizationModel.findOne({
          'subscription.stripeSubscriptionId': subscription.id,
        });

    if (!org) {
      console.warn('[Subscription] Org not found for deleted subscription:', subscription.id);
      return;
    }

    // Update status to canceled
    org.subscription = {
      ...org.subscription,
      status: 'canceled',
      canceledAt: new Date(),
      cancelAtPeriodEnd: false,
    } as any;

    await org.save();
    console.log(`[Subscription] Deleted for org ${org._id}:`, subscription.id);
  }

  /**
   * Handle webhook: trial will end soon
   */
  async handleTrialWillEnd(subscription: Stripe.Subscription): Promise<void> {
    const organizationId = subscription.metadata.organizationId;
    if (!organizationId) return;

    // You could send an email notification here
    console.log(`[Subscription] Trial ending soon for org ${organizationId}`);

    // TODO: Send email notification about trial ending
  }

  /**
   * Handle webhook: invoice paid
   */
  async handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
    const inv = invoice as any;
    if (!inv.subscription) return;

    const subscription = await this.getStripe().subscriptions.retrieve(
      inv.subscription as string
    );

    const organizationId = subscription.metadata.organizationId;
    if (!organizationId) return;

    await this.syncSubscriptionToOrg(organizationId, subscription);
    console.log(`[Subscription] Invoice paid for org ${organizationId}:`, invoice.id);
  }

  /**
   * Handle webhook: invoice payment failed
   */
  async handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    const inv = invoice as any;
    if (!inv.subscription) return;

    const subscription = await this.getStripe().subscriptions.retrieve(
      inv.subscription as string
    );

    const organizationId = subscription.metadata.organizationId;
    if (!organizationId) return;

    await this.syncSubscriptionToOrg(organizationId, subscription);
    console.log(`[Subscription] Payment failed for org ${organizationId}:`, invoice.id);

    // TODO: Send email notification about payment failure
  }

  /**
   * Check if organization has active subscription
   */
  async hasActiveSubscription(organizationId: string): Promise<boolean> {
    const org = await OrganizationModel.findById(organizationId);
    if (!org?.subscription) return false;

    const activeStatuses: SubscriptionStatus[] = ['active', 'trialing'];
    return activeStatuses.includes(org.subscription.status);
  }

  /**
   * Check if organization can add more users
   */
  async canAddUser(organizationId: string): Promise<{ allowed: boolean; reason?: string }> {
    const org = await OrganizationModel.findById(organizationId);
    if (!org?.subscription) {
      return { allowed: false, reason: 'No active subscription' };
    }

    if (!['active', 'trialing'].includes(org.subscription.status)) {
      return { allowed: false, reason: 'Subscription is not active' };
    }

    const planId = org.subscription.planId;
    const maxUsers = PLAN_LIMITS[planId].maxUsers;

    // Count current users
    const userCount = await UserModel.countDocuments({
      organizationId,
      status: 'active',
    });

    if (userCount >= maxUsers) {
      if (planId === 'launch') {
        return {
          allowed: false,
          reason: 'Launch plan is limited to 2 users. Please upgrade to Business to add more users.',
        };
      }
      return { allowed: false, reason: 'User limit reached' };
    }

    return { allowed: true };
  }

  /**
   * Check if a billing user can add another organization to their subscription
   */
  async canAddOrganization(billingUserId: string): Promise<{ allowed: boolean; reason?: string; currentCount: number; maxOrgs: number }> {
    // Find the org with the active subscription for this billing user
    const billingOrg = await OrganizationModel.findOne({
      billingUserId,
      'subscription.status': { $in: ['active', 'trialing'] },
    });

    if (!billingOrg?.subscription) {
      return {
        allowed: true, // No subscription = no limit on free trial orgs
        reason: undefined,
        currentCount: 0,
        maxOrgs: Infinity
      };
    }

    const planId = billingOrg.subscription.planId;
    const maxOrgs = PLAN_LIMITS[planId].maxOrgs;

    // Count current orgs owned by this billing user
    const orgCount = await OrganizationModel.countDocuments({
      billingUserId,
      status: 'active',
    });

    if (orgCount >= maxOrgs) {
      if (planId === 'launch') {
        return {
          allowed: false,
          reason: 'Launch plan is limited to 2 organizations. Please upgrade to Business to add more.',
          currentCount: orgCount,
          maxOrgs,
        };
      }
      return {
        allowed: false,
        reason: `Your plan supports up to ${maxOrgs} organizations.`,
        currentCount: orgCount,
        maxOrgs,
      };
    }

    return { allowed: true, currentCount: orgCount, maxOrgs };
  }

  /**
   * Get plan limits
   */
  getPlanLimits(planId: PlanId) {
    return PLAN_LIMITS[planId];
  }
}

export const subscriptionService = new SubscriptionService();
