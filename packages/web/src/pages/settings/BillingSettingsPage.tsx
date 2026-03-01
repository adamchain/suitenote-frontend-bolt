import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { toast } from '../../stores/notificationStore';
import {
  CreditCard,
  Receipt,
  ArrowUp,
  ArrowRight,
  Check,
  Warning,
  Clock,
  Download,
  Rocket,
  Buildings,
  Crown,
  CalendarBlank,
  Users,
  Sparkle,
  Tag,
} from '@phosphor-icons/react';
import api from '../../services/api';
import { useTrialStatus } from '../../hooks/useSubscription';

type PlanId = 'launch' | 'business' | 'enterprise';
type BillingInterval = 'month' | 'year';

interface SubscriptionInfo {
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  planId: 'launch' | 'business' | 'enterprise';
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid' | 'paused' | 'incomplete';
  billingInterval: 'month' | 'year';
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  trialEnd?: string;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: string;
  quantity: number;
  monthlyPrice: number;
}

interface SubscriptionResponse {
  subscription: SubscriptionInfo | null;
  stripeSubscription: {
    id: string;
    status: string;
    currentPeriodEnd: number;
    cancelAtPeriodEnd: boolean;
    trialEnd: number | null;
  } | null;
}

interface Invoice {
  id: string;
  number: string;
  amount: number;
  currency: string;
  status: string;
  created: number;
  paidAt: number | null;
  hostedInvoiceUrl: string;
  invoicePdf: string;
}

const PLAN_DETAILS = {
  launch: {
    name: 'Launch',
    icon: Rocket,
    price: 29,
    period: '/month flat',
    features: ['1-2 users', '1,000 contacts', '5GB storage', '10 e-signatures/mo'],
  },
  business: {
    name: 'Business',
    icon: Buildings,
    price: 29,
    period: '/user/month',
    features: ['Unlimited users', 'Unlimited contacts', 'Unlimited storage', 'Unlimited e-signatures'],
  },
  enterprise: {
    name: 'Enterprise',
    icon: Crown,
    price: 49,
    period: '/user/month',
    features: ['50+ users', 'Dedicated support', 'SLA guarantees', 'Custom integrations'],
  },
};

const STATUS_BADGES: Record<string, { variant: 'success' | 'warning' | 'destructive' | 'secondary'; label: string }> = {
  active: { variant: 'success', label: 'Active' },
  trialing: { variant: 'secondary', label: 'Trial' },
  past_due: { variant: 'warning', label: 'Past Due' },
  canceled: { variant: 'destructive', label: 'Canceled' },
  unpaid: { variant: 'destructive', label: 'Unpaid' },
  paused: { variant: 'secondary', label: 'Paused' },
  incomplete: { variant: 'warning', label: 'Incomplete' },
};

export default function BillingSettingsPage() {
  const queryClient = useQueryClient();

  // Fetch subscription data
  const { data: subscriptionData, isLoading: subLoading } = useQuery<SubscriptionResponse>({
    queryKey: ['subscription'],
    queryFn: async () => {
      const res = await api.get('/stripe/subscription');
      return res.data;
    },
  });

  // Fetch billing history
  const { data: invoicesData, isLoading: invoicesLoading } = useQuery<{ invoices: Invoice[] }>({
    queryKey: ['billing-invoices'],
    queryFn: async () => {
      const res = await api.get('/stripe/subscription/invoices?limit=5');
      return res.data;
    },
  });

  // Portal mutation
  const portalMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/stripe/subscription/portal');
      return res.data;
    },
    onSuccess: (data) => {
      window.location.href = data.url;
    },
    onError: () => {
      toast.error('Failed to open billing portal');
    },
  });

  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/stripe/subscription/cancel');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      toast.success('Subscription will be canceled at the end of the billing period');
    },
    onError: () => {
      toast.error('Failed to cancel subscription');
    },
  });

  // Resume mutation
  const resumeMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/stripe/subscription/resume');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      toast.success('Subscription resumed');
    },
    onError: () => {
      toast.error('Failed to resume subscription');
    },
  });

  // Checkout mutation for new subscriptions
  const checkoutMutation = useMutation({
    mutationFn: async ({ planId, billingInterval, couponCode }: { planId: PlanId; billingInterval: BillingInterval; couponCode?: string }) => {
      const res = await api.post('/stripe/subscription/checkout', {
        planId,
        billingInterval,
        quantity: 1,
        couponCode: couponCode || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      // Redirect to Stripe Checkout
      window.location.href = data.url;
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Failed to start checkout';
      toast.error(message);
    },
  });

  const [selectedBilling, setSelectedBilling] = useState<BillingInterval>('month');
  const [couponCode, setCouponCode] = useState('');
  const [showCouponInput, setShowCouponInput] = useState(false);

  // Check if user is in free trial (no Stripe subscription)
  const { needsSubscription, trialActive, daysRemaining } = useTrialStatus();
  const isInFreeTrial = needsSubscription && trialActive;

  const subscription = subscriptionData?.subscription;
  const planDetails = subscription ? PLAN_DETAILS[subscription.planId] : null;
  const statusBadge = subscription ? STATUS_BADGES[subscription.status] : null;
  const PlanIcon = planDetails?.icon || Rocket;

  const formatDate = (dateStr?: string | number) => {
    if (!dateStr) return 'N/A';
    const date = typeof dateStr === 'number' ? new Date(dateStr * 1000) : new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatCurrency = (amount: number, currency: string = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  };

  if (subLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Billing & Subscription</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your subscription, billing, and invoices</p>
      </div>

      {/* Current Plan Card */}
      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 rounded-lg">
                <PlanIcon className="h-6 w-6 text-primary" weight="duotone" />
              </div>
              <div>
                <CardTitle className="text-foreground flex items-center gap-3">
                  {planDetails?.name || (isInFreeTrial ? 'Free Trial' : 'No Plan')}
                  {statusBadge && (
                    <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                  )}
                  {isInFreeTrial && !subscription && (
                    <Badge variant="secondary">Trial</Badge>
                  )}
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {subscription ? (
                    <>
                      {subscription.quantity} user{subscription.quantity !== 1 ? 's' : ''} •{' '}
                      {subscription.billingInterval === 'year' ? 'Annual' : 'Monthly'} billing
                    </>
                  ) : isInFreeTrial && daysRemaining !== null ? (
                    `${daysRemaining} day${daysRemaining !== 1 ? 's' : ''} remaining in free trial`
                  ) : (
                    'No active subscription'
                  )}
                </p>
              </div>
            </div>
            {subscription && (
              <div className="text-right">
                <div className="text-2xl font-bold text-foreground">
                  ${planDetails?.price || 0}
                  <span className="text-sm font-normal text-muted-foreground">{planDetails?.period}</span>
                </div>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Status alerts */}
          {subscription?.status === 'trialing' && subscription.trialEnd && (
            <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
              <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
              <div>
                <p className="font-semibold text-blue-700 dark:text-blue-400">Free Trial Active</p>
                <p className="text-sm text-blue-600 dark:text-blue-400/80">
                  Your trial ends on {formatDate(subscription.trialEnd)}. Add payment method to continue after trial.
                </p>
              </div>
            </div>
          )}

          {subscription?.status === 'past_due' && (
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-start gap-3">
              <Warning className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
              <div>
                <p className="font-semibold text-yellow-700 dark:text-yellow-400">Payment Failed</p>
                <p className="text-sm text-yellow-600 dark:text-yellow-400/80">
                  Please update your payment method to avoid service interruption.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 text-yellow-700 dark:text-yellow-400 border-yellow-500/50 hover:bg-yellow-500/10"
                  onClick={() => portalMutation.mutate()}
                >
                  Update Payment Method
                </Button>
              </div>
            </div>
          )}

          {subscription?.cancelAtPeriodEnd && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-3">
              <Warning className="h-5 w-5 text-red-600 dark:text-red-400 mt-0.5" />
              <div>
                <p className="font-semibold text-red-700 dark:text-red-400">Cancellation Scheduled</p>
                <p className="text-sm text-red-600 dark:text-red-400/80">
                  Your subscription will end on {formatDate(subscription.currentPeriodEnd)}. You'll retain access until then.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 text-red-700 dark:text-red-400 border-red-500/50 hover:bg-red-500/10"
                  onClick={() => resumeMutation.mutate()}
                  isLoading={resumeMutation.isPending}
                >
                  Resume Subscription
                </Button>
              </div>
            </div>
          )}

          {/* Plan features */}
          {planDetails && (
            <div>
              <h4 className="text-sm font-semibold text-muted-foreground mb-3">PLAN INCLUDES</h4>
              <ul className="grid grid-cols-2 gap-2">
                {planDetails.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-sm text-foreground">
                    <Check className="h-4 w-4 text-green-600 dark:text-green-500" weight="bold" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Billing info */}
          {subscription && (
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Next billing date</p>
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <CalendarBlank className="h-4 w-4 text-muted-foreground" />
                  {formatDate(subscription.currentPeriodEnd)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Users</p>
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  {subscription.quantity} user{subscription.quantity !== 1 ? 's' : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Billing period</p>
                <p className="text-sm font-semibold text-foreground capitalize">
                  {subscription.billingInterval === 'year' ? 'Annual (20% off)' : 'Monthly'}
                </p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-4 border-t border-border">
            {subscription && (
              <>
                <Button onClick={() => portalMutation.mutate()} isLoading={portalMutation.isPending}>
                  <CreditCard className="h-4 w-4 mr-2" />
                  Manage Billing
                </Button>
                {subscription.planId !== 'enterprise' && (
                  <Button variant="outline" onClick={() => portalMutation.mutate()}>
                    <ArrowUp className="h-4 w-4 mr-2" />
                    Upgrade Plan
                  </Button>
                )}
                {!subscription.cancelAtPeriodEnd && subscription.status !== 'canceled' && (
                  <Button
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      if (confirm('Are you sure you want to cancel? You\'ll retain access until the end of your billing period.')) {
                        cancelMutation.mutate();
                      }
                    }}
                    isLoading={cancelMutation.isPending}
                  >
                    Cancel Subscription
                  </Button>
                )}
              </>
            )}
            {!subscription && (
              <p className="text-muted-foreground text-sm">Select a plan below to get started</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Plan Selection for New Subscribers */}
      {!subscription && (
        <Card>
          <CardHeader className="border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="text-foreground text-lg flex items-center gap-2">
                <Sparkle className="h-5 w-5 text-primary" weight="fill" />
                Choose Your Plan
              </CardTitle>
              {/* Billing Toggle */}
              <div className="flex items-center gap-2 bg-muted rounded-lg p-1">
                <button
                  onClick={() => setSelectedBilling('month')}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    selectedBilling === 'month'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setSelectedBilling('year')}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    selectedBilling === 'year'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Annual
                  <span className="ml-1 text-xs text-green-600 dark:text-green-500">Save 20%</span>
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid md:grid-cols-3 gap-4">
              {Object.entries(PLAN_DETAILS).map(([id, plan]) => {
                const Icon = plan.icon;
                const isEnterprise = id === 'enterprise';
                const price = selectedBilling === 'year' ? Math.round(plan.price * 0.8) : plan.price;

                return (
                  <div
                    key={id}
                    className={`relative p-6 border rounded-xl transition-all ${
                      id === 'business'
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    {id === 'business' && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-primary text-primary-foreground text-xs font-bold rounded-full">
                        MOST POPULAR
                      </div>
                    )}
                    <div className="flex items-center gap-3 mb-4">
                      <div className={`p-2 rounded-lg ${id === 'business' ? 'bg-primary/20' : 'bg-muted'}`}>
                        <Icon className={`h-6 w-6 ${id === 'business' ? 'text-primary' : 'text-muted-foreground'}`} weight="duotone" />
                      </div>
                      <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
                    </div>
                    <div className="mb-4">
                      <span className="text-3xl font-bold text-foreground">${price}</span>
                      <span className="text-muted-foreground">{plan.period}</span>
                      {selectedBilling === 'year' && (
                        <div className="text-xs text-green-600 dark:text-green-500 mt-1">
                          Billed annually (${price * 12}/year)
                        </div>
                      )}
                    </div>
                    <ul className="space-y-2 mb-6">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Check className="h-4 w-4 text-green-600 dark:text-green-500 flex-shrink-0" weight="bold" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={id === 'business' ? 'default' : 'outline'}
                      onClick={() => {
                        if (isEnterprise) {
                          // Contact sales for enterprise
                          window.location.href = '/landing-chat';
                        } else {
                          checkoutMutation.mutate({
                            planId: id as PlanId,
                            billingInterval: selectedBilling,
                            couponCode: couponCode.trim() || undefined,
                          });
                        }
                      }}
                      isLoading={checkoutMutation.isPending}
                      disabled={checkoutMutation.isPending}
                    >
                      {isEnterprise ? 'Contact Sales' : isInFreeTrial ? 'Subscribe Now' : 'Start Free Trial'}
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Coupon Code Section */}
            <div className="mt-6 pt-6 border-t border-border">
              {!showCouponInput ? (
                <button
                  onClick={() => setShowCouponInput(true)}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mx-auto"
                >
                  <Tag className="h-4 w-4" />
                  Have a coupon code?
                </button>
              ) : (
                <div className="max-w-sm mx-auto">
                  <label className="block text-sm font-medium text-muted-foreground mb-2">Coupon Code</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Enter code"
                      className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm"
                    />
                    <button
                      onClick={() => {
                        setCouponCode('');
                        setShowCouponInput(false);
                      }}
                      className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                  {couponCode && (
                    <p className="text-xs text-green-600 dark:text-green-500 mt-2 flex items-center gap-1">
                      <Check className="h-3 w-3" />
                      Coupon will be applied at checkout
                    </p>
                  )}
                </div>
              )}
            </div>

            {isInFreeTrial && daysRemaining !== null && (
              <p className="text-center text-sm text-amber-600 dark:text-amber-500 mt-4">
                {daysRemaining === 0
                  ? 'Your free trial ends today. Subscribe now to keep access.'
                  : daysRemaining === 1
                  ? 'Your free trial ends tomorrow. Subscribe now to keep access.'
                  : `Your free trial ends in ${daysRemaining} days. Subscribe to keep access.`
                }
              </p>
            )}
            {!isInFreeTrial && (
              <p className="text-center text-xs text-muted-foreground mt-6">
                All plans include a 14-day free trial. No credit card required to start.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Upgrade Options */}
      {subscription && subscription.planId !== 'enterprise' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-foreground text-lg flex items-center gap-2">
              <ArrowUp className="h-5 w-5 text-primary" />
              Upgrade Your Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid md:grid-cols-2 gap-4">
              {Object.entries(PLAN_DETAILS)
                .filter(([id]) => {
                  if (subscription.planId === 'launch') return id !== 'launch';
                  if (subscription.planId === 'business') return id === 'enterprise';
                  return false;
                })
                .map(([id, plan]) => {
                  const Icon = plan.icon;
                  return (
                    <div
                      key={id}
                      className="p-4 border border-border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
                      onClick={() => portalMutation.mutate()}
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                          <Icon className="h-5 w-5 text-primary" weight="duotone" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-foreground">{plan.name}</h4>
                          <p className="text-xl font-bold text-foreground mt-1">
                            ${plan.price}
                            <span className="text-sm font-normal text-muted-foreground">{plan.period}</span>
                          </p>
                          <ul className="mt-2 space-y-1">
                            {plan.features.slice(0, 2).map((f) => (
                              <li key={f} className="text-xs text-muted-foreground flex items-center gap-1">
                                <Check className="h-3 w-3 text-green-600 dark:text-green-500" />
                                {f}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <ArrowRight className="h-5 w-5 text-muted-foreground" />
                      </div>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Billing History */}
      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <CardTitle className="text-foreground text-lg flex items-center gap-2">
              <Receipt className="h-5 w-5 text-muted-foreground" />
              Billing History
            </CardTitle>
            {subscription && (
              <Button variant="ghost" size="sm" onClick={() => portalMutation.mutate()}>
                View All Invoices
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {invoicesLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading invoices...</div>
          ) : invoicesData?.invoices && invoicesData.invoices.length > 0 ? (
            <div className="divide-y divide-border">
              {invoicesData.invoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between p-4 hover:bg-muted/50">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-muted rounded-lg">
                      <Receipt className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{invoice.number || 'Invoice'}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(invoice.created)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-semibold text-foreground">{formatCurrency(invoice.amount, invoice.currency)}</p>
                      <Badge variant={invoice.status === 'paid' ? 'success' : 'warning'} className="text-xs">
                        {invoice.status}
                      </Badge>
                    </div>
                    {invoice.invoicePdf && (
                      <a
                        href={invoice.invoicePdf}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 hover:bg-muted rounded-lg transition-colors"
                      >
                        <Download className="h-4 w-4 text-muted-foreground" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-muted-foreground">
              <Receipt className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No invoices yet</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="text-foreground text-lg">Billing FAQ</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold text-foreground mb-1">How do I change my plan?</h4>
            <p className="text-sm text-muted-foreground">
              Click "Manage Billing" to access the Stripe portal where you can upgrade, downgrade, or modify your subscription.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-foreground mb-1">What happens when I add users?</h4>
            <p className="text-sm text-muted-foreground">
              On per-user plans, adding users will automatically adjust your bill. You'll be charged prorated amounts for new users.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-foreground mb-1">Can I get a refund?</h4>
            <p className="text-sm text-muted-foreground">
              We offer refunds within the first 14 days if you're not satisfied. Contact support for assistance.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
