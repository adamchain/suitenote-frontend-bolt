import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import Stripe from 'stripe';
import {
  OnboardingSessionModel,
  OnboardingSessionDoc,
  BusinessConfiguration,
  INDUSTRY_PRESETS,
} from '../models/schemas/onboardingSession.schema';
import { OrganizationModel, PlanId, BillingInterval } from '../models/schemas/organization.schema';
import { UserModel } from '../models/schemas/user.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { ContactLifecycleConfigModel } from '../models/schemas/contactLifecycleConfig.schema';
import { PipelineStageModel } from '../models/schemas/pipelineStage.schema';
import { EventTypeModel } from '../models/schemas/eventType.schema';
import { DocumentTypeModel } from '../models/schemas/documentType.schema';
import { ModuleConfigModel } from '../models/schemas/moduleConfig.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { config } from '../config';
import type { IndustryType, CoreModuleId } from '@standard/shared';
import { ALL_CAPABILITIES } from '@standard/shared';
import { tenantProvisioningService } from '../provisioning/tenantProvisioning.service';

// ============ Pricing ============
// Updated to match /pricing page

interface PricingPlan {
  name: string;
  basePrice: number; // Monthly price in dollars
  includedUsers: number;
  pricePerAdditionalUser: number;
  isPerUser: boolean;
  minUsers?: number;
  trialDays: number;
  features: string[];
  stripePriceMonthly?: string;
  stripePriceAnnual?: string;
}

const PRICING_PLANS: Record<PlanId, PricingPlan> = {
  launch: {
    name: 'Launch',
    basePrice: 29, // $29/month flat
    includedUsers: 2,
    pricePerAdditionalUser: 0, // Flat rate
    isPerUser: false,
    trialDays: 14,
    features: [
      '1-2 users included',
      '14-day free trial',
      'Core CRM & pipeline',
      'Task management',
      'Calendar & scheduling',
      'Basic document storage',
      'Email integration',
      'Client portal',
      'Limited e-signatures',
      'Community support',
    ],
    stripePriceMonthly: process.env.STRIPE_PRICE_LAUNCH_MONTHLY,
    stripePriceAnnual: process.env.STRIPE_PRICE_LAUNCH_ANNUAL,
  },
  business: {
    name: 'Business',
    basePrice: 29, // $29/user/month
    includedUsers: 1,
    pricePerAdditionalUser: 29,
    isPerUser: true,
    trialDays: 14,
    features: [
      'Unlimited users',
      'Unlimited contacts',
      'Unlimited file storage',
      'Unlimited e-signatures',
      'Unlimited workflows',
      'Advanced automations',
      'Custom modules',
      'API access',
      'Priority email support',
      'Data export',
    ],
    stripePriceMonthly: process.env.STRIPE_PRICE_BUSINESS_MONTHLY,
    stripePriceAnnual: process.env.STRIPE_PRICE_BUSINESS_ANNUAL,
  },
  enterprise: {
    name: 'Enterprise',
    basePrice: 49, // $49/user/month
    includedUsers: 50,
    pricePerAdditionalUser: 49,
    isPerUser: true,
    minUsers: 50,
    trialDays: 0, // No trial for enterprise
    features: [
      'Minimum 50 users',
      'Everything in Business',
      'Dedicated account manager',
      'Live phone & chat support',
      'Unlimited data importing',
      'White-glove onboarding',
      'Custom integrations',
      'SLA guarantees',
      'Security review',
      'Custom contracts',
    ],
    stripePriceMonthly: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY,
    stripePriceAnnual: process.env.STRIPE_PRICE_ENTERPRISE_ANNUAL,
  },
};

class OnboardingService {
  // ============ Session Management ============

  async createSession(params: {
    email?: string;
    referralSource?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  }): Promise<OnboardingSessionDoc> {
    const sessionId = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 day expiry

    const session = await OnboardingSessionModel.create({
      sessionId,
      email: params.email,
      currentStep: 1,
      completedSteps: [],
      configuration: {},
      selectedPlan: 'business',
      monthlyPrice: PRICING_PLANS.business.basePrice,
      status: 'in_progress',
      referralSource: params.referralSource,
      utmSource: params.utmSource,
      utmMedium: params.utmMedium,
      utmCampaign: params.utmCampaign,
      expiresAt,
    });

    return session;
  }

  async getSession(sessionId: string): Promise<OnboardingSessionDoc> {
    const session = await OnboardingSessionModel.findOne({ sessionId });
    if (!session) throw new NotFoundError('Onboarding session');
    return session;
  }

  async updateSession(
    sessionId: string,
    updates: Partial<{
      email: string;
      phone: string;
      currentStep: number;
      configuration: Partial<BusinessConfiguration>;
      selectedPlan: string;
    }>
  ): Promise<OnboardingSessionDoc> {
    const session = await OnboardingSessionModel.findOne({ sessionId });
    if (!session) throw new NotFoundError('Onboarding session');

    if (updates.email) session.email = updates.email;
    if (updates.phone) session.phone = updates.phone;
    if (updates.currentStep) {
      session.currentStep = updates.currentStep;
      if (!session.completedSteps.includes(updates.currentStep - 1) && updates.currentStep > 1) {
        session.completedSteps.push(updates.currentStep - 1);
      }
    }
    if (updates.configuration) {
      session.configuration = { ...session.configuration, ...updates.configuration };
    }
    if (updates.selectedPlan) {
      session.selectedPlan = updates.selectedPlan as any;
      session.monthlyPrice = this.calculatePrice(
        updates.selectedPlan,
        session.configuration.estimatedUsers || 1
      );
    }

    await session.save();
    return session;
  }

  // ============ Industry Presets ============

  getIndustryPreset(industry: IndustryType) {
    return INDUSTRY_PRESETS[industry] || INDUSTRY_PRESETS.other;
  }

  getAllIndustries(): Array<{ value: IndustryType; label: string; description: string }> {
    return [
      { value: 'property_management', label: 'Property Management', description: 'Residential & commercial property management' },
      { value: 'real_estate', label: 'Real Estate', description: 'Realtors and real estate teams' },
      { value: 'home_services', label: 'Home Services', description: 'HVAC, plumbing, electrical, cleaning' },
      { value: 'professional_services', label: 'Professional Services', description: 'Consulting, marketing, design agencies' },
      { value: 'behavioral_health', label: 'Behavioral Health', description: 'Mental health, rehab, counseling' },
      { value: 'legal', label: 'Legal Services', description: 'Law firms and legal practices' },
      { value: 'accounting', label: 'Accounting', description: 'CPA firms and bookkeeping' },
      { value: 'fitness_wellness', label: 'Fitness & Wellness', description: 'Gyms, studios, spas, wellness centers' },
      { value: 'auto_repair', label: 'Auto Repair', description: 'Auto shops and dealerships' },
      { value: 'salon', label: 'Salon & Spa', description: 'Hair salons, nail salons, beauty services' },
      { value: 'coworking', label: 'Coworking', description: 'Shared workspaces and office rentals' },
      { value: 'financial_services', label: 'Financial Services', description: 'Lending, investments, financial planning' },
      { value: 'other', label: 'Other', description: 'Customize for your business' },
    ];
  }

  // ============ Pricing ============

  getPricingPlans() {
    return PRICING_PLANS;
  }

  calculatePrice(planId: string, userCount: number, billingInterval: BillingInterval = 'month'): number {
    const plan = PRICING_PLANS[planId as PlanId];
    if (!plan) return 0;

    let monthlyPrice: number;

    if (plan.isPerUser) {
      // Per-user pricing
      const effectiveUsers = Math.max(userCount, plan.minUsers || 1);
      monthlyPrice = effectiveUsers * plan.basePrice;
    } else {
      // Flat rate pricing
      monthlyPrice = plan.basePrice;
    }

    // Apply 20% annual discount
    if (billingInterval === 'year') {
      return Math.round(monthlyPrice * 12 * 0.8);
    }

    return monthlyPrice;
  }

  // ============ Agreement ============

  async acceptAgreement(
    sessionId: string,
    ipAddress: string
  ): Promise<OnboardingSessionDoc> {
    const session = await OnboardingSessionModel.findOne({ sessionId });
    if (!session) throw new NotFoundError('Onboarding session');

    session.agreementAcceptedAt = new Date();
    session.agreementVersion = '1.0';
    session.agreementIpAddress = ipAddress;
    session.status = 'pending_payment';
    await session.save();

    return session;
  }

  // ============ Payment ============

  private getStripe(): Stripe | null {
    if (!config.stripe.secretKey) return null;
    return new Stripe(config.stripe.secretKey, {
      apiVersion: '2026-01-28.clover',
    });
  }

  /**
   * Create a Stripe checkout session for subscription
   */
  async createCheckoutSession(
    sessionId: string,
    billingInterval: BillingInterval = 'month'
  ): Promise<{ checkoutUrl: string; checkoutSessionId: string }> {
    const session = await OnboardingSessionModel.findOne({ sessionId });
    if (!session) throw new NotFoundError('Onboarding session');

    if (!session.agreementAcceptedAt) {
      throw new ValidationError('Agreement must be accepted before payment');
    }

    const stripe = this.getStripe();
    if (!stripe) {
      throw new ValidationError('Stripe is not configured');
    }

    const planId = session.selectedPlan as PlanId;
    const plan = PRICING_PLANS[planId];
    if (!plan) {
      throw new ValidationError('Invalid plan selected');
    }

    const priceId = billingInterval === 'year' ? plan.stripePriceAnnual : plan.stripePriceMonthly;
    if (!priceId) {
      throw new ValidationError(`Price not configured for ${planId} ${billingInterval}ly plan`);
    }

    // Calculate quantity for per-user plans
    const userCount = session.configuration.estimatedUsers || 1;
    const quantity = plan.isPerUser ? Math.max(userCount, plan.minUsers || 1) : 1;

    // Create or get Stripe customer
    let customerId = session.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: session.email!,
        name: session.configuration.businessName || 'New Customer',
        metadata: {
          onboardingSessionId: sessionId,
        },
      });
      customerId = customer.id;
      session.stripeCustomerId = customerId;
      await session.save();
    }

    // Create checkout session
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [
        {
          price: priceId,
          quantity,
        },
      ],
      subscription_data: {
        trial_period_days: plan.trialDays > 0 ? plan.trialDays : undefined,
        metadata: {
          onboardingSessionId: sessionId,
          planId,
        },
      },
      success_url: `${config.webUrl}/onboarding/complete?session_id=${sessionId}&checkout_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.webUrl}/onboarding/pricing?session_id=${sessionId}&canceled=true`,
      metadata: {
        onboardingSessionId: sessionId,
        planId,
      },
    });

    return {
      checkoutUrl: checkoutSession.url!,
      checkoutSessionId: checkoutSession.id,
    };
  }

  /**
   * Process payment after Stripe checkout completes
   */
  async processPayment(
    sessionId: string,
    paymentDetails: {
      stripePaymentMethodId?: string;
      checkoutSessionId?: string;
    }
  ): Promise<OnboardingSessionDoc> {
    const session = await OnboardingSessionModel.findOne({ sessionId });
    if (!session) throw new NotFoundError('Onboarding session');

    if (!session.agreementAcceptedAt) {
      throw new ValidationError('Agreement must be accepted before payment');
    }

    const stripe = this.getStripe();

    // If we have a checkout session ID, verify the payment
    if (paymentDetails.checkoutSessionId && stripe) {
      const checkoutSession = await stripe.checkout.sessions.retrieve(
        paymentDetails.checkoutSessionId,
        { expand: ['subscription'] }
      );

      if (checkoutSession.payment_status !== 'paid' && checkoutSession.status !== 'complete') {
        throw new ValidationError('Payment has not been completed');
      }

      const subscription = checkoutSession.subscription as Stripe.Subscription;
      if (subscription) {
        session.stripeSubscriptionId = subscription.id;
        session.stripeCustomerId = subscription.customer as string;
      }
    } else if (stripe && paymentDetails.stripePaymentMethodId) {
      // Direct payment method flow (alternative to checkout)
      let customerId = session.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: session.email!,
          name: session.configuration.businessName || 'New Customer',
          payment_method: paymentDetails.stripePaymentMethodId,
          invoice_settings: {
            default_payment_method: paymentDetails.stripePaymentMethodId,
          },
        });
        customerId = customer.id;
      } else {
        await stripe.paymentMethods.attach(paymentDetails.stripePaymentMethodId, {
          customer: customerId,
        });
        await stripe.customers.update(customerId, {
          invoice_settings: {
            default_payment_method: paymentDetails.stripePaymentMethodId,
          },
        });
      }

      const planId = session.selectedPlan as PlanId;
      const plan = PRICING_PLANS[planId];
      const priceId = plan?.stripePriceMonthly;

      if (priceId) {
        const userCount = session.configuration.estimatedUsers || 1;
        const quantity = plan.isPerUser ? Math.max(userCount, plan.minUsers || 1) : 1;

        const subscription = await stripe.subscriptions.create({
          customer: customerId,
          items: [{ price: priceId, quantity }],
          trial_period_days: plan.trialDays > 0 ? plan.trialDays : undefined,
          metadata: {
            onboardingSessionId: sessionId,
            planId,
          },
        });

        session.stripeCustomerId = customerId;
        session.stripeSubscriptionId = subscription.id;
      }
    } else {
      // Dev/mock mode - no Stripe configured
      session.stripeCustomerId = `cus_mock_${uuidv4().slice(0, 8)}`;
      session.stripeSubscriptionId = `sub_mock_${uuidv4().slice(0, 8)}`;
    }

    session.status = 'payment_complete';
    await session.save();

    return session;
  }

  // ============ Provisioning ============

  async provisionOrganization(sessionId: string, userPassword?: string): Promise<{
    organization: any;
    adminUser: any;
    temporaryPassword: string;
  }> {
    const session = await OnboardingSessionModel.findOne({ sessionId });
    if (!session) throw new NotFoundError('Onboarding session');

    if (session.status !== 'payment_complete') {
      throw new ValidationError('Payment must be completed before provisioning');
    }

    session.status = 'provisioning';
    session.provisioningStartedAt = new Date();
    await session.save();

    const bizConfig = session.configuration as BusinessConfiguration;
    const planId = session.selectedPlan as PlanId;
    const plan = PRICING_PLANS[planId];

    try {
      // Calculate trial end date
      const trialEnd = plan.trialDays > 0
        ? new Date(Date.now() + plan.trialDays * 24 * 60 * 60 * 1000)
        : undefined;

      // 1. Create Organization with subscription info
      const organization = await OrganizationModel.create({
        legalName: bizConfig.legalName || bizConfig.businessName,
        displayName: bizConfig.businessName,
        industry: bizConfig.industry,
        settings: {
          timezone: bizConfig.timezone || 'America/New_York',
          currency: 'USD',
          dateFormat: 'MM/DD/YYYY',
          fiscalYearStart: 1,
          defaults: {},
        },
        subscription: {
          stripeCustomerId: session.stripeCustomerId,
          stripeSubscriptionId: session.stripeSubscriptionId,
          planId: planId,
          status: plan.trialDays > 0 ? 'trialing' : 'active',
          billingInterval: 'month',
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          trialEnd: trialEnd,
          quantity: plan.isPerUser ? Math.max(bizConfig.estimatedUsers || 1, plan.minUsers || 1) : 1,
          monthlyPrice: this.calculatePrice(planId, bizConfig.estimatedUsers || 1) * 100, // Store in cents
        },
        status: 'active',
      });

      // 2. Create Branding Config
      if (bizConfig.branding) {
        const branding = await BrandingConfigModel.create({
          organizationId: organization._id,
          primaryColor: bizConfig.branding.primaryColor || '#0078d4',
          secondaryColor: bizConfig.branding.secondaryColor || '#10B981',
          logoUrl: bizConfig.branding.logoUrl,
          emailSenderName: bizConfig.businessName,
          emailReplyTo: session.email || 'noreply@example.com',
        });
        organization.brandingConfigId = branding._id.toString();
        await organization.save();
      }

      // 3. Create Admin Role
      const adminRole = await RoleModel.create({
        organizationId: organization._id,
        name: 'Administrator',
        description: 'Full system access',
        capabilities: ALL_CAPABILITIES,
        isSystem: true,
        isPortalRole: false,
      });

      // 4. Create Admin User
      // Use user-provided password or generate a temporary one
      const temporaryPassword = userPassword || this.generateTemporaryPassword();

      // Build sidebar visibility based on enabled modules from onboarding
      // Map onboarding module IDs to sidebar module IDs
      const enabledModules = bizConfig.modules || {};
      const sidebarModuleVisibility: Record<string, boolean> = {};

      // Mapping from onboarding module IDs to sidebar module IDs
      const onboardingToSidebarMap: Record<string, string[]> = {
        crm: ['crm', 'contacts'],
        sales: ['crm', 'financials'],
        workflows: ['workflows'],
        tasks: ['tasks'],
        scheduling: ['calendar', 'appointments'],
        documents: ['documents'],
        communication: ['emails', 'messages'],
        financial: ['financials', 'invoices'],
        assets: ['assets'],
        portal: ['portal'],
      };

      // Always show dashboard
      sidebarModuleVisibility['dashboard'] = true;

      // Set visibility based on enabled modules
      for (const [onboardingId, moduleConfig] of Object.entries(enabledModules)) {
        const sidebarIds = onboardingToSidebarMap[onboardingId];
        if (sidebarIds && moduleConfig && typeof moduleConfig === 'object' && 'enabled' in moduleConfig) {
          for (const sidebarId of sidebarIds) {
            // If module is enabled in onboarding, show it in sidebar
            // If already set to true by another module, keep it true
            if (moduleConfig.enabled) {
              sidebarModuleVisibility[sidebarId] = true;
            } else if (!(sidebarId in sidebarModuleVisibility)) {
              sidebarModuleVisibility[sidebarId] = false;
            }
          }
        }
      }

      // Also show forms by default (not part of onboarding selection but useful)
      sidebarModuleVisibility['forms'] = true;

      // Note: Don't pre-hash the password here - the User schema's pre-save hook will hash it
      // The passwordHash field expects the plain password which gets hashed by the middleware
      const adminUser = await UserModel.create({
        organizationId: organization._id,
        email: session.email!.toLowerCase(),
        phone: session.phone, // For phone-based login
        passwordHash: temporaryPassword, // Will be hashed by pre-save hook
        firstName: 'Admin',
        lastName: 'User',
        roleId: adminRole._id,
        locationIds: [],
        status: 'active',
        sidebarConfig: {
          moduleVisibility: sidebarModuleVisibility,
          navOrder: {},
          customSections: [],
          collapsedSections: {},
        },
      });

      // Set the admin user as the billing owner for this organization
      organization.billingUserId = adminUser._id;
      await organization.save();

      // 5. Create Contact Types and Lifecycle Configs
      const preset = this.getIndustryPreset(bizConfig.industry);
      const contactTypes = bizConfig.contactTypes || preset.contactTypes;
      const lifecycleStatuses = bizConfig.lifecycleStatuses || preset.lifecycleStatuses;

      // Create a lifecycle config for each contact type
      for (const ct of contactTypes) {
        await ContactLifecycleConfigModel.create({
          organizationId: organization._id,
          contactType: ct.value,
          states: lifecycleStatuses.map((s, i) => ({
            name: s.value,
            label: s.label,
            order: i,
            isInitial: i === 0,
            isFinal: i === lifecycleStatuses.length - 1,
            allowedTransitions: i < lifecycleStatuses.length - 1
              ? [lifecycleStatuses[i + 1].value]
              : [],
          })),
        });
      }

      // Also create a default lifecycle config
      if (!contactTypes.some(ct => ct.value === 'default')) {
        await ContactLifecycleConfigModel.create({
          organizationId: organization._id,
          contactType: 'default',
          states: lifecycleStatuses.map((s, i) => ({
            name: s.value,
            label: s.label,
            order: i,
            isInitial: i === 0,
            isFinal: i === lifecycleStatuses.length - 1,
            allowedTransitions: i < lifecycleStatuses.length - 1
              ? [lifecycleStatuses[i + 1].value]
              : [],
          })),
        });
      }

      // 6. Create Pipeline Stages
      const pipelineStages = bizConfig.pipelineStages || preset.pipelineStages;
      for (let i = 0; i < pipelineStages.length; i++) {
        await PipelineStageModel.create({
          organizationId: organization._id,
          name: pipelineStages[i].name,
          order: i,
          isActive: true,
          metadata: {
            description: pipelineStages[i].description,
            color: this.getStageColor(i),
          },
        });
      }

      // 7. Create Event Types
      const eventTypes = preset.eventTypes;
      for (const et of eventTypes) {
        await EventTypeModel.create({
          organizationId: organization._id,
          name: et.name,
          label: et.name,
          defaultDuration: et.duration,
          color: et.color,
          allowedParticipantTypes: ['internal', 'contact'],
          requiresResource: false,
          reminderDefaults: [],
          isActive: true,
        });
      }

      // 8. Create Document Types
      const documentTypes = preset.documentTypes;
      for (const dt of documentTypes) {
        await DocumentTypeModel.create({
          organizationId: organization._id,
          name: dt.name,
          label: dt.label,
          defaultVisibility: 'internal',
          isActive: true,
        });
      }

      // 9. Create Module Configs based on user's selections
      const moduleDefaults: Record<string, { singular: string; plural: string }> = {
        contacts: { singular: 'Contact', plural: 'Contacts' },
        assets: { singular: 'Asset', plural: 'Assets' },
        tasks: { singular: 'Task', plural: 'Tasks' },
        calendar: { singular: 'Event', plural: 'Calendar' },
        documents: { singular: 'File', plural: 'Files' },
        invoices: { singular: 'Invoice', plural: 'Invoices' },
        workflows: { singular: 'Workflow', plural: 'Workflows' },
        reports: { singular: 'Report', plural: 'Reports' },
      };

      // Map frontend module IDs to core module IDs
      const moduleIdMap: Record<string, CoreModuleId> = {
        crm: 'contacts',
        sales: 'contacts', // Sales uses contacts module
        tasks: 'tasks',
        scheduling: 'calendar',
        documents: 'files',
        financial: 'invoices',
        assets: 'assets',
        workflows: 'workflows',
      };

      const modulesToCreate = bizConfig.modules || {};
      const createdModules = new Set<string>();

      for (const [frontendId, moduleConfig] of Object.entries(modulesToCreate)) {
        if (!moduleConfig.enabled) continue;

        const coreModuleId = moduleIdMap[frontendId];
        if (!coreModuleId || createdModules.has(coreModuleId)) continue;

        const defaults = moduleDefaults[coreModuleId];
        if (!defaults) continue;

        await ModuleConfigModel.create({
          organizationId: organization._id,
          moduleId: coreModuleId,
          enabled: true,
          singularLabel: defaults.singular,
          pluralLabel: defaults.plural,
          sortOrder: createdModules.size,
          customFields: [],
          customTabs: [],
        });
        createdModules.add(coreModuleId);
      }

      // 10. Create additional team roles (beyond admin)
      const teamRoles = bizConfig.teamRoles || [];
      for (const role of teamRoles) {
        // Skip if it's the Administrator role (already created)
        if (role.name === 'Administrator') continue;

        // Determine capabilities based on role name
        let roleCapabilities = [...ALL_CAPABILITIES];
        if (role.name === 'Viewer' || role.permissions === 'View only') {
          // Viewer role - read-only capabilities
          roleCapabilities = ALL_CAPABILITIES.filter(cap => cap.includes('read') || cap.includes('view'));
        } else if (role.name === 'Staff' || role.permissions === 'Standard access') {
          // Staff role - no admin or settings capabilities
          roleCapabilities = ALL_CAPABILITIES.filter(cap =>
            !cap.includes('admin') && !cap.includes('settings') && !cap.includes('delete')
          );
        }
        // Manager gets full access like Admin

        await RoleModel.create({
          organizationId: organization._id,
          name: role.name,
          description: role.permissions || `${role.name} role`,
          capabilities: roleCapabilities,
          isSystem: false,
          isPortalRole: false,
        });
      }

      // Update session
      session.organizationId = organization._id;
      session.adminUserId = adminUser._id;
      session.status = 'completed';
      session.provisioningCompletedAt = new Date();
      await session.save();

      // Start module provisioning in background
      // This will create OrganizationModule records and install each module
      tenantProvisioningService.startProvisioning(organization._id, {
        industry: bizConfig.industry,
        moduleConfig: {
          contactTypes: bizConfig.contactTypes,
          lifecycleStatuses: bizConfig.lifecycleStatuses,
          pipelineStages: bizConfig.pipelineStages,
          documentTypes: preset.documentTypes?.map((dt: { name: string; label?: string }) => ({
            name: dt.name,
            label: dt.label || dt.name,
          })),
          eventTypes: preset.eventTypes?.map((et: { name: string; duration?: number; color?: string }) => ({
            name: et.name,
            duration: et.duration || 60,
            color: et.color || '#3B82F6',
          })),
        },
      }).catch(err => {
        console.error('Module provisioning failed:', err);
      });

      return {
        organization,
        adminUser,
        temporaryPassword,
      };
    } catch (error) {
      session.status = 'payment_complete'; // Revert status
      session.metadata = {
        ...session.metadata,
        provisioningError: error instanceof Error ? error.message : 'Unknown error',
      };
      await session.save();
      throw error;
    }
  }

  // ============ Helpers ============

  private generateTemporaryPassword(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }

  private getStatusColor(index: number): string {
    const colors = ['#6B7280', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
    return colors[index % colors.length];
  }

  private getStageColor(index: number): string {
    const colors = ['#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF', '#EC4899'];
    return colors[index % colors.length];
  }

  // ============ Admin Queries ============

  async getSessionsByStatus(status: string, limit: number = 50): Promise<OnboardingSessionDoc[]> {
    return OnboardingSessionModel.find({ status })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  async getSessionStats(): Promise<{
    total: number;
    byStatus: Record<string, number>;
    conversionRate: number;
  }> {
    const [total, statusCounts, completed] = await Promise.all([
      OnboardingSessionModel.countDocuments(),
      OnboardingSessionModel.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      OnboardingSessionModel.countDocuments({ status: 'completed' }),
    ]);

    const byStatus: Record<string, number> = {};
    statusCounts.forEach((s: { _id: string; count: number }) => {
      byStatus[s._id] = s.count;
    });

    return {
      total,
      byStatus,
      conversionRate: total > 0 ? (completed / total) * 100 : 0,
    };
  }
}

export const onboardingService = new OnboardingService();
