import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  usePortalInvoices,
  usePortalInvoice,
  usePortalInvoicePayments,
  usePublicInvoice,
  createPortalCheckoutSession,
  createAuthorizeNetHostedPayment,
  getPaymentGateways,
} from '../../services/portal.api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { toast } from '../../stores/notificationStore';
import { formatCurrency } from '../../lib/utils';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, CheckCircle, CreditCard, Download, FileText, WarningCircle, ShieldCheck, Lock, Bank } from '@phosphor-icons/react';
import { usePortalAuthStore } from '../../stores/portalAuthStore';

type PaymentGateway = 'stripe' | 'authorize_net';

const STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' }> = {
  draft: { label: 'Draft', variant: 'default' },
  sent: { label: 'Sent', variant: 'warning' },
  viewed: { label: 'Viewed', variant: 'warning' },
  partial: { label: 'Partial', variant: 'warning' },
  paid: { label: 'Paid', variant: 'success' },
  overdue: { label: 'Overdue', variant: 'danger' },
  cancelled: { label: 'Cancelled', variant: 'default' },
};

function InvoiceList() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { data, isLoading } = usePortalInvoices({
    status: statusFilter || undefined,
  });

  const invoices = data?.invoices || [];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Invoices</h1>
        <p className="mt-1 text-muted-foreground">View and pay your invoices</p>
      </div>

      {/* Filter */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-4 mb-6">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border-border shadow-sm focus:border-ring focus:ring-ring text-sm bg-background"
        >
          <option value="">All Invoices</option>
          <option value="sent,overdue,partial">Pending Payment</option>
          <option value="paid">Paid</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      {/* Invoice List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        </div>
      ) : invoices.length > 0 ? (
        <div className="space-y-3">
          {invoices.map((invoice) => {
            const statusConfig = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.sent;
            const isOverdue = invoice.status === 'overdue';
            const isPending = ['sent', 'overdue', 'partial', 'viewed'].includes(invoice.status);

            return (
              <div
                key={invoice._id}
                onClick={() => navigate(`/portal/invoices/${invoice._id}`)}
                className="cursor-pointer"
              >
                <Card
                  className={`hover:shadow-md transition-shadow ${
                    isOverdue ? 'border-l-4 border-l-destructive' : ''
                  }`}
                >
                  <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className={`p-2 rounded-lg ${
                          isPending ? 'bg-yellow-500/10' : 'bg-muted'
                        }`}
                      >
                        <FileText
                          className={`h-5 w-5 ${
                            isPending ? 'text-yellow-600' : 'text-muted-foreground'
                          }`}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-foreground">
                            {invoice.invoiceNumber}
                          </h3>
                          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>Issued: {format(parseISO(invoice.issueDate), 'MMM d, yyyy')}</span>
                          <span className="text-border">|</span>
                          <span className="flex items-center gap-1">
                            {isOverdue && <WarningCircle className="h-4 w-4 text-destructive" />}
                            Due: {format(parseISO(invoice.dueDate), 'MMM d, yyyy')}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-foreground">
                        {formatCurrency(invoice.total)}
                      </p>
                      {invoice.amountDue > 0 && invoice.amountDue !== invoice.total && (
                        <p className="text-sm text-muted-foreground">
                          Due: {formatCurrency(invoice.amountDue)}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No invoices found</h3>
            <p className="text-muted-foreground">
              {statusFilter ? 'Try changing your filter' : "You don't have any invoices yet"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function InvoiceDetail({ invoiceId }: { invoiceId: string }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<PaymentGateway | null>(null);
  const [paymentGateways, setPaymentGateways] = useState<{
    preferredGateway: PaymentGateway;
    stripe: { connected: boolean; publishableKey?: string };
    authorizeNet: { connected: boolean; apiLoginId?: string; clientKey?: string; isSandbox?: boolean };
  } | null>(null);
  const { profile, isAuthenticated } = usePortalAuthStore();
  const organization = profile?.organization;
  const contact = profile?.contact;

  // First, check public access to see if this is an external invoice or requires auth
  const { data: publicData, isLoading: isLoadingPublic, error: publicError, refetch: refetchPublic } = usePublicInvoice(invoiceId);

  // Only fetch with auth if we're authenticated and invoice requires auth (not external)
  const shouldFetchWithAuth = isAuthenticated && publicData?.requiresAuth && !publicData?.isExternal;
  const { data, isLoading: isLoadingAuth, refetch, error: authError } = usePortalInvoice(invoiceId, { enabled: shouldFetchWithAuth });
  const { data: paymentsData } = usePortalInvoicePayments(invoiceId);

  // Use public invoice for external invoices, auth invoice for contact invoices
  const invoice = publicData?.isExternal ? publicData.invoice : data?.invoice;
  const payments = paymentsData?.payments || [];
  const isLoading = isLoadingPublic || (shouldFetchWithAuth && isLoadingAuth);

  // Handle access error cases
  const accessDenied = !publicData?.isExternal && publicData?.requiresAuth && authError;
  const wrongContact = accessDenied && publicData?.contactId && contact?._id !== publicData.contactId;

  // Track payment success state to show success UI even while data refreshes
  const [paymentJustSucceeded, setPaymentJustSucceeded] = useState(false);

  // Check for payment success/cancel from redirect
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    if (paymentStatus === 'success') {
      toast.success('Payment successful! Thank you.');
      setPaymentJustSucceeded(true);
      // Refetch both public and auth queries to get updated invoice status
      refetchPublic();
      refetch();
      // Clear the URL params
      window.history.replaceState({}, '', `/portal/invoices/${invoiceId}`);
    } else if (paymentStatus === 'cancelled') {
      toast.info('Payment was cancelled');
      window.history.replaceState({}, '', `/portal/invoices/${invoiceId}`);
    }
  }, [searchParams, invoiceId, refetch, refetchPublic]);

  // Fetch available payment gateways
  const orgId = organization?._id || publicData?.organizationId;
  useEffect(() => {
    if (orgId) {
      getPaymentGateways(orgId)
        .then((gateways) => {
          setPaymentGateways(gateways);
          // Use the business's preferred gateway
          const preferred = gateways.preferredGateway;
          if (preferred === 'authorize_net' && gateways.authorizeNet.connected) {
            setSelectedGateway('authorize_net');
          } else if (preferred === 'stripe' && gateways.stripe.connected) {
            setSelectedGateway('stripe');
          } else if (gateways.stripe.connected) {
            // Fallback to Stripe if preferred isn't connected
            setSelectedGateway('stripe');
          } else if (gateways.authorizeNet.connected) {
            // Fallback to Authorize.Net if Stripe isn't connected
            setSelectedGateway('authorize_net');
          }
        })
        .catch(() => {
          // No payment gateways configured
        });
    }
  }, [orgId]);

  const handlePayWithStripe = async () => {
    if (!invoice || !paymentGateways?.stripe.connected) return;

    setIsProcessingPayment(true);

    try {
      const { url } = await createPortalCheckoutSession(invoice._id);

      if (url) {
        window.location.href = url;
      } else {
        throw new Error('No checkout URL returned');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to initiate payment');
      setIsProcessingPayment(false);
    }
  };

  const handlePayWithAuthorizeNet = async () => {
    if (!invoice || !paymentGateways?.authorizeNet.connected) return;

    setIsProcessingPayment(true);

    try {
      const { token, formUrl } = await createAuthorizeNetHostedPayment(invoice._id);

      if (token && formUrl) {
        // Create a form and submit to Authorize.Net hosted payment page
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = formUrl;
        form.target = '_self';

        const tokenInput = document.createElement('input');
        tokenInput.type = 'hidden';
        tokenInput.name = 'token';
        tokenInput.value = token;
        form.appendChild(tokenInput);

        document.body.appendChild(form);
        form.submit();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to initiate payment');
      setIsProcessingPayment(false);
    }
  };

  const handlePay = () => {
    if (selectedGateway === 'stripe') {
      handlePayWithStripe();
    } else if (selectedGateway === 'authorize_net') {
      handlePayWithAuthorizeNet();
    }
  };

  const hasPaymentGateway = paymentGateways?.stripe.connected || paymentGateways?.authorizeNet.connected;

  if (isLoading && !paymentJustSucceeded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
      </div>
    );
  }

  // Show success state if payment just completed but invoice data is still loading
  if (paymentJustSucceeded && !invoice) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card>
          <CardContent className="py-16 text-center">
            <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" weight="fill" />
            <h3 className="text-2xl font-bold text-foreground mb-2">Payment Successful!</h3>
            <p className="text-muted-foreground mb-6">
              Thank you for your payment. Your invoice has been paid.
            </p>
            <Button onClick={() => navigate('/portal/invoices')}>
              Back to Invoices
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Not found
  if (publicError) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">Invoice not found</h3>
          <p className="text-muted-foreground">This invoice may have been deleted or the link is incorrect.</p>
        </CardContent>
      </Card>
    );
  }

  // Requires login (contact invoice but not logged in)
  if (publicData?.requiresAuth && !isAuthenticated) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <Lock className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">Login Required</h3>
          <p className="text-muted-foreground mb-4">Please log in to view this invoice.</p>
          <Button onClick={() => navigate('/portal/login')}>
            Log In to Portal
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Logged in as wrong contact
  if (wrongContact) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <WarningCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">Access Denied</h3>
          <p className="text-muted-foreground mb-4">
            This invoice belongs to a different account. Please log in with the correct email address to view it.
          </p>
          <Button variant="outline" onClick={() => {
            usePortalAuthStore.getState().logout();
            navigate('/portal/login');
          }}>
            Log In with Different Account
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!invoice) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">Invoice not found</h3>
          <p className="text-muted-foreground">Unable to load invoice details.</p>
        </CardContent>
      </Card>
    );
  }

  const statusConfig = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.sent;
  const canPay = ['sent', 'overdue', 'partial', 'viewed'].includes(invoice.status) && invoice.amountDue > 0 && !paymentJustSucceeded;
  const isPaid = invoice.status === 'paid' || paymentJustSucceeded;

  return (
    <div className="max-w-4xl mx-auto">
      <Button
        variant="ghost"
        onClick={() => navigate('/portal/invoices')}
        className="mb-4"
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        Back to Invoices
      </Button>

      {/* Payment Success Banner */}
      {isPaid && (
        <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-3">
          <CheckCircle className="h-6 w-6 text-green-600" weight="fill" />
          <div>
            <p className="font-semibold text-green-600">Payment Complete</p>
            <p className="text-sm text-green-600/80">
              Thank you for your payment. This invoice has been paid in full.
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">Invoice {invoice.invoiceNumber}</CardTitle>
              <div className="flex items-center gap-3 mt-2">
                <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                <span className="text-sm text-muted-foreground">
                  Issued {format(parseISO(invoice.issueDate), 'MMMM d, yyyy')}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" leftIcon={<Download className="h-4 w-4" />}>
                Download PDF
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {/* Due Date Warning */}
          {invoice.status === 'overdue' && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-3">
              <WarningCircle className="h-5 w-5 text-destructive" />
              <div>
                <p className="font-semibold text-destructive">Payment Overdue</p>
                <p className="text-sm text-destructive/80">
                  This invoice was due on {format(parseISO(invoice.dueDate), 'MMMM d, yyyy')}
                </p>
              </div>
            </div>
          )}

          {/* Line Items */}
          <div className="mb-6">
            <h3 className="font-semibold text-foreground mb-3">Items</h3>
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-muted-foreground border-b border-border">
                  <th className="pb-2 font-semibold">Description</th>
                  <th className="pb-2 font-semibold text-center">Qty</th>
                  <th className="pb-2 font-semibold text-right">Price</th>
                  <th className="pb-2 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoice.lineItems.map((item, index) => {
                  // Use amount if available, otherwise calculate from quantity * unitPrice
                  const lineTotal = (item as any).amount ?? item.total ?? (item.quantity * item.unitPrice);
                  return (
                    <tr key={index} className="text-sm">
                      <td className="py-3 text-foreground">{item.description}</td>
                      <td className="py-3 text-center text-muted-foreground">{item.quantity}</td>
                      <td className="py-3 text-right text-muted-foreground">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="py-3 text-right font-semibold text-foreground">
                        {formatCurrency(lineTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="border-t border-border pt-4">
            <div className="flex justify-end">
              <div className="w-64 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-foreground">{formatCurrency(invoice.subtotal)}</span>
                </div>
                {invoice.tax > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span className="text-foreground">{formatCurrency(invoice.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-semibold border-t border-border pt-2">
                  <span className="text-foreground">Total</span>
                  <span className="text-foreground">{formatCurrency(invoice.total)}</span>
                </div>
                {invoice.amountPaid > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span>Paid</span>
                    <span>-{formatCurrency(invoice.amountPaid)}</span>
                  </div>
                )}
                {invoice.amountDue > 0 && (
                  <div className="flex justify-between text-lg font-bold border-t border-border pt-2">
                    <span className="text-foreground">Amount Due</span>
                    <span className="text-primary">{formatCurrency(invoice.amountDue)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Pay Now Section */}
          {canPay && (
            <div className="mt-8 p-6 bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl border border-primary/20">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-1">Ready to pay?</h3>
                    <p className="text-sm text-muted-foreground">
                      Pay securely with your credit or debit card
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-primary">{formatCurrency(invoice.amountDue)}</p>
                    <p className="text-sm text-muted-foreground">Amount due</p>
                  </div>
                </div>

                {/* Pay Button */}
                <div className="flex flex-col items-center gap-2">
                  <Button
                    size="lg"
                    onClick={handlePay}
                    isLoading={isProcessingPayment}
                    disabled={!hasPaymentGateway || !selectedGateway}
                    leftIcon={selectedGateway === 'authorize_net' ? <Bank className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                    className="px-8 w-full sm:w-auto"
                  >
                    Pay {formatCurrency(invoice.amountDue)}
                  </Button>
                  {hasPaymentGateway && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Lock className="h-3 w-3" />
                      <span>
                        Secured by {selectedGateway === 'authorize_net' ? 'Authorize.Net' : 'Stripe'}
                      </span>
                      <ShieldCheck className="h-3 w-3 text-green-600" />
                    </div>
                  )}
                  {!hasPaymentGateway && (
                    <p className="text-xs text-muted-foreground">
                      Online payments are not available. Please contact the business.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Payment History */}
          {payments.length > 0 && (
            <div className="mt-8 pt-6 border-t border-border">
              <h3 className="font-semibold text-foreground mb-3">Payment History</h3>
              <div className="space-y-2">
                {payments.map((payment) => (
                  <div
                    key={payment._id}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <div>
                        <p className="font-semibold text-foreground">
                          {formatCurrency(payment.amount)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {format(parseISO(payment.paymentDate), 'MMM d, yyyy')} via{' '}
                          {payment.paymentMethod}
                          {(payment as any).cardLast4 && ` (**** ${(payment as any).cardLast4})`}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={payment.status === 'completed' ? 'success' : 'warning'}
                    >
                      {payment.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PortalInvoicesPage() {
  const { invoiceId } = useParams();

  if (invoiceId) {
    return <InvoiceDetail invoiceId={invoiceId} />;
  }

  return <InvoiceList />;
}
