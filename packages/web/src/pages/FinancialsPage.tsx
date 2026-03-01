import { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useFinancialOverview,
  useRevenue,
  useQuickBooksStatus,
  useQuickBooksAuthUrl,
  useQuickBooksCallback,
  useQuickBooksDisconnect,
  useQBProfitLoss,
  useQBARAging,
  formatCurrency,
  formatCurrencyFull,
  formatPercentage,
  getMonthName,
} from '../services/financials.api';
import { toast } from '../stores/notificationStore';
import { ModulePage } from '../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab } from '../components/page-sections';
import { StatCard, StatCardGrid } from '../components/ui/StatCard';
import { cn } from '../lib/utils';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CaretRight,
  ChartLine,
  Clock,
  CurrencyDollar,
  FileText,
  Link as LinkIcon,
  Receipt,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';

type TabId = 'overview' | 'revenue' | 'receivables' | 'quickbooks';

export default function FinancialsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const tab = searchParams.get('tab');
    if (tab === 'quickbooks' || searchParams.get('code')) return 'quickbooks';
    return 'overview';
  });
  const [revenuePeriod, setRevenuePeriod] = useState<'month' | 'quarter' | 'year'>('month');
  const [isProcessingCallback, setIsProcessingCallback] = useState(false);
  const callbackProcessedRef = useRef(false);

  const { data: overview, isLoading: overviewLoading, refetch: refetchOverview } = useFinancialOverview();
  const { data: revenueData } = useRevenue(revenuePeriod, 12);
  const { data: qbStatus, refetch: refetchQBStatus } = useQuickBooksStatus();
  const getAuthUrl = useQuickBooksAuthUrl();
  const qbCallback = useQuickBooksCallback();
  const disconnect = useQuickBooksDisconnect();

  // Handle OAuth callback when returning from QuickBooks
  useEffect(() => {
    const code = searchParams.get('code');
    const realmId = searchParams.get('realmId');

    if (code && realmId && !callbackProcessedRef.current) {
      callbackProcessedRef.current = true;
      setIsProcessingCallback(true);

      const newParams = new URLSearchParams(searchParams);
      newParams.delete('code');
      newParams.delete('realmId');
      newParams.delete('state');
      setSearchParams(newParams, { replace: true });

      qbCallback.mutateAsync({ code, realmId })
        .then((result) => {
          toast.success(`Connected to QuickBooks${result.companyName ? `: ${result.companyName}` : ''}`);
          refetchQBStatus();
        })
        .catch((err) => {
          console.error('QuickBooks callback error:', err);
          toast.error('Failed to connect to QuickBooks. Please try again.');
        })
        .finally(() => {
          setIsProcessingCallback(false);
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tabs: { id: TabId; label: string; icon: typeof CurrencyDollar }[] = [
    { id: 'overview', label: 'Overview', icon: ChartLine },
    { id: 'revenue', label: 'Revenue', icon: TrendUp },
    { id: 'receivables', label: 'Receivables', icon: Receipt },
    { id: 'quickbooks', label: 'QuickBooks', icon: LinkIcon },
  ];

  const handleConnectQuickBooks = async () => {
    try {
      const result = await getAuthUrl.mutateAsync();
      window.location.href = result.authUrl;
    } catch {
      toast.error('Failed to get authorization URL');
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect from QuickBooks?')) return;
    try {
      await disconnect.mutateAsync();
      toast.success('Disconnected from QuickBooks');
    } catch {
      toast.error('Failed to disconnect');
    }
  };

  const chartData = useMemo(() => {
    if (!revenueData) return [];
    return revenueData.map((d) => ({
      label: revenuePeriod === 'year'
        ? d._id.year.toString()
        : revenuePeriod === 'quarter'
          ? `Q${d._id.quarter} ${d._id.year}`
          : `${getMonthName(d._id.month!)} ${d._id.year}`,
      value: d.total,
      count: d.count,
    }));
  }, [revenueData, revenuePeriod]);


  return (
    <ModulePage
      title="Financials"
      contentClassName="p-6"
      actions={
        <button
          onClick={() => refetchOverview()}
          className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
          title="Refresh"
        >
          <ArrowsClockwise className="h-4 w-4" />
        </button>
      }
      tabs={
        <PageHeaderTabs>
          {tabs.map((tab) => (
            <PageHeaderTab key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} icon={tab.icon}>
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
    >
        {activeTab === 'overview' && (
          <OverviewTab overview={overview} loading={overviewLoading} qbStatus={qbStatus} />
        )}

        {activeTab === 'revenue' && (
          <RevenueTab
            chartData={chartData}
            period={revenuePeriod}
            onPeriodChange={setRevenuePeriod}
          />
        )}

        {activeTab === 'receivables' && (
          <ReceivablesTab overview={overview} loading={overviewLoading} />
        )}

        {activeTab === 'quickbooks' && (
          <QuickBooksTab
            status={qbStatus}
            onConnect={handleConnectQuickBooks}
            onDisconnect={handleDisconnect}
            isConnecting={getAuthUrl.isPending}
            isProcessingCallback={isProcessingCallback || qbCallback.isPending}
          />
        )}
    </ModulePage>
  );
}

// ============================================================================
// OVERVIEW TAB
// ============================================================================

function OverviewTab({ overview, loading, qbStatus }: { overview?: any; loading: boolean; qbStatus?: any }) {
  const isQBConnected = qbStatus?.isConnected === true;
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = `${new Date().getFullYear()}-01-01`;

  const { data: profitLoss, isLoading: plLoading } = useQBProfitLoss(startDate, endDate, isQBConnected);
  const { data: arAging, isLoading: arLoading } = useQBARAging(isQBConnected);

  const isLoading = isQBConnected ? plLoading || arLoading : loading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-white" />
      </div>
    );
  }

  // If QuickBooks is connected, show QB data
  if (isQBConnected && profitLoss) {
    const totalAR = arAging?.totals?.total || 0;
    const overdueAR = (arAging?.totals?.days61to90 || 0) + (arAging?.totals?.over90 || 0);

    return (
      <div className="space-y-4">
        {/* QuickBooks badge */}
        <div className="flex items-center gap-2 text-xs text-green-600">
          <div className="w-2 h-2 rounded-full bg-green-500" />
          Data from QuickBooks: {qbStatus.companyName}
        </div>

        {/* Key Metrics from QuickBooks */}
        <StatCardGrid columns={4}>
          <StatCard
            label="Total Income (YTD)"
            value={formatCurrency(profitLoss.totalIncome || 0)}
            icon={<CurrencyDollar className="h-5 w-5" />}
            iconColor="green"
          />
          <StatCard
            label="Total Expenses (YTD)"
            value={formatCurrency(profitLoss.totalExpenses || 0)}
            icon={<Receipt className="h-5 w-5" />}
            iconColor="red"
          />
          <StatCard
            label="Net Income (YTD)"
            value={formatCurrency(profitLoss.netIncome || 0)}
            icon={<TrendUp className="h-5 w-5" />}
            iconColor={(profitLoss.netIncome || 0) >= 0 ? 'blue' : 'red'}
          />
          <StatCard
            label="Accounts Receivable"
            value={formatCurrency(totalAR)}
            subtitle={overdueAR > 0 ? `${formatCurrency(overdueAR)} overdue` : undefined}
            icon={<Clock className="h-5 w-5" />}
            iconColor="amber"
            className={overdueAR > 0 ? 'border-red-500/50' : ''}
          />
        </StatCardGrid>

        {/* P&L Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold text-foreground mb-4">Profit & Loss Summary</h3>
            <div className="space-y-4">
              <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                <p className="text-xs text-muted-foreground">Total Income</p>
                <p className="text-xl font-semibold text-green-500">{formatCurrency(profitLoss.totalIncome || 0)}</p>
              </div>
              <div className="p-4 bg-red-500/10 rounded-lg border border-red-500/20">
                <p className="text-xs text-muted-foreground">Total Expenses</p>
                <p className="text-xl font-semibold text-red-500">{formatCurrency(profitLoss.totalExpenses || 0)}</p>
              </div>
              <div className="p-4 bg-primary/10 rounded-lg border border-primary/20">
                <p className="text-xs text-muted-foreground">Net Income</p>
                <p className={`text-xl font-semibold ${(profitLoss.netIncome || 0) >= 0 ? 'text-primary' : 'text-red-500'}`}>
                  {formatCurrency(profitLoss.netIncome || 0)}
                </p>
              </div>
            </div>
          </div>

          {/* AR Aging Summary */}
          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold text-foreground mb-4">Receivables Aging</h3>
            {arAging?.totals ? (
              <div className="space-y-3">
                {[
                  { label: 'Current', value: arAging.totals.current || 0, color: 'bg-green-500' },
                  { label: '1-30 days', value: arAging.totals.days1to30 || 0, color: 'bg-blue-500' },
                  { label: '31-60 days', value: arAging.totals.days31to60 || 0, color: 'bg-amber-500' },
                  { label: '61-90 days', value: arAging.totals.days61to90 || 0, color: 'bg-orange-500' },
                  { label: '90+ days', value: arAging.totals.over90 || 0, color: 'bg-red-500' },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                      <span className="text-sm text-muted-foreground">{item.label}</span>
                    </div>
                    <span className="text-sm font-medium text-foreground">{formatCurrency(item.value)}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-border flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">Total</span>
                  <span className="text-sm font-semibold text-foreground">{formatCurrency(arAging.totals.total || 0)}</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No AR data available</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Internal data (no QuickBooks)
  const outstandingInvoiceCount = Object.values(overview?.invoicesByStatus || {}).reduce((a: number, b: any) => a + (b?.count || 0), 0) - (overview?.invoicesByStatus?.paid?.count || 0) - (overview?.invoicesByStatus?.draft?.count || 0);

  return (
    <div className="space-y-4">
      {/* Key Metrics */}
      <StatCardGrid columns={4}>
        <StatCard
          label="Revenue This Month"
          value={formatCurrency(overview?.revenue?.thisMonth || 0)}
          change={overview?.revenue?.momChange !== undefined ? {
            value: formatPercentage(overview.revenue.momChange),
            direction: overview.revenue.momChange >= 0 ? 'up' : 'down',
          } : undefined}
          icon={<CurrencyDollar className="h-5 w-5" />}
          iconColor="green"
        />
        <StatCard
          label="YTD Revenue"
          value={formatCurrency(overview?.revenue?.ytd || 0)}
          icon={<TrendUp className="h-5 w-5" />}
          iconColor="blue"
        />
        <StatCard
          label="Outstanding"
          value={formatCurrency(overview?.outstanding?.total || 0)}
          subtitle={`${outstandingInvoiceCount} invoices`}
          icon={<Clock className="h-5 w-5" />}
          iconColor="amber"
        />
        <StatCard
          label="Overdue"
          value={formatCurrency(overview?.overdue?.total || 0)}
          subtitle={`${overview?.overdue?.count || 0} invoices`}
          icon={<Warning className="h-5 w-5" />}
          iconColor="red"
          className={overview?.overdue?.count > 0 ? 'border-red-500/50' : ''}
        />
      </StatCardGrid>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly Revenue Chart */}
        <div className="bg-card rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Monthly Revenue</h3>
          <div className="h-48">
            <SimpleBarChart
              data={(overview?.monthlyRevenue || []).map((m: any) => ({
                label: getMonthName(m.month),
                value: m.total,
              }))}
            />
          </div>
        </div>

        {/* Invoice Status Breakdown */}
        <div className="bg-card rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Invoice Status</h3>
          <div className="space-y-3">
            {Object.entries(overview?.invoicesByStatus || {}).map(([status, data]: [string, any]) => (
              <div key={status} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${getStatusColor(status)}`} />
                  <span className="text-sm text-muted-foreground capitalize">{status}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-medium text-foreground">{formatCurrency(data.total)}</span>
                  <span className="text-xs text-muted-foreground ml-2">({data.count})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Customers */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">Top Customers</h3>
            <Link to="/contacts" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {(overview?.topCustomers || []).map((customer: any, index: number) => (
              <div key={customer._id || index} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">{customer.name}</p>
                  <p className="text-xs text-muted-foreground">{customer.count} invoices</p>
                </div>
                <span className="text-sm font-medium text-foreground">{formatCurrency(customer.total)}</span>
              </div>
            ))}
            {(!overview?.topCustomers || overview.topCustomers.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">No customer data yet</p>
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">Recent Payments</h3>
            <Link to="/invoices" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {(overview?.recentPayments || []).slice(0, 5).map((payment: any) => (
              <div key={payment.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">{payment.contact}</p>
                  <p className="text-xs text-muted-foreground">{payment.invoiceNumber}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-green-600">+{formatCurrencyFull(payment.amount)}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(payment.paidAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
            {(!overview?.recentPayments || overview.recentPayments.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">No recent payments</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// REVENUE TAB
// ============================================================================

function RevenueTab({
  chartData,
  period,
  onPeriodChange,
}: {
  chartData: { label: string; value: number; count: number }[];
  period: 'month' | 'quarter' | 'year';
  onPeriodChange: (p: 'month' | 'quarter' | 'year') => void;
}) {
  const total = chartData.reduce((sum, d) => sum + d.value, 0);
  const avg = chartData.length > 0 ? total / chartData.length : 0;

  return (
    <div className="space-y-4">
      {/* Period Selector */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">View by:</span>
          <div className="flex gap-1">
            {(['month', 'quarter', 'year'] as const).map((p) => (
              <button
                key={p}
                onClick={() => onPeriodChange(p)}
                className={cn(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  period === p
                    ? 'bg-primary/20 text-primary'
                    : 'bg-muted text-muted-foreground hover:bg-accent'
                )}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Average per {period}</p>
          <p className="text-lg font-semibold text-foreground">{formatCurrency(avg)}</p>
        </div>
      </div>

      {/* Main Chart */}
      <div className="bg-card rounded-xl border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground mb-4">Revenue Trend</h3>
        <div className="h-72">
          <SimpleBarChart data={chartData} />
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <table className="w-full">
          <thead className="bg-card border-b border-border">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground uppercase">Period</th>
              <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase">Revenue</th>
              <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase">Invoices</th>
              <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase">Avg Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {chartData.map((row, i) => (
              <tr key={i} className="hover:bg-accent">
                <td className="px-3 py-2 text-sm font-medium text-foreground">{row.label}</td>
                <td className="px-3 py-2 text-sm text-foreground text-right">{formatCurrency(row.value)}</td>
                <td className="px-3 py-2 text-sm text-muted-foreground text-right">{row.count}</td>
                <td className="px-3 py-2 text-sm text-muted-foreground text-right">
                  {row.count > 0 ? formatCurrency(row.value / row.count) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-card border-t border-border">
              <td className="px-3 py-2 text-sm font-semibold text-foreground">Total</td>
              <td className="px-3 py-2 text-sm font-semibold text-foreground text-right">{formatCurrency(total)}</td>
              <td className="px-3 py-2 text-sm text-muted-foreground text-right">
                {chartData.reduce((sum, d) => sum + d.count, 0)}
              </td>
              <td className="px-3 py-2 text-sm text-muted-foreground text-right">—</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// RECEIVABLES TAB
// ============================================================================

function ReceivablesTab({ overview, loading }: { overview?: any; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
      </div>
    );
  }

  const statuses = ['sent', 'viewed', 'partial', 'overdue'];

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <StatCardGrid columns={3}>
        <StatCard
          label="Total Outstanding"
          value={formatCurrency(overview?.outstanding?.total || 0)}
          icon={<FileText className="h-5 w-5" />}
          iconColor="blue"
        />
        <StatCard
          label="Overdue"
          value={formatCurrency(overview?.overdue?.total || 0)}
          subtitle={`${overview?.overdue?.count || 0} invoices past due`}
          icon={<Warning className="h-5 w-5" />}
          iconColor="red"
          className={overview?.overdue?.count > 0 ? 'border-red-500/50' : ''}
        />
        <StatCard
          label="Awaiting Payment"
          value={statuses.reduce((sum, s) => sum + (overview?.invoicesByStatus?.[s]?.count || 0), 0)}
          subtitle="invoices pending"
          icon={<Clock className="h-5 w-5" />}
          iconColor="amber"
        />
      </StatCardGrid>

      {/* Breakdown by Status */}
      <div className="bg-card rounded-xl border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground mb-4">Breakdown by Status</h3>
        <div className="space-y-4">
          {statuses.map((status) => {
            const data = overview?.invoicesByStatus?.[status];
            if (!data) return null;
            const pct = overview?.outstanding?.total > 0
              ? (data.total / overview.outstanding.total) * 100
              : 0;

            return (
              <div key={status}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${getStatusColor(status)}`} />
                    <span className="text-sm font-medium text-foreground capitalize">{status}</span>
                    <span className="text-xs text-muted-foreground">({data.count})</span>
                  </div>
                  <span className="text-sm font-medium text-foreground">{formatCurrency(data.total)}</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full ${getStatusBarColor(status)} transition-all`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/invoices?status=overdue"
          className="flex items-center justify-between p-4 bg-card rounded-xl border border-border hover:border-primary/50 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-red-500/10 rounded-lg flex items-center justify-center">
              <Warning className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Overdue Invoices</p>
              <p className="text-xs text-muted-foreground">Follow up on late payments</p>
            </div>
          </div>
          <CaretRight className="h-5 w-5 text-muted-foreground" />
        </Link>
        <Link
          to="/invoices/new"
          className="flex items-center justify-between p-4 bg-card rounded-xl border border-border hover:border-primary/50 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Create Invoice</p>
              <p className="text-xs text-muted-foreground">Bill a customer</p>
            </div>
          </div>
          <CaretRight className="h-5 w-5 text-muted-foreground" />
        </Link>
      </div>
    </div>
  );
}

// ============================================================================
// QUICKBOOKS TAB
// ============================================================================

function QuickBooksTab({
  status,
  onConnect,
  onDisconnect,
  isConnecting,
  isProcessingCallback,
}: {
  status?: any;
  onConnect: () => void;
  onDisconnect: () => void;
  isConnecting: boolean;
  isProcessingCallback: boolean;
}) {
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split('T')[0];

  const isConnected = status?.isConnected === true;
  const { data: profitLoss, isLoading: plLoading, error: plError } = useQBProfitLoss(startDate, endDate, isConnected);
  const { data: arAging, isLoading: arLoading, error: arError } = useQBARAging(isConnected);

  if (isProcessingCallback) {
    return (
      <div className="bg-card rounded-xl border border-border p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center">
          <ArrowsClockwise className="h-8 w-8 text-green-600 animate-spin" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Connecting to QuickBooks...</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Please wait while we complete the connection.
        </p>
      </div>
    );
  }

  if (!status?.isConfigured) {
    return (
      <div className="bg-card rounded-xl border border-border p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-muted rounded-full flex items-center justify-center">
          <LinkIcon className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">QuickBooks Integration</h2>
        <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
          QuickBooks integration is not configured. Contact your administrator to set up the integration.
        </p>
      </div>
    );
  }

  if (status.isConnected) {
    return (
      <div className="space-y-4">
        {/* Connection Status */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="h-7 w-7 text-green-500">
                  <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Connected to QuickBooks</p>
                <p className="text-sm text-muted-foreground">{status.companyName || 'Company'}</p>
                {status.lastSyncAt && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Last synced: {new Date(status.lastSyncAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onDisconnect}
              className="px-3 py-1.5 text-sm text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              Disconnect
            </button>
          </div>
        </div>

        {/* P&L Summary */}
        <div className="bg-card rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Profit & Loss Summary (Last 12 Months)</h3>
          {plLoading ? (
            <div className="flex items-center justify-center py-8">
              <ArrowsClockwise className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : plError ? (
            <div className="text-sm text-red-600 py-4">
              Failed to load P&L data: {(plError as Error).message}
            </div>
          ) : profitLoss ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                <p className="text-xs text-muted-foreground">Total Income</p>
                <p className="text-xl font-semibold text-green-500">{formatCurrency(profitLoss.totalIncome || 0)}</p>
              </div>
              <div className="p-4 bg-red-500/10 rounded-lg border border-red-500/20">
                <p className="text-xs text-muted-foreground">Total Expenses</p>
                <p className="text-xl font-semibold text-red-500">{formatCurrency(profitLoss.totalExpenses || 0)}</p>
              </div>
              <div className="p-4 bg-primary/10 rounded-lg border border-primary/20">
                <p className="text-xs text-muted-foreground">Net Income</p>
                <p className={`text-xl font-semibold ${(profitLoss.netIncome || 0) >= 0 ? 'text-primary' : 'text-red-500'}`}>
                  {formatCurrency(profitLoss.netIncome || 0)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No P&L data available</p>
          )}
        </div>

        {/* AR Aging */}
        <div className="bg-card rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Accounts Receivable Aging</h3>
          {arLoading ? (
            <div className="flex items-center justify-center py-8">
              <ArrowsClockwise className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : arError ? (
            <div className="text-sm text-red-600 py-4">
              Failed to load AR aging: {(arError as Error).message}
            </div>
          ) : arAging?.rows && arAging.rows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-card border-b border-border">
                  <tr>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">Customer</th>
                    <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">Current</th>
                    <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">1-30</th>
                    <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">31-60</th>
                    <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">61-90</th>
                    <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">90+</th>
                    <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {arAging.rows.slice(0, 10).map((row: any, i: number) => (
                    <tr key={i} className="hover:bg-accent text-foreground">
                      <td className="px-3 py-2 text-foreground">{row.customerName || 'Unknown'}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(row.current || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(row.days1to30 || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(row.days31to60 || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(row.days61to90 || 0)}</td>
                      <td className="text-right px-3 py-2 text-red-500">{formatCurrency(row.over90 || 0)}</td>
                      <td className="text-right px-3 py-2 font-semibold text-foreground">{formatCurrency(row.total || 0)}</td>
                    </tr>
                  ))}
                </tbody>
                {arAging.totals && (
                  <tfoot>
                    <tr className="bg-card border-t border-border font-semibold text-foreground">
                      <td className="px-3 py-2">Total</td>
                      <td className="text-right px-3 py-2">{formatCurrency(arAging.totals.current || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(arAging.totals.days1to30 || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(arAging.totals.days31to60 || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(arAging.totals.days61to90 || 0)}</td>
                      <td className="text-right px-3 py-2 text-red-500">{formatCurrency(arAging.totals.over90 || 0)}</td>
                      <td className="text-right px-3 py-2">{formatCurrency(arAging.totals.total || 0)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No AR aging data available</p>
          )}
        </div>

        {/* Available Reports Info */}
        <div className="bg-card rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold text-foreground mb-4">Other Available Reports</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { name: 'Balance Sheet', desc: 'Assets, liabilities, equity' },
              { name: 'Cash Flow', desc: 'Cash movement analysis' },
              { name: 'AP Aging', desc: 'Accounts payable by age' },
            ].map((report) => (
              <div
                key={report.name}
                className="flex items-center justify-between p-3 bg-card rounded-lg hover:bg-accent transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{report.name}</p>
                  <p className="text-xs text-muted-foreground">{report.desc}</p>
                </div>
                <ArrowSquareOut className="h-4 w-4 text-muted-foreground" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border p-8 text-center">
      <div className="w-16 h-16 mx-auto mb-4 bg-green-500/10 rounded-full flex items-center justify-center">
        <svg viewBox="0 0 24 24" className="h-8 w-8 text-green-500">
          <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
          <circle fill="currentColor" cx="12" cy="12" r="5"/>
        </svg>
      </div>
      <h2 className="text-lg font-semibold text-foreground">Connect QuickBooks</h2>
      <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
        Sync your accounting data from QuickBooks Online. View real-time financial reports,
        track cash flow, and get a complete picture of your business finances.
      </p>
      <button
        onClick={onConnect}
        disabled={isConnecting}
        className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 bg-green-600 text-foreground font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
      >
        {isConnecting ? (
          <>
            <ArrowsClockwise className="h-5 w-5 animate-spin" />
            Connecting...
          </>
        ) : (
          <>
            <LinkIcon className="h-5 w-5" />
            Connect QuickBooks
          </>
        )}
      </button>
    </div>
  );
}

// ============================================================================
// COMPONENTS
// ============================================================================

function SimpleBarChart({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  if (!data.length) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
        No data available
      </div>
    );
  }

  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="flex items-end justify-between gap-1 h-full">
      {data.map((d, i) => {
        const heightPct = (d.value / maxValue) * 100;
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <div className="relative w-full flex-1 flex items-end">
              <div
                className="w-full bg-primary rounded-t transition-all hover:bg-primary/80"
                style={{ height: `${Math.max(heightPct, 2)}%` }}
                title={`${d.label}: ${formatCurrency(d.value)}`}
              />
            </div>
            <span className="text-[10px] text-muted-foreground truncate w-full text-center">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    draft: 'bg-gray-400',
    sent: 'bg-primary-500',
    viewed: 'bg-purple-500',
    partial: 'bg-amber-500',
    paid: 'bg-green-500',
    overdue: 'bg-red-500',
    cancelled: 'bg-gray-400',
  };
  return colors[status] || 'bg-gray-400';
}

function getStatusBarColor(status: string): string {
  const colors: Record<string, string> = {
    sent: 'bg-primary-500',
    viewed: 'bg-purple-500',
    partial: 'bg-amber-500',
    overdue: 'bg-red-500',
  };
  return colors[status] || 'bg-gray-400';
}
