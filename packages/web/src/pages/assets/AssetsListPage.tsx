import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as ReChartPie,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { SearchInput } from '../../components/ui/SearchInput';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab } from '../../components/page-sections';
import { Modal } from '../../components/ui/Modal';
import { Input, TextArea, Select } from '../../components/ui/Form';
import { Badge } from '../../components/ui/Badge';
import { toast } from '../../stores/notificationStore';
import {
  useAssets,
  useAssetTypes,
  useAssetStats,
  useCreateAsset,
  useCreateAssetType,
  useChildAssets,
  type CreateAssetInput,
  type AssetListParams,
} from '../../services/assets.api';
import {
  useDeals,
  useContracts,
  useContractMaturities,
  useLeasePayments,
  useAgingReport,
  usePortfolioSummary,
  useCashFlowProjection,
  useConcentrationAnalysis,
  useAlerts,
  useFundingSources,
  usePartners,
  useInteractions,
  useCreateDeal,
  useCreatePartner,
  useCreateInteraction,
  useMoveDealToStage,
  useAcknowledgeAlert,
  useResolveAlert,
  type Deal,
  type DealStage,
  type ContractStatus,
  type PartnerType,
  type CreateDealInput,
  type CreatePartnerInput,
  type CreateInteractionInput,
} from '../../services/asset-crm.api';
import { useContacts } from '../../services/contacts.api';
import type { AssetStatus, Asset, AmortizationSchedule } from '@standard/shared';
import { ArrowUpRight, ArrowsClockwise, Money, ChartBar, BellRinging, Briefcase, Buildings, Calendar, CheckCircle, Clock, CreditCard, CurrencyDollar, Envelope, Eye, FileText, Handshake, Bank, Lightning, Package, Phone, ChartPie, Plus, Receipt, ShieldCheck, Target, TrendUp, Users, Warning, WarningCircle, Wrench, CaretRight, CaretDown, TreeStructure, Calculator } from '@phosphor-icons/react';
import {
  useAmortizationSchedules,
  useDeleteSchedule,
  formatCurrency as formatCurrencyCents,
} from '../../services/amortization.api';
import { AmortizationModal } from '../../components/amortization';

// ============================================================
// CONSTANTS
// ============================================================

type AssetCRMTab =
  | 'assets'
  | 'dashboard'
  | 'pipeline'
  | 'relationships'
  | 'contracts'
  | 'financial'
  | 'amortization'
  | 'analytics'
  | 'automation'
  | 'funding';

const TABS: { id: AssetCRMTab; label: string; icon: React.ReactNode }[] = [
  { id: 'assets', label: 'Assets', icon: <Package className="h-4 w-4" /> },
  { id: 'dashboard', label: 'Dashboard', icon: <ChartBar className="h-4 w-4" /> },
  { id: 'pipeline', label: 'Pipeline', icon: <Target className="h-4 w-4" /> },
  { id: 'relationships', label: 'Relationships', icon: <Users className="h-4 w-4" /> },
  { id: 'contracts', label: 'Contracts', icon: <FileText className="h-4 w-4" /> },
  { id: 'financial', label: 'Financial', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'amortization', label: 'Amortization', icon: <Calculator className="h-4 w-4" /> },
  { id: 'analytics', label: 'Analytics', icon: <ChartPie className="h-4 w-4" /> },
  { id: 'automation', label: 'Automation', icon: <Lightning className="h-4 w-4" /> },
  { id: 'funding', label: 'Funding', icon: <Bank className="h-4 w-4" /> },
];

const STATUS_COLORS: Record<AssetStatus, string> = {
  available: '#10B981',
  in_use: '#3B82F6',
  maintenance: '#F59E0B',
  reserved: '#8B5CF6',
  retired: '#6B7280',
};

const STATUS_LABELS: Record<AssetStatus, string> = {
  available: 'Available',
  in_use: 'In Use',
  maintenance: 'Maintenance',
  reserved: 'Reserved',
  retired: 'Retired',
};

const DEAL_STAGE_CONFIG: Record<DealStage, { label: string; color: string }> = {
  lead: { label: 'Lead', color: '#6B7280' },
  qualified: { label: 'Qualified', color: '#3B82F6' },
  proposal: { label: 'Proposal', color: '#8B5CF6' },
  credit_review: { label: 'Credit Review', color: '#F59E0B' },
  underwriting: { label: 'Underwriting', color: '#F97316' },
  documentation: { label: 'Documentation', color: '#06B6D4' },
  funding: { label: 'Funding', color: '#14B8A6' },
  closed_won: { label: 'Closed Won', color: '#10B981' },
  closed_lost: { label: 'Closed Lost', color: '#EF4444' },
};

const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899', '#F97316'];

// ============================================================
// HELPER FUNCTIONS
// ============================================================

const formatCurrency = (value: number, cents = true) => {
  const amount = cents ? value / 100 : value;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatPercent = (value: number) => {
  return `${(value * 100).toFixed(1)}%`;
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function AssetsListPage() {
  const [activeTab, setActiveTab] = useState<AssetCRMTab>('assets');

  return (
    <ModulePage
      title="Assets"
      tabs={
        <PageHeaderTabs>
          {TABS.map((tab) => (
            <PageHeaderTab key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
              {tab.icon}
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
    >
      {/* Tab Content */}
      {activeTab === 'assets' && <AssetsTab />}
      {activeTab === 'dashboard' && <DashboardTab />}
      {activeTab === 'pipeline' && <PipelineTab />}
      {activeTab === 'relationships' && <RelationshipsTab />}
      {activeTab === 'contracts' && <ContractsTab />}
      {activeTab === 'financial' && <FinancialTab />}
      {activeTab === 'amortization' && <AmortizationTab />}
      {activeTab === 'analytics' && <AnalyticsTab />}
      {activeTab === 'automation' && <AutomationTab />}
      {activeTab === 'funding' && <FundingTab />}
    </ModulePage>
  );
}

// ============================================================
// DASHBOARD TAB
// ============================================================

function DashboardTab() {
  const { data: portfolioSummary } = usePortfolioSummary();
  const { data: dealsData } = useDeals({ includeClosed: false });
  const { data: alertsData } = useAlerts({ status: 'pending' });
  const { data: maturities } = useContractMaturities();
  const { data: cashFlowData } = useCashFlowProjection({ groupBy: 'month' });

  const deals = dealsData?.deals || [];
  const alerts = alertsData?.alerts || [];
  const upcomingMaturities = maturities?.slice(0, 5) || [];

  // Calculate pipeline value by stage
  const pipelineByStage = useMemo(() => {
    const stages: DealStage[] = ['lead', 'qualified', 'proposal', 'credit_review', 'underwriting', 'documentation', 'funding'];
    return stages.map((stage) => {
      const stageDeals = deals.filter((d) => d.stage === stage);
      return {
        stage: DEAL_STAGE_CONFIG[stage].label,
        value: stageDeals.reduce((sum, d) => sum + d.requestedAmount, 0),
        count: stageDeals.length,
        color: DEAL_STAGE_CONFIG[stage].color,
      };
    });
  }, [deals]);

  const totalPipelineValue = pipelineByStage.reduce((sum, s) => sum + s.value, 0);

  return (
    <div className="space-y-6">
      {/* KPI Cards - compact, match CRM */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Assets Under Management</p>
              <p className="text-xl font-normal text-foreground mt-0.5">
                {formatCurrency(portfolioSummary?.totalAssetsUnderManagement || 0, false)}
              </p>
            </div>
            <div className="p-2 rounded-lg bg-primary-100">
              <Package className="h-5 w-5 text-primary-500" />
            </div>
          </div>
          <div className="mt-2 flex items-center text-sm text-muted-foreground">
            <ArrowUpRight className="h-4 w-4 text-green-500 mr-1" />
            <span className="text-green-600 font-semibold">+12.5%</span>
            <span className="ml-1">vs last month</span>
          </div>
        </div>

        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Active Pipeline</p>
              <p className="text-xl font-normal text-foreground mt-0.5">{formatCurrency(totalPipelineValue, false)}</p>
            </div>
            <div className="p-2 rounded-lg bg-green-100">
              <Target className="h-5 w-5 text-green-600" />
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">{deals.length} active deals</div>
        </div>

        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Active Contracts</p>
              <p className="text-xl font-normal text-foreground mt-0.5">{portfolioSummary?.activeContracts || 0}</p>
            </div>
            <div className="p-2 rounded-lg bg-purple-100">
              <FileText className="h-5 w-5 text-purple-600" />
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            {formatPercent(portfolioSummary?.renewalRate || 0)} renewal rate
          </div>
        </div>

        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Portfolio Yield</p>
              <p className="text-xl font-normal text-foreground mt-0.5">
                {formatPercent(portfolioSummary?.portfolioYield || 0)}
              </p>
            </div>
            <div className="p-2 rounded-lg bg-amber-100">
              <TrendUp className="h-5 w-5 text-amber-600" />
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            {formatPercent(portfolioSummary?.delinquencyRate || 0)} delinquency
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline by Stage */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Pipeline by Stage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineByStage} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" tickFormatter={(v) => `$${v / 1000}k`} />
                  <YAxis type="category" dataKey="stage" width={100} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value || 0), false), 'Value']}
                    contentStyle={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '8px' }}
                  />
                  <Bar dataKey="value" fill="#3B82F6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Alerts Summary */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Active Alerts</CardTitle>
            <Badge variant={alerts.length > 0 ? 'danger' : 'success'}>{alerts.length}</Badge>
          </CardHeader>
          <CardContent>
            {alerts.length > 0 ? (
              <div className="space-y-3">
                {alerts.slice(0, 4).map((alert) => (
                  <div
                    key={alert._id}
                    className="flex items-start gap-3 p-2 rounded-lg bg-card hover:bg-accent transition-colors"
                  >
                    <div
                      className={`p-1.5 rounded-full ${
                        alert.priority === 'critical'
                          ? 'bg-red-100'
                          : alert.priority === 'high'
                          ? 'bg-orange-100'
                          : 'bg-yellow-100'
                      }`}
                    >
                      <WarningCircle
                        className={`h-4 w-4 ${
                          alert.priority === 'critical'
                            ? 'text-red-600'
                            : alert.priority === 'high'
                            ? 'text-orange-600'
                            : 'text-yellow-600'
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{alert.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{alert.message}</p>
                    </div>
                  </div>
                ))}
                {alerts.length > 4 && (
                  <p className="text-sm text-center text-muted-foreground">+{alerts.length - 4} more alerts</p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <CheckCircle className="h-8 w-8 mb-2" />
                <p className="text-sm">No pending alerts</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Maturities */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming Maturities</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingMaturities.length > 0 ? (
              <div className="space-y-3">
                {upcomingMaturities.map((maturity) => (
                  <div
                    key={maturity.contractId}
                    className="flex items-center justify-between p-3 rounded-lg border border-border"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{maturity.contactName}</p>
                      <p className="text-sm text-muted-foreground">{maturity.contractNumber}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-foreground">
                        {formatCurrency(maturity.outstandingBalance, false)}
                      </p>
                      <p
                        className={`text-xs ${
                          maturity.daysUntilExpiry <= 30 ? 'text-red-600' : 'text-muted-foreground'
                        }`}
                      >
                        {maturity.daysUntilExpiry} days
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <Calendar className="h-8 w-8 mb-2" />
                <p className="text-sm">No upcoming maturities</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cash Flow Projection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cash Flow Projection</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cashFlowData || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `$${v / 1000}k`} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value || 0), false), '']}
                    contentStyle={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '8px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expectedInflows"
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.2}
                    name="Expected Inflows"
                  />
                  <Area
                    type="monotone"
                    dataKey="netCashFlow"
                    stroke="#3B82F6"
                    fill="#3B82F6"
                    fillOpacity={0.2}
                    name="Net Cash Flow"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ============================================================
// PIPELINE TAB
// ============================================================

function PipelineTab() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const { data: dealsData, isLoading } = useDeals({ includeClosed: false });
  const { data: contactsData } = useContacts({});
  const createDealMutation = useCreateDeal();
  const moveStageMutation = useMoveDealToStage();

  const deals = dealsData?.deals || [];
  const contacts = contactsData?.contacts || [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateDealInput>();

  const stages: DealStage[] = ['lead', 'qualified', 'proposal', 'credit_review', 'underwriting', 'documentation', 'funding'];

  const dealsByStage = useMemo(() => {
    const grouped: Record<DealStage, Deal[]> = {} as Record<DealStage, Deal[]>;
    stages.forEach((stage) => {
      grouped[stage] = deals.filter((d) => d.stage === stage);
    });
    return grouped;
  }, [deals]);

  const onSubmit = async (data: CreateDealInput) => {
    try {
      await createDealMutation.mutateAsync(data);
      toast.success('Deal created successfully');
      setIsCreateModalOpen(false);
      reset();
    } catch {
      toast.error('Failed to create deal');
    }
  };

  const handleMoveStage = async (dealId: string, newStage: DealStage) => {
    try {
      await moveStageMutation.mutateAsync({ id: dealId, stage: newStage });
      toast.success('Deal stage updated');
    } catch {
      toast.error('Failed to update stage');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Deal Pipeline</h2>
          <p className="text-sm text-muted-foreground">Track and manage deals through approval workflow</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
          New Deal
        </Button>
      </div>

      {/* Kanban Board */}
      {isLoading ? (
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => {
            const stageDeals = dealsByStage[stage];
            const stageValue = stageDeals.reduce((sum, d) => sum + d.requestedAmount, 0);
            const config = DEAL_STAGE_CONFIG[stage];

            return (
              <div key={stage} className="flex-shrink-0 w-72">
                <div className="bg-muted rounded-lg p-3">
                  {/* Stage Header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: config.color }}
                      />
                      <span className="font-semibold text-foreground">{config.label}</span>
                      <span className="text-xs text-muted-foreground bg-card px-1.5 py-0.5 rounded">
                        {stageDeals.length}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">{formatCurrency(stageValue, false)}</span>
                  </div>

                  {/* Deal Cards */}
                  <div className="space-y-2">
                    {stageDeals.map((deal) => (
                      <div
                        key={deal._id}
                        className="bg-card rounded-lg p-3 shadow-sm border border-border hover:shadow-md transition-shadow cursor-pointer"
                        onClick={() => setSelectedDeal(deal)}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="font-semibold text-foreground text-sm">{deal.name}</p>
                            <p className="text-xs text-muted-foreground">{deal.dealNumber}</p>
                          </div>
                          <Badge
                            variant={
                              deal.dealType === 'lease'
                                ? 'secondary'
                                : deal.dealType === 'loan'
                                ? 'success'
                                : 'warning'
                            }
                          >
                            {deal.dealType}
                          </Badge>
                        </div>
                        <p className="text-lg font-semibold text-foreground mb-2">
                          {formatCurrency(deal.requestedAmount, false)}
                        </p>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{deal.contact?.attributes?.company || 'No company'}</span>
                          {deal.probability && <span>{deal.probability}%</span>}
                        </div>
                        {deal.expectedCloseDate && (
                          <div className="mt-2 pt-2 border-t border-border flex items-center gap-1 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            <span>Close: {formatDate(deal.expectedCloseDate)}</span>
                          </div>
                        )}
                      </div>
                    ))}

                    {stageDeals.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground text-sm">No deals</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Deal Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Deal"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Deal Name"
            required
            {...register('name', { required: 'Name is required' })}
            placeholder="e.g., ABC Corp Equipment Lease"
            error={errors.name?.message}
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Deal Type"
              required
              {...register('dealType', { required: 'Type is required' })}
              options={[
                { value: 'lease', label: 'Lease' },
                { value: 'loan', label: 'Loan' },
                { value: 'purchase', label: 'Purchase' },
                { value: 'refinance', label: 'Refinance' },
                { value: 'subscription', label: 'Subscription' },
                { value: 'service', label: 'Service' },
              ]}
              error={errors.dealType?.message}
            />

            <Select
              label="Contact"
              {...register('contactId')}
              options={[
                { value: '', label: 'Select contact...' },
                ...contacts.map((c) => ({
                  value: c._id,
                  label: `${c.attributes.firstName} ${c.attributes.lastName}`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Requested Amount"
              type="number"
              required
              {...register('requestedAmount', { required: 'Amount is required', valueAsNumber: true })}
              placeholder="0"
              error={errors.requestedAmount?.message}
            />

            <Input
              label="Term (months)"
              type="number"
              {...register('term', { valueAsNumber: true })}
              placeholder="36"
            />
          </div>

          <Input
            label="Equipment Type"
            {...register('equipmentType')}
            placeholder="e.g., HardHat Equipment"
          />

          <TextArea
            label="Equipment Description"
            {...register('equipmentDescription')}
            placeholder="Describe the equipment..."
            rows={2}
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Source"
              {...register('source')}
              options={[
                { value: '', label: 'Select source...' },
                { value: 'direct', label: 'Direct' },
                { value: 'broker', label: 'Broker' },
                { value: 'vendor', label: 'Vendor' },
                { value: 'referral', label: 'Referral' },
                { value: 'website', label: 'Website' },
              ]}
            />

            <Input
              label="Expected Close Date"
              type="date"
              {...register('expectedCloseDate')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createDealMutation.isPending}>
              Create Deal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Deal Detail Modal */}
      <Modal
        isOpen={!!selectedDeal}
        onClose={() => setSelectedDeal(null)}
        title={selectedDeal?.name || 'Deal Details'}
        size="lg"
      >
        {selectedDeal && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-muted-foreground">Deal Number</label>
                <p className="font-semibold">{selectedDeal.dealNumber}</p>
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Type</label>
                <p className="font-semibold capitalize">{selectedDeal.dealType}</p>
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Requested Amount</label>
                <p className="font-semibold">{formatCurrency(selectedDeal.requestedAmount, false)}</p>
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Term</label>
                <p className="font-semibold">{selectedDeal.term ? `${selectedDeal.term} months` : '-'}</p>
              </div>
            </div>

            {selectedDeal.creditScore && (
              <div className="p-3 bg-card rounded-lg">
                <h4 className="text-sm font-semibold text-foreground mb-2">Credit Assessment</h4>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Score:</span>
                    <span className="ml-2 font-semibold">{selectedDeal.creditScore}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Rating:</span>
                    <span className="ml-2 font-semibold">{selectedDeal.creditRating || '-'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Risk:</span>
                    <span className="ml-2 font-semibold capitalize">{selectedDeal.riskRating || '-'}</span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="text-sm text-muted-foreground block mb-2">Move to Stage</label>
              <div className="flex flex-wrap gap-2">
                {stages.map((stage) => (
                  <Button
                    key={stage}
                    variant={selectedDeal.stage === stage ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => {
                      if (selectedDeal.stage !== stage) {
                        handleMoveStage(selectedDeal._id, stage);
                      }
                    }}
                    disabled={selectedDeal.stage === stage}
                  >
                    {DEAL_STAGE_CONFIG[stage].label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setSelectedDeal(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ============================================================
// RELATIONSHIPS TAB
// ============================================================

function RelationshipsTab() {
  const [isCreatePartnerOpen, setIsCreatePartnerOpen] = useState(false);
  const [isLogInteractionOpen, setIsLogInteractionOpen] = useState(false);
  const [partnerTypeFilter, setPartnerTypeFilter] = useState<PartnerType | ''>('');
  const [searchTerm, setSearchTerm] = useState('');

  const { data: partnersData, isLoading: loadingPartners } = usePartners({
    type: partnerTypeFilter || undefined,
    search: searchTerm || undefined,
  });
  const { data: interactionsData } = useInteractions({});
  const { data: contactsData } = useContacts({});

  const createPartnerMutation = useCreatePartner();
  const createInteractionMutation = useCreateInteraction();

  const partners = partnersData?.partners || [];
  const interactions = interactionsData?.interactions || [];
  const contacts = contactsData?.contacts || [];

  const {
    register: registerPartner,
    handleSubmit: handlePartnerSubmit,
    reset: resetPartner,
    formState: { errors: partnerErrors },
  } = useForm<CreatePartnerInput>();

  const {
    register: registerInteraction,
    handleSubmit: handleInteractionSubmit,
    reset: resetInteraction,
    formState: { errors: interactionErrors },
  } = useForm<CreateInteractionInput>();

  const onSubmitPartner = async (data: CreatePartnerInput) => {
    try {
      await createPartnerMutation.mutateAsync(data);
      toast.success('Partner created successfully');
      setIsCreatePartnerOpen(false);
      resetPartner();
    } catch {
      toast.error('Failed to create partner');
    }
  };

  const onSubmitInteraction = async (data: CreateInteractionInput) => {
    try {
      await createInteractionMutation.mutateAsync(data);
      toast.success('Interaction logged');
      setIsLogInteractionOpen(false);
      resetInteraction();
    } catch {
      toast.error('Failed to log interaction');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Relationship Management</h2>
          <p className="text-sm text-muted-foreground">Manage partners, referral sources, and interactions</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsLogInteractionOpen(true)} leftIcon={<Phone className="h-4 w-4" />}>
            Log Interaction
          </Button>
          <Button onClick={() => setIsCreatePartnerOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
            Add Partner
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Partners List */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Partners & Referral Sources</CardTitle>
                <div className="flex gap-2">
                  <SearchInput
                    placeholder="Search partners..."
                    value={searchTerm}
                    onChange={setSearchTerm}
                    className="w-48"
                  />
                  <Select
                    value={partnerTypeFilter}
                    onChange={(e) => setPartnerTypeFilter(e.target.value as PartnerType | '')}
                    options={[
                      { value: '', label: 'All Types' },
                      { value: 'broker', label: 'Broker' },
                      { value: 'vendor', label: 'Vendor' },
                      { value: 'referral_source', label: 'Referral Source' },
                      { value: 'co_lender', label: 'Co-Lender' },
                    ]}
                    className="w-36"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loadingPartners ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                </div>
              ) : partners.length > 0 ? (
                <div className="space-y-3">
                  {partners.map((partner) => (
                    <div
                      key={partner._id}
                      className="flex items-center justify-between p-4 rounded-lg border border-border hover:border-border transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-muted rounded-lg">
                          {partner.type === 'broker' ? (
                            <Briefcase className="h-5 w-5 text-muted-foreground" />
                          ) : partner.type === 'vendor' ? (
                            <Buildings className="h-5 w-5 text-muted-foreground" />
                          ) : (
                            <Handshake className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{partner.name}</p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="secondary">{partner.type.replace('_', ' ')}</Badge>
                            {partner.company && <span>{partner.company}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-foreground">
                          {partner.totalDeals} deals
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(partner.totalVolume, false)} volume
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <p className="text-muted-foreground">No partners found</p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => setIsCreatePartnerOpen(true)}
                  >
                    Add Your First Partner
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Interactions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Interactions</CardTitle>
          </CardHeader>
          <CardContent>
            {interactions.length > 0 ? (
              <div className="space-y-4">
                {interactions.slice(0, 10).map((interaction) => (
                  <div key={interaction._id} className="flex gap-3">
                    <div
                      className={`p-1.5 rounded-full h-fit ${
                        interaction.type === 'call'
                          ? 'bg-green-100'
                          : interaction.type === 'email'
                          ? 'bg-primary-100'
                          : interaction.type === 'meeting'
                          ? 'bg-purple-100'
                          : 'bg-muted'
                      }`}
                    >
                      {interaction.type === 'call' ? (
                        <Phone className="h-3 w-3 text-green-600" />
                      ) : interaction.type === 'email' ? (
                        <Envelope className="h-3 w-3 text-primary-500" />
                      ) : interaction.type === 'meeting' ? (
                        <Calendar className="h-3 w-3 text-purple-600" />
                      ) : (
                        <FileText className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{interaction.subject}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(interaction.date)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Phone className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                <p className="text-sm">No interactions logged</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Partner Modal */}
      <Modal
        isOpen={isCreatePartnerOpen}
        onClose={() => setIsCreatePartnerOpen(false)}
        title="Add Partner"
      >
        <form onSubmit={handlePartnerSubmit(onSubmitPartner)} className="space-y-4">
          <Input
            label="Partner Name"
            required
            {...registerPartner('name', { required: 'Name is required' })}
            placeholder="Enter partner name"
            error={partnerErrors.name?.message}
          />

          <Select
            label="Partner Type"
            required
            {...registerPartner('type', { required: 'Type is required' })}
            options={[
              { value: 'broker', label: 'Broker' },
              { value: 'vendor', label: 'Vendor' },
              { value: 'referral_source', label: 'Referral Source' },
              { value: 'co_lender', label: 'Co-Lender' },
              { value: 'service_provider', label: 'Service Provider' },
            ]}
            error={partnerErrors.type?.message}
          />

          <Input
            label="Company"
            {...registerPartner('company')}
            placeholder="Company name"
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Contact Name"
              {...registerPartner('primaryContactName')}
              placeholder="Primary contact"
            />
            <Input
              label="Contact Email"
              type="email"
              {...registerPartner('primaryContactEmail')}
              placeholder="email@example.com"
            />
          </div>

          <Input
            label="Commission Rate (%)"
            type="number"
            step="0.01"
            {...registerPartner('commissionRate', { valueAsNumber: true })}
            placeholder="e.g., 2.5"
          />

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsCreatePartnerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createPartnerMutation.isPending}>
              Add Partner
            </Button>
          </div>
        </form>
      </Modal>

      {/* Log Interaction Modal */}
      <Modal
        isOpen={isLogInteractionOpen}
        onClose={() => setIsLogInteractionOpen(false)}
        title="Log Interaction"
      >
        <form onSubmit={handleInteractionSubmit(onSubmitInteraction)} className="space-y-4">
          <Select
            label="Type"
            required
            {...registerInteraction('type', { required: 'Type is required' })}
            options={[
              { value: 'call', label: 'Phone Call' },
              { value: 'email', label: 'Email' },
              { value: 'meeting', label: 'Meeting' },
              { value: 'site_visit', label: 'Site Visit' },
              { value: 'note', label: 'Note' },
            ]}
            error={interactionErrors.type?.message}
          />

          <Input
            label="Subject"
            required
            {...registerInteraction('subject', { required: 'Subject is required' })}
            placeholder="Brief description"
            error={interactionErrors.subject?.message}
          />

          <Select
            label="Related Contact"
            {...registerInteraction('contactId')}
            options={[
              { value: '', label: 'Select contact...' },
              ...contacts.map((c) => ({
                value: c._id,
                label: `${c.attributes.firstName} ${c.attributes.lastName}`,
              })),
            ]}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Date"
              type="date"
              required
              {...registerInteraction('date', { required: 'Date is required' })}
              error={interactionErrors.date?.message}
            />
            <Input
              label="Duration (minutes)"
              type="number"
              {...registerInteraction('duration', { valueAsNumber: true })}
              placeholder="30"
            />
          </div>

          <TextArea
            label="Description"
            {...registerInteraction('description')}
            placeholder="Details of the interaction..."
            rows={3}
          />

          <TextArea
            label="Next Steps"
            {...registerInteraction('nextSteps')}
            placeholder="Follow-up actions..."
            rows={2}
          />

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsLogInteractionOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createInteractionMutation.isPending}>
              Log Interaction
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// ASSETS TAB (Original Assets View)
// ============================================================

// Asset Row Component with expandable children
function AssetRow({
  asset,
  depth = 0,
  onAddSubAsset,
  assetTypes,
}: {
  asset: Asset;
  depth?: number;
  onAddSubAsset: (parentId: string) => void;
  assetTypes: Array<{ _id: string; singularLabel: string }>;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  // Always fetch children to know if they exist, query is cheap
  const { data: children = [], isLoading: loadingChildren } = useChildAssets(asset._id);

  const hasChildren = children.length > 0;
  const assetType = assetTypes.find(t => t._id === (asset.assetTypeId as any)?._id || asset.assetTypeId);

  return (
    <>
      <div
        className={`flex items-start gap-3 p-4 rounded-lg border border-border hover:border-primary-200 transition-colors ${depth > 0 ? 'ml-8 border-l-2 border-l-primary-200' : ''}`}
        style={{ marginLeft: depth > 0 ? `${depth * 24}px` : 0 }}
      >
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`p-1 hover:bg-muted rounded mt-1 transition-colors ${!hasChildren && !loadingChildren ? 'opacity-30' : ''}`}
          disabled={!hasChildren && !loadingChildren}
        >
          {loadingChildren ? (
            <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          ) : isExpanded && hasChildren ? (
            <CaretDown className="h-4 w-4 text-muted-foreground" />
          ) : hasChildren ? (
            <CaretRight className="h-4 w-4 text-muted-foreground" />
          ) : (
            <CaretRight className="h-4 w-4 text-muted-foreground/30" />
          )}
        </button>
        <div className="p-2 bg-primary-100 rounded-lg">
          {depth === 0 ? (
            <Buildings className="h-5 w-5 text-primary-600" />
          ) : (
            <Package className="h-5 w-5 text-primary-600" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold text-foreground">{asset.name}</h3>
              {assetType && (
                <p className="text-xs text-muted-foreground">{assetType.singularLabel}</p>
              )}
              {asset.code && <p className="text-xs text-muted-foreground">S/N: {asset.code}</p>}
            </div>
            <button
              onClick={() => onAddSubAsset(asset._id)}
              className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1"
              title="Add sub-asset"
            >
              <Plus className="h-3 w-3" />
              Add Sub-Asset
            </button>
          </div>
          {asset.description && (
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{asset.description}</p>
          )}
          <div className="flex items-center gap-2 mt-2">
            <Badge
              variant={
                asset.status === 'available'
                  ? 'success'
                  : asset.status === 'maintenance'
                  ? 'warning'
                  : 'secondary'
              }
            >
              {STATUS_LABELS[asset.status]}
            </Badge>
            {asset.currentValue && (
              <span className="text-xs text-muted-foreground">
                {formatCurrency(asset.currentValue)}
              </span>
            )}
            {hasChildren && (
              <span className="text-xs bg-primary-100 text-primary-700 px-2 py-0.5 rounded-full">
                {children.length} sub-asset{children.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      </div>
      {isExpanded && hasChildren && children.map((child) => (
        <AssetRow
          key={child._id}
          asset={child}
          depth={depth + 1}
          onAddSubAsset={onAddSubAsset}
          assetTypes={assetTypes}
        />
      ))}
      {isExpanded && !hasChildren && !loadingChildren && (
        <div className="ml-12 p-3 text-sm text-muted-foreground italic" style={{ marginLeft: `${(depth + 1) * 24 + 48}px` }}>
          No sub-assets yet
        </div>
      )}
    </>
  );
}

function AssetsTab() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<AssetStatus | ''>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreateTypeModalOpen, setIsCreateTypeModalOpen] = useState(false);
  const [parentAssetId, setParentAssetId] = useState<string | undefined>();

  // When searching, show all assets. Otherwise show only top-level
  const params: AssetListParams = {
    search: searchTerm || undefined,
    status: statusFilter || undefined,
    topLevelOnly: !searchTerm, // Only show top-level when not searching
  };

  const queryClient = useQueryClient();
  const { data: assetsData, isLoading } = useAssets(params);
  const { data: assetTypes = [], isLoading: loadingTypes, refetch: refetchTypes } = useAssetTypes(false); // Get all types including inactive
  const { data: stats } = useAssetStats();
  const createAssetMutation = useCreateAsset();
  const createAssetTypeMutation = useCreateAssetType();

  const assets = assetsData?.assets || [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateAssetInput>({
    defaultValues: {
      status: 'available',
      isSchedulable: true,
      quantityOnHand: 1,
    },
  });

  const TYPE_OPTIONS = [
    { value: 'vehicle', name: 'vehicle', singularLabel: 'Vehicle', pluralLabel: 'Vehicles' },
    { value: 'equipment', name: 'equipment', singularLabel: 'Equipment', pluralLabel: 'Equipment' },
    { value: 'property', name: 'property', singularLabel: 'Property', pluralLabel: 'Properties' },
    { value: 'unit', name: 'unit', singularLabel: 'Unit', pluralLabel: 'Units' },
    { value: 'room', name: 'room', singularLabel: 'Room', pluralLabel: 'Rooms' },
    { value: 'facility', name: 'facility', singularLabel: 'Facility', pluralLabel: 'Facilities' },
    { value: 'studio', name: 'studio', singularLabel: 'Studio', pluralLabel: 'Studios' },
    { value: 'listing', name: 'listing', singularLabel: 'Listing', pluralLabel: 'Listings' },
    { value: 'service_bay', name: 'service_bay', singularLabel: 'Service Bay', pluralLabel: 'Service Bays' },
    { value: 'other', name: '', singularLabel: '', pluralLabel: '' },
  ];

  const [selectedType, setSelectedType] = useState('');
  const [customTypeName, setCustomTypeName] = useState('');
  const [customSingular, setCustomSingular] = useState('');
  const [customPlural, setCustomPlural] = useState('');

  const {
    register: registerType,
    handleSubmit: handleSubmitType,
    reset: resetType,
    setValue: setValueType,
    formState: { errors: typeErrors },
  } = useForm<{ name: string; singularLabel: string; pluralLabel: string; description?: string }>();

  const pieData = useMemo(() => {
    if (!stats?.byStatus) return [];
    return Object.entries(stats.byStatus)
      .filter(([_, count]) => count > 0)
      .map(([status, count]) => ({
        name: STATUS_LABELS[status as AssetStatus],
        value: count,
        color: STATUS_COLORS[status as AssetStatus],
      }));
  }, [stats]);

  const onSubmit = async (data: CreateAssetInput) => {
    try {
      await createAssetMutation.mutateAsync({
        ...data,
        parentAssetId,
      });
      toast.success(parentAssetId ? 'Sub-asset created successfully' : 'Asset created successfully');
      setIsCreateModalOpen(false);
      setParentAssetId(undefined);
      reset();
    } catch {
      toast.error('Failed to create asset');
    }
  };

  const onSubmitType = async (data: { name: string; singularLabel: string; pluralLabel: string; description?: string }) => {
    try {
      const payload =
        selectedType === 'other'
          ? { ...data, name: customTypeName.trim(), singularLabel: customSingular.trim(), pluralLabel: customPlural.trim() }
          : data;
      await createAssetTypeMutation.mutateAsync(payload);
      toast.success('Asset type created successfully');
      setIsCreateTypeModalOpen(false);
      resetType();
      setSelectedType('');
      setCustomTypeName('');
      setCustomSingular('');
      setCustomPlural('');
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      if (message?.includes('already exists')) {
        // Type exists, close modal, refetch types, and open asset creation
        toast.info('Asset type already exists - you can now create assets');
        setIsCreateTypeModalOpen(false);
        resetType();
        setSelectedType('');
        setCustomTypeName('');
        setCustomSingular('');
        setCustomPlural('');
        // Refetch types and then open asset modal
        await refetchTypes();
        setIsCreateModalOpen(true);
      } else {
        toast.error(message || 'Failed to create asset type');
      }
    }
  };

  const handleTypeSelectChange = (value: string) => {
    setSelectedType(value);
    const opt = TYPE_OPTIONS.find((o) => o.value === value);
    if (opt && value !== 'other') {
      setValueType('name', opt.name);
      setValueType('singularLabel', opt.singularLabel);
      setValueType('pluralLabel', opt.pluralLabel);
    } else if (value === 'other') {
      setValueType('name', '');
      setValueType('singularLabel', '');
      setValueType('pluralLabel', '');
    }
  };

  const handleOpenModal = (parentId?: string) => {
    if (loadingTypes) {
      toast.info('Loading asset types...');
      return;
    }
    if (assetTypes.length === 0) {
      setIsCreateTypeModalOpen(true);
    } else {
      setParentAssetId(parentId);
      reset();
      setIsCreateModalOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Asset Registry</h2>
          <p className="text-sm text-muted-foreground">Track properties, equipment, and sub-assets in a hierarchy</p>
        </div>
        <Button onClick={() => handleOpenModal()} leftIcon={<Plus className="h-4 w-4" />}>
          Add Asset
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-100 rounded-lg">
                <Package className="h-5 w-5 text-primary-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Assets</p>
                <p className="text-2xl font-bold text-foreground">{stats?.total || assets.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CurrencyDollar className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Value</p>
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(stats?.totalValue || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Wrench className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Needs Maintenance</p>
                <p className="text-2xl font-bold text-foreground">{stats?.needingMaintenance || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <Warning className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Low Inventory</p>
                <p className="text-2xl font-bold text-foreground">{stats?.lowInventory || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Status Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-4 mb-4">
                <SearchInput
                  placeholder="Search assets..."
                  value={searchTerm}
                  onChange={setSearchTerm}
                  className="w-64"
                />
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as AssetStatus | '')}
                  options={[
                    { value: '', label: 'All Statuses' },
                    { value: 'available', label: 'Available' },
                    { value: 'in_use', label: 'In Use' },
                    { value: 'maintenance', label: 'Maintenance' },
                    { value: 'reserved', label: 'Reserved' },
                    { value: 'retired', label: 'Retired' },
                  ]}
                  className="w-40"
                />
              </div>

              {/* Assets List */}
              {isLoading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
                </div>
              ) : assets.length > 0 ? (
                <div className="space-y-3">
                  {!searchTerm && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                      <TreeStructure className="h-4 w-4" />
                      <span>Click on an asset to expand and see sub-assets</span>
                    </div>
                  )}
                  {assets.map((asset) => (
                    <AssetRow
                      key={asset._id}
                      asset={asset}
                      onAddSubAsset={(parentId) => handleOpenModal(parentId)}
                      assetTypes={assetTypes}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-16">
                  <Package className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <h3 className="text-lg font-semibold text-foreground mb-2">No assets yet</h3>
                  <p className="text-sm text-muted-foreground mb-6">
                    Start tracking your properties, equipment, and inventory.
                    <br />
                    Create parent assets and add sub-assets for hierarchical tracking.
                  </p>
                  <Button onClick={() => handleOpenModal()} leftIcon={<Plus className="h-4 w-4" />}>
                    Add Your First Asset
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <ReChartPie>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={70}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </ReChartPie>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-3 mt-2">
                  {pieData.map((entry, index) => (
                    <div key={index} className="flex items-center gap-1.5 text-xs">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-muted-foreground">{entry.name}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                No data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Asset TextT Modal */}
      <Modal
        isOpen={isCreateTypeModalOpen}
        onClose={() => {
          setIsCreateTypeModalOpen(false);
          setSelectedType('');
          setCustomTypeName('');
          setCustomSingular('');
          setCustomPlural('');
        }}
        title="Create Asset Type"
      >
        <p className="text-sm text-muted-foreground mb-4">
          Before adding assets, create at least one asset type to categorize them.
        </p>
        <form
          onSubmit={handleSubmitType(onSubmitType)}
          className="space-y-4"
        >
          <Select
            label="Type"
            value={selectedType}
            onChange={(e) => handleTypeSelectChange(e.target.value)}
            options={[
              { value: '', label: 'Select type...' },
              ...TYPE_OPTIONS.filter((o) => o.value !== 'other').map((o) => ({
                value: o.value,
                label: o.singularLabel,
              })),
              { value: 'other', label: 'Other (custom)' },
            ]}
            required
          />
          {selectedType === 'other' && (
            <>
              <Input
                label="Type Name"
                required
                value={customTypeName}
                onChange={(e) => setCustomTypeName(e.target.value)}
                placeholder="e.g., vehicle, equipment, property"
              />
              <Input
                label="Singular Label"
                required
                value={customSingular}
                onChange={(e) => setCustomSingular(e.target.value)}
                placeholder="e.g., Vehicle, Equipment"
              />
              <Input
                label="Plural Label"
                required
                value={customPlural}
                onChange={(e) => setCustomPlural(e.target.value)}
                placeholder="e.g., Vehicles, Equipment"
              />
            </>
          )}
          <TextArea
            label="Description"
            {...registerType('description')}
            placeholder="Optional description..."
            rows={2}
          />
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsCreateTypeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createAssetTypeMutation.isPending}
              disabled={!selectedType || (selectedType === 'other' && (!customTypeName.trim() || !customSingular.trim() || !customPlural.trim()))}
            >
              Create TextT
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Asset Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setParentAssetId(undefined);
        }}
        title={parentAssetId ? 'Add Sub-Asset' : 'Add Asset'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {parentAssetId && (
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-3 mb-4">
              <p className="text-sm text-primary-700">
                <TreeStructure className="h-4 w-4 inline mr-2" />
                Creating sub-asset under: <strong>{assets.find(a => a._id === parentAssetId)?.name || 'Parent Asset'}</strong>
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Asset Type"
              required
              {...register('assetTypeId', { required: 'Type is required' })}
              options={assetTypes.length > 0
                ? assetTypes.map((type) => ({
                    value: type._id,
                    label: type.singularLabel,
                  }))
                : [{ value: '', label: loadingTypes ? 'Loading types...' : 'No types available' }]
              }
              placeholder="Select type..."
              error={errors.assetTypeId?.message}
              disabled={loadingTypes || assetTypes.length === 0}
            />
            <Input
              label="Asset Name"
              required
              {...register('name', { required: 'Name is required' })}
              placeholder={parentAssetId ? 'e.g., Unit 101, Room A' : 'e.g., 123 Main Street'}
              error={errors.name?.message}
            />
          </div>
          {assetTypes.length === 0 && !loadingTypes && (
            <div className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
              No asset types found. Please create an asset type first or check your permissions.
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ml-2"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setIsCreateTypeModalOpen(true);
                }}
              >
                Create Type
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Serial Number / Code"
              {...register('code')}
              placeholder="Optional identifier"
            />
            <Select
              label="Status"
              {...register('status')}
              options={[
                { value: 'available', label: 'Available' },
                { value: 'in_use', label: 'In Use' },
                { value: 'maintenance', label: 'Maintenance' },
                { value: 'reserved', label: 'Reserved' },
              ]}
            />
          </div>

          <TextArea
            label="Description"
            {...register('description')}
            placeholder="Add any additional details..."
            rows={2}
          />

          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Purchase Price ($)"
              type="number"
              {...register('purchasePrice', { valueAsNumber: true })}
              placeholder="0.00"
            />
            <Input
              label="Current Value ($)"
              type="number"
              {...register('currentValue', { valueAsNumber: true })}
              placeholder="0.00"
              hint="Track value changes over time"
            />
            <Input
              label="Quantity"
              type="number"
              {...register('quantityOnHand', { valueAsNumber: true })}
              placeholder="1"
            />
          </div>

          <Input label="Purchase Date" type="date" {...register('purchaseDate')} />

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => {
              setIsCreateModalOpen(false);
              setParentAssetId(undefined);
            }}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createAssetMutation.isPending}>
              {parentAssetId ? 'Create Sub-Asset' : 'Create Asset'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// CONTRACTS TAB
// ============================================================

function ContractsTab() {
  const [statusFilter, setStatusFilter] = useState<ContractStatus | ''>('');
  const [searchTerm, setSearchTerm] = useState('');

  const { data: contractsData, isLoading } = useContracts({
    status: statusFilter || undefined,
    search: searchTerm || undefined,
  });
  const { data: maturities } = useContractMaturities();

  const contracts = contractsData?.contracts || [];
  const upcomingMaturities = maturities?.filter((m) => m.daysUntilExpiry <= 90) || [];

  const contractStatusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'danger' }> = {
    draft: { label: 'Draft', variant: 'secondary' },
    pending_signatures: { label: 'Pending Signatures', variant: 'warning' },
    active: { label: 'Active', variant: 'success' },
    expired: { label: 'Expired', variant: 'danger' },
    terminated: { label: 'Terminated', variant: 'danger' },
    renewed: { label: 'Renewed', variant: 'default' },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Contract & Lease Administration</h2>
          <p className="text-sm text-muted-foreground">Manage term structures, payments, and end-of-lease options</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />}>New Contract</Button>
      </div>

      {/* Maturity Calendar Alert */}
      {upcomingMaturities.length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Calendar className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <h3 className="font-semibold text-yellow-800">Upcoming Maturities</h3>
                <p className="text-sm text-yellow-700">
                  {upcomingMaturities.length} contracts expiring in the next 90 days
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <SearchInput
              placeholder="Search contracts..."
              value={searchTerm}
              onChange={setSearchTerm}
              className="w-64"
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ContractStatus | '')}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'draft', label: 'Draft' },
                { value: 'pending_signatures', label: 'Pending Signatures' },
                { value: 'expired', label: 'Expired' },
                { value: 'terminated', label: 'Terminated' },
              ]}
              className="w-48"
            />
          </div>
        </CardContent>
      </Card>

      {/* Contracts List */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
          ) : contracts.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-card border-b border-border">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Contract
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Customer
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      TextT
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Status
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Payment
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      End Date
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {contracts.map((contract) => {
                    const statusInfo = contractStatusConfig[contract.status] || { label: contract.status, variant: 'secondary' as const };
                    return (
                      <tr key={contract._id} className="hover:bg-card">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-foreground">{contract.contractNumber}</p>
                          <p className="text-xs text-muted-foreground">{contract.term} months</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm text-foreground">
                            {contract.contact?.attributes
                              ? `${contract.contact.attributes.firstName} ${contract.contact.attributes.lastName}`
                              : '-'}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-muted-foreground capitalize">{contract.contractType}</span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <p className="text-sm font-semibold text-foreground">
                            {formatCurrency(contract.paymentAmount, false)}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">{contract.paymentFrequency}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm text-foreground">{formatDate(contract.endDate)}</p>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-16">
              <FileText className="h-12 w-12 mx-auto text-gray-300 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No contracts yet</h3>
              <p className="text-sm text-muted-foreground mb-6">
                Create contracts from won deals or add them manually
              </p>
              <Button leftIcon={<Plus className="h-4 w-4" />}>Create Contract</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================
// FINANCIAL TAB
// ============================================================

function FinancialTab() {
  const { data: agingReport } = useAgingReport();
  const { data: paymentsData } = useLeasePayments({ status: 'late' });

  const latePayments = paymentsData?.payments || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Financial Operations</h2>
          <p className="text-sm text-muted-foreground">Payment collection, aging, and fee management</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leftIcon={<Receipt className="h-4 w-4" />}>
            Record Payment
          </Button>
          <Button leftIcon={<Money className="h-4 w-4" />}>Create Invoice</Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total Outstanding</p>
            <p className="text-2xl font-bold text-foreground">
              {formatCurrency(agingReport?.totalOutstanding || 0, false)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Current (0-30 days)</p>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(agingReport?.buckets?.[0]?.amount || 0, false)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">31-60 Days</p>
            <p className="text-2xl font-bold text-yellow-600">
              {formatCurrency(agingReport?.buckets?.[1]?.amount || 0, false)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">90+ Days</p>
            <p className="text-2xl font-bold text-red-600">
              {formatCurrency(agingReport?.buckets?.[3]?.amount || 0, false)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Aging Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Aging Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agingReport?.buckets || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `$${v / 1000}k`} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value || 0), false), 'Amount']}
                    contentStyle={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '8px' }}
                  />
                  <Bar dataKey="amount" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Late Payments */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Warning className="h-4 w-4 text-red-500" />
              Late Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            {latePayments.length > 0 ? (
              <div className="space-y-3">
                {latePayments.slice(0, 5).map((payment) => (
                  <div
                    key={payment._id}
                    className="flex items-center justify-between p-3 rounded-lg border border-red-200 bg-red-50"
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        {payment.contract?.contactId || 'Unknown'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Due: {formatDate(payment.dueDate)} ({payment.daysLate} days late)
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-red-600">
                        {formatCurrency(payment.amount, false)}
                      </p>
                      <Button variant="outline" size="sm" className="mt-1">
                        Contact
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <CheckCircle className="h-8 w-8 mb-2 text-green-500" />
                <p className="text-sm">No late payments</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Aging by Contact */}
      {agingReport?.byContact && agingReport.byContact.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Aging by Customer</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-card border-b border-border">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Customer
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Current
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      1-30
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      31-60
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      61-90
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      90+
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {agingReport.byContact.map((row, idx) => (
                    <tr key={idx} className="hover:bg-card">
                      <td className="py-3 px-4 font-semibold text-foreground">{row.contactName}</td>
                      <td className="py-3 px-4 text-right text-muted-foreground">
                        {formatCurrency(row.current, false)}
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">
                        {formatCurrency(row.days30, false)}
                      </td>
                      <td className="py-3 px-4 text-right text-yellow-600">
                        {formatCurrency(row.days60, false)}
                      </td>
                      <td className="py-3 px-4 text-right text-orange-600">
                        {formatCurrency(row.days90, false)}
                      </td>
                      <td className="py-3 px-4 text-right text-red-600">
                        {formatCurrency(row.days90Plus, false)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-foreground">
                        {formatCurrency(row.total, false)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ============================================================
// ANALYTICS TAB
// ============================================================

function AnalyticsTab() {
  const { data: portfolioSummary } = usePortfolioSummary();
  const { data: concentration } = useConcentrationAnalysis();
  const { data: cashFlow } = useCashFlowProjection({ groupBy: 'month' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-foreground">Portfolio Analytics</h2>
        <p className="text-sm text-muted-foreground">Comprehensive view of portfolio performance and risk</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">AUM</p>
            <p className="text-xl font-bold text-foreground">
              {formatCurrency(portfolioSummary?.totalAssetsUnderManagement || 0, false)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Contracts</p>
            <p className="text-xl font-bold text-foreground">{portfolioSummary?.activeContracts || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Avg Deal Size</p>
            <p className="text-xl font-bold text-foreground">
              {formatCurrency(portfolioSummary?.averageDealSize || 0, false)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Portfolio Yield</p>
            <p className="text-xl font-bold text-green-600">
              {formatPercent(portfolioSummary?.portfolioYield || 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Delinquency</p>
            <p className="text-xl font-bold text-red-600">
              {formatPercent(portfolioSummary?.delinquencyRate || 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase">Renewal Rate</p>
            <p className="text-xl font-bold text-primary-500">
              {formatPercent(portfolioSummary?.renewalRate || 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Concentration by Sector */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Concentration by Sector</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ReChartPie>
                  <Pie
                    data={concentration?.bySector || []}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                    nameKey="name"
                    label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {(concentration?.bySector || []).map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value || 0), false), 'Value']}
                    contentStyle={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '8px' }}
                  />
                </ReChartPie>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Concentration by Asset TextT */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Concentration by Asset Type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={concentration?.byAssetType || []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" tickFormatter={(v) => `$${v / 1000}k`} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value || 0), false), 'Value']}
                    contentStyle={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '8px' }}
                  />
                  <Bar dataKey="value" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Forecast */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cash Flow Forecast</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cashFlow || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => `$${v / 1000}k`} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value || 0), false), '']}
                  contentStyle={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '8px' }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="expectedInflows"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Expected Inflows"
                />
                <Line
                  type="monotone"
                  dataKey="actualInflows"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Actual Inflows"
                />
                <Line
                  type="monotone"
                  dataKey="cumulativeCashFlow"
                  stroke="#8B5CF6"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 4 }}
                  name="Cumulative"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Top Customers */}
      {concentration?.byCustomer && concentration.byCustomer.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Customers by Exposure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {concentration.byCustomer.slice(0, 10).map((customer, idx) => (
                <div key={idx} className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground w-6">{idx + 1}.</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-foreground">{customer.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {formatCurrency(customer.value, false)} ({formatPercent(customer.percentage)})
                      </span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-600 rounded-full"
                        style={{ width: `${customer.percentage * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ============================================================
// AUTOMATION TAB
// ============================================================

function AutomationTab() {
  const { data: alertsData, isLoading: loadingAlerts } = useAlerts({});
  const acknowledgeMutation = useAcknowledgeAlert();
  const resolveMutation = useResolveAlert();

  const alerts = alertsData?.alerts || [];
  const pendingAlerts = alerts.filter((a) => a.status === 'pending');
  const acknowledgedAlerts = alerts.filter((a) => a.status === 'acknowledged');

  const handleAcknowledge = async (id: string) => {
    try {
      await acknowledgeMutation.mutateAsync(id);
      toast.success('Alert acknowledged');
    } catch {
      toast.error('Failed to acknowledge alert');
    }
  };

  const handleResolve = async (id: string) => {
    try {
      await resolveMutation.mutateAsync({ id, resolution: 'Resolved via dashboard' });
      toast.success('Alert resolved');
    } catch {
      toast.error('Failed to resolve alert');
    }
  };

  const priorityConfig: Record<string, { color: string; bgColor: string }> = {
    critical: { color: 'text-red-600', bgColor: 'bg-red-100' },
    high: { color: 'text-orange-600', bgColor: 'bg-orange-100' },
    medium: { color: 'text-yellow-600', bgColor: 'bg-yellow-100' },
    low: { color: 'text-muted-foreground', bgColor: 'bg-muted' },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Lifecycle Automation</h2>
          <p className="text-sm text-muted-foreground">Automated workflows, alerts, and notifications</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />}>Create Rule</Button>
      </div>

      {/* Alert Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <BellRinging className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold text-foreground">{pendingAlerts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Acknowledged</p>
                <p className="text-2xl font-bold text-foreground">{acknowledgedAlerts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <ArrowsClockwise className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Renewal Alerts</p>
                <p className="text-2xl font-bold text-foreground">
                  {alerts.filter((a) => a.type === 'renewal_reminder').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-100 rounded-lg">
                <ShieldCheck className="h-5 w-5 text-primary-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Compliance</p>
                <p className="text-2xl font-bold text-foreground">
                  {alerts.filter((a) => a.type === 'compliance_check' || a.type === 'insurance_renewal').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alerts List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Alerts</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingAlerts ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
          ) : alerts.filter((a) => a.status !== 'resolved' && a.status !== 'dismissed').length > 0 ? (
            <div className="space-y-3">
              {alerts
                .filter((a) => a.status !== 'resolved' && a.status !== 'dismissed')
                .map((alert) => {
                  const config = priorityConfig[alert.priority] || priorityConfig.low;
                  return (
                    <div
                      key={alert._id}
                      className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-border transition-colors"
                    >
                      <div className={`p-2 rounded-lg ${config.bgColor}`}>
                        <WarningCircle className={`h-5 w-5 ${config.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold text-foreground">{alert.title}</p>
                          <Badge
                            variant={
                              alert.priority === 'critical'
                                ? 'danger'
                                : alert.priority === 'high'
                                ? 'warning'
                                : 'secondary'
                            }
                          >
                            {alert.priority}
                          </Badge>
                          <Badge variant="secondary">{alert.type.replace('_', ' ')}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{alert.message}</p>
                        {alert.actionRequired && (
                          <p className="text-sm text-primary-600">Action: {alert.actionRequired}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          Created: {formatDate(alert.createdAt)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {alert.status === 'pending' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAcknowledge(alert._id)}
                            isLoading={acknowledgeMutation.isPending}
                          >
                            Acknowledge
                          </Button>
                        )}
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleResolve(alert._id)}
                          isLoading={resolveMutation.isPending}
                        >
                          Resolve
                        </Button>
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <div className="text-center py-12">
              <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">All clear!</h3>
              <p className="text-sm text-muted-foreground">No pending alerts at this time</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================
// AMORTIZATION TAB
// ============================================================

function AmortizationTab() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<AmortizationSchedule | undefined>(undefined);
  const [modalInitialTab, setModalInitialTab] = useState<'builder' | 'results'>('builder');
  const { data: schedulesData, isLoading } = useAmortizationSchedules();
  const deleteSchedule = useDeleteSchedule();

  const schedules = schedulesData?.schedules || [];

  const handleCreateNew = () => {
    setEditingSchedule(undefined);
    setModalInitialTab('builder');
    setIsModalOpen(true);
  };

  const handleView = (schedule: AmortizationSchedule) => {
    setEditingSchedule(schedule);
    setModalInitialTab('results');
    setIsModalOpen(true);
  };

  const handleEdit = (schedule: AmortizationSchedule) => {
    setEditingSchedule(schedule);
    setModalInitialTab('builder');
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this amortization schedule?')) return;
    try {
      await deleteSchedule.mutateAsync(id);
      toast.success('Schedule deleted');
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete schedule');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Amortization Calculator</h2>
          <p className="text-sm text-muted-foreground">
            Time Value of Money calculator for loans, leases, and payment schedules
          </p>
        </div>
        <Button onClick={handleCreateNew} leftIcon={<Plus className="h-4 w-4" />}>
          New Schedule
        </Button>
      </div>

      {/* Schedules List */}
      {isLoading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading schedules...
          </CardContent>
        </Card>
      ) : schedules.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calculator className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No schedules yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Create your first amortization schedule to calculate payment plans, loan terms, and more.
            </p>
            <Button onClick={handleCreateNew} leftIcon={<Plus className="h-4 w-4" />}>
              Create Schedule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {schedules.map((schedule) => (
            <Card key={schedule._id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">{schedule.name}</CardTitle>
                {schedule.label && (
                  <p className="text-sm text-muted-foreground">{schedule.label}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rate:</span>
                    <span className="font-medium">{schedule.nominalAnnualRate}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Compounding:</span>
                    <span className="font-medium capitalize">
                      {schedule.compoundingPeriod.replace('_', ' ')}
                    </span>
                  </div>
                  {schedule.totalPayments !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Payments:</span>
                      <span className="font-medium">{formatCurrencyCents(schedule.totalPayments)}</span>
                    </div>
                  )}
                  {schedule.effectiveRate !== undefined && isFinite(schedule.effectiveRate) && schedule.effectiveRate !== 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">APR:</span>
                      <span className="font-medium">{schedule.effectiveRate.toFixed(3)}%</span>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => handleView(schedule)}>
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                  <Button size="sm" variant="ghost" className="flex-1" onClick={() => handleEdit(schedule)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(schedule._id)}
                  >
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal */}
      <AmortizationModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        schedule={editingSchedule}
        onSuccess={() => setIsModalOpen(false)}
        initialTab={modalInitialTab}
      />
    </div>
  );
}

// ============================================================
// FUNDING TAB
// ============================================================

function FundingTab() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const { data: fundingSources, isLoading } = useFundingSources();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Funding Source Management</h2>
          <p className="text-sm text-muted-foreground">Track warehouse lines, investors, and capital allocation</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
          Add Funding Source
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total Commitment</p>
            <p className="text-2xl font-bold text-foreground">
              {formatCurrency(
                fundingSources?.reduce((sum, f) => sum + f.totalCommitment, 0) || 0,
                false
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Available Capacity</p>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(
                fundingSources?.reduce((sum, f) => sum + f.availableCapacity, 0) || 0,
                false
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Avg. Utilization</p>
            <p className="text-2xl font-bold text-primary-500">
              {formatPercent(
                fundingSources && fundingSources.length > 0
                  ? fundingSources.reduce((sum, f) => sum + f.utilizationRate, 0) / fundingSources.length
                  : 0
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Funding Sources List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Funding Sources</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
          ) : fundingSources && fundingSources.length > 0 ? (
            <div className="space-y-4">
              {fundingSources.map((source) => (
                <div
                  key={source._id}
                  className="p-4 rounded-lg border border-border hover:border-border transition-colors"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground">{source.name}</h3>
                        <Badge variant="secondary">{source.type.replace('_', ' ')}</Badge>
                        {!source.isActive && <Badge variant="danger">Inactive</Badge>}
                      </div>
                      {source.maturityDate && (
                        <p className="text-sm text-muted-foreground mt-1">
                          Matures: {formatDate(source.maturityDate)}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      {source.costOfFunds && (
                        <p className="text-sm text-muted-foreground">
                          Cost of Funds: {formatPercent(source.costOfFunds / 100)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Utilization Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Utilization</span>
                      <span className="font-semibold">{formatPercent(source.utilizationRate)}</span>
                    </div>
                    <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          source.utilizationRate > 0.9
                            ? 'bg-red-500'
                            : source.utilizationRate > 0.75
                            ? 'bg-yellow-500'
                            : 'bg-green-500'
                        }`}
                        style={{ width: `${source.utilizationRate * 100}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>Used: {formatCurrency(source.utilizedAmount, false)}</span>
                      <span>Available: {formatCurrency(source.availableCapacity, false)}</span>
                      <span>Total: {formatCurrency(source.totalCommitment, false)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Bank className="h-12 w-12 mx-auto text-gray-300 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No funding sources</h3>
              <p className="text-sm text-muted-foreground mb-6">
                Add warehouse lines, bank facilities, or investor capital
              </p>
              <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Add Funding Source
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Modal Placeholder */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Add Funding Source"
      >
        <p className="text-sm text-muted-foreground mb-4">
          Configure a new funding source for deal financing.
        </p>
        <div className="space-y-4">
          <Input label="Name" placeholder="e.g., Primary Warehouse Line" required />
          <Select
            label="Type"
            options={[
              { value: 'warehouse', label: 'Warehouse Line' },
              { value: 'bank_line', label: 'Bank Line' },
              { value: 'investor', label: 'Investor Capital' },
              { value: 'internal', label: 'Internal Funds' },
              { value: 'subsidy', label: 'Subsidy/Grant' },
            ]}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Total Commitment" type="number" placeholder="1000000" required />
            <Input label="Cost of Funds (%)" type="number" step="0.01" placeholder="5.5" />
          </div>
          <Input label="Maturity Date" type="date" />
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button>Add Source</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
