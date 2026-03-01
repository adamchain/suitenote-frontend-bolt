import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useIntegrations, useSetupIntegration, useDisableIntegration, useOrganization, useUpdateOrganization } from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { toast } from '../../stores/notificationStore';
import { CreditCard, Eye, EyeSlash, Check, Warning, Info, Bank, CheckCircle } from '@phosphor-icons/react';

interface StripeFormData {
  publishableKey: string;
  secretKey: string;
}

interface AuthorizeNetFormData {
  apiLoginId: string;
  transactionKey: string;
  publicClientKey: string;
  isSandbox: boolean;
}

export default function PaymentsSettingsPage() {
  const [showStripeSecretKey, setShowStripeSecretKey] = useState(false);
  const [showAuthNetTransactionKey, setShowAuthNetTransactionKey] = useState(false);
  const [isEditingStripe, setIsEditingStripe] = useState(false);
  const [isEditingAuthNet, setIsEditingAuthNet] = useState(false);

  const { data: integrations = [], isLoading } = useIntegrations();
  const { data: organization } = useOrganization();
  const setupMutation = useSetupIntegration();
  const disableMutation = useDisableIntegration();
  const updateOrgMutation = useUpdateOrganization();

  // Stripe
  const stripeIntegration = integrations.find((i) => i.provider === 'stripe');
  const isStripeConnected = stripeIntegration?.status === 'active';

  // Authorize.Net
  const authNetIntegration = integrations.find((i) => i.provider === 'authorize_net');
  const isAuthNetConnected = authNetIntegration?.status === 'active';

  // Preferred payment gateway
  const preferredGateway = organization?.settings?.preferredPaymentGateway || 'stripe';
  const hasMultipleGateways = isStripeConnected && isAuthNetConnected;

  const handleSetPreferredGateway = async (gateway: 'stripe' | 'authorize_net') => {
    try {
      await updateOrgMutation.mutateAsync({
        settings: {
          preferredPaymentGateway: gateway,
        },
      });
      toast.success(`${gateway === 'stripe' ? 'Stripe' : 'Authorize.Net'} set as preferred payment gateway`);
    } catch (error) {
      toast.error('Failed to update payment gateway preference');
    }
  };

  const stripeForm = useForm<StripeFormData>({
    defaultValues: {
      publishableKey: '',
      secretKey: '',
    },
  });

  const authNetForm = useForm<AuthorizeNetFormData>({
    defaultValues: {
      apiLoginId: '',
      transactionKey: '',
      publicClientKey: '',
      isSandbox: false,
    },
  });

  const onStripeSubmit = async (data: StripeFormData) => {
    try {
      await setupMutation.mutateAsync({
        provider: 'stripe',
        credentials: {
          publishableKey: data.publishableKey,
          secretKey: data.secretKey,
        },
      });
      toast.success('Stripe connected successfully');
      setIsEditingStripe(false);
      stripeForm.reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to connect Stripe');
    }
  };

  const onAuthNetSubmit = async (data: AuthorizeNetFormData) => {
    try {
      await setupMutation.mutateAsync({
        provider: 'authorize_net',
        credentials: {
          apiLoginId: data.apiLoginId,
          transactionKey: data.transactionKey,
          publicClientKey: data.publicClientKey,
        },
        settings: {
          isSandbox: data.isSandbox,
        },
      });
      toast.success('Authorize.Net connected successfully');
      setIsEditingAuthNet(false);
      authNetForm.reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to connect Authorize.Net');
    }
  };

  const handleStripeDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Stripe? Customers will no longer be able to pay invoices via Stripe.')) {
      return;
    }
    try {
      await disableMutation.mutateAsync('stripe');
      toast.success('Stripe disconnected');
    } catch (error) {
      toast.error('Failed to disconnect Stripe');
    }
  };

  const handleAuthNetDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Authorize.Net? Customers will no longer be able to pay invoices via Authorize.Net.')) {
      return;
    }
    try {
      await disableMutation.mutateAsync('authorize_net');
      toast.success('Authorize.Net disconnected');
    } catch (error) {
      toast.error('Failed to disconnect Authorize.Net');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Payment Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Configure how you accept payments from customers</p>
      </div>

      {/* Stripe Card */}
      <Card className="mb-6">
        <CardHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[#635bff]/10 rounded-lg">
                <CreditCard className="h-6 w-6 text-[#635bff]" />
              </div>
              <div>
                <CardTitle className="text-foreground">Stripe</CardTitle>
                <p className="text-sm text-muted-foreground mt-0.5">Accept credit card payments via Stripe</p>
              </div>
            </div>
            <Badge variant={isStripeConnected ? 'success' : 'secondary'}>
              {isStripeConnected ? 'Connected' : 'Not Connected'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {isStripeConnected && !isEditingStripe ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                <Check className="h-5 w-5 text-green-500" />
                <div>
                  <p className="font-semibold text-green-500">Stripe is connected</p>
                  <p className="text-sm text-green-500/80">
                    Customers can pay invoices online using credit cards via Stripe
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button variant="outline" onClick={() => setIsEditingStripe(true)}>
                  Update Credentials
                </Button>
                <Button
                  variant="outline"
                  onClick={handleStripeDisconnect}
                  isLoading={disableMutation.isPending}
                  className="text-red-500 hover:text-red-400 hover:border-red-500/50"
                >
                  Disconnect
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={stripeForm.handleSubmit(onStripeSubmit)} className="space-y-4">
              <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-500 mt-0.5" />
                <div className="text-sm text-blue-500">
                  <p className="font-semibold mb-1">Where to find your Stripe API keys</p>
                  <ol className="list-decimal list-inside space-y-1 text-blue-500/80">
                    <li>Log in to your Stripe Dashboard at stripe.com</li>
                    <li>Go to Developers &rarr; API Keys</li>
                    <li>Copy your Publishable key and Secret key</li>
                    <li>For production, make sure you're using live keys (not test keys)</li>
                  </ol>
                </div>
              </div>

              <div>
                <Input
                  label="Publishable Key"
                  placeholder="pk_live_..."
                  {...stripeForm.register('publishableKey', {
                    required: 'Publishable key is required',
                    pattern: {
                      value: /^pk_(test|live)_/,
                      message: 'Must be a valid Stripe publishable key (starts with pk_)',
                    },
                  })}
                  error={stripeForm.formState.errors.publishableKey?.message}
                />
              </div>

              <div>
                <label className="label">Secret Key</label>
                <div className="relative">
                  <input
                    type={showStripeSecretKey ? 'text' : 'password'}
                    placeholder="sk_live_..."
                    className="w-full px-3 py-2 text-sm text-foreground bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground pr-10"
                    {...stripeForm.register('secretKey', {
                      required: 'Secret key is required',
                      pattern: {
                        value: /^sk_(test|live)_/,
                        message: 'Must be a valid Stripe secret key (starts with sk_)',
                      },
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowStripeSecretKey(!showStripeSecretKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                  >
                    {showStripeSecretKey ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {stripeForm.formState.errors.secretKey && (
                  <p className="text-xs text-red-400 mt-1">{stripeForm.formState.errors.secretKey.message}</p>
                )}
              </div>

              <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-start gap-3">
                <Warning className="h-5 w-5 text-yellow-500 mt-0.5" />
                <div className="text-sm text-yellow-500">
                  <p className="font-semibold">Keep your secret key safe</p>
                  <p className="text-yellow-500/80">
                    Never share your secret key publicly. It will be encrypted and stored securely.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4">
                <Button type="submit" isLoading={setupMutation.isPending}>
                  {isStripeConnected ? 'Update' : 'Connect'} Stripe
                </Button>
                {isEditingStripe && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditingStripe(false);
                      stripeForm.reset();
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Authorize.Net Card */}
      <Card className="mb-6">
        <CardHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[#1a73e8]/10 rounded-lg">
                <Bank className="h-6 w-6 text-[#1a73e8]" />
              </div>
              <div>
                <CardTitle className="text-foreground">Authorize.Net</CardTitle>
                <p className="text-sm text-muted-foreground mt-0.5">Accept credit card payments via Authorize.Net</p>
              </div>
            </div>
            <Badge variant={isAuthNetConnected ? 'success' : 'secondary'}>
              {isAuthNetConnected ? 'Connected' : 'Not Connected'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {isAuthNetConnected && !isEditingAuthNet ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                <Check className="h-5 w-5 text-green-500" />
                <div>
                  <p className="font-semibold text-green-500">Authorize.Net is connected</p>
                  <p className="text-sm text-green-500/80">
                    Customers can pay invoices online using credit cards via Authorize.Net
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button variant="outline" onClick={() => setIsEditingAuthNet(true)}>
                  Update Credentials
                </Button>
                <Button
                  variant="outline"
                  onClick={handleAuthNetDisconnect}
                  isLoading={disableMutation.isPending}
                  className="text-red-500 hover:text-red-400 hover:border-red-500/50"
                >
                  Disconnect
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={authNetForm.handleSubmit(onAuthNetSubmit)} className="space-y-4">
              <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-500 mt-0.5" />
                <div className="text-sm text-blue-500">
                  <p className="font-semibold mb-1">Where to find your Authorize.Net API credentials</p>
                  <ol className="list-decimal list-inside space-y-1 text-blue-500/80">
                    <li>Log in to your Authorize.Net Merchant Interface</li>
                    <li>Go to Account &rarr; Settings &rarr; API Credentials & Keys</li>
                    <li>Copy your API Login ID</li>
                    <li>Generate a new Transaction Key (you'll need to enter your Secret Answer)</li>
                    <li>Get your Public Client Key for Accept.js integration</li>
                  </ol>
                </div>
              </div>

              <div>
                <Input
                  label="API Login ID"
                  placeholder="Your API Login ID"
                  {...authNetForm.register('apiLoginId', {
                    required: 'API Login ID is required',
                  })}
                  error={authNetForm.formState.errors.apiLoginId?.message}
                />
              </div>

              <div>
                <label className="label">Transaction Key</label>
                <div className="relative">
                  <input
                    type={showAuthNetTransactionKey ? 'text' : 'password'}
                    placeholder="Your Transaction Key"
                    className="w-full px-3 py-2 text-sm text-foreground bg-card border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground pr-10"
                    {...authNetForm.register('transactionKey', {
                      required: 'Transaction key is required',
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthNetTransactionKey(!showAuthNetTransactionKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                  >
                    {showAuthNetTransactionKey ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {authNetForm.formState.errors.transactionKey && (
                  <p className="text-xs text-red-400 mt-1">{authNetForm.formState.errors.transactionKey.message}</p>
                )}
              </div>

              <div>
                <Input
                  label="Public Client Key"
                  placeholder="Your Public Client Key for Accept.js"
                  {...authNetForm.register('publicClientKey', {
                    required: 'Public Client Key is required for secure payment forms',
                  })}
                  error={authNetForm.formState.errors.publicClientKey?.message}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Required for PCI-compliant payment forms using Accept.js
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isSandbox"
                  {...authNetForm.register('isSandbox')}
                  className="h-4 w-4 rounded border-border bg-card text-primary focus:ring-primary"
                />
                <label htmlFor="isSandbox" className="text-sm text-foreground">
                  Use Sandbox/Test Mode
                </label>
              </div>

              <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-start gap-3">
                <Warning className="h-5 w-5 text-yellow-500 mt-0.5" />
                <div className="text-sm text-yellow-500">
                  <p className="font-semibold">Keep your credentials safe</p>
                  <p className="text-yellow-500/80">
                    Never share your Transaction Key publicly. It will be encrypted and stored securely.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4">
                <Button type="submit" isLoading={setupMutation.isPending}>
                  {isAuthNetConnected ? 'Update' : 'Connect'} Authorize.Net
                </Button>
                {isEditingAuthNet && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditingAuthNet(false);
                      authNetForm.reset();
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Active Payment Gateway Selector */}
      {hasMultipleGateways && (
        <Card className="mb-6">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-foreground">Active Payment Gateway</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Choose which payment gateway customers will use when paying invoices
            </p>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSetPreferredGateway('stripe')}
                disabled={updateOrgMutation.isPending}
                className={`relative p-4 rounded-lg border-2 transition-all text-left ${
                  preferredGateway === 'stripe'
                    ? 'border-[#635bff] bg-[#635bff]/5'
                    : 'border-border hover:border-[#635bff]/50'
                }`}
              >
                {preferredGateway === 'stripe' && (
                  <div className="absolute top-2 right-2">
                    <CheckCircle className="h-5 w-5 text-[#635bff]" weight="fill" />
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-lg ${preferredGateway === 'stripe' ? 'bg-[#635bff]/10' : 'bg-muted'}`}>
                    <CreditCard className={`h-6 w-6 ${preferredGateway === 'stripe' ? 'text-[#635bff]' : 'text-muted-foreground'}`} />
                  </div>
                  <div>
                    <p className={`font-semibold ${preferredGateway === 'stripe' ? 'text-[#635bff]' : 'text-foreground'}`}>
                      Stripe
                    </p>
                    <p className="text-sm text-muted-foreground">Process payments via Stripe</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSetPreferredGateway('authorize_net')}
                disabled={updateOrgMutation.isPending}
                className={`relative p-4 rounded-lg border-2 transition-all text-left ${
                  preferredGateway === 'authorize_net'
                    ? 'border-[#1a73e8] bg-[#1a73e8]/5'
                    : 'border-border hover:border-[#1a73e8]/50'
                }`}
              >
                {preferredGateway === 'authorize_net' && (
                  <div className="absolute top-2 right-2">
                    <CheckCircle className="h-5 w-5 text-[#1a73e8]" weight="fill" />
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-lg ${preferredGateway === 'authorize_net' ? 'bg-[#1a73e8]/10' : 'bg-muted'}`}>
                    <Bank className={`h-6 w-6 ${preferredGateway === 'authorize_net' ? 'text-[#1a73e8]' : 'text-muted-foreground'}`} />
                  </div>
                  <div>
                    <p className={`font-semibold ${preferredGateway === 'authorize_net' ? 'text-[#1a73e8]' : 'text-foreground'}`}>
                      Authorize.Net
                    </p>
                    <p className="text-sm text-muted-foreground">Process payments via Authorize.Net</p>
                  </div>
                </div>
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Only the selected payment gateway will be shown to customers when paying invoices.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-foreground text-lg">How Payments Work</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-500/10 flex items-center justify-center text-sm font-semibold text-blue-500">
              1
            </div>
            <div>
              <p className="font-semibold text-foreground">Create an invoice</p>
              <p className="text-sm text-muted-foreground">Create invoices from the Invoices page or through workflows</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-500/10 flex items-center justify-center text-sm font-semibold text-blue-500">
              2
            </div>
            <div>
              <p className="font-semibold text-foreground">Send to customer</p>
              <p className="text-sm text-muted-foreground">Click send to email the invoice with a payment link</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-blue-500/10 flex items-center justify-center text-sm font-semibold text-blue-500">
              3
            </div>
            <div>
              <p className="font-semibold text-foreground">Customer pays online</p>
              <p className="text-sm text-muted-foreground">They click the link and pay securely via your configured payment gateway</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-green-500/10 flex items-center justify-center text-sm font-semibold text-green-500">
              4
            </div>
            <div>
              <p className="font-semibold text-foreground">Automatic reconciliation</p>
              <p className="text-sm text-muted-foreground">Payment is automatically recorded and the invoice is marked as paid</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
