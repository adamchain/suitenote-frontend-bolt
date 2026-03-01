import { useState } from 'react';
import { format } from 'date-fns';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ModulePage } from '../../components/modules/_shared';
import {
  useSavedReports,
  useRunSavedReport,
  useDeleteSavedReport,
  DATA_SOURCE_LABELS,
  CHART_TYPE_LABELS,
  type SavedReport,
  type ReportResult,
} from '../../services/customReports.api';
import {
  Plus,
  Play,
  PencilSimple,
  Trash,
  PushPin,
  UsersThree,
  ChartBar,
} from '@phosphor-icons/react';
import { ReportBuilder, ReportVisualization } from '../../components/reports';
import { toast } from '../../stores/notificationStore';

export default function ReportsPage() {
  const [showReportBuilder, setShowReportBuilder] = useState(false);
  const [editingReport, setEditingReport] = useState<SavedReport | null>(null);
  const [viewingResult, setViewingResult] = useState<{ report: SavedReport; result: ReportResult } | null>(null);

  // Custom reports data
  const { data: savedReports, isLoading: loadingSavedReports } = useSavedReports({ includeShared: true });
  const runReport = useRunSavedReport();
  const deleteReport = useDeleteSavedReport();

  // Handlers
  const handleRunReport = async (report: SavedReport) => {
    try {
      const result = await runReport.mutateAsync(report._id);
      setViewingResult({ report, result });
    } catch {
      toast.error('Failed to run report');
    }
  };

  const handleDeleteReport = async (report: SavedReport) => {
    if (!window.confirm(`Delete "${report.name}"?`)) return;
    try {
      await deleteReport.mutateAsync(report._id);
      toast.success('Report deleted');
    } catch {
      toast.error('Failed to delete report');
    }
  };

  const handleEditReport = (report: SavedReport) => {
    setEditingReport(report);
    setShowReportBuilder(true);
  };

  // Separate pinned and regular reports
  const pinnedReports = savedReports?.filter((r) => r.isPinned) || [];
  const otherReports = savedReports?.filter((r) => !r.isPinned) || [];

  return (
    <ModulePage
      title="Reports"
      contentClassName="p-6"
      actions={
        <Button
          onClick={() => {
            setEditingReport(null);
            setShowReportBuilder(true);
          }}
          leftIcon={<Plus className="h-4 w-4" />}
        >
          Create Report
        </Button>
      }
    >
        <div className="space-y-6">
          {/* Pinned Reports */}
          {pinnedReports.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <PushPin className="h-4 w-4" />
                Pinned Reports
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pinnedReports.map((report) => (
                  <ReportCard
                    key={report._id}
                    report={report}
                    onRun={() => handleRunReport(report)}
                    onEdit={() => handleEditReport(report)}
                    onDelete={() => handleDeleteReport(report)}
                    isRunning={runReport.isPending}
                  />
                ))}
              </div>
            </div>
          )}

          {/* All Reports */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <ChartBar className="h-4 w-4" />
              {pinnedReports.length > 0 ? 'All Reports' : 'Your Reports'}
            </h3>
            {loadingSavedReports ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
              </div>
            ) : otherReports.length === 0 && pinnedReports.length === 0 ? (
              <Card>
                <CardContent className="py-12">
                  <div className="text-center">
                    <ChartBar className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                    <h3 className="text-lg font-semibold text-foreground mb-1">No reports yet</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Create custom reports to analyze any data in your system
                    </p>
                    <Button
                      onClick={() => {
                        setEditingReport(null);
                        setShowReportBuilder(true);
                      }}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Create Your First Report
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {otherReports.map((report) => (
                  <ReportCard
                    key={report._id}
                    report={report}
                    onRun={() => handleRunReport(report)}
                    onEdit={() => handleEditReport(report)}
                    onDelete={() => handleDeleteReport(report)}
                    isRunning={runReport.isPending}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

      <Modal
        isOpen={showReportBuilder}
        onClose={() => {
          setShowReportBuilder(false);
          setEditingReport(null);
        }}
        title=""
        size="xl"
      >
        <ReportBuilder
          initialReport={editingReport || undefined}
          onClose={() => {
            setShowReportBuilder(false);
            setEditingReport(null);
          }}
          onSuccess={() => {
            setShowReportBuilder(false);
            setEditingReport(null);
          }}
        />
      </Modal>

      {/* Report Result Modal */}
      <Modal
        isOpen={!!viewingResult}
        onClose={() => setViewingResult(null)}
        title={viewingResult?.report.name || 'Report Results'}
        size="xl"
      >
        {viewingResult && (
          <div className="space-y-4">
            {viewingResult.report.description && (
              <p className="text-sm text-muted-foreground">{viewingResult.report.description}</p>
            )}
            <ReportVisualization
              result={viewingResult.result}
              chartType={viewingResult.report.config.chartType}
              height={400}
            />
            <div className="text-xs text-muted-foreground text-right">
              {viewingResult.result.meta.rowCount} rows • {viewingResult.result.meta.executionTimeMs}ms
            </div>
          </div>
        )}
      </Modal>
    </ModulePage>
  );
}

// Report Card Component
function ReportCard({
  report,
  onRun,
  onEdit,
  onDelete,
  isRunning,
}: {
  report: SavedReport;
  onRun: () => void;
  onEdit: () => void;
  onDelete: () => void;
  isRunning: boolean;
}) {
  return (
    <Card className="group hover:border-primary/50 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-foreground truncate">{report.name}</h4>
            {report.description && (
              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{report.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1 ml-2">
            {report.isPinned && <PushPin className="h-4 w-4 text-primary" />}
            {report.isShared && <UsersThree className="h-4 w-4 text-muted-foreground" />}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
          <span className="px-2 py-0.5 bg-muted rounded">{DATA_SOURCE_LABELS[report.config.dataSource]}</span>
          <span>•</span>
          <span>{CHART_TYPE_LABELS[report.config.chartType]}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={onRun}
            isLoading={isRunning}
            leftIcon={<Play className="h-3.5 w-3.5" />}
            className="flex-1"
          >
            Run
          </Button>
          <button
            onClick={onEdit}
            className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
            title="Edit"
          >
            <PencilSimple className="h-4 w-4" />
          </button>
          <button
            onClick={onDelete}
            className="p-2 hover:bg-red-500/10 rounded text-muted-foreground hover:text-red-500"
            title="Delete"
          >
            <Trash className="h-4 w-4" />
          </button>
        </div>

        {report.lastRunAt && (
          <p className="text-xs text-muted-foreground mt-2">
            Last run: {format(new Date(report.lastRunAt), 'MMM d, yyyy h:mm a')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
