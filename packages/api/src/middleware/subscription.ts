/**
 * Subscription Validation Middleware
 *
 * Enforces subscription status and plan limits across the application.
 *
 * Subscription Model:
 * - A subscription is tied to a "billing user" (billingUserId on Organization)
 * - One subscription covers all organizations owned by that billing user
 * - Launch plan: max 2 organizations per subscription
 * - Business/Enterprise: unlimited organizations
 */

import { Request, Response, NextFunction } from 'express';
import { OrganizationModel, SubscriptionInfo } from '../models/schemas/organization.schema';
import { UserModel } from '../models/schemas/user.schema';
import { ForbiddenError } from '../utils/errors';

/**
 * Helper to find the subscription that covers an organization.
 * Checks:
 * 1. Direct subscription on the org
 * 2. Subscription on another org owned by the same billing user
 */
async function findActiveSubscription(organizationId: string): Promise<{
  subscription: SubscriptionInfo | null;
  freeTrialStartDate: Date | null;
}> {
  const org = await OrganizationModel.findById(organizationId)
    .select('subscription billingUserId freeTrialStartDate createdAt')
    .lean();

  if (!org) {
    return { subscription: null, freeTrialStartDate: null };
  }

  // Check if this org has its own active subscription
  if (org.subscription?.status === 'active' || org.subscription?.status === 'trialing') {
    return {
      subscription: org.subscription as SubscriptionInfo,
      freeTrialStartDate: (org.freeTrialStartDate || (org as any).createdAt || null) as Date | null
    };
  }

  // If this org has a billing user, check if any of their other orgs have a subscription
  if (org.billingUserId) {
    const billingOrg = await OrganizationModel.findOne({
      billingUserId: org.billingUserId,
      'subscription.status': { $in: ['active', 'trialing'] },
    }).select('subscription freeTrialStartDate createdAt').lean();

    if (billingOrg) {
      return {
        subscription: billingOrg.subscription as SubscriptionInfo,
        freeTrialStartDate: (org.freeTrialStartDate || (org as any).createdAt || null) as Date | null
      };
    }
  }

  // No active subscription found - return org's trial date for free trial check
  return {
    subscription: (org.subscription as SubscriptionInfo) || null,
    freeTrialStartDate: (org.freeTrialStartDate || (org as any).createdAt || null) as Date | null
  };
}

/**
 * Middleware to require an active subscription (active or trialing)
 * Use this on routes that should be blocked for canceled/expired subscriptions
 *
 * Now checks billing user's subscription across all their organizations.
 */
export const requireActiveSubscription = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organizationId = req.auth?.organizationId;
    // Skip subscription check if not authenticated yet (auth middleware will handle it)
    if (!organizationId) {
      return next();
    }

    const { subscription, freeTrialStartDate } = await findActiveSubscription(organizationId);

    // Check if they have an active paid subscription (on this org or billing user's org)
    if (subscription?.status === 'active' || subscription?.status === 'trialing') {
      return next();
    }

    // Check if they're within free trial period (7 days from creation)
    const trialStartDate = freeTrialStartDate || new Date();
    const trialEndDate = new Date(trialStartDate);
    trialEndDate.setDate(trialEndDate.getDate() + 7);

    const now = new Date();
    if (now <= trialEndDate) {
      // Still in trial period
      return next();
    }

    // Trial expired and no active subscription
    throw new ForbiddenError(
      'Your free trial has expired. Please subscribe to continue using this feature.'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to check subscription but allow read-only access for expired subscriptions
 * Use this for viewing data (contacts, files, etc.) - allows export before leaving
 *
 * Now checks billing user's subscription across all their organizations.
 */
export const requireSubscriptionOrReadOnly = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organizationId = req.auth?.organizationId;
    // Skip subscription check if not authenticated yet (auth middleware will handle it)
    if (!organizationId) {
      return next();
    }

    const { subscription, freeTrialStartDate } = await findActiveSubscription(organizationId);

    // Active subscriptions can do anything
    if (subscription?.status === 'active' || subscription?.status === 'trialing') {
      return next();
    }

    // Check free trial
    const trialStartDate = freeTrialStartDate || new Date();
    const trialEndDate = new Date(trialStartDate);
    trialEndDate.setDate(trialEndDate.getDate() + 7);

    if (new Date() <= trialEndDate) {
      return next();
    }

    // Trial expired - only allow GET requests (read-only)
    if (req.method === 'GET') {
      return next();
    }

    throw new ForbiddenError(
      'Your subscription has expired. Please renew to make changes. You can still view your data.'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Check subscription status and attach to request for downstream use
 * Does not block - just adds subscription info to req.subscriptionStatus
 *
 * Now checks billing user's subscription across all their organizations.
 */
export const attachSubscriptionStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const organizationId = req.auth?.organizationId;
    if (!organizationId) {
      return next();
    }

    const { subscription, freeTrialStartDate } = await findActiveSubscription(organizationId);

    const trialStartDate = freeTrialStartDate || new Date();
    const trialEndDate = new Date(trialStartDate);
    trialEndDate.setDate(trialEndDate.getDate() + 7);
    const now = new Date();

    const isActive = subscription?.status === 'active' || subscription?.status === 'trialing';
    const inTrial = !isActive && now <= trialEndDate;
    const trialExpired = !isActive && now > trialEndDate;

    // Attach to request for downstream use
    (req as any).subscriptionStatus = {
      isActive,
      inTrial,
      trialExpired,
      planId: subscription?.planId || null,
      status: subscription?.status || 'none',
      trialDaysRemaining: inTrial ? Math.ceil((trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0,
    };

    next();
  } catch (error) {
    next(error);
  }
};
