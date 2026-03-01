import { useState, useMemo } from 'react';
import { Plus, Trash, Play, FloppyDisk, X, CaretDown, CaretUp, Sparkle } from '@phosphor-icons/react';
import { post } from '../../services/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Form';
import { Modal } from '../ui/Modal';
import {
  useDataSources,
  useExecuteReport,
  useCreateSavedReport,
  useUpdateSavedReport,
  type ReportConfig,
  type ReportFilter,
  type ReportMetric,
  type ReportGroupBy,
  type ReportDataSource,
  type ChartType,
  type FilterOperator,
  type AggregationType,
  type RelativeDateOption,
  type TimeGrouping,
  type FieldMetadata,
  type ReportResult,
  type SavedReport,
  type DataSourceInfo,
  DATA_SOURCE_LABELS,
  AGGREGATION_LABELS,
  FILTER_OPERATOR_LABELS,
  RELATIVE_DATE_LABELS,
  CHART_TYPE_LABELS,
  TIME_GROUPING_LABELS,
  getOperatorsForFieldType,
  getAggregationsForFieldType,
  createDefaultReportConfig,
} from '../../services/customReports.api';

// Fallback data sources in case API fails
const FALLBACK_DATA_SOURCES: DataSourceInfo[] = [
  { source: 'leads', label: 'Leads', fields: [] },
  { source: 'contacts', label: 'Contacts', fields: [] },
  { source: 'invoices', label: 'Invoices', fields: [] },
  { source: 'tasks', label: 'Tasks', fields: [] },
  { source: 'events', label: 'Events', fields: [] },
  { source: 'deals', label: 'Deals', fields: [] },
  { source: 'workflows', label: 'Workflows', fields: [] },
];
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';

interface ReportBuilderProps {
  initialReport?: SavedReport;
  onClose: () => void;
  onSuccess?: (report: SavedReport) => void;
  onResult?: (result: ReportResult) => void;
}

// Simple select component for inline use
function InlineSelect({
  value,
  onChange,
  options,
  className,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
  placeholder?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'px-3 py-2 text-sm text-foreground appearance-none bg-background border border-border rounded-lg',
        'focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary',
        'pr-8 bg-no-repeat bg-right',
        className
      )}
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 256 256'%3E%3Cpath fill='%2371717a' d='M213.66 101.66l-80 80a8 8 0 0 1-11.32 0l-80-80a8 8 0 0 1 11.32-11.32L128 164.69l74.34-74.35a8 8 0 0 1 11.32 11.32Z'/%3E%3C/svg%3E")`,
        backgroundPosition: 'right 8px center',
      }}
    >
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function ReportBuilder({
  initialReport,
  onClose,
  onSuccess,
  onResult,
}: ReportBuilderProps) {
  const { data: dataSourcesFromApi, isLoading: loadingDataSources } = useDataSources();

  // Use API data if available, otherwise use fallback
  const dataSources = dataSourcesFromApi && dataSourcesFromApi.length > 0
    ? dataSourcesFromApi
    : FALLBACK_DATA_SOURCES;
  const executeReport = useExecuteReport();
  const createReport = useCreateSavedReport();
  const updateReport = useUpdateSavedReport();

  // Form state
  const [name, setName] = useState(initialReport?.name || '');
  const [description, setDescription] = useState(initialReport?.description || '');
  const [isShared, setIsShared] = useState(initialReport?.isShared || false);
  const [isPinned, setIsPinned] = useState(initialReport?.isPinned || false);

  // Config state
  const [config, setConfig] = useState<ReportConfig>(
    initialReport?.config || createDefaultReportConfig('leads')
  );

  // UI state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [result, setResult] = useState<ReportResult | null>(null);
  const [expandedSections, setExpandedSections] = useState({
    metrics: true,
    filters: true,
    groupBy: true,
    visualization: true,
  });

  // AI state
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [showAiSection, setShowAiSection] = useState(true);
  const [aiClarifyingQuestion, setAiClarifyingQuestion] = useState<string | null>(null);
  const [aiClarifyingResponse, setAiClarifyingResponse] = useState('');

  // Get fields for selected data source
  const fields = useMemo(() => {
    if (!dataSources) return [];
    const source = dataSources.find((ds) => ds.source === config.dataSource);
    return source?.fields || [];
  }, [dataSources, config.dataSource]);

  // Field lookup helper
  const getField = (fieldName: string): FieldMetadata | undefined => {
    return fields.find((f) => f.name === fieldName);
  };

  // Get field options for selects
  const fieldOptions = useMemo(() => {
    return fields.map((f) => ({ value: f.name, label: f.label }));
  }, [fields]);

  const filterableFieldOptions = useMemo(() => {
    return fields.filter((f) => f.filterable).map((f) => ({ value: f.name, label: f.label }));
  }, [fields]);

  const groupableFieldOptions = useMemo(() => {
    return fields.filter((f) => f.groupable).map((f) => ({ value: f.name, label: f.label }));
  }, [fields]);

  // Handle data source change
  const handleDataSourceChange = (dataSource: ReportDataSource) => {
    setConfig({
      ...createDefaultReportConfig(dataSource),
      chartType: config.chartType,
    });
    setResult(null);
  };

  // Handle chart type change
  const handleChartTypeChange = (chartType: ChartType) => {
    setConfig((prev) => ({ ...prev, chartType }));
  };

  // ========== Metrics ==========
  const addMetric = () => {
    setConfig((prev) => ({
      ...prev,
      metrics: [
        ...prev.metrics,
        { field: '_id', aggregation: 'count' as AggregationType },
      ],
    }));
  };

  const updateMetric = (index: number, updates: Partial<ReportMetric>) => {
    setConfig((prev) => ({
      ...prev,
      metrics: prev.metrics.map((m, i) => (i === index ? { ...m, ...updates } : m)),
    }));
  };

  const removeMetric = (index: number) => {
    if (config.metrics.length <= 1) return;
    setConfig((prev) => ({
      ...prev,
      metrics: prev.metrics.filter((_, i) => i !== index),
    }));
  };

  // ========== Filters ==========
  const addFilter = () => {
    const firstField = fields.find((f) => f.filterable);
    setConfig((prev) => ({
      ...prev,
      filters: [
        ...prev.filters,
        {
          field: firstField?.name || 'status',
          operator: 'equals' as FilterOperator,
          value: '',
        },
      ],
    }));
  };

  const updateFilter = (index: number, updates: Partial<ReportFilter>) => {
    setConfig((prev) => ({
      ...prev,
      filters: prev.filters.map((f, i) => (i === index ? { ...f, ...updates } : f)),
    }));
  };

  const removeFilter = (index: number) => {
    setConfig((prev) => ({
      ...prev,
      filters: prev.filters.filter((_, i) => i !== index),
    }));
  };

  // ========== Group By ==========
  const addGroupBy = () => {
    const groupableField = fields.find((f) => f.groupable);
    setConfig((prev) => ({
      ...prev,
      groupBy: [
        ...(prev.groupBy || []),
        { field: groupableField?.name || 'status' },
      ],
    }));
  };

  const updateGroupBy = (index: number, updates: Partial<ReportGroupBy>) => {
    setConfig((prev) => ({
      ...prev,
      groupBy: (prev.groupBy || []).map((g, i) => (i === index ? { ...g, ...updates } : g)),
    }));
  };

  const removeGroupBy = (index: number) => {
    setConfig((prev) => ({
      ...prev,
      groupBy: (prev.groupBy || []).filter((_, i) => i !== index),
    }));
  };

  // ========== Actions ==========
  const handleRun = async () => {
    try {
      const reportResult = await executeReport.mutateAsync(config);
      setResult(reportResult);
      onResult?.(reportResult);
      if (reportResult.data.length === 0) {
        toast.info('Report ran successfully but returned no data');
      }
    } catch (error: any) {
      console.error('Report execution error:', error);
      toast.error(error?.message || 'Failed to run report');
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Please enter a report name');
      return;
    }

    try {
      if (initialReport) {
        const updated = await updateReport.mutateAsync({
          id: initialReport._id,
          name,
          description,
          config,
          isShared,
          isPinned,
        });
        toast.success('Report updated');
        onSuccess?.(updated);
      } else {
        const created = await createReport.mutateAsync({
          name,
          description,
          config,
          isShared,
          isPinned,
        });
        toast.success('Report saved');
        onSuccess?.(created);
      }
      setShowSaveModal(false);
      onClose();
    } catch (error) {
      toast.error('Failed to save report');
    }
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  // AI Report Generation
  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Please describe the report you want to create');
      return;
    }

    setIsAiGenerating(true);
    setAiClarifyingQuestion(null);

    try {
      const result = await post<{
        needsClarification?: boolean;
        question?: string;
        report?: {
          name?: string;
          description?: string;
          config?: ReportConfig;
        };
      }>('/ai/generate-report', {
        prompt: aiPrompt,
        clarifyingResponse: aiClarifyingResponse || undefined,
      });

      if (result.needsClarification) {
        setAiClarifyingQuestion(result.question || 'Could you provide more details?');
        setAiClarifyingResponse('');
      } else if (result.report) {
        const r = result.report;
        if (r.name) setName(r.name);
        if (r.description) setDescription(r.description);
        if (r.config) {
          setConfig(r.config);
        }

        toast.success('Report configured! Review and adjust as needed, then click Run.');
        setShowAiSection(false);
        setAiClarifyingQuestion(null);
      }
    } catch (error) {
      console.error('AI generation error:', error);
      toast.error('Failed to generate report. Please try again or configure manually.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAiClarifyingSubmit = () => {
    if (aiClarifyingResponse.trim()) {
      handleAiGenerate();
    }
  };

  // Show loading state
  if (loadingDataSources) {
    return (
      <div className="flex flex-col h-full bg-background items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary mb-4" />
        <p className="text-sm text-muted-foreground">Loading report builder...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            {initialReport ? 'Edit Report' : 'Create Report'}
          </h2>
          <p className="text-sm text-muted-foreground">
            Select a data source, add metrics to measure, filters to narrow results, and group by to categorize
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleRun}
            leftIcon={<Play className="h-4 w-4" />}
            isLoading={executeReport.isPending}
          >
            Run
          </Button>
          <Button
            onClick={() => setShowSaveModal(true)}
            leftIcon={<FloppyDisk className="h-4 w-4" />}
          >
            Save
          </Button>
          <button
            onClick={onClose}
            className="p-2 hover:bg-accent rounded-lg text-muted-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* AI Report Builder */}
        <div className="border border-blue-500/30 rounded-lg overflow-hidden bg-blue-500/5">
          <button
            type="button"
            onClick={() => setShowAiSection(!showAiSection)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-blue-500/10 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Sparkle className="h-5 w-5 text-blue-400" weight="fill" />
              <span className="text-sm font-medium text-foreground">AI Report Builder</span>
              <span className="text-xs text-blue-400 bg-blue-500/20 px-2 py-0.5 rounded-full">
                Describe in plain English
              </span>
            </div>
            {showAiSection ? (
              <CaretUp className="h-4 w-4 text-blue-400" />
            ) : (
              <CaretDown className="h-4 w-4 text-blue-400" />
            )}
          </button>

          {showAiSection && (
            <div className="px-4 pb-4 space-y-3">
              {aiClarifyingQuestion ? (
                <div className="space-y-3">
                  <div className="p-3 bg-card rounded-lg border border-border">
                    <p className="text-sm text-foreground">
                      <span className="font-medium text-blue-400">AI: </span>
                      {aiClarifyingQuestion}
                    </p>
                  </div>
                  <textarea
                    value={aiClarifyingResponse}
                    onChange={(e) => setAiClarifyingResponse(e.target.value)}
                    placeholder="Your answer..."
                    rows={2}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-500"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAiClarifyingSubmit}
                      isLoading={isAiGenerating}
                      disabled={!aiClarifyingResponse.trim()}
                    >
                      Continue
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAiClarifyingQuestion(null);
                        setAiClarifyingResponse('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Describe the report you want. Examples:&#10;• Total leads this month&#10;• Average time to complete tasks&#10;• Revenue by month for paid invoices&#10;• How long leads sit in each stage&#10;• Task completion rate by assignee"
                    rows={3}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-500"
                  />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      AI will configure data source, metrics, filters, and visualization
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAiGenerate}
                      isLoading={isAiGenerating}
                      disabled={!aiPrompt.trim()}
                      leftIcon={<Sparkle className="h-4 w-4" />}
                    >
                      Generate Report
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Data Source */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-foreground">
            1. Data Source
            <span className="ml-2 text-xs font-normal text-muted-foreground">What data do you want to analyze?</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {dataSources?.map((ds) => (
              <button
                key={ds.source}
                onClick={() => handleDataSourceChange(ds.source)}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                  config.dataSource === ds.source
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card border border-border text-foreground hover:bg-accent'
                )}
              >
                {ds.label}
              </button>
            ))}
          </div>
        </div>

        {/* Metrics Section */}
        <div className="border border-border rounded-lg overflow-hidden">
          <button
            onClick={() => toggleSection('metrics')}
            className="w-full flex items-center justify-between px-4 py-3 bg-card hover:bg-accent transition-colors"
          >
            <span className="text-sm font-medium text-foreground">
              2. Metrics ({config.metrics.length})
              <span className="ml-2 text-xs font-normal text-muted-foreground">What do you want to measure?</span>
            </span>
            <CaretDown
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform',
                expandedSections.metrics && 'rotate-180'
              )}
            />
          </button>
          {expandedSections.metrics && (
            <div className="p-4 space-y-4 bg-background">
              {config.metrics.map((metric, index) => (
                <div key={index} className="grid grid-cols-12 gap-3 items-end">
                  <div className="col-span-3">
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Aggregation
                    </label>
                    <InlineSelect
                      value={metric.aggregation}
                      onChange={(val) => updateMetric(index, { aggregation: val as AggregationType })}
                      options={getAggregationsForFieldType(
                        getField(metric.field)?.type || 'string',
                        getField(metric.field)?.aggregatable || false
                      ).map((agg) => ({
                        value: agg,
                        label: AGGREGATION_LABELS[agg],
                      }))}
                      className="w-full"
                    />
                  </div>
                  <div className="col-span-5">
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Field
                    </label>
                    <InlineSelect
                      value={metric.field}
                      onChange={(val) => updateMetric(index, { field: val })}
                      options={fieldOptions.length > 0 ? fieldOptions : [{ value: '_id', label: 'ID' }]}
                      className="w-full"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={metric.label || ''}
                      onChange={(e) => updateMetric(index, { label: e.target.value })}
                      className="w-full px-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      onClick={() => removeMetric(index)}
                      disabled={config.metrics.length <= 1}
                      className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-red-500 disabled:opacity-50"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={addMetric}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Metric
              </Button>
            </div>
          )}
        </div>

        {/* Filters Section */}
        <div className="border border-border rounded-lg overflow-hidden">
          <button
            onClick={() => toggleSection('filters')}
            className="w-full flex items-center justify-between px-4 py-3 bg-card hover:bg-accent transition-colors"
          >
            <span className="text-sm font-medium text-foreground">
              3. Filters ({config.filters.length})
              <span className="ml-2 text-xs font-normal text-muted-foreground">Optional: Narrow down the data</span>
            </span>
            <CaretDown
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform',
                expandedSections.filters && 'rotate-180'
              )}
            />
          </button>
          {expandedSections.filters && (
            <div className="p-4 space-y-4 bg-background">
              {config.filters.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No filters applied — showing all {config.dataSource}. Add a filter to narrow results (e.g., "Created Date is This Month" or "Status equals Active").
                </p>
              ) : (
                config.filters.map((filter, index) => {
                  const field = getField(filter.field);
                  const operators = getOperatorsForFieldType(field?.type || 'string');
                  const showValueInput =
                    filter.operator !== 'is_null' &&
                    filter.operator !== 'is_not_null' &&
                    filter.operator !== 'relative_date';

                  return (
                    <div key={index} className="grid grid-cols-12 gap-3 items-end">
                      <div className="col-span-3">
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          Field
                        </label>
                        <InlineSelect
                          value={filter.field}
                          onChange={(val) => updateFilter(index, { field: val })}
                          options={filterableFieldOptions.length > 0 ? filterableFieldOptions : [{ value: 'status', label: 'Status' }]}
                          className="w-full"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          Operator
                        </label>
                        <InlineSelect
                          value={filter.operator}
                          onChange={(val) => updateFilter(index, { operator: val as FilterOperator })}
                          options={operators.map((op) => ({
                            value: op,
                            label: FILTER_OPERATOR_LABELS[op],
                          }))}
                          className="w-full"
                        />
                      </div>
                      <div className="col-span-5">
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          Value
                        </label>
                        {filter.operator === 'relative_date' ? (
                          <InlineSelect
                            value={filter.relativeDateOption || 'last_30_days'}
                            onChange={(val) =>
                              updateFilter(index, { relativeDateOption: val as RelativeDateOption })
                            }
                            options={Object.entries(RELATIVE_DATE_LABELS).map(([value, label]) => ({
                              value,
                              label,
                            }))}
                            className="w-full"
                          />
                        ) : showValueInput ? (
                          field?.options ? (
                            <InlineSelect
                              value={filter.value || ''}
                              onChange={(val) => updateFilter(index, { value: val })}
                              options={[
                                { value: '', label: 'Select...' },
                                ...field.options,
                              ]}
                              className="w-full"
                            />
                          ) : (
                            <input
                              type={field?.type === 'number' ? 'number' : 'text'}
                              placeholder="Enter value"
                              value={filter.value || ''}
                              onChange={(e) => updateFilter(index, { value: e.target.value })}
                              className="w-full px-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                            />
                          )
                        ) : (
                          <span className="block px-3 py-2 text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          onClick={() => removeFilter(index)}
                          className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-red-500"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={addFilter}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Filter
              </Button>
            </div>
          )}
        </div>

        {/* Group By Section */}
        <div className="border border-border rounded-lg overflow-hidden">
          <button
            onClick={() => toggleSection('groupBy')}
            className="w-full flex items-center justify-between px-4 py-3 bg-card hover:bg-accent transition-colors"
          >
            <span className="text-sm font-medium text-foreground">
              4. Group By ({config.groupBy?.length || 0})
              <span className="ml-2 text-xs font-normal text-muted-foreground">Optional: Break down by category</span>
            </span>
            <CaretDown
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform',
                expandedSections.groupBy && 'rotate-180'
              )}
            />
          </button>
          {expandedSections.groupBy && (
            <div className="p-4 space-y-4 bg-background">
              {(config.groupBy?.length || 0) === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No grouping — results will show a single total. Add a group to see breakdown (e.g., group by "Status" to see counts per status, or by "Created Date" to see trends over time).
                </p>
              ) : (
                config.groupBy?.map((group, index) => {
                  const field = getField(group.field);
                  const isDateField = field?.type === 'date';

                  return (
                    <div key={index} className="grid grid-cols-12 gap-3 items-end">
                      <div className="col-span-5">
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          Field
                        </label>
                        <InlineSelect
                          value={group.field}
                          onChange={(val) => updateGroupBy(index, { field: val })}
                          options={groupableFieldOptions.length > 0 ? groupableFieldOptions : [{ value: 'status', label: 'Status' }]}
                          className="w-full"
                        />
                      </div>
                      {isDateField && (
                        <div className="col-span-3">
                          <label className="block text-xs font-medium text-muted-foreground mb-1">
                            Time Period
                          </label>
                          <InlineSelect
                            value={group.timeGrouping || 'month'}
                            onChange={(val) =>
                              updateGroupBy(index, { timeGrouping: val as TimeGrouping })
                            }
                            options={Object.entries(TIME_GROUPING_LABELS).map(([value, label]) => ({
                              value,
                              label,
                            }))}
                            className="w-full"
                          />
                        </div>
                      )}
                      <div className={isDateField ? 'col-span-3' : 'col-span-6'}>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          Limit (optional)
                        </label>
                        <input
                          type="number"
                          placeholder="All"
                          value={group.limit || ''}
                          onChange={(e) =>
                            updateGroupBy(index, {
                              limit: e.target.value ? parseInt(e.target.value) : undefined,
                            })
                          }
                          className="w-full px-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          onClick={() => removeGroupBy(index)}
                          className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-red-500"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={addGroupBy}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Group By
              </Button>
            </div>
          )}
        </div>

        {/* Visualization Section */}
        <div className="border border-border rounded-lg overflow-hidden">
          <button
            onClick={() => toggleSection('visualization')}
            className="w-full flex items-center justify-between px-4 py-3 bg-card hover:bg-accent transition-colors"
          >
            <span className="text-sm font-medium text-foreground">
              5. Visualization
              <span className="ml-2 text-xs font-normal text-muted-foreground">How to display results</span>
            </span>
            <CaretDown
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform',
                expandedSections.visualization && 'rotate-180'
              )}
            />
          </button>
          {expandedSections.visualization && (
            <div className="p-4 bg-background">
              <div className="flex flex-wrap gap-2">
                {(Object.entries(CHART_TYPE_LABELS) as [ChartType, string][]).map(
                  ([type, label]) => (
                    <button
                      key={type}
                      onClick={() => handleChartTypeChange(type)}
                      className={cn(
                        'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                        config.chartType === type
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-card border border-border text-foreground hover:bg-accent'
                      )}
                    >
                      {label}
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>

        {/* Results Preview */}
        {result && (
          <div className="border border-border rounded-lg p-4 bg-card">
            <h3 className="text-sm font-medium text-foreground mb-3">
              Results ({result.meta.rowCount} rows, {result.meta.executionTimeMs}ms)
            </h3>
            {result.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">No data found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {Object.keys(result.data[0]).map((key) => (
                        <th
                          key={key}
                          className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground uppercase"
                        >
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.data.slice(0, 10).map((row, i) => (
                      <tr key={i} className="border-b border-border">
                        {Object.values(row).map((value, j) => (
                          <td key={j} className="px-3 py-2 text-foreground">
                            {typeof value === 'number'
                              ? value.toLocaleString()
                              : String(value ?? '-')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {result.data.length > 10 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Showing 10 of {result.data.length} rows
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Save Modal */}
      <Modal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        title={initialReport ? 'Update Report' : 'Save Report'}
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Report Name"
            placeholder="e.g., Monthly Lead Summary"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Description (optional)"
            placeholder="Brief description of what this report shows"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isShared}
                onChange={(e) => setIsShared(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Share with team</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Pin to dashboard</span>
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowSaveModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              isLoading={createReport.isPending || updateReport.isPending}
            >
              {initialReport ? 'Update' : 'Save'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
