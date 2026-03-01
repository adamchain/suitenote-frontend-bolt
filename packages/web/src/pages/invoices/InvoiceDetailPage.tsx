import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { useInvoice, useInvoicePayments, useSendInvoice, useVoidInvoice } from '../../services/financial.api';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { InvoiceStatusBadge, RecordPaymentModal, CreateInvoiceModal } from '../../components/invoices';
import { PageSectionPage, PageHeader, PageHeaderAction } from '../../components/page-sections';
import { formatCurrency } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { Calendar, CurrencyDollar, PaperPlaneTilt, User, XCircle, Copy, Link as LinkIcon, CheckCircle, CreditCard, At, Phone } from '@phosphor-icons/react';

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const isNewInvoice = id === 'new';
  const invoiceId = isNewInvoice ? '' : (id ?? '');
  const { data: invoice, isLoading } = useInvoice(invoiceId);
  const { data: payments = [] } = useInvoicePayments(invoiceId);
  const sendMutation = useSendInvoice();
  const voidMutation = useVoidInvoice();

  // Generate portal payment link
  const getPaymentLink = () => {
    if (!invoice) return '';
    const baseUrl = window.location.origin;
    return `${baseUrl}/portal/invoices/${invoice._id}`;
  };

  const copyPaymentLink = () => {
    const link = getPaymentLink();
    navigator.clipboard.writeText(link);
    toast.success('Payment link copied to clipboard');
  };

  if (isNewInvoice) {
    return (
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <PageHeader title="New Invoice" backLink={{ to: '/invoices', label: 'Back to Invoices' }} />
        <div className="flex-1 min-h-0 overflow-y-auto bg-background p-8">
          <div className="max-w-4xl mx-auto text-center py-12 bg-card rounded-2xl shadow-sm border border-border p-8">
            <h2 className="text-lg font-semibold text-foreground">Create new invoice</h2>
            <p className="mt-2 text-sm text-muted-foreground">Click the button below to create a new invoice.</p>
            <Button onClick={() => setShowCreateModal(true)} className="mt-4">
              Create Invoice
            </Button>
          </div>
        </div>
        <CreateInvoiceModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSuccess={(newId: string) => navigate(`/invoices/${newId}`)}
        />
      </PageSectionPage>
    );
  }

  if (isLoading) {
    return <PageLoader />;
  }

  if (!invoice) {
    return (
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <PageHeader title="Invoice" backLink={{ to: '/invoices', label: 'Back to Invoices' }} />
        <div className="flex-1 min-h-0 overflow-y-auto bg-background p-8">
          <div className="text-center py-12">
            <h2 className="text-lg font-semibold text-foreground">Invoice not found</h2>
            <p className="mt-2 text-sm text-muted-foreground">The invoice you're looking for doesn't exist.</p>
          </div>
        </div>
      </PageSectionPage>
    );
  }

  const handleSend = async () => {
    try {
      const result = await sendMutation.mutateAsync(invoice._id);
      if ((result as { emailSent?: boolean }).emailSent) {
        toast.success('Invoice sent and email delivered');
      } else {
        toast.success('Invoice marked as sent (no email on file for contact)');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to send invoice';
      toast.error(message);
      console.error('[InvoiceDetailPage] Send invoice error:', error);
    }
  };

  const handleVoid = async () => {
    try {
      await voidMutation.mutateAsync({ invoiceId: invoice._id, reason: 'Voided by user' });
      toast.success('Invoice voided');
    } catch (error) {
      toast.error('Failed to void invoice');
    }
  };

  const issueDate = typeof invoice.issueDate === 'string' ? parseISO(invoice.issueDate) : invoice.issueDate;
  const dueDate = typeof invoice.dueDate === 'string' ? parseISO(invoice.dueDate) : invoice.dueDate;

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <PageHeader
        title={`Invoice #${invoice.invoiceNumber}`}
        titleExtra={<InvoiceStatusBadge status={invoice.status} />}
        backLink={{ to: '/invoices', label: 'Back to Invoices' }}
        actions={
          <>
            {['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status) && (
              <PageHeaderAction variant="outline" onClick={copyPaymentLink} icon={LinkIcon}>Copy Payment Link</PageHeaderAction>
            )}
            {invoice.status === 'draft' && (
              <PageHeaderAction onClick={handleSend} disabled={sendMutation.isPending} icon={PaperPlaneTilt}>Send Invoice</PageHeaderAction>
            )}
            {['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status) && (
              <PageHeaderAction onClick={() => setShowPaymentModal(true)} icon={CurrencyDollar}>Record Payment</PageHeaderAction>
            )}
            {!['paid', 'cancelled', 'refunded'].includes(invoice.status) && (
              <PageHeaderAction variant="outline" onClick={handleVoid} disabled={voidMutation.isPending} icon={XCircle}>Void</PageHeaderAction>
            )}
          </>
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto bg-background p-8">
        <div className="max-w-4xl mx-auto">
          {/* Summary Card */}
          <div className="bg-card rounded-lg shadow-sm border border-border p-6 mb-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Amount</p>
                <p className="text-3xl font-bold text-foreground">{formatCurrency(invoice.total)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Amount Due</p>
                <p className={`text-2xl font-bold ${invoice.amountDue > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {formatCurrency(invoice.amountDue)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Line Items */}
            <div className="lg:col-span-2">
              <div className="bg-card rounded-lg shadow-sm border border-border p-4">
                <h3 className="text-sm font-semibold text-foreground mb-3">Line Items</h3>
                <table className="min-w-full divide-y divide-border">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground uppercase">Description</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase">Qty</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase">Price</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invoice.lineItems.map((item, index) => (
                      <tr key={index}>
                        <td className="px-3 py-2 text-sm text-foreground">{item.description}</td>
                        <td className="px-3 py-2 text-sm text-muted-foreground text-right">{item.quantity}</td>
                        <td className="px-3 py-2 text-sm text-muted-foreground text-right">{formatCurrency(item.unitPrice)}</td>
                        <td className="px-3 py-2 text-sm text-foreground font-semibold text-right">{formatCurrency(item.quantity * item.unitPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-border">
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-sm text-muted-foreground text-right">Subtotal</td>
                      <td className="px-3 py-2 text-sm text-foreground text-right">{formatCurrency(invoice.subtotal)}</td>
                    </tr>
                    {invoice.taxTotal > 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-2 text-sm text-muted-foreground text-right">Tax</td>
                        <td className="px-3 py-2 text-sm text-foreground text-right">{formatCurrency(invoice.taxTotal)}</td>
                      </tr>
                    )}
                    {invoice.discountAmount && invoice.discountAmount > 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-2 text-sm text-muted-foreground text-right">Discount</td>
                        <td className="px-3 py-2 text-sm text-green-600 text-right">-{formatCurrency(invoice.discountAmount)}</td>
                      </tr>
                    )}
                    <tr className="font-bold border-t border-border">
                      <td colSpan={3} className="px-3 py-2 text-foreground text-right">Total</td>
                      <td className="px-3 py-2 text-foreground text-right">{formatCurrency(invoice.total)}</td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-sm text-muted-foreground text-right">Amount Paid</td>
                      <td className="px-3 py-2 text-sm text-green-600 text-right">{formatCurrency(invoice.amountPaid)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Payments */}
              {payments.length > 0 && (
                <div className="bg-card rounded-lg shadow-sm border border-border p-4 mt-4">
                  <h3 className="text-sm font-semibold text-foreground mb-3">Payment History</h3>
                  <div className="space-y-2">
                    {payments.map((payment) => (
                      <div
                        key={payment._id}
                        className="flex items-center justify-between p-3 bg-muted rounded-lg"
                      >
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {formatCurrency(payment.amount)}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {payment.method.replace('_', ' ')}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <p className="text-sm text-muted-foreground">
                            {payment.processedAt && format(
                              typeof payment.processedAt === 'string' ? parseISO(payment.processedAt) : payment.processedAt,
                              'MMM d, yyyy'
                            )}
                          </p>
                          <div className="flex items-center gap-2">
                            {payment.cardLast4 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-muted text-foreground">
                                <CreditCard className="h-3 w-3" />
                                **** {payment.cardLast4}
                              </span>
                            )}
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${
                              payment.status === 'succeeded' ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'
                            }`}>
                              {payment.status === 'succeeded' ? <CheckCircle className="h-3 w-3 mr-1" /> : null}
                              {payment.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-4">
              <div className="bg-card rounded-lg shadow-sm border border-border p-4">
                <h3 className="text-sm font-semibold text-foreground mb-3">Details</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Issue Date</label>
                    <div className="flex items-center mt-1 text-sm text-foreground">
                      <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                      {format(issueDate, 'MMMM d, yyyy')}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Due Date</label>
                    <div className="flex items-center mt-1 text-sm text-foreground">
                      <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                      {format(dueDate, 'MMMM d, yyyy')}
                    </div>
                  </div>
                  {invoice.paymentTerms && (
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">Payment Terms</label>
                      <p className="mt-1 text-sm text-foreground">{invoice.paymentTerms}</p>
                    </div>
                  )}
                </div>
              </div>

              {invoice.notes && (
                <div className="bg-card rounded-lg shadow-sm border border-border p-4">
                  <h3 className="text-sm font-semibold text-foreground mb-2">Notes</h3>
                  <p className="text-sm text-muted-foreground">{invoice.notes}</p>
                </div>
              )}

              {/* Related Contact */}
              {invoice.contactId && (
                <div className="bg-card rounded-lg shadow-sm border border-border p-4">
                  <h3 className="text-sm font-semibold text-foreground mb-3">Bill To</h3>
                  <div className="space-y-3">
                    {/* Contact name and avatar */}
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 font-medium">
                        {(() => {
                          const contact = invoice.contactId as unknown as { attributes?: { firstName?: string; lastName?: string; email?: string } };
                          const initial = contact?.attributes?.firstName?.[0] || contact?.attributes?.email?.[0] || '?';
                          return initial.toUpperCase();
                        })()}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {(() => {
                            const contact = invoice.contactId as unknown as { attributes?: { firstName?: string; lastName?: string; email?: string } };
                            const name = `${contact?.attributes?.firstName || ''} ${contact?.attributes?.lastName || ''}`.trim();
                            return name || 'Unnamed Contact';
                          })()}
                        </p>
                        {(() => {
                          const contact = invoice.contactId as unknown as { attributes?: { company?: string } };
                          return contact?.attributes?.company ? (
                            <p className="text-sm text-muted-foreground">{contact.attributes.company}</p>
                          ) : null;
                        })()}
                      </div>
                    </div>

                    {/* Contact details */}
                    <div className="space-y-2 text-sm">
                      {(() => {
                        const contact = invoice.contactId as unknown as { attributes?: { email?: string } };
                        return contact?.attributes?.email ? (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <At className="h-4 w-4" />
                            <span>{contact.attributes.email}</span>
                          </div>
                        ) : null;
                      })()}
                    </div>

                    {/* View profile link */}
                    <Link
                      to={`/contacts/${typeof invoice.contactId === 'object' && invoice.contactId !== null && '_id' in invoice.contactId ? (invoice.contactId as unknown as { _id: string })._id : invoice.contactId}`}
                      className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 mt-2"
                    >
                      <User className="h-3.5 w-3.5" />
                      View full profile
                    </Link>
                  </div>
                </div>
              )}

              {/* Payment Link Info */}
              {['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status) && (
                <div className="bg-card rounded-lg shadow-sm border border-border p-4">
                  <h3 className="text-sm font-semibold text-foreground mb-2">Payment Link</h3>
                  <p className="text-xs text-muted-foreground mb-2">
                    Share this link with your client so they can view and pay this invoice.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getPaymentLink()}
                      className="flex-1 text-xs bg-muted border border-border rounded px-2 py-1.5 text-muted-foreground"
                    />
                    <Button size="sm" variant="outline" onClick={copyPaymentLink}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      <RecordPaymentModal
        invoice={showPaymentModal ? invoice : null}
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
      />
    </PageSectionPage>
  );
}
