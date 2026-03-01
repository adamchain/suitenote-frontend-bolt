/**
 * Stripe Product and Price Setup Script
 *
 * This script creates all the necessary products and prices in Stripe
 * for the Suitenote subscription plans.
 *
 * Usage: npx ts-node src/scripts/setupStripeProducts.ts
 *
 * Required env vars:
 *   STRIPE_SECRET_KEY - Your Stripe secret key
 *
 * Plans from /pricing page:
 *   - Launch: $29/month flat (1-2 users included)
 *   - Business: $29/user/month (unlimited users)
 *   - Enterprise: $49/user/month (min 50 users)
 *
 * Annual discount: 20% off (as mentioned in FAQ)
 */

import Stripe from 'stripe';
import dotenv from 'dotenv';
import path from 'path';

// Load env from packages/api/.env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

if (!STRIPE_SECRET_KEY) {
  console.error('Error: STRIPE_SECRET_KEY environment variable is required');
  console.error('Please set it in packages/api/.env');
  process.exit(1);
}

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: '2026-01-28.clover',
});

interface PlanConfig {
  id: string;
  name: string;
  description: string;
  monthlyPriceCents: number;
  isPerUser: boolean;
  includedUsers?: number;
  minUsers?: number;
  features: string[];
  metadata: Record<string, string>;
}

const PLANS: PlanConfig[] = [
  {
    id: 'launch',
    name: 'Suitenote Launch',
    description: 'Perfect for getting started. Everything you need to run a small operation.',
    monthlyPriceCents: 2900, // $29.00
    isPerUser: false,
    includedUsers: 2,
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
    metadata: {
      plan_type: 'flat',
      included_users: '2',
      trial_days: '14',
      contacts_limit: '1000',
      storage_gb: '5',
      esignatures_per_month: '10',
    },
  },
  {
    id: 'business',
    name: 'Suitenote Business',
    description: 'Scale without limits. Unlimited everything for growing teams.',
    monthlyPriceCents: 2900, // $29.00 per user
    isPerUser: true,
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
    metadata: {
      plan_type: 'per_user',
      contacts_limit: 'unlimited',
      storage_gb: 'unlimited',
      esignatures_per_month: 'unlimited',
      popular: 'true',
    },
  },
  {
    id: 'enterprise',
    name: 'Suitenote Enterprise',
    description: 'White-glove service for large organizations with complex needs.',
    monthlyPriceCents: 4900, // $49.00 per user
    isPerUser: true,
    minUsers: 50,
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
    metadata: {
      plan_type: 'per_user',
      min_users: '50',
      contacts_limit: 'unlimited',
      storage_gb: 'unlimited',
      esignatures_per_month: 'unlimited',
      dedicated_support: 'true',
      sla: 'true',
    },
  },
];

async function findExistingProduct(planId: string): Promise<Stripe.Product | null> {
  try {
    const products = await stripe.products.list({
      limit: 100,
      active: true,
    });
    return products.data.find(p => p.metadata.plan_id === planId) || null;
  } catch (error) {
    return null;
  }
}

async function findExistingPrice(productId: string, interval: 'month' | 'year', isPerUser: boolean): Promise<Stripe.Price | null> {
  try {
    const prices = await stripe.prices.list({
      product: productId,
      active: true,
      limit: 100,
    });
    return prices.data.find(p =>
      p.recurring?.interval === interval &&
      p.metadata.billing_scheme === (isPerUser ? 'per_user' : 'flat')
    ) || null;
  } catch (error) {
    return null;
  }
}

async function createOrUpdateProduct(plan: PlanConfig): Promise<Stripe.Product> {
  const existingProduct = await findExistingProduct(plan.id);

  const productData: Stripe.ProductCreateParams = {
    name: plan.name,
    description: plan.description,
    metadata: {
      plan_id: plan.id,
      ...plan.metadata,
      features: JSON.stringify(plan.features),
    },
    default_price_data: undefined, // We'll create prices separately
  };

  if (existingProduct) {
    console.log(`  Updating existing product: ${existingProduct.id}`);
    return stripe.products.update(existingProduct.id, {
      name: productData.name,
      description: productData.description,
      metadata: productData.metadata,
    });
  }

  console.log(`  Creating new product for ${plan.name}`);
  return stripe.products.create(productData);
}

async function createOrUpdatePrice(
  product: Stripe.Product,
  plan: PlanConfig,
  interval: 'month' | 'year'
): Promise<Stripe.Price> {
  const existingPrice = await findExistingPrice(product.id, interval, plan.isPerUser);

  // Calculate price with 20% annual discount
  let unitAmount = plan.monthlyPriceCents;
  if (interval === 'year') {
    // 20% discount on annual = 80% of monthly * 12
    unitAmount = Math.round(plan.monthlyPriceCents * 12 * 0.8);
  }

  const priceData: Stripe.PriceCreateParams = {
    product: product.id,
    unit_amount: unitAmount,
    currency: 'usd',
    recurring: {
      interval,
      interval_count: 1,
    },
    metadata: {
      plan_id: plan.id,
      billing_scheme: plan.isPerUser ? 'per_user' : 'flat',
      interval,
    },
  };

  // For per-user plans, we use metered billing or quantity-based
  if (plan.isPerUser) {
    priceData.billing_scheme = 'per_unit';
    priceData.metadata!.usage_type = 'licensed'; // seats-based
  }

  if (existingPrice) {
    // Prices can't be fully updated in Stripe, but we can archive and create new
    // For now, just return the existing if unit amount matches
    if (existingPrice.unit_amount === unitAmount) {
      console.log(`    Existing ${interval}ly price matches: ${existingPrice.id}`);
      return existingPrice;
    }

    // Archive old price and create new
    console.log(`    Archiving old ${interval}ly price and creating new`);
    await stripe.prices.update(existingPrice.id, { active: false });
  }

  console.log(`    Creating ${interval}ly price: $${(unitAmount / 100).toFixed(2)}${interval === 'year' ? '/year' : '/month'}${plan.isPerUser ? ' per user' : ''}`);
  return stripe.prices.create(priceData);
}

async function setupWebhookEndpoint(): Promise<void> {
  const webhooks = await stripe.webhookEndpoints.list({ limit: 100 });

  const requiredEvents: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
    'checkout.session.completed',
    'customer.subscription.created',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'customer.subscription.paused',
    'customer.subscription.resumed',
    'customer.subscription.trial_will_end',
    'invoice.paid',
    'invoice.payment_failed',
    'invoice.upcoming',
    'payment_intent.succeeded',
    'payment_intent.payment_failed',
  ];

  // Check if we have a subscription webhook (different from invoice payments)
  const apiUrl = process.env.API_URL || 'http://localhost:3001';
  const webhookUrl = `${apiUrl}/api/v1/stripe/subscription-webhook`;

  const existingWebhook = webhooks.data.find(w => w.url === webhookUrl);

  if (existingWebhook) {
    console.log('\nWebhook endpoint already exists:', existingWebhook.id);
    console.log('  URL:', existingWebhook.url);
    console.log('  Events:', existingWebhook.enabled_events.join(', '));

    // Update events if needed
    const missingEvents = requiredEvents.filter(e => !existingWebhook.enabled_events.includes(e));
    if (missingEvents.length > 0) {
      console.log('  Adding missing events:', missingEvents.join(', '));
      await stripe.webhookEndpoints.update(existingWebhook.id, {
        enabled_events: requiredEvents,
      });
    }
  } else {
    console.log('\n⚠️  Webhook endpoint not found for subscriptions');
    console.log('   You need to create a webhook endpoint in Stripe Dashboard:');
    console.log(`   URL: ${webhookUrl}`);
    console.log('   Events:', requiredEvents.join(', '));
    console.log('\n   Or run this in production to auto-create (requires HTTPS URL)');
  }
}

async function setupCustomerPortal(): Promise<void> {
  console.log('\nConfiguring Customer Portal...');

  try {
    // Configure the billing portal
    await stripe.billingPortal.configurations.create({
      business_profile: {
        headline: 'Manage your Suitenote subscription',
        privacy_policy_url: process.env.WEB_APP_URL ? `${process.env.WEB_APP_URL}/privacy` : 'https://suitenote.com/privacy',
        terms_of_service_url: process.env.WEB_APP_URL ? `${process.env.WEB_APP_URL}/terms` : 'https://suitenote.com/terms',
      },
      features: {
        customer_update: {
          enabled: true,
          allowed_updates: ['email', 'name', 'address', 'phone'],
        },
        invoice_history: {
          enabled: true,
        },
        payment_method_update: {
          enabled: true,
        },
        subscription_cancel: {
          enabled: true,
          mode: 'at_period_end',
          cancellation_reason: {
            enabled: true,
            options: [
              'too_expensive',
              'missing_features',
              'switched_service',
              'unused',
              'other',
            ],
          },
        },
        // subscription_pause is not always available in all Stripe versions
        subscription_update: {
          enabled: true,
          default_allowed_updates: ['price', 'quantity'],
          proration_behavior: 'create_prorations',
        },
      },
      default_return_url: process.env.WEB_APP_URL ? `${process.env.WEB_APP_URL}/settings/billing` : 'https://suitenote.com/settings/billing',
    });
    console.log('  Customer portal configured successfully');
  } catch (error: any) {
    if (error.code === 'resource_already_exists') {
      console.log('  Customer portal already configured');
    } else {
      console.error('  Error configuring customer portal:', error.message);
    }
  }
}

async function main() {
  console.log('===========================================');
  console.log('  Suitenote Stripe Products Setup');
  console.log('===========================================\n');

  console.log('Using Stripe account:', STRIPE_SECRET_KEY!.startsWith('sk_live') ? 'LIVE' : 'TEST');
  console.log('');

  const createdPrices: Record<string, { monthly: string; annual: string }> = {};

  for (const plan of PLANS) {
    console.log(`\nSetting up ${plan.name}...`);

    // Create or update product
    const product = await createOrUpdateProduct(plan);
    console.log(`  Product ID: ${product.id}`);

    // Create monthly price
    const monthlyPrice = await createOrUpdatePrice(product, plan, 'month');

    // Create annual price (with 20% discount)
    const annualPrice = await createOrUpdatePrice(product, plan, 'year');

    createdPrices[plan.id] = {
      monthly: monthlyPrice.id,
      annual: annualPrice.id,
    };
  }

  // Setup webhook endpoint info
  await setupWebhookEndpoint();

  // Setup customer portal
  await setupCustomerPortal();

  // Output summary
  console.log('\n===========================================');
  console.log('  Setup Complete!');
  console.log('===========================================\n');

  console.log('Price IDs for your .env file:\n');
  console.log('# Stripe Price IDs');
  for (const [planId, prices] of Object.entries(createdPrices)) {
    console.log(`STRIPE_PRICE_${planId.toUpperCase()}_MONTHLY=${prices.monthly}`);
    console.log(`STRIPE_PRICE_${planId.toUpperCase()}_ANNUAL=${prices.annual}`);
  }

  console.log('\n# Add these to your packages/api/.env file');
  console.log('# Then update the subscription service to use these price IDs\n');

  // Create a summary JSON file for reference
  const summary = {
    createdAt: new Date().toISOString(),
    mode: STRIPE_SECRET_KEY!.startsWith('sk_live') ? 'live' : 'test',
    plans: PLANS.map(plan => ({
      id: plan.id,
      name: plan.name,
      monthlyPrice: plan.monthlyPriceCents / 100,
      annualPrice: Math.round(plan.monthlyPriceCents * 12 * 0.8) / 100,
      isPerUser: plan.isPerUser,
      priceIds: createdPrices[plan.id],
    })),
  };

  console.log('\nSummary:');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch(console.error);
