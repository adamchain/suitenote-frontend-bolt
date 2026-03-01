import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, Check, Rocket, Buildings, Crown } from '@phosphor-icons/react';
import { PageMeta } from '../components/seo/PageMeta';

type BillingInterval = 'month' | 'year';

interface PricingTier {
  id: string;
  name: string;
  icon: React.ElementType;
  monthlyPrice: number;
  annualPrice: number;
  period: string;
  description: string;
  features: string[];
  cta: string;
  highlight?: boolean;
  badge?: string;
  isEnterprise?: boolean;
}

const tiers: PricingTier[] = [
  {
    id: 'launch',
    name: 'Launch',
    icon: Rocket,
    monthlyPrice: 29,
    annualPrice: Math.round(29 * 12 * 0.8), // 20% off
    period: '/month flat',
    description: 'Perfect for getting started. Everything you need to run a small operation.',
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
    cta: 'Start Free Trial',
    badge: '14-day trial',
  },
  {
    id: 'business',
    name: 'Business',
    icon: Buildings,
    monthlyPrice: 29,
    annualPrice: Math.round(29 * 12 * 0.8),
    period: '/user/month',
    description: 'Scale without limits. Unlimited everything for growing teams.',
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
    cta: 'Start Free Trial',
    highlight: true,
    badge: 'Most Popular',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    icon: Crown,
    monthlyPrice: 49,
    annualPrice: Math.round(49 * 12 * 0.8),
    period: '/user/month',
    description: 'White-glove service for large organizations with complex needs.',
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
    cta: 'Contact Sales',
    isEnterprise: true,
  },
];

export default function PricingPage() {
  const navigate = useNavigate();
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('month');

  const handleGetStarted = (tier: PricingTier) => {
    if (tier.isEnterprise) {
      // For enterprise, redirect to contact page or landing chat
      navigate('/landing-chat?plan=enterprise');
    } else {
      // Redirect to onboarding with selected plan
      navigate(`/onboarding?plan=${tier.id}&billing=${billingInterval}`);
    }
  };

  const getDisplayPrice = (tier: PricingTier) => {
    if (billingInterval === 'year') {
      const monthlyEquivalent = Math.round(tier.annualPrice / 12);
      return monthlyEquivalent;
    }
    return tier.monthlyPrice;
  };

  return (
    <div className="min-h-screen bg-black text-white overflow-x-hidden">
      <PageMeta
        title="Pricing"
        description="Simple, transparent pricing for teams of all sizes. Start with a 14-day free trial. No credit card required."
        image="/share-images/pricing.png"
      />
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-black/60 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center">
              <img src="/logo.png" alt="Suitenote" className="h-6 w-auto max-w-[120px] object-contain brightness-0 invert" />
            </Link>
            <div className="hidden md:flex items-center gap-6 text-[10px] font-medium tracking-widest text-gray-400">
              <Link to="/#features" className="hover:text-white transition">FEATURES</Link>
              <Link to="/#modules" className="hover:text-white transition">MODULES</Link>
              <Link to="/pricing" className="text-white">PRICING</Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="text-[10px] font-bold tracking-widest text-gray-400 hover:text-white transition"
            >
              SIGN IN
            </Link>
            <Link
              to="/onboarding"
              className="border border-white/20 px-4 py-1.5 text-[10px] font-bold tracking-widest hover:bg-white hover:text-black transition"
            >
              START FREE TRIAL
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-8 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="text-[10px] font-bold tracking-widest text-gray-500 mb-4">[ PRICING ]</div>
          <h1 className="text-4xl md:text-5xl font-medium leading-tight mb-6">
            Simple, transparent pricing
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto mb-8">
            Start free, scale as you grow. No hidden fees, no surprise charges.
          </p>

          {/* Billing Toggle */}
          <div className="inline-flex items-center gap-4 bg-white/5 border border-white/10 rounded-full p-1">
            <button
              onClick={() => setBillingInterval('month')}
              className={`px-6 py-2 text-sm font-medium rounded-full transition-all ${
                billingInterval === 'month'
                  ? 'bg-white text-black'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingInterval('year')}
              className={`px-6 py-2 text-sm font-medium rounded-full transition-all flex items-center gap-2 ${
                billingInterval === 'year'
                  ? 'bg-white text-black'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Annual
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                billingInterval === 'year'
                  ? 'bg-green-600 text-white'
                  : 'bg-green-500/20 text-green-400'
              }`}>
                Save 20%
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-32 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-3 gap-6">
            {tiers.map((tier) => {
              const Icon = tier.icon;
              const displayPrice = getDisplayPrice(tier);
              return (
                <div
                  key={tier.name}
                  className={`relative rounded-2xl border p-8 flex flex-col ${
                    tier.highlight
                      ? 'border-white/30 bg-white/5'
                      : 'border-white/10 bg-black/40'
                  }`}
                >
                  {tier.badge && (
                    <div className={`absolute -top-3 left-6 px-3 py-1 text-[10px] font-bold tracking-widest rounded-full ${
                      tier.highlight
                        ? 'bg-white text-black'
                        : 'bg-white/10 text-white'
                    }`}>
                      {tier.badge}
                    </div>
                  )}

                  <div className="mb-6">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
                      tier.highlight ? 'bg-white/10' : 'bg-white/5'
                    }`}>
                      <Icon className="w-6 h-6" weight="duotone" />
                    </div>
                    <h3 className="text-2xl font-semibold mb-2">{tier.name}</h3>
                    <p className="text-sm text-gray-400">{tier.description}</p>
                  </div>

                  <div className="mb-8">
                    <span className="text-4xl font-bold">${displayPrice}</span>
                    <span className="text-gray-400 text-sm">{tier.period}</span>
                    {billingInterval === 'year' && (
                      <div className="text-xs text-green-400 mt-1">
                        Billed ${tier.annualPrice}/year
                      </div>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8 flex-1">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm">
                        <Check className="w-4 h-4 text-green-400 mt-0.5 shrink-0" weight="bold" />
                        <span className="text-gray-300">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => handleGetStarted(tier)}
                    className={`w-full py-3 text-center text-[10px] font-bold tracking-widest flex items-center justify-center gap-2 transition rounded-lg ${
                      tier.highlight
                        ? 'bg-white text-black hover:bg-gray-200'
                        : 'border border-white/20 hover:bg-white/10'
                    }`}
                  >
                    {tier.cta.toUpperCase()}
                    <ArrowUp className="w-3 h-3 rotate-45" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-white/10 py-24 px-6">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-semibold text-center mb-12">Frequently asked questions</h2>
          <div className="space-y-6">
            {[
              {
                q: 'What happens after my trial ends?',
                a: 'After your 14-day free trial, you\'ll be charged for your selected plan. You can cancel anytime during the trial and won\'t be charged.',
              },
              {
                q: 'Can I change plans later?',
                a: 'Yes, you can upgrade or downgrade at any time from your account settings. Changes are prorated and take effect immediately.',
              },
              {
                q: 'What counts as a user?',
                a: 'A user is anyone who logs into your Suitenote workspace. Client portal users (your customers) do not count toward your user limit.',
              },
              {
                q: 'What are the limits on the Launch plan?',
                a: 'Launch includes 1-2 users, 1,000 contacts, 5GB file storage, and 10 e-signatures per month. Perfect for small teams getting started.',
              },
              {
                q: 'How does annual billing work?',
                a: 'Pay annually and save 20% compared to monthly billing. You\'ll be charged for the full year upfront.',
              },
              {
                q: 'What payment methods do you accept?',
                a: 'We accept all major credit cards via Stripe. Enterprise customers can also pay via invoice.',
              },
            ].map(({ q, a }) => (
              <div key={q} className="border-b border-white/10 pb-6">
                <h3 className="text-lg font-medium mb-2">{q}</h3>
                <p className="text-sm text-gray-400">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-t border-white/10 py-24 px-6">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-semibold mb-4">Ready to get started?</h2>
          <p className="text-gray-400 mb-8">
            Join thousands of businesses running on Suitenote. Start your free 14-day trial today.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => navigate('/onboarding')}
              className="bg-white text-black px-8 py-3 text-[10px] font-bold tracking-widest flex items-center gap-2 hover:bg-gray-200 transition rounded-lg"
            >
              START FREE TRIAL
              <ArrowUp className="w-3 h-3 rotate-45" />
            </button>
            <Link
              to="/landing-chat"
              className="border border-white/20 px-8 py-3 text-[10px] font-bold tracking-widest flex items-center gap-2 hover:bg-white/10 transition rounded-lg"
            >
              CONTACT SALES
              <ArrowUp className="w-3 h-3 rotate-45" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-16 px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-12">
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">PRODUCT</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><Link to="/#features" className="hover:text-white transition">Features</Link></li>
              <li><Link to="/#modules" className="hover:text-white transition">Modules</Link></li>
              <li><Link to="/pricing" className="hover:text-white transition">Pricing</Link></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">RESOURCES</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><a href="#" className="hover:text-white transition">Documentation</a></li>
              <li><a href="#" className="hover:text-white transition">Help Center</a></li>
              <li><a href="#" className="hover:text-white transition">API</a></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">COMPANY</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><a href="#" className="hover:text-white transition">About</a></li>
              <li><a href="#" className="hover:text-white transition">Careers</a></li>
              <li><a href="#" className="hover:text-white transition">Contact</a></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">LEGAL</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><Link to="/privacy" className="hover:text-white transition">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white transition">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-16 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
          <img src="/logo.png" alt="Suitenote" className="h-5 w-auto max-w-[100px] object-contain brightness-0 invert opacity-50" />
          <p className="text-[10px] text-gray-500">© 2026 Suitenote, Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
