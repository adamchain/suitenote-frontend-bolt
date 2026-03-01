import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { useInvoice, useInvoicePayments, useSendInvoice, useVoidInvoice } from '../../services/financial.api';
import { RightDrawer, DrawerSection, DrawerField } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { InvoiceStatusBadge } from './InvoiceStatusBadge';
import { RecordPaymentModal } from './RecordPaymentModal';
import { formatCurrency } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import {
  CurrencyDollar,
  PaperPlaneTilt,
  XCircle,
  Copy,
  Eye,
} from '@phosphor-icons/react';

/**
 * Phase Two: InvoiceDrawer - Invoice preview/actions in drawer
 *
 * Opens invoice details in a right drawer without navigating away.
 * Supports quick actions like send, void, record payment.
 */

interface InvoiceDrawerProps {
  /** Invoice ID to display */
  invoiceId: string | null;
  /** Whether drawer is open */
  open: boolean;
  /** Callback to close drawer */
  onClose: () => void;
  /** Callback when invoice is updated */
  onUpdate?: () => void;
}

export function InvoiceDrawer({ invoiceId, open, onClose, onUpdate }: InvoiceDrawerProps) {
  const navigate = useNavigate();
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Queries
  const { data: invoice, isLoading } = useInvoice(invoiceId || '');
  const { data: payments = [] } = useInvoicePayments(invoiceId || '');

  // Mutations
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
    toast.success('Payment link copied');
  };

  const handleSend = async () => {
    if (!invoice) return;
    try {
      const result = await sendMutation.mutateAsync(invoice._id);
      if ((result as { emailSent?: boolean }).emailSent) {
        toast.success('Invoice sent');
      } else {
        toast.success('Invoice marked as sent');
      }
      onUpdate?.();
    } catch {
      toast.error('Failed to send invoice');
    }
  };

  const handleVoid = async () => {
    if (!invoice) return;
    try {
      await voidMutation.mutateAsync({ invoiceId: invoice._id, reason: 'Voided by user' });
      toast.success('Invoice voided');
      onUpdate?.();
    } catch {
      toast.error('Failed to void invoice');
    }
  };

  const handleOpenFullPage = () => {
    if (invoice) {
      navigate(`/invoices/${invoice._id}`);
      onClose();
    }
  };

  const issueDate = invoice?.issueDate
    ? typeof invoice.issueDate === 'string'
      ? parseISO(invoice.issueDate)
      : invoice.issueDate
    : null;

  const dueDate = invoice?.dueDate
    ? typeof invoice.dueDate === 'string'
      ? parseISO(invoice.dueDate)
      : invoice.dueDate
    : null;

  return (
    <>
      <RightDrawer
        open={open}
        onOpenChange={(isOpen) => !isOpen && onClose()}
        title={invoice ? `Invoice #${invoice.invoiceNumber}` : 'Invoice'}
        isLoading={isLoading}
        width="wide"
        actions={
          invoice && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleOpenFullPage}
                title="View full page"
              >
                <Eye className="h-4 w-4 mr-1" />
                Full View
              </Button>
            </>
          )
        }
      >
        {invoice && (
          <div className="divide-y divide-border">
            {/* Status & Amount */}
            <DrawerSection>
              <div className="flex items-center justify-between mb-4">
                <InvoiceStatusBadge status={invoice.status} />
                <div className="text-right">
                  <p className="text-2xl font-bold text-foreground">
                    {formatCurrency(invoice.total)}
                  </p>
                  {invoice.amountDue > 0 && invoice.amountDue !== invoice.total && (
                    <p className="text-sm text-muted-foreground">
                      Due: {formatCurrency(invoice.amountDue)}
                    </p>
                  )}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-2">
                {invoice.status === 'draft' && (
                  <Button
                    size="sm"
                    onClick={handleSend}
                    disabled={sendMutation.isPending}
                  >
                    <PaperPlaneTilt className="h-4 w-4 mr-1" />
                    Send Invoice
                  </Button>
                )}
                {['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status) && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => setShowPaymentModal(true)}
                    >
                      <CurrencyDollar className="h-4 w-4 mr-1" />
                      Record Payment
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={copyPaymentLink}
                    >
                      <Copy className="h-4 w-4 mr-1" />
                      Copy Link
                    </Button>
                  </>
                )}
                {!['paid', 'cancelled', 'refunded'].includes(invoice.status) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleVoid}
                    disabled={voidMutation.isPending}
                    className="text-destructive hover:text-destructive"
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Void
                  </Button>
                )}
              </div>
            </DrawerSection>

            {/* Invoice Details */}
            <DrawerSection title="Details">
              <div className="grid grid-cols-2 gap-4">
                <DrawerField label="Issue Date">
                  {issueDate ? format(issueDate, 'MMM d, yyyy') : '-'}
                </DrawerField>
                <DrawerField label="Due Date">
                  <span className={invoice.status === 'overdue' ? 'text-red-400' : ''}>
                    {dueDate ? format(dueDate, 'MMM d, yyyy') : '-'}
                  </span>
                </DrawerField>
              </div>
            </DrawerSection>

            {/* Line Items */}
            <DrawerSection title="Line Items">
              <div className="space-y-2">
                {invoice.lineItems?.map((item, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-start py-2 border-b border-border last:border-0"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{item.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.quantity} × {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {formatCurrency(item.quantity * item.unitPrice)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="mt-4 pt-4 border-t border-border space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-foreground">{formatCurrency(invoice.subtotal)}</span>
                </div>
                {invoice.taxTotal > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span className="text-foreground">{formatCurrency(invoice.taxTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-semibold">
                  <span className="text-foreground">Total</span>
                  <span className="text-foreground">{formatCurrency(invoice.total)}</span>
                </div>
              </div>
            </DrawerSection>

            {/* Payment History */}
            {payments.length > 0 && (
              <DrawerSection title="Payments" collapsible>
                <div className="space-y-2">
                  {payments.map((payment) => (
                    <div
                      key={payment._id}
                      className="flex justify-between items-center py-2 border-b border-border last:border-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {formatCurrency(payment.amount)}
                        </p>
                        <p className="text-xs text-muted-foreground capitalize">
                          {payment.method}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {payment.processedAt ? format(new Date(payment.processedAt), 'MMM d, yyyy') : '-'}
                      </p>
                    </div>
                  ))}
                </div>
              </DrawerSection>
            )}
          </div>
        )}
      </RightDrawer>

      {/* Record Payment Modal */}
      {invoice && (
        <RecordPaymentModal
          invoice={invoice}
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            onUpdate?.();
          }}
        />
      )}
    </>
  );
}

export default InvoiceDrawer;
