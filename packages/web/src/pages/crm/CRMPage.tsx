import { useState, useMemo, Fragment, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  useContacts,
  useContactLifecycleConfigs,
  useCreateContact,
  useDeleteContact,
} from '../../services/contacts.api';
import {
  usePipelineStages,
  useLeads,
  useConversionStats,
  useCreateLead,
  useMoveLeadToStage,
  useConvertLead,
  useMarkLeadLost,
  useDeleteLead,
  useDealValueOptions,
  useCreateDealValueOption,
  useUpdateDealValueOption,
  useDeleteDealValueOption,
  type Lead,
  type PipelineStage,
  type DealValueOption,
  type DealValueBillingType,
} from '../../services/sales.api';
import { useUsers } from '../../services/settings.api';
// Unused deals imports removed
import { useDashboardMetrics } from '../../services/dashboard.api';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Form';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { FilterBar } from '../../components/ui/FilterBar';
import { cn, getInitials } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import type { Contact } from '@standard/shared';
import {
  ArrowRight,
  ArrowUpRight,
  CaretRight,
  ChartBar,
  CheckCircle,
  DotsThree,
  Eye,
  Funnel,
  Handshake,
  MagnifyingGlass,
  Money,
  Note,
  PencilSimple,
  Plus,
  Rows,
  SquaresFour,
  Target,
  Trash,
  TrendUp,
  UserPlus,
  Users,
  XCircle,
  GearSix,
  ListChecks,
} from '@phosphor-icons/react';

// Format currency helper
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

// Chart colors
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899', '#F97316'];

// Status color mapping for contacts
const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'lead':
      return 'info';
    case 'prospect':
      return 'primary';
    case 'active':
    case 'customer':
      return 'success';
    case 'onboarding':
      return 'warning';
    case 'inactive':
    case 'churned':
      return 'danger';
    default:
      return 'secondary';
  }
};

// Tab types
type CRMTab = 'dashboard' | 'contacts' | 'pipeline' | 'customers' | 'values';

// Billing type labels
const BILLING_TYPE_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  annual: 'Annual',
  one_time: 'One-Time',
  custom: 'Custom',
};

// Shared hook for CRM value view settings (persisted to localStorage)
function useCRMValueView() {
  const viewMode = localStorage.getItem('crm_value_view_mode') || 'as_entered';
  const customMultiple = localStorage.getItem('crm_value_multiple') || '9';

  const getDisplayValue = (value: number, billingType: string = 'monthly') => {
    if (viewMode === 'as_entered') {
      return value;
    }

    // Convert to annual first
    let annualValue = value;
    if (billingType === 'monthly') {
      annualValue = value * 12;
    }
    // annual, one_time, and custom stay as-is for annual calculation

    if (viewMode === 'annual') {
      return annualValue;
    }

    // Custom multiple (e.g., SaaS valuation)
    if (viewMode === 'multiple') {
      const mult = parseFloat(customMultiple) || 1;
      return annualValue * mult;
    }

    return value;
  };

  const getViewModeLabel = () => {
    if (viewMode === 'as_entered') return '';
    if (viewMode === 'annual') return 'ARR';
    if (viewMode === 'multiple') return `${customMultiple}x`;
    return '';
  };

  return { viewMode, customMultiple, getDisplayValue, getViewModeLabel };
}

// ============================================================================
// CONTACT QUICK CREATE MODAL
// ============================================================================
function QuickCreateContactModal({
  isOpen,
  onClose,
  contactTypes,
  lifecycleConfigs,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  contactTypes: string[];
  lifecycleConfigs: Array<{ contactType: string; states: Array<{ name: string; label: string; isInitial?: boolean }> }>;
  onSuccess?: (contact: Contact) => void;
}) {
  const [formData, setFormData] = useState({
    contactType: contactTypes[0] || '',
    status: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
  });
  const createContact = useCreateContact();

  // Get available statuses for the selected contact type
  const selectedConfig = lifecycleConfigs.find((c) => c.contactType === formData.contactType);
  const availableStatuses = selectedConfig?.states || [];

  // Set default status when contact type changes
  const handleContactTypeChange = (newType: string) => {
    const config = lifecycleConfigs.find((c) => c.contactType === newType);
    const initialState = config?.states.find((s) => s.isInitial);
    setFormData({
      ...formData,
      contactType: newType,
      status: initialState?.name || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const contact = await createContact.mutateAsync({
        contactType: formData.contactType,
        status: formData.status || undefined,
        attributes: {
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email || undefined,
          phone: formData.phone || undefined,
          company: formData.company || undefined,
        },
      });
      toast.success('Contact created successfully');
      onSuccess?.(contact);
      onClose();
      setFormData({
        contactType: contactTypes[0] || '',
        status: '',
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        company: '',
      });
    } catch {
      toast.error('Failed to create contact');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quick Add Contact" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Contact Type"
            value={formData.contactType}
            onChange={(e) => handleContactTypeChange(e.target.value)}
            options={contactTypes.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ') }))}
            required
          />
          {availableStatuses.length > 0 && (
            <Select
              label="Status"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              options={availableStatuses.map((s) => ({ value: s.name, label: s.label }))}
            />
          )}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="First Name"
            value={formData.firstName}
            onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
            required
          />
          <Input
            label="Last Name"
            value={formData.lastName}
            onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
            required
          />
        </div>
        <Input
          label="Email"
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
        />
        <Input
          label="Phone"
          type="tel"
          value={formData.phone}
          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
        />
        <Input
          label="Company"
          value={formData.company}
          onChange={(e) => setFormData({ ...formData, company: e.target.value })}
        />
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createContact.isPending}>
            Create Contact
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ============================================================================
// LEAD QUICK CREATE MODAL
// ============================================================================
function QuickCreateLeadModal({
  isOpen,
  onClose,
  stages,
  stagesLoading,
  onSuccess,
  defaultStageId,
}: {
  isOpen: boolean;
  onClose: () => void;
  stages: PipelineStage[];
  stagesLoading?: boolean;
  onSuccess?: (lead: Lead) => void;
  defaultStageId?: string;
}) {
  const [formData, setFormData] = useState({
    stageId: defaultStageId || stages[0]?._id || '',
    source: 'website',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    dealValueOptionId: '',
    customDealValue: '',
    dealValueFrequency: 'monthly' as 'monthly' | 'annual' | 'one_time',
    isCustomDealValue: false,
    assignedTo: '',
  });
  const { data: usersData } = useUsers();
  const [contactSearch, setContactSearch] = useState('');
  const [showContactSuggestions, setShowContactSuggestions] = useState(false);
  const createLead = useCreateLead();
  const { data: contactsData } = useContacts({ search: contactSearch, limit: 5 });
  const { data: valueOptions } = useDealValueOptions(true); // Only active options
  const contactSuggestions = contactSearch.length >= 2 ? (contactsData?.contacts || []) : [];

  const handleSelectContact = (contact: Contact) => {
    setFormData({
      ...formData,
      firstName: contact.attributes?.firstName || '',
      lastName: contact.attributes?.lastName || '',
      email: contact.attributes?.email || '',
      phone: contact.attributes?.phone || '',
      company: contact.attributes?.company || '',
      dealValueOptionId: '',
      customDealValue: '',
      isCustomDealValue: false,
      assignedTo: formData.assignedTo,
    });
    setContactSearch('');
    setShowContactSuggestions(false);
  };

  useEffect(() => {
    if (stages.length > 0) {
      setFormData((prev) => {
        // If defaultStageId is provided and valid, use it
        if (defaultStageId && stages.some((s) => s._id === defaultStageId)) {
          return { ...prev, stageId: defaultStageId };
        }
        // Otherwise, validate current stage or use first stage
        const valid = stages.some((s) => s._id === prev.stageId);
        if (!prev.stageId || !valid) {
          return { ...prev, stageId: stages[0]._id };
        }
        return prev;
      });
    }
  }, [stages, defaultStageId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const lead = await createLead.mutateAsync({
        stageId: formData.stageId,
        source: formData.source,
        dealValueOptionId: formData.isCustomDealValue ? undefined : (formData.dealValueOptionId || undefined),
        dealValue: formData.isCustomDealValue && formData.customDealValue ? parseFloat(formData.customDealValue) : undefined,
        dealValueFrequency: formData.isCustomDealValue ? formData.dealValueFrequency : undefined,
        isCustomDealValue: formData.isCustomDealValue || undefined,
        assignedTo: formData.assignedTo || undefined,
        attributes: {
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email || undefined,
          phone: formData.phone || undefined,
          company: formData.company || undefined,
        },
      });
      toast.success('Lead created successfully');
      onSuccess?.(lead);
      onClose();
      setFormData({
        stageId: stages[0]?._id || '',
        source: 'website',
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        company: '',
        dealValueOptionId: '',
        customDealValue: '',
        dealValueFrequency: 'monthly',
        isCustomDealValue: false,
        assignedTo: '',
      });
    } catch {
      toast.error('Failed to create lead');
    }
  };

  const sourceOptions = [
    { value: 'website', label: 'Website' },
    { value: 'referral', label: 'Referral' },
    { value: 'network', label: 'Network' },
    { value: 'organic', label: 'Organic' },
    { value: 'cold_call', label: 'Cold Call' },
    { value: 'social_media', label: 'Social Media' },
    { value: 'advertisement', label: 'Advertisement' },
    { value: 'event', label: 'Event' },
    { value: 'other', label: 'Other' },
  ];

  const stageOptions = useMemo(
    () => stages.map((s) => ({ value: s._id, label: s.name })),
    [stages]
  );
  const noStages = !stagesLoading && stages.length === 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Lead" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {noStages && (
          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            No pipeline stages configured.{' '}
            <Link
              to="/settings/pipeline"
              onClick={onClose}
              className="font-semibold underline hover:no-underline"
            >
              Configure your sales pipeline
            </Link>{' '}
            first.
          </p>
        )}

        {/* Contact Search */}
        <div className="relative">
          <label className="block text-sm font-medium text-foreground mb-1">
            Search Existing Contacts
          </label>
          <div className="relative">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Type to search contacts..."
              value={contactSearch}
              onChange={(e) => {
                setContactSearch(e.target.value);
                setShowContactSuggestions(true);
              }}
              onFocus={() => setShowContactSuggestions(true)}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          {showContactSuggestions && contactSuggestions.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-white rounded-lg shadow-sm border border-border shadow-lg max-h-48 overflow-y-auto">
              {contactSuggestions.map((contact) => (
                <button
                  key={contact._id}
                  type="button"
                  onClick={() => handleSelectContact(contact)}
                  className="w-full px-3 py-2 text-left hover:bg-muted/50 border-b border-border last:border-b-0"
                >
                  <p className="text-sm font-medium text-foreground truncate">
                    {contact.attributes?.firstName} {contact.attributes?.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {contact.attributes?.email || contact.attributes?.company || 'No email'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-border pt-4">
          <p className="text-xs text-muted-foreground mb-3">Or enter details manually:</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="w-full">
            {stagesLoading ? (
              <>
                <label className="block text-sm font-medium text-foreground mb-1">Pipeline Stage</label>
                <div className="flex items-center gap-2 px-3 py-2 border border-border rounded-md bg-muted/50 text-muted-foreground text-sm">
                  Loading stages…
                </div>
              </>
            ) : (
              <Select
                label="Pipeline Stage"
                value={formData.stageId}
                onChange={(e) => setFormData({ ...formData, stageId: e.target.value })}
                options={stageOptions}
                placeholder={noStages ? 'No stages' : undefined}
                required
                disabled={noStages}
              />
            )}
          </div>
          <Select
            label="Lead Source"
            value={formData.source}
            onChange={(e) => setFormData({ ...formData, source: e.target.value })}
            options={sourceOptions}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="First Name"
            value={formData.firstName}
            onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
            required
          />
          <Input
            label="Last Name"
            value={formData.lastName}
            onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
            required
          />
        </div>
        <Input
          label="Email"
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
        />
        <Input
          label="Phone"
          type="tel"
          value={formData.phone}
          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
        />
        <Input
          label="Company"
          value={formData.company}
          onChange={(e) => setFormData({ ...formData, company: e.target.value })}
        />
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Deal Value</label>
            <select
              value={formData.isCustomDealValue ? 'custom' : formData.dealValueOptionId}
              onChange={(e) => {
                if (e.target.value === 'custom') {
                  setFormData({ ...formData, isCustomDealValue: true, dealValueOptionId: '', customDealValue: '' });
                } else {
                  setFormData({ ...formData, isCustomDealValue: false, dealValueOptionId: e.target.value, customDealValue: '' });
                }
              }}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="">Select value...</option>
              {(valueOptions || []).map((opt) => (
                <option key={opt._id} value={opt._id}>
                  {opt.name} - {formatCurrency(opt.value)}/{BILLING_TYPE_LABELS[opt.billingType]?.toLowerCase() || opt.billingType}
                </option>
              ))}
              <option value="custom">Custom Value</option>
            </select>
          </div>

          {formData.isCustomDealValue && (
            <div className="grid grid-cols-2 gap-3 pl-4 border-l-2 border-primary/30">
              <Input
                label="Custom Amount"
                type="number"
                placeholder="0.00"
                min={0}
                step="0.01"
                value={formData.customDealValue}
                onChange={(e) => setFormData({ ...formData, customDealValue: e.target.value })}
              />
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Frequency</label>
                <select
                  value={formData.dealValueFrequency}
                  onChange={(e) => setFormData({ ...formData, dealValueFrequency: e.target.value as 'monthly' | 'annual' | 'one_time' })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-transparent"
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annually</option>
                  <option value="one_time">One-time</option>
                </select>
              </div>
            </div>
          )}
        </div>
        <Select
          label="Assigned To"
          value={formData.assignedTo}
          onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
          options={[
            { value: '', label: 'Unassigned' },
            ...(usersData?.users || []).map((user) => ({
              value: user._id,
              label: `${user.firstName} ${user.lastName}`,
            })),
          ]}
        />
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createLead.isPending} disabled={noStages}>
            Create Lead
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ============================================================================
// DASHBOARD TAB - Analytics style (like Assets pipeline)
// ============================================================================
function DashboardTab() {
  const { data: metrics, isLoading: metricsLoading } = useDashboardMetrics();
  const { data: conversionStats } = useConversionStats();
  const { data: leadsData } = useLeads({ includeLost: false, includeConverted: false });
  const { data: stages, isLoading: stagesLoading } = usePipelineStages();
  const { data: valueOptions } = useDealValueOptions(false);
  const { getDisplayValue, getViewModeLabel, viewMode } = useCRMValueView();

  const leads = leadsData?.leads || [];

  // Helper to get billing type for a lead's deal value
  const getLeadBillingType = (lead: Lead) => {
    if (!lead.dealValueOptionId || !valueOptions) return 'monthly';
    const option = valueOptions.find(o => o._id === lead.dealValueOptionId);
    return option?.billingType || 'monthly';
  };

  // Helper to get total lead value (dealValue × projectedUsers)
  const getLeadTotalValue = (lead: Lead) => {
    if (!lead.dealValue) return 0;
    return lead.dealValue * (lead.projectedUsers || 1);
  };

  // Calculate pipeline value by stage
  const pipelineByStage = useMemo(() => {
    if (!stages || stages.length === 0) return [];
    const sortedStages = [...stages].sort((a, b) => a.order - b.order);

    return sortedStages.map((stage, index) => {
      const stageLeads = leads.filter((l) => l.stageId === stage._id);
      const stageValue = stageLeads.reduce((sum, l) => {
        const totalValue = getLeadTotalValue(l);
        if (!totalValue) return sum;
        return sum + getDisplayValue(totalValue, getLeadBillingType(l));
      }, 0);
      return {
        stage: stage.name,
        stageId: stage._id,
        value: stageValue,
        count: stageLeads.length,
        color: CHART_COLORS[index % CHART_COLORS.length],
      };
    });
  }, [stages, leads, valueOptions, viewMode]);

  const totalPipelineValue = pipelineByStage.reduce((sum, s) => sum + s.value, 0);
  const totalLeadsInPipeline = pipelineByStage.reduce((sum, s) => sum + s.count, 0);
  const averageDealValue = totalLeadsInPipeline > 0 ? totalPipelineValue / totalLeadsInPipeline : 0;
  const leadsWithValue = leads.filter(l => l.dealValue && l.dealValue > 0).length;

  // Source breakdown for pie chart
  const sourceBreakdown = useMemo(() => {
    const sources: Record<string, { count: number; value: number }> = {};
    leads.forEach((lead) => {
      const source = lead.source || 'Unknown';
      if (!sources[source]) {
        sources[source] = { count: 0, value: 0 };
      }
      sources[source].count += 1;
      const totalValue = getLeadTotalValue(lead);
      if (totalValue) {
        sources[source].value += getDisplayValue(totalValue, getLeadBillingType(lead));
      }
    });
    return Object.entries(sources).map(([name, data], index) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' '),
      value: data.value,
      count: data.count,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }));
  }, [leads, valueOptions, viewMode]);

  if (metricsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-white/20 border-t-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards - Analytics style */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">
                Pipeline Value {viewMode !== 'as_entered' && <span className="text-muted-foreground">({getViewModeLabel()})</span>}
              </p>
              <p className="text-2xl font-bold text-foreground mt-0.5">{formatCurrency(totalPipelineValue)}</p>
            </div>
            <div className="p-2 rounded-lg bg-green-500/10">
              <Money className="h-5 w-5 text-green-400" />
            </div>
          </div>
          <div className="mt-2 flex items-center text-sm text-muted-foreground">
            <ArrowUpRight className="h-4 w-4 text-green-500 mr-1" />
            <span className="text-green-400 font-medium">{totalLeadsInPipeline}</span>
            <span className="ml-1">active leads</span>
          </div>
        </div>

        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">
                Average Deal Value {viewMode !== 'as_entered' && <span className="text-muted-foreground">({getViewModeLabel()})</span>}
              </p>
              <p className="text-2xl font-bold text-foreground mt-0.5">{formatCurrency(averageDealValue)}</p>
            </div>
            <div className="p-2 rounded-lg bg-blue-500/10">
              <Target className="h-5 w-5 text-blue-400" />
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            {leadsWithValue} of {totalLeadsInPipeline} leads have values
          </div>
        </div>

        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Conversion Rate</p>
              <p className="text-2xl font-bold text-foreground mt-0.5">
                {((conversionStats?.conversionRate || 0) * 100).toFixed(1)}%
              </p>
            </div>
            <div className="p-2 rounded-lg bg-purple-500/10">
              <TrendUp className="h-5 w-5 text-purple-400" />
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            {conversionStats?.converted || 0} converted / {conversionStats?.total || 0} total
          </div>
        </div>

        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Total Contacts</p>
              <p className="text-2xl font-bold text-foreground mt-0.5">{metrics?.contacts ?? 0}</p>
            </div>
            <div className="p-2 rounded-lg bg-cyan-500/10">
              <Users className="h-5 w-5 text-cyan-400" />
            </div>
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            {metrics?.openTasks ?? 0} open tasks
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline by Stage - Bar Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">Pipeline by Stage</h3>
            <span className="text-xs text-muted-foreground">{formatCurrency(totalPipelineValue)} total</span>
          </div>
          {stagesLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-white/20 border-t-white" />
            </div>
          ) : pipelineByStage.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineByStage} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`}
                    tick={{ className: 'fill-muted-foreground', fontSize: 12 }}
                    axisLine={{ className: 'stroke-border' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    width={100}
                    tick={{ className: 'fill-muted-foreground', fontSize: 12 }}
                    axisLine={{ className: 'stroke-border' }}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value || 0)), 'Value']}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      color: 'hsl(var(--popover-foreground))'
                    }}
                    labelStyle={{ color: 'hsl(var(--muted-foreground))' }}
                  />
                  <Bar dataKey="value" fill="#3B82F6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Funnel className="h-8 w-8 mb-2" />
              <p className="text-sm mb-2">No pipeline stages configured</p>
              <Link to="/settings/pipeline" className="text-sm text-blue-400 hover:underline">
                Configure your sales pipeline
              </Link>
            </div>
          )}
        </div>

        {/* Source Breakdown - Pie Chart */}
        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Leads by Source</h3>
          {sourceBreakdown.length > 0 ? (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sourceBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={70}
                      paddingAngle={2}
                      dataKey="count"
                    >
                      {sourceBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, _name, props) => [
                        `${value} leads (${formatCurrency(props.payload.value)})`,
                        props.payload.name
                      ]}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--popover))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        color: 'hsl(var(--popover-foreground))'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-4">
                {sourceBreakdown.slice(0, 4).map((source) => (
                  <div key={source.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: source.color }}
                      />
                      <span className="text-muted-foreground">{source.name}</span>
                    </div>
                    <span className="text-foreground font-medium">{source.count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
              <Target className="h-8 w-8 mb-2" />
              <p className="text-sm">No leads yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row - Funnel & Stage Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Conversion Funnel */}
        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Sales Funnel</h3>
          <div className="flex items-center justify-around py-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-foreground">{conversionStats?.total || 0}</p>
              <p className="text-sm text-muted-foreground">Total</p>
            </div>
            <ArrowRight className="h-6 w-6 text-zinc-700" />
            <div className="text-center">
              <p className="text-3xl font-bold text-cyan-400">{conversionStats?.active || 0}</p>
              <p className="text-sm text-muted-foreground">Active</p>
            </div>
            <ArrowRight className="h-6 w-6 text-zinc-700" />
            <div className="text-center">
              <p className="text-3xl font-bold text-green-400">{conversionStats?.converted || 0}</p>
              <p className="text-sm text-muted-foreground">Won</p>
            </div>
            <ArrowRight className="h-6 w-6 text-zinc-700" />
            <div className="text-center">
              <p className="text-3xl font-bold text-red-400">{conversionStats?.lost || 0}</p>
              <p className="text-sm text-muted-foreground">Lost</p>
            </div>
          </div>
          {/* Funnel visualization */}
          <div className="mt-4 space-y-1">
            <div
              className="h-3 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full"
              style={{ width: '100%' }}
            />
            <div
              className="h-3 bg-gradient-to-r from-cyan-500 to-cyan-600 rounded-full mx-auto"
              style={{ width: `${conversionStats?.total ? ((conversionStats?.active || 0) / conversionStats.total * 100) : 0}%` }}
            />
            <div
              className="h-3 bg-gradient-to-r from-green-500 to-green-600 rounded-full mx-auto"
              style={{ width: `${conversionStats?.total ? ((conversionStats?.converted || 0) / conversionStats.total * 100) : 0}%` }}
            />
          </div>
        </div>

        {/* Stage Details Table */}
        <div className="bg-white dark:bg-card rounded-2xl border border-[#E8F1FF] dark:border-border shadow-[0px_4px_10px_rgba(0,0,0,0.06)] dark:shadow-none p-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Stage Breakdown</h3>
          <div className="overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#E8F1FF] dark:border-border">
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase pb-2">Stage</th>
                  <th className="text-right text-xs font-semibold text-muted-foreground uppercase pb-2">Leads</th>
                  <th className="text-right text-xs font-semibold text-muted-foreground uppercase pb-2">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pipelineByStage.map((stage) => (
                  <tr key={stage.stageId} className="group">
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: stage.color }}
                        />
                        <span className="text-sm text-foreground">{stage.stage}</span>
                      </div>
                    </td>
                    <td className="py-2.5 text-right">
                      <span className={cn(
                        "text-sm font-medium",
                        stage.count > 0 ? "text-foreground" : "text-muted-foreground"
                      )}>
                        {stage.count}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <span className={cn(
                        "text-sm font-medium",
                        stage.value > 0 ? "text-green-400" : "text-muted-foreground"
                      )}>
                        {formatCurrency(stage.value)}
                      </span>
                    </td>
                  </tr>
                ))}
                {pipelineByStage.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-muted-foreground text-sm">
                      No stages configured
                    </td>
                  </tr>
                )}
              </tbody>
              {pipelineByStage.length > 0 && (
                <tfoot className="border-t border-border">
                  <tr>
                    <td className="pt-2.5 text-sm font-semibold text-foreground">Total</td>
                    <td className="pt-2.5 text-right text-sm font-semibold text-foreground">{totalLeadsInPipeline}</td>
                    <td className="pt-2.5 text-right text-sm font-semibold text-green-400">{formatCurrency(totalPipelineValue)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// CONTACTS TAB - Teams style with pagination
// ============================================================================
const CONTACTS_PAGE_SIZE = 25;

function ContactsTab({
  onCreateContact,
}: {
  onCreateContact: () => void;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { data: contactsData, isLoading } = useContacts({
    search: search || undefined,
    contactType: selectedType || undefined,
    page: currentPage,
    limit: CONTACTS_PAGE_SIZE,
  });
  const deleteContact = useDeleteContact();

  const contacts = contactsData?.contacts || [];
  const meta = contactsData?.meta;
  const totalPages = meta ? Math.ceil(meta.total / meta.limit) : 1;
  const totalContacts = meta?.total || 0;

  const contactTypes = useMemo(() => {
    if (!lifecycleConfigs) return [];
    return [...new Set(lifecycleConfigs.map((c) => c.contactType))];
  }, [lifecycleConfigs]);

  // Reset to page 1 when search or filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedType]);

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete ${name}?`)) {
      try {
        await deleteContact.mutateAsync(id);
        toast.success('Contact deleted');
      } catch {
        toast.error('Failed to delete contact');
      }
    }
  };

  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* Toolbar - Gmail style */}
      <div className="h-10 px-3 border-b border-[#E8F1FF] dark:border-border flex items-center gap-2 shrink-0 bg-white dark:bg-card">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts..."
            className="w-full pl-9 pr-3 h-8 text-[13px] border border-[#E8F1FF] dark:border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0961F5]/20 text-[#202244] dark:text-foreground placeholder:text-[#545454] bg-[#F5F9FF] dark:bg-muted/50"
          />
        </div>

        {/* Type filter */}
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="h-8 px-3 text-[12px] font-semibold rounded-xl border border-[#E8F1FF] dark:border-border bg-white dark:bg-background text-[#202244] dark:text-foreground focus:outline-none focus:ring-2 focus:ring-[#0961F5]/20"
        >
          <option value="">All Types</option>
          {contactTypes.map((t) => (
            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>

        {/* Pagination info and controls */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {totalContacts > 0 ? `${((currentPage - 1) * CONTACTS_PAGE_SIZE) + 1}-${Math.min(currentPage * CONTACTS_PAGE_SIZE, totalContacts)} of ${totalContacts}` : '0 contacts'}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Previous page"
              >
                <CaretRight className="h-4 w-4 rotate-180" />
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Next page"
              >
                <CaretRight className="h-4 w-4" />
              </button>
            </div>
          )}
          <Button size="sm" onClick={onCreateContact} leftIcon={<Plus className="h-4 w-4" />}>
            Add Contact
          </Button>
        </div>
      </div>

      {/* Contact List - Gmail-like compact rows */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
          </div>
        ) : contacts.length === 0 ? (
          <EmptyState
            icon="users"
            title="No contacts found"
            description="Add your first contact to get started"
            action={{ label: 'Add Contact', onClick: () => navigate('/contacts/new') }}
            className="h-48 py-6"
          />
        ) : (
          <div className="divide-y divide-border">
            {contacts.map((contact) => (
              <div
                key={contact._id}
                onClick={() => navigate(`/contacts/${contact._id}`)}
                className={cn(
                  'flex items-center h-8 px-2 cursor-pointer transition-colors group',
                  'hover:bg-muted/50',
                  selectedContactId === contact._id && 'bg-primary/5'
                )}
              >
                {/* Name - fixed width */}
                <div className="w-48 flex-shrink-0 truncate text-sm text-foreground pr-3">
                  {contact.attributes.firstName} {contact.attributes.lastName}
                </div>

                {/* Company - fixed width */}
                <div className="w-32 flex-shrink-0 truncate text-sm text-muted-foreground pr-3 hidden lg:block">
                  {contact.attributes.company || '-'}
                </div>

                {/* Email + Phone - flexible */}
                <div className="flex-1 min-w-0 flex items-center gap-2 pr-3">
                  <span className="truncate text-sm text-muted-foreground">
                    {contact.attributes.email || '-'}
                  </span>
                  {contact.attributes.phone && (
                    <>
                      <span className="text-muted-foreground/50 text-sm hidden md:inline">•</span>
                      <span className="truncate text-sm text-muted-foreground hidden md:inline">
                        {contact.attributes.phone}
                      </span>
                    </>
                  )}
                </div>

                {/* Type */}
                <div className="w-20 flex-shrink-0 text-xs text-muted-foreground capitalize hidden sm:block">
                  {contact.contactType}
                </div>

                {/* Status */}
                <div className="w-24 flex-shrink-0">
                  <Badge variant={getStatusVariant(contact.status)} className="capitalize text-[10px]">
                    {contact.status}
                  </Badge>
                </div>

                {/* Actions */}
                <div className="w-20 flex-shrink-0 flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); navigate(`/contacts/${contact._id}`); }}
                    className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                    title="View"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); navigate(`/contacts/${contact._id}/edit`); }}
                    className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                    title="Edit"
                  >
                    <PencilSimple className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(contact._id, `${contact.attributes.firstName} ${contact.attributes.lastName}`); }}
                    className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-red-500"
                    title="Delete"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// PIPELINE TAB (Kanban Board)
// ============================================================================

function PipelineTab({
  onCreateLead,
  searchQuery,
  stageFilter,
  sourceFilter,
  pipelineViewMode,
}: {
  onCreateLead: (stageId?: string) => void;
  searchQuery: string;
  stageFilter: string;
  sourceFilter: string;
  pipelineViewMode: 'kanban' | 'list';
}) {
  const navigate = useNavigate();
  const { data: stagesData, isLoading: stagesLoading } = usePipelineStages();
  const { data: leadsData, isLoading: leadsLoading } = useLeads({ includeLost: false, includeConverted: false });
  const { data: valueOptions } = useDealValueOptions(false);
  const { data: usersData } = useUsers();
  const moveLeadToStage = useMoveLeadToStage();
  const convertLead = useConvertLead();
  const markLost = useMarkLeadLost();
  const deleteLead = useDeleteLead();
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [convertType, setConvertType] = useState('customer');
  const [createDealOnConvert, setCreateDealOnConvert] = useState(false);
  const [dealName, setDealName] = useState('');
  const [dealType, setDealType] = useState('loan');
  const [dealAmount, setDealAmount] = useState('');
  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { getDisplayValue, getViewModeLabel, viewMode } = useCRMValueView();

  // Create a map of user IDs to user info for quick lookup
  const usersMap = useMemo(() => {
    const map: Record<string, { firstName: string; lastName: string }> = {};
    usersData?.users?.forEach((user) => {
      map[user._id] = { firstName: user.firstName, lastName: user.lastName };
    });
    return map;
  }, [usersData]);

  // Helper to get billing type for a lead's deal value
  const getLeadBillingType = (lead: Lead) => {
    if (!lead.dealValueOptionId || !valueOptions) return 'monthly';
    const option = valueOptions.find(o => o._id === lead.dealValueOptionId);
    return option?.billingType || 'monthly';
  };

  // Helper to get total lead value (dealValue × projectedUsers)
  const getLeadTotalValue = (lead: Lead) => {
    if (!lead.dealValue) return 0;
    return lead.dealValue * (lead.projectedUsers || 1);
  };

  const stages = stagesData || [];
  const leads = leadsData?.leads || [];
  const sortedStages = useMemo(() => [...stages].sort((a, b) => a.order - b.order), [stages]);

  const leadsByStage = useMemo(() => {
    const grouped: Record<string, Lead[]> = {};
    const stageIds = new Set(sortedStages.map((s) => s._id));
    const firstStageId = sortedStages[0]?._id;

    sortedStages.forEach((stage) => {
      grouped[stage._id] = [];
    });

    leads.forEach((lead) => {
      if (lead.stageId && stageIds.has(lead.stageId)) {
        grouped[lead.stageId].push(lead);
      } else if (firstStageId) {
        grouped[firstStageId].push(lead);
      }
    });

    return grouped;
  }, [leads, sortedStages]);

  const contactTypes = useMemo(() => {
    if (!lifecycleConfigs) return ['customer'];
    return [...new Set(lifecycleConfigs.map((c) => c.contactType))];
  }, [lifecycleConfigs]);

  // Filter leads by search and filters
  const filteredLeads = useMemo(() => {
    let result = leads;
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(lead =>
        `${lead.attributes.firstName} ${lead.attributes.lastName}`.toLowerCase().includes(query) ||
        lead.attributes.email?.toLowerCase().includes(query) ||
        lead.attributes.company?.toLowerCase().includes(query)
      );
    }
    if (stageFilter) {
      result = result.filter(lead => lead.stageId === stageFilter);
    }
    if (sourceFilter) {
      result = result.filter(lead => lead.source === sourceFilter);
    }
    return result;
  }, [leads, searchQuery, stageFilter, sourceFilter]);

  // Recalculate leadsByStage with filtered leads
  const filteredLeadsByStage = useMemo(() => {
    const grouped: Record<string, Lead[]> = {};
    const stageIds = new Set(sortedStages.map((s) => s._id));
    const firstStageId = sortedStages[0]?._id;

    sortedStages.forEach((stage) => {
      grouped[stage._id] = [];
    });

    filteredLeads.forEach((lead) => {
      if (lead.stageId && stageIds.has(lead.stageId)) {
        grouped[lead.stageId].push(lead);
      } else if (firstStageId) {
        grouped[firstStageId].push(lead);
      }
    });

    return grouped;
  }, [filteredLeads, sortedStages]);

  const handleDragStart = (e: React.DragEvent, lead: Lead) => {
    e.dataTransfer.setData('leadId', lead._id);
    e.dataTransfer.setData('fromStageId', lead.stageId);
  };

  const handleDrop = async (e: React.DragEvent, toStageId: string) => {
    e.preventDefault();
    const leadId = e.dataTransfer.getData('leadId');
    const fromStageId = e.dataTransfer.getData('fromStageId');

    if (fromStageId !== toStageId) {
      try {
        await moveLeadToStage.mutateAsync({ id: leadId, stageId: toStageId });
        toast.success('Lead moved successfully');
      } catch {
        toast.error('Failed to move lead');
      }
    }
  };

  const handleConvert = async () => {
    if (!selectedLead) return;
    try {
      const convertInput: Parameters<typeof convertLead.mutateAsync>[0] = {
        id: selectedLead._id,
        contactType: convertType,
      };

      if (createDealOnConvert && dealName && dealAmount) {
        convertInput.createDeal = {
          name: dealName,
          dealType: dealType,
          requestedAmount: parseFloat(dealAmount),
        };
      }

      const result = await convertLead.mutateAsync(convertInput);

      if (result.dealId) {
        toast.success('Lead converted to contact and deal created');
      } else {
        toast.success('Lead converted to contact');
      }

      setShowConvertModal(false);
      setSelectedLead(null);
      setCreateDealOnConvert(false);
      setDealName('');
      setDealType('loan');
      setDealAmount('');
    } catch {
      toast.error('Failed to convert lead');
    }
  };

  const handleMarkLost = async () => {
    if (!selectedLead || !lostReason) return;
    try {
      await markLost.mutateAsync({ id: selectedLead._id, reason: lostReason });
      toast.success('Lead marked as lost');
      setShowLostModal(false);
      setSelectedLead(null);
      setLostReason('');
    } catch {
      toast.error('Failed to mark lead as lost');
    }
  };

  const handleDelete = async (lead: Lead) => {
    if (window.confirm(`Delete ${lead.attributes.firstName} ${lead.attributes.lastName}?`)) {
      try {
        await deleteLead.mutateAsync(lead._id);
        toast.success('Lead deleted');
      } catch {
        toast.error('Failed to delete lead');
      }
    }
  };

  if (stagesLoading || leadsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-[#0078d4]" />
      </div>
    );
  }

  if (sortedStages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
        <Target className="h-12 w-12 mb-3" />
        <p className="text-lg font-medium text-foreground">No pipeline stages configured</p>
        <p className="text-sm text-muted-foreground mb-4">
          <Link to="/settings/pipeline" className="text-primary hover:underline">
            Configure your sales pipeline
          </Link>{' '}
          to start tracking leads.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Lead count */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          <span className="font-medium">{filteredLeads.length}</span> leads
        </span>
      </div>

      {/* Kanban or List View */}
      {pipelineViewMode === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-3 flex-1">
          {sortedStages.map((stage) => {
            const stageLeads = filteredLeadsByStage[stage._id] || [];
            const count = stageLeads.length;
            const stageValue = stageLeads.reduce((sum, l) => {
              const totalValue = getLeadTotalValue(l);
              if (!totalValue) return sum;
              return sum + getDisplayValue(totalValue, getLeadBillingType(l));
            }, 0);
            return (
              <div
                key={stage._id}
                className="flex-shrink-0 w-72 flex flex-col bg-muted/30 rounded-xl border border-border/50"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, stage._id)}
              >
                {/* Column header */}
                <div className="px-3 py-3 border-b border-[#E8F1FF] dark:border-border/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-primary/10">
                        <Target className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">{stage.name}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground bg-background px-2 py-0.5 rounded-full font-medium border border-border/50">
                        {count}
                      </span>
                      <button
                        onClick={() => onCreateLead(stage._id)}
                        className="w-6 h-6 flex items-center justify-center hover:bg-accent rounded-lg text-muted-foreground hover:text-foreground transition-colors"
                        title={`Add lead to ${stage.name}`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {stageValue > 0 && (
                    <p className="text-xs text-green-500 mt-1 font-medium">
                      {formatCurrency(stageValue)}
                      {viewMode !== 'as_entered' && <span className="text-muted-foreground font-normal ml-1">{getViewModeLabel()}</span>}
                    </p>
                  )}
                </div>

                {/* Cards */}
                <div className="flex-1 px-2 py-2 space-y-2 overflow-y-auto">
                  {filteredLeadsByStage[stage._id]?.map((lead) => (
                    <div
                      key={lead._id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, lead)}
                      onClick={() => navigate(`/crm/leads/${lead._id}`)}
                      className="bg-card border border-border rounded-xl overflow-hidden cursor-pointer hover:border-primary/50 hover:shadow-md transition-all group"
                    >
                      {/* Card content */}
                      <div className="p-3">
                        {/* Header with name and menu */}
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h4 className="text-sm font-medium text-foreground leading-snug flex-1">
                            {lead.attributes.firstName} {lead.attributes.lastName}
                          </h4>
                          <div className="relative flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button className="w-6 h-6 flex items-center justify-center hover:bg-muted rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                              <DotsThree className="h-4 w-4 text-muted-foreground" weight="bold" />
                            </button>
                            <div className="absolute right-0 mt-1 w-32 bg-card rounded-lg border border-border py-1 hidden group-hover:block z-10 shadow-lg">
                              <button
                                onClick={() => navigate(`/crm/leads/${lead._id}`)}
                                className="w-full px-3 py-1.5 text-left text-xs text-foreground hover:bg-muted flex items-center gap-2"
                              >
                                <PencilSimple className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedLead(lead);
                                  setShowConvertModal(true);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-green-500 hover:bg-muted flex items-center gap-2"
                              >
                                <CheckCircle className="h-3.5 w-3.5" />
                                Convert
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedLead(lead);
                                  setShowLostModal(true);
                                }}
                                className="w-full px-3 py-1.5 text-left text-xs text-red-500 hover:bg-muted flex items-center gap-2"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Mark Lost
                              </button>
                              <button
                                onClick={() => handleDelete(lead)}
                                className="w-full px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted flex items-center gap-2"
                              >
                                <Trash className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Deal value badge */}
                        {lead.dealValue && lead.dealValue > 0 && (
                          <div className="flex items-center gap-1.5 mb-2.5 flex-wrap">
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-500/10 text-green-600 dark:text-green-400">
                              {formatCurrency(getDisplayValue(getLeadTotalValue(lead), getLeadBillingType(lead)))}
                              {viewMode !== 'as_entered' && (
                                <span className="font-normal ml-1 opacity-75">{getViewModeLabel()}</span>
                              )}
                            </span>
                            {(lead.projectedUsers || 1) > 1 && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                {lead.projectedUsers} users
                              </span>
                            )}
                          </div>
                        )}

                        {/* Source badge */}
                        {lead.source && (
                          <div className="flex items-center gap-1.5 mb-2.5">
                            <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize">
                              {lead.source}
                            </span>
                            {lead.qualificationScore !== undefined && lead.qualificationScore > 0 && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                {lead.qualificationScore}% qualified
                              </span>
                            )}
                          </div>
                        )}

                        {/* Company + email meta */}
                        {(lead.attributes.company || lead.attributes.email) && (
                          <div className="text-xs text-muted-foreground mb-2.5">
                            {lead.attributes.company && <span className="block truncate">{lead.attributes.company}</span>}
                            {lead.attributes.email && (
                              <span className="block truncate">{lead.attributes.email}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Footer */}
                      <div className="px-3 py-2.5 border-t border-border/50 bg-muted/20 flex items-center justify-between">
                        {lead.assignedTo && usersMap[lead.assignedTo] ? (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-semibold text-foreground">
                              {getInitials(usersMap[lead.assignedTo].firstName, usersMap[lead.assignedTo].lastName)}
                            </div>
                            <span>{usersMap[lead.assignedTo].firstName}</span>
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground">Unassigned</div>
                        )}
                        {/* Notes & Tasks badges */}
                        <div className="flex items-center gap-2">
                          {(lead.notesCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={`${lead.notesCount} notes`}>
                              <Note className="h-3 w-3" />
                              {lead.notesCount}
                            </span>
                          )}
                          {(lead.tasksCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={`${lead.tasksCount} tasks`}>
                              <ListChecks className="h-3 w-3" />
                              {lead.tasksCount}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quick actions on hover */}
                      <div
                        className="px-3 py-2 border-t border-[#E8F1FF] dark:border-border/50 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#F5F9FF]/50 dark:bg-muted/30"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLead(lead);
                            setShowConvertModal(true);
                          }}
                          className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20 transition-colors"
                        >
                          <CheckCircle className="h-3 w-3" weight="fill" />
                          Convert
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLead(lead);
                            setShowLostModal(true);
                          }}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                          title="Mark lost"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {count === 0 && (
                    <div className="text-center py-8 text-sm text-muted-foreground">
                      No leads
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View - Collapsible sections by stage like Tasks */
        <div className="flex-1 overflow-y-auto space-y-2">
          {sortedStages.map((stage) => {
            const stageLeads = filteredLeadsByStage[stage._id] || [];
            const stageValue = stageLeads.reduce((sum, l) => {
              const totalValue = getLeadTotalValue(l);
              if (!totalValue) return sum;
              return sum + getDisplayValue(totalValue, getLeadBillingType(l));
            }, 0);

            return (
              <div key={stage._id} className="bg-card rounded-xl border border-border/50 overflow-hidden">
                {/* Section header */}
                <div className="flex w-full items-center gap-3 py-3 px-4 bg-muted/30">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10">
                    <Target className="h-4 w-4 text-primary" />
                  </div>
                  <span className="text-sm font-semibold text-foreground flex-1">{stage.name}</span>
                  {stageValue > 0 && (
                    <span className="text-xs text-green-500 font-medium">
                      {formatCurrency(stageValue)}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded-full font-medium">
                    {stageLeads.length}
                  </span>
                </div>

                {/* Lead rows */}
                {stageLeads.length > 0 ? (
                  <div className="border-t border-border/50">
                    {stageLeads.map((lead, index) => (
                      <div
                        key={lead._id}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/crm/leads/${lead._id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigate(`/crm/leads/${lead._id}`);
                          }
                        }}
                        className={cn(
                          'group flex items-center gap-3 px-4 py-2.5 cursor-pointer',
                          'transition-colors hover:bg-muted/50',
                          index !== stageLeads.length - 1 && 'border-b border-[#E8F1FF] dark:border-border/30'
                        )}
                      >
                        {/* Name */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground truncate">
                              {lead.attributes.firstName} {lead.attributes.lastName}
                            </span>
                            {lead.attributes.company && (
                              <span className="text-xs text-muted-foreground truncate hidden sm:inline">
                                · {lead.attributes.company}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Deal Value Badge */}
                        {lead.dealValue && lead.dealValue > 0 && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-500/10 text-green-600 dark:text-green-400 flex-shrink-0">
                            {formatCurrency(getDisplayValue(getLeadTotalValue(lead), getLeadBillingType(lead)))}
                          </span>
                        )}

                        {/* Source Badge */}
                        {lead.source && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize flex-shrink-0 hidden md:inline">
                            {lead.source}
                          </span>
                        )}

                        {/* Assignee */}
                        {lead.assignedTo && usersMap[lead.assignedTo] && (
                          <div className="hidden md:flex items-center gap-1.5 flex-shrink-0 w-24">
                            <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-semibold text-foreground">
                              {getInitials(usersMap[lead.assignedTo].firstName, usersMap[lead.assignedTo].lastName)}
                            </div>
                            <span className="text-xs text-muted-foreground truncate">{usersMap[lead.assignedTo].firstName}</span>
                          </div>
                        )}

                        {/* Notes & Tasks */}
                        <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
                          {(lead.notesCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={`${lead.notesCount} notes`}>
                              <Note className="h-3 w-3" />
                              {lead.notesCount}
                            </span>
                          )}
                          {(lead.tasksCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={`${lead.tasksCount} tasks`}>
                              <ListChecks className="h-3 w-3" />
                              {lead.tasksCount}
                            </span>
                          )}
                        </div>

                        {/* Score */}
                        {lead.qualificationScore !== undefined && lead.qualificationScore > 0 && (
                          <span className={cn(
                            'text-xs flex-shrink-0 w-12 text-right',
                            lead.qualificationScore >= 70 ? 'text-green-500' :
                            lead.qualificationScore >= 40 ? 'text-amber-500' : 'text-red-500'
                          )}>
                            {lead.qualificationScore}%
                          </span>
                        )}

                        {/* Actions */}
                        <div
                          className="flex-shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLead(lead);
                              setShowConvertModal(true);
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20 transition-colors"
                          >
                            <CheckCircle className="h-3 w-3" weight="fill" />
                            Convert
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLead(lead);
                              setShowLostModal(true);
                            }}
                            className="p-1.5 rounded-md text-red-500 hover:bg-red-500/10 transition-colors"
                            title="Mark Lost"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(lead)}
                            className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                            title="Delete"
                          >
                            <Trash className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center text-sm text-muted-foreground border-t border-border/50">
                    No leads in this stage
                  </div>
                )}
              </div>
            );
          })}

          {filteredLeads.length === 0 && (
            <div className="bg-card rounded-xl border border-border/50 py-12 text-center">
              <p className="text-muted-foreground">No leads found</p>
              <Button size="sm" className="mt-3" onClick={() => onCreateLead()}>
                Add Lead
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Convert Modal */}
      <Modal isOpen={showConvertModal} onClose={() => setShowConvertModal(false)} title="Convert Lead" size="md">
        <div className="space-y-4">
          <p className="text-sm text-foreground/80">
            Converting this lead will create a contact. Optionally create a deal.
          </p>

          <Select
            label="Contact Type"
            value={convertType}
            onChange={(e) => setConvertType(e.target.value)}
            options={contactTypes.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))}
          />

          <div className="border-t pt-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createDealOnConvert}
                onChange={(e) => setCreateDealOnConvert(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm font-medium text-foreground">Also create a Deal</span>
            </label>

            {createDealOnConvert && (
              <div className="mt-4 space-y-3 pl-6 border-l-2 border-primary/30">
                <Input
                  label="Deal Name"
                  placeholder="e.g., Equipment Financing"
                  value={dealName}
                  onChange={(e) => setDealName(e.target.value)}
                  required
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Deal Type"
                    value={dealType}
                    onChange={(e) => setDealType(e.target.value)}
                    options={[
                      { value: 'loan', label: 'Loan' },
                      { value: 'lease', label: 'Lease' },
                      { value: 'purchase', label: 'Purchase' },
                      { value: 'service', label: 'Service' },
                    ]}
                  />
                  <Input
                    label="Amount"
                    type="number"
                    placeholder="0"
                    value={dealAmount}
                    onChange={(e) => setDealAmount(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowConvertModal(false)}>Cancel</Button>
            <Button
              onClick={handleConvert}
              isLoading={convertLead.isPending}
              disabled={createDealOnConvert && (!dealName || !dealAmount)}
            >
              {createDealOnConvert ? 'Convert & Create Deal' : 'Convert to Contact'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Lost Modal */}
      <Modal isOpen={showLostModal} onClose={() => setShowLostModal(false)} title="Mark Lead as Lost" size="sm">
        <div className="space-y-4">
          <Input
            label="Reason"
            placeholder="Why was this lead lost?"
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowLostModal(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleMarkLost} isLoading={markLost.isPending} disabled={!lostReason}>
              Mark Lost
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
}

// ============================================================================
// CUSTOMERS TAB - Shows contacts with type 'customer'
// ============================================================================
function CustomersTab({
  onCreateContact,
}: {
  onCreateContact: () => void;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const { data: contactsData, isLoading } = useContacts({
    search: search || undefined,
    contactType: 'customer',
    status: selectedStatus || undefined,
    limit: 50,
  });
  const deleteContact = useDeleteContact();

  const customers = contactsData?.contacts || [];

  // Customer status options
  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'prospect', label: 'Prospect' },
  ];

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete ${name}?`)) {
      try {
        await deleteContact.mutateAsync(id);
        toast.success('Customer deleted');
      } catch {
        toast.error('Failed to delete customer');
      }
    }
  };

  // Stats
  const totalCustomers = customers.length;
  const activeCustomers = customers.filter(c => c.status === 'active').length;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border p-5">
          <p className="text-xs text-muted-foreground mb-1">Total Customers</p>
          <p className="text-2xl font-bold text-foreground">{totalCustomers}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <p className="text-xs text-muted-foreground mb-1">Active</p>
          <p className="text-2xl font-bold text-green-400">{activeCustomers}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <p className="text-xs text-muted-foreground mb-1">Inactive</p>
          <p className="text-2xl font-bold text-muted-foreground">{customers.filter(c => c.status === 'inactive').length}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <p className="text-xs text-muted-foreground mb-1">Prospects</p>
          <p className="text-2xl font-bold text-cyan-400">{customers.filter(c => c.status === 'prospect').length}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <FilterBar className="mb-4">
        <FilterBar.Search value={search} onChange={setSearch} placeholder="Search customers..." />
        <FilterBar.Select
          value={selectedStatus}
          onChange={setSelectedStatus}
          options={statusOptions}
          className="w-36"
        />
        <FilterBar.Spacer />
        <Button size="sm" onClick={onCreateContact} leftIcon={<Plus className="h-4 w-4" />}>
          Add Customer
        </Button>
      </FilterBar>

      {/* Customer List */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-white" />
          </div>
        ) : customers.length === 0 ? (
          <EmptyState
            icon="users"
            title="No customers found"
            description="Add your first customer to get started"
            action={{ label: 'Add Customer', onClick: onCreateContact }}
            className="h-64 py-8"
          />
        ) : (
          <table className="w-full">
            <thead className="bg-background border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Phone</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Company</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.map((customer) => (
                <tr key={customer._id} className="hover:bg-accent transition-colors cursor-pointer group" onClick={() => navigate(`/contacts/${customer._id}`)}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary-900/30 flex items-center justify-center">
                        <span className="text-xs font-medium text-primary-400">
                          {getInitials(customer.attributes.firstName, customer.attributes.lastName)}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {customer.attributes.firstName} {customer.attributes.lastName}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">{customer.attributes.email || '-'}</td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">{customer.attributes.phone || '-'}</td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">{customer.attributes.company || '-'}</td>
                  <td className="px-3 py-2">
                    <Badge variant={getStatusVariant(customer.status)} className="capitalize text-xs">{customer.status}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/contacts/${customer._id}`); }}
                        className="p-1.5 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
                        title="View"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/contacts/${customer._id}/edit`); }}
                        className="p-1.5 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
                        title="Edit"
                      >
                        <PencilSimple className="h-4 w-4" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(customer._id, `${customer.attributes.firstName} ${customer.attributes.lastName}`); }}
                        className="p-1.5 hover:bg-red-500/10 rounded text-muted-foreground hover:text-red-400"
                        title="Delete"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// VALUES TAB - Deal Value Options Management
// ============================================================================
function ValuesTab() {
  const { data: options, isLoading } = useDealValueOptions(false); // Show all including inactive
  const createOption = useCreateDealValueOption();
  const updateOption = useUpdateDealValueOption();
  const deleteOption = useDeleteDealValueOption();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingOption, setEditingOption] = useState<DealValueOption | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    value: '',
    billingType: 'monthly' as DealValueBillingType,
    description: '',
  });

  // View value mode: 'as_entered', 'annual', or a custom multiple (e.g., '9' for 9x annual)
  // Persist to localStorage so it survives refresh
  const [viewMode, setViewMode] = useState<string>(() => {
    return localStorage.getItem('crm_value_view_mode') || 'as_entered';
  });
  const [customMultiple, setCustomMultiple] = useState(() => {
    return localStorage.getItem('crm_value_multiple') || '9';
  });

  // Save view mode to localStorage when changed
  const handleViewModeChange = (mode: string) => {
    setViewMode(mode);
    localStorage.setItem('crm_value_view_mode', mode);
  };

  const handleMultipleChange = (value: string) => {
    setCustomMultiple(value);
    localStorage.setItem('crm_value_multiple', value);
  };

  // Calculate displayed value based on view mode
  const getDisplayValue = (value: number, billingType: string) => {
    if (viewMode === 'as_entered') {
      return value;
    }

    // Convert to annual first
    let annualValue = value;
    if (billingType === 'monthly') {
      annualValue = value * 12;
    } else if (billingType === 'one_time') {
      annualValue = value; // One-time stays as-is
    }
    // annual and custom are already annual

    if (viewMode === 'annual') {
      return annualValue;
    }

    // Custom multiple (e.g., SaaS valuation)
    if (viewMode === 'multiple') {
      const mult = parseFloat(customMultiple) || 1;
      return annualValue * mult;
    }

    return value;
  };

  const getViewModeLabel = () => {
    if (viewMode === 'as_entered') return 'As Entered';
    if (viewMode === 'annual') return 'Annual';
    if (viewMode === 'multiple') return `${customMultiple}x Annual`;
    return 'As Entered';
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createOption.mutateAsync({
        name: formData.name,
        value: parseFloat(formData.value),
        billingType: formData.billingType,
        description: formData.description || undefined,
      });
      toast.success('Value option created');
      setShowCreateModal(false);
      setFormData({ name: '', value: '', billingType: 'monthly', description: '' });
    } catch {
      toast.error('Failed to create value option');
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOption) return;
    try {
      await updateOption.mutateAsync({
        id: editingOption._id,
        name: formData.name,
        value: parseFloat(formData.value),
        billingType: formData.billingType,
        description: formData.description || undefined,
      });
      toast.success('Value option updated');
      setEditingOption(null);
      setFormData({ name: '', value: '', billingType: 'monthly', description: '' });
    } catch {
      toast.error('Failed to update value option');
    }
  };

  const handleToggleActive = async (option: DealValueOption) => {
    try {
      await updateOption.mutateAsync({
        id: option._id,
        isActive: !option.isActive,
      });
      toast.success(option.isActive ? 'Value option deactivated' : 'Value option activated');
    } catch {
      toast.error('Failed to update value option');
    }
  };

  const handleDelete = async (option: DealValueOption) => {
    if (!window.confirm(`Delete "${option.name}"? This cannot be undone.`)) return;
    try {
      await deleteOption.mutateAsync(option._id);
      toast.success('Value option deleted');
    } catch {
      toast.error('Failed to delete. Option may be in use by leads.');
    }
  };

  const openEditModal = (option: DealValueOption) => {
    setFormData({
      name: option.name,
      value: option.value.toString(),
      billingType: option.billingType,
      description: option.description || '',
    });
    setEditingOption(option);
  };

  const valueOptions = options || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Deal Values</h2>
          <p className="text-sm text-muted-foreground">Define pricing options for your leads and deals</p>
        </div>
        <div className="flex items-center gap-3">
          {/* View Mode Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">View as:</span>
            <select
              value={viewMode}
              onChange={(e) => handleViewModeChange(e.target.value)}
              className="h-9 px-3 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="as_entered">As Entered</option>
              <option value="annual">Annual</option>
              <option value="multiple">Multiple</option>
            </select>
            {viewMode === 'multiple' && (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={customMultiple}
                  onChange={(e) => handleMultipleChange(e.target.value)}
                  className="h-9 w-16 px-2 text-sm bg-background border border-border rounded-lg text-foreground text-center focus:outline-none focus:ring-2 focus:ring-primary/50"
                  min="1"
                  step="0.5"
                />
                <span className="text-xs text-muted-foreground">x</span>
              </div>
            )}
          </div>
          <Button onClick={() => setShowCreateModal(true)} leftIcon={<Plus className="h-4 w-4" />}>
            Add Value
          </Button>
        </div>
      </div>

      {/* Values List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-white/20 border-t-white" />
        </div>
      ) : valueOptions.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
          <Money className="h-12 w-12 mb-3 text-muted-foreground" />
          <p className="text-lg font-medium text-foreground mb-2">No value options defined</p>
          <p className="text-sm text-muted-foreground mb-4">Create pricing options to quickly assign values to your leads.</p>
          <Button onClick={() => setShowCreateModal(true)} leftIcon={<Plus className="h-4 w-4" />}>
            Add First Value
          </Button>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-background border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">
                    Value {viewMode !== 'as_entered' && <span className="text-muted-foreground">({getViewModeLabel()})</span>}
                  </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Billing Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Status</th>
                <th className="px-4 py-3 w-32"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {valueOptions.map((option) => (
                <tr key={option._id} className="hover:bg-popover group">
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{option.name}</p>
                      {option.description && (
                        <p className="text-xs text-muted-foreground">{option.description}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div>
                      <span className="text-lg font-semibold text-green-400">
                        {formatCurrency(getDisplayValue(option.value, option.billingType))}
                      </span>
                      {viewMode !== 'as_entered' && (
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(option.value)}/{option.billingType}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">
                      {BILLING_TYPE_LABELS[option.billingType] || option.billingType}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={option.isActive ? 'success' : 'default'}>
                      {option.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEditModal(option)}
                        className="p-1.5 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
                        title="Edit"
                      >
                        <PencilSimple className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleToggleActive(option)}
                        className="p-1.5 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
                        title={option.isActive ? 'Deactivate' : 'Activate'}
                      >
                        {option.isActive ? (
                          <XCircle className="h-4 w-4" />
                        ) : (
                          <CheckCircle className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(option)}
                        className="p-1.5 hover:bg-red-500/10 rounded text-muted-foreground hover:text-red-400"
                        title="Delete"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Add Value Option"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Monthly Standard"
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Value ($)"
              type="number"
              required
              value={formData.value}
              onChange={(e) => setFormData({ ...formData, value: e.target.value })}
              placeholder="0"
            />
            <Select
              label="Billing Type"
              value={formData.billingType}
              onChange={(e) => setFormData({ ...formData, billingType: e.target.value as DealValueBillingType })}
              options={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'annual', label: 'Annual' },
                { value: 'one_time', label: 'One-Time' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
          </div>
          <Input
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Optional description..."
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createOption.isPending}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={!!editingOption}
        onClose={() => setEditingOption(null)}
        title="Edit Value Option"
      >
        <form onSubmit={handleUpdateSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Value ($)"
              type="number"
              required
              value={formData.value}
              onChange={(e) => setFormData({ ...formData, value: e.target.value })}
            />
            <Select
              label="Billing Type"
              value={formData.billingType}
              onChange={(e) => setFormData({ ...formData, billingType: e.target.value as DealValueBillingType })}
              options={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'annual', label: 'Annual' },
                { value: 'one_time', label: 'One-Time' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
          </div>
          <Input
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setEditingOption(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={updateOption.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================================
// MAIN CRM PAGE - Teams style
// ============================================================================
export default function CRMPage() {
  const navigate = useNavigate();
  // Pipeline is the default/first tab
  const [activeTab, setActiveTab] = useState<CRMTab>('pipeline');
  const [showCreateContactModal, setShowCreateContactModal] = useState(false);
  const [showCreateLeadModal, setShowCreateLeadModal] = useState(false);
  const [defaultLeadStageId, setDefaultLeadStageId] = useState<string | undefined>();

  // Pipeline filters (lifted to top level for topbar)
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [pipelineViewMode, setPipelineViewMode] = useState<'kanban' | 'list'>('kanban');

  const handleCreateLead = (stageId?: string) => {
    setDefaultLeadStageId(stageId);
    setShowCreateLeadModal(true);
  };

  const handleCloseLeadModal = () => {
    setShowCreateLeadModal(false);
    setDefaultLeadStageId(undefined);
  };

  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { data: stagesData, isLoading: stagesLoading } = usePipelineStages();
  const { data: conversionStats } = useConversionStats();
  const { data: leadsData } = useLeads({ includeLost: false, includeConverted: false });

  const stages = stagesData || [];
  const leads = leadsData?.leads || [];
  const sortedStages = useMemo(() => [...stages].sort((a, b) => a.order - b.order), [stages]);

  // Get unique sources for filter dropdown
  const uniqueSources = useMemo(() => {
    const sources = new Set<string>();
    leads.forEach(lead => {
      if (lead.source) sources.add(lead.source);
    });
    return Array.from(sources);
  }, [leads]);

  const contactTypes = useMemo(() => {
    if (!lifecycleConfigs) return ['customer'];
    return [...new Set(lifecycleConfigs.map((c) => c.contactType))];
  }, [lifecycleConfigs]);

  // Pipeline is the first/default tab
  const tabs = [
    { id: 'pipeline' as CRMTab, label: 'Pipeline', icon: Target },
    { id: 'dashboard' as CRMTab, label: 'Dashboard', icon: ChartBar },
    { id: 'customers' as CRMTab, label: 'Customers', icon: Handshake },
    { id: 'contacts' as CRMTab, label: 'Contacts', icon: Users },
    { id: 'values' as CRMTab, label: 'Values', icon: Money },
  ];

  const stageOptions = useMemo(
    () => [{ value: '', label: 'All stages' }, ...sortedStages.map(s => ({ value: s._id, label: s.name }))],
    [sortedStages]
  );
  const sourceOptions = useMemo(
    () => [{ value: '', label: 'All sources' }, ...uniqueSources.map(s => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))],
    [uniqueSources]
  );

  return (
    <ModulePage
      title="CRM"
      subtitle={conversionStats ? `${conversionStats.active} active leads` : undefined}
      actions={
        <>
          <button
            onClick={() => navigate('/settings/pipeline')}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
            title="CRM Settings"
          >
            <GearSix className="h-5 w-5" />
          </button>
          <PageHeaderAction variant="outline" onClick={() => setShowCreateContactModal(true)} icon={UserPlus}>Add Contact</PageHeaderAction>
          <PageHeaderAction onClick={() => handleCreateLead()} icon={Plus}>Add Lead</PageHeaderAction>
        </>
      }
      tabs={
        <PageHeaderTabs>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <PageHeaderTab
                key={tab.id}
                active={isActive}
                onClick={() => setActiveTab(tab.id)}
                icon={Icon}
              >
                {tab.label}
              </PageHeaderTab>
            );
          })}
        </PageHeaderTabs>
      }
      toolbar={
        activeTab === 'pipeline' ? (
          <FilterBar>
            <FilterBar.Search
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search leads..."
              debounceMs={0}
            />
            <FilterBar.Select
              value={stageFilter}
              onChange={setStageFilter}
              options={stageOptions}
              placeholder="Stage"
            />
            <FilterBar.Select
              value={sourceFilter}
              onChange={setSourceFilter}
              options={sourceOptions}
              placeholder="Source"
            />
            <FilterBar.ViewToggle
              value={pipelineViewMode === 'kanban' ? 'board' : 'list'}
              onChange={(v) => setPipelineViewMode(v === 'board' ? 'kanban' : 'list')}
              options={['board', 'list']}
            />
          </FilterBar>
        ) : null
      }
      contentClassName="p-0"
    >
      {/* Content area */}
      <div className="p-6">
        {activeTab === 'dashboard' && <DashboardTab />}
        {activeTab === 'contacts' && (
          <ContactsTab onCreateContact={() => setShowCreateContactModal(true)} />
        )}
        {activeTab === 'pipeline' && (
          <PipelineTab
            onCreateLead={handleCreateLead}
            searchQuery={searchQuery}
            stageFilter={stageFilter}
            sourceFilter={sourceFilter}
            pipelineViewMode={pipelineViewMode}
          />
        )}
        {activeTab === 'customers' && (
          <CustomersTab onCreateContact={() => setShowCreateContactModal(true)} />
        )}
        {activeTab === 'values' && <ValuesTab />}
      </div>

      {/* Modals */}
      <QuickCreateContactModal
        isOpen={showCreateContactModal}
        onClose={() => setShowCreateContactModal(false)}
        contactTypes={contactTypes}
        lifecycleConfigs={lifecycleConfigs || []}
      />
      <QuickCreateLeadModal
        isOpen={showCreateLeadModal}
        onClose={handleCloseLeadModal}
        stages={stages}
        stagesLoading={stagesLoading}
        defaultStageId={defaultLeadStageId}
      />
    </ModulePage>
  );
}
