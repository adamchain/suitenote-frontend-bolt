import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import {
  useInvoices,
  useFinancialSummary,
  useSendInvoice,
  useVoidInvoice,
  useStripeStatus,
  type InvoiceListParams,
} from '../../services/financial.api';
import { Dropdown } from '../../components/ui/Dropdown';
import { FilterBar } from '../../components/ui/FilterBar';
import { EmptyState } from '../../components/ui/EmptyState';
import { InvoiceStatusBadge, InvoiceSummaryCard, RecordPaymentModal, CreateInvoiceModal, InvoiceDrawer } from '../../components/invoices';
import { ModulePage } from '../../components/modules/_shared';
import { ContentListPanel } from '../../components/ui/ContentListPanel';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import { formatCurrency } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { Invoice, InvoiceStatus } from '@standard/shared';
import { CurrencyDollar, FileText, PaperPlaneTilt, Plus, XCircle, ListBullets, Clock, CheckCircle, Warning, CreditCard, ArrowRight } from '@phosphor-icons/react';

type TabType = 'all' | 'draft' | 'pending' | 'paid' | 'overdue';

const tabs: { id: TabType; label: string; icon: React.ReactNode; status?: InvoiceStatus | InvoiceStatus[] }[] = [
  { id: 'all', label: 'All', icon: <ListBullets className="h-4 w-4" /> },
  { id: 'draft', label: 'Draft', icon: <FileText className="h-4 w-4" />, status: 'draft' },
  { id: 'pending', label: 'Pending', icon: <Clock className="h-4 w-4" />, status: ['sent', 'viewed', 'partial'] as InvoiceStatus[] },
  { id: 'paid', label: 'Paid', icon: <CheckCircle className="h-4 w-4" />, status: 'paid' },
  { id: 'overdue', label: 'Overdue', icon: <Warning className="h-4 w-4" />, status: 'overdue' },
];

export default function InvoicesListPage() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [invoiceForPayment, setInvoiceForPayment] = useState<Invoice | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  // Phase Two: Drawer state for viewing invoices without navigation
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);

  const activeTabConfig = tabs.find(t => t.id === activeTab);
  const statusFilter = activeTabConfig?.status;

  const params: InvoiceListParams = {
    search: searchTerm || undefined,
    status: statusFilter || undefined,
  };

  const { data: invoicesData, isLoading } = useInvoices(params);
  const { data: summary, isLoading: isLoadingSummary } = useFinancialSummary();
  const { data: stripeStatus } = useStripeStatus();
  const sendMutation = useSendInvoice();
  const voidMutation = useVoidInvoice();

  // Check if Stripe is connected
  const isStripeConnected = stripeStatus?.connected ?? false;

  const handleSendInvoice = async (invoiceId: string) => {
    try {
      const result = await sendMutation.mutateAsync(invoiceId);
      if ((result as { emailSent?: boolean }).emailSent) {
        toast.success('Invoice sent and email delivered');
      } else {
        toast.success('Invoice marked as sent (no email on file for contact)');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to send invoice';
      toast.error(message);
      console.error('[InvoicesListPage] Send invoice error:', error);
    }
  };

  const handleVoidInvoice = async (invoiceId: string) => {
    try {
      await voidMutation.mutateAsync({ invoiceId, reason: 'Voided by user' });
      toast.success('Invoice voided');
    } catch (error) {
      toast.error('Failed to void invoice');
    }
  };

  const invoices = invoicesData?.invoices || [];

  const getActions = (invoice: Invoice) => {
    const actions = [];

    actions.push({
      label: 'View Details',
      icon: <FileText className="h-4 w-4" />,
      onClick: () => navigate(`/invoices/${invoice._id}`),
    });

    if (invoice.status === 'draft') {
      actions.push({
        label: 'Send Invoice',
        icon: <PaperPlaneTilt className="h-4 w-4" />,
        onClick: () => handleSendInvoice(invoice._id),
      });
    }

    if (['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status)) {
      actions.push({
        label: 'Record Payment',
        icon: <CurrencyDollar className="h-4 w-4" />,
        onClick: () => setInvoiceForPayment(invoice),
      });
    }

    if (!['paid', 'cancelled', 'refunded'].includes(invoice.status)) {
      actions.push({
        label: 'Void Invoice',
        icon: <XCircle className="h-4 w-4" />,
        onClick: () => handleVoidInvoice(invoice._id),
        variant: 'danger' as const,
      });
    }

    return actions;
  };

  return (
    <ModulePage
      title="Invoices"
      subtitle={invoices.length > 0 ? `${invoices.length} invoices` : undefined}
      tabs={
        <PageHeaderTabs>
          {tabs.map((tab) => (
            <PageHeaderTab key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
              {tab.icon}
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search invoices..."
          />
        </FilterBar>
      }
      actions={<PageHeaderAction onClick={() => setShowCreateModal(true)} icon={Plus}>Create Invoice</PageHeaderAction>}
    >
        {/* Stripe Setup Alert */}
        {!isStripeConnected && (
          <div className="mb-6 p-4 bg-amber-100 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/20 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-200 dark:bg-amber-500/20 rounded-lg">
                <CreditCard className="h-5 w-5 text-amber-700 dark:text-amber-500" />
              </div>
              <div>
                <p className="font-semibold text-amber-800 dark:text-amber-500">Online Payments Not Configured</p>
                <p className="text-sm text-amber-700 dark:text-amber-500/80">
                  Connect Stripe to let your customers pay invoices online with credit cards.
                </p>
              </div>
            </div>
            <Link
              to="/settings/payments"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-amber-800 dark:text-amber-500 bg-amber-200 dark:bg-amber-500/10 hover:bg-amber-300 dark:hover:bg-amber-500/20 rounded-lg transition-colors"
            >
              Set Up Payments
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {/* Summary Cards */}
        <InvoiceSummaryCard summary={summary} isLoading={isLoadingSummary} />

        {/* Invoice Table */}
        <ContentListPanel className="overflow-hidden">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Invoice #</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Amount Due</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Issue Date</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Due Date</th>
                <th className="h-11 px-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center">
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
                    </div>
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <EmptyState
                      icon="file"
                      title="No invoices found"
                      description="Create your first invoice to get started."
                      action={{ label: 'Create Invoice', onClick: () => setShowCreateModal(true) }}
                      className="py-12"
                    />
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => {
                  const issueDate = typeof invoice.issueDate === 'string' ? parseISO(invoice.issueDate) : invoice.issueDate;
                  const dueDate = typeof invoice.dueDate === 'string' ? parseISO(invoice.dueDate) : invoice.dueDate;
                  const isOverdue = invoice.status === 'overdue';

                  return (
                    <tr
                      key={invoice._id}
                      onClick={() => setSelectedInvoiceId(invoice._id)}
                      className="h-12 group hover:bg-accent cursor-pointer transition-colors"
                    >
                      <td className="px-4 text-sm font-semibold text-foreground">#{invoice.invoiceNumber}</td>
                      <td className="px-4 text-sm"><InvoiceStatusBadge status={invoice.status} /></td>
                      <td className="px-4 text-sm font-semibold text-foreground">{formatCurrency(invoice.total)}</td>
                      <td className="px-4 text-sm">
                        <span className={invoice.amountDue > 0 ? 'text-red-400 font-semibold' : 'text-green-400'}>
                          {formatCurrency(invoice.amountDue)}
                        </span>
                      </td>
                      <td className="px-4 text-sm text-muted-foreground">{format(issueDate, 'MMM d, yyyy')}</td>
                      <td className="px-4 text-sm">
                        <span className={isOverdue ? 'text-red-400 font-semibold' : 'text-muted-foreground'}>
                          {format(dueDate, 'MMM d, yyyy')}
                        </span>
                      </td>
                      <td className="px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Dropdown items={getActions(invoice)} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </ContentListPanel>

      <RecordPaymentModal
        invoice={invoiceForPayment}
        isOpen={!!invoiceForPayment}
        onClose={() => setInvoiceForPayment(null)}
      />

      {/* Create Invoice Modal */}
      <CreateInvoiceModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={(invoiceId: string) => navigate(`/invoices/${invoiceId}`)}
      />

      {/* Phase Two: Invoice Drawer - view/actions without navigation */}
      <InvoiceDrawer
        invoiceId={selectedInvoiceId}
        open={!!selectedInvoiceId}
        onClose={() => setSelectedInvoiceId(null)}
      />
    </ModulePage>
  );
}
