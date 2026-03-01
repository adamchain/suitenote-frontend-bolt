import { Router } from 'express';
import { onboardingService } from '../services/onboarding.service';

const router = Router();

// ============ Public Routes (No Auth Required) ============

// Create new onboarding session
router.post('/sessions', async (req, res, next) => {
  try {
    const { email, referralSource, utmSource, utmMedium, utmCampaign } = req.body;
    const session = await onboardingService.createSession({
      email,
      referralSource,
      utmSource,
      utmMedium,
      utmCampaign,
    });
    res.status(201).json({
      sessionId: session.sessionId,
      currentStep: session.currentStep,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    next(error);
  }
});

// Get session
router.get('/sessions/:sessionId', async (req, res, next) => {
  try {
    const session = await onboardingService.getSession(req.params.sessionId);
    res.json({
      sessionId: session.sessionId,
      email: session.email,
      phone: session.phone,
      currentStep: session.currentStep,
      completedSteps: session.completedSteps,
      configuration: session.configuration,
      selectedPlan: session.selectedPlan,
      monthlyPrice: session.monthlyPrice,
      status: session.status,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    next(error);
  }
});

// Update session
router.patch('/sessions/:sessionId', async (req, res, next) => {
  try {
    const { email, phone, currentStep, configuration, selectedPlan } = req.body;
    const session = await onboardingService.updateSession(req.params.sessionId, {
      email,
      phone,
      currentStep,
      configuration,
      selectedPlan,
    });
    res.json({
      sessionId: session.sessionId,
      email: session.email,
      phone: session.phone,
      currentStep: session.currentStep,
      completedSteps: session.completedSteps,
      configuration: session.configuration,
      selectedPlan: session.selectedPlan,
      monthlyPrice: session.monthlyPrice,
      status: session.status,
    });
  } catch (error) {
    next(error);
  }
});

// ============ Industry & Pricing Info ============

// Get all industries
router.get('/industries', (_req, res) => {
  const industries = onboardingService.getAllIndustries();
  res.json(industries);
});

// Get industry preset
router.get('/industries/:industry/preset', (req, res, next) => {
  try {
    const preset = onboardingService.getIndustryPreset(req.params.industry as any);
    res.json(preset);
  } catch (error) {
    next(error);
  }
});

// Get pricing plans
router.get('/pricing', (_req, res) => {
  const plans = onboardingService.getPricingPlans();
  res.json(plans);
});

// Calculate price
router.post('/pricing/calculate', (req, res) => {
  const { planId, userCount, billingInterval } = req.body;
  const price = onboardingService.calculatePrice(
    planId || 'business',
    userCount || 1,
    billingInterval || 'month'
  );
  res.json({
    planId,
    userCount,
    billingInterval: billingInterval || 'month',
    monthlyPrice: billingInterval === 'year' ? Math.round(price / 12) : price,
    totalPrice: price,
  });
});

// ============ Agreement & Payment ============

// Accept agreement
router.post('/sessions/:sessionId/agreement', async (req, res, next) => {
  try {
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    const session = await onboardingService.acceptAgreement(req.params.sessionId, ipAddress);
    res.json({
      sessionId: session.sessionId,
      status: session.status,
      agreementAcceptedAt: session.agreementAcceptedAt,
      agreementVersion: session.agreementVersion,
    });
  } catch (error) {
    next(error);
  }
});

// Create Stripe checkout session for subscription
router.post('/sessions/:sessionId/checkout', async (req, res, next) => {
  try {
    const { billingInterval } = req.body;
    const result = await onboardingService.createCheckoutSession(
      req.params.sessionId,
      billingInterval || 'month'
    );
    res.json({
      checkoutUrl: result.checkoutUrl,
      checkoutSessionId: result.checkoutSessionId,
    });
  } catch (error) {
    next(error);
  }
});

// Process payment (after checkout completes or with direct payment method)
router.post('/sessions/:sessionId/payment', async (req, res, next) => {
  try {
    const { stripePaymentMethodId, checkoutSessionId } = req.body;
    const session = await onboardingService.processPayment(req.params.sessionId, {
      stripePaymentMethodId,
      checkoutSessionId,
    });
    res.json({
      sessionId: session.sessionId,
      status: session.status,
      stripeCustomerId: session.stripeCustomerId,
      stripeSubscriptionId: session.stripeSubscriptionId,
    });
  } catch (error) {
    next(error);
  }
});

// ============ Provisioning ============

// Provision organization
router.post('/sessions/:sessionId/provision', async (req, res, next) => {
  try {
    const { userPassword } = req.body;
    const result = await onboardingService.provisionOrganization(req.params.sessionId, userPassword);
    res.json({
      success: true,
      organization: {
        id: result.organization._id,
        displayName: result.organization.displayName,
      },
      adminUser: {
        id: result.adminUser._id,
        email: result.adminUser.email,
      },
      temporaryPassword: result.temporaryPassword,
      message: 'Your organization has been created! Use the credentials below to sign in.',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
