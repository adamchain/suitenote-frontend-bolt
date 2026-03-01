/**
 * Import Complete Step
 * Shows final results and next actions
 */

import { Button } from '@/components/ui/Button';
import { ImportJobStatus, ImportEntityType } from '@/services/import.api';
import {
  XCircle,
  AlertTriangle,
  Download,
  Plus,
  ExternalLink,
  PartyPopper,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ImportCompleteStepProps {
  status: ImportJobStatus;
  entityType: ImportEntityType;
  onClose: () => void;
  onImportMore: () => void;
}

// Entity list URLs
const ENTITY_URLS: Record<ImportEntityType, string> = {
  contacts: '/contacts',
  leads: '/crm/leads',
  deals: '/crm/deals',
  tasks: '/tasks',
  services: '/services',
  assets: '/assets',
};

export function ImportCompleteStep({
  status,
  entityType,
  onClose,
  onImportMore,
}: ImportCompleteStepProps) {
  const navigate = useNavigate();

  const isSuccess = status.status === 'completed' && status.failureCount === 0;
  const isPartialSuccess = status.status === 'completed' && status.failureCount > 0;
  const isFailed = status.status === 'failed';
  const isCancelled = status.status === 'cancelled';

  const handleViewRecords = () => {
    const url = ENTITY_URLS[entityType];
    if (url) {
      navigate(url);
      onClose();
    }
  };

  const handleDownloadErrors = () => {
    if (status.errors.length === 0) return;

    // Create CSV content
    const headers = ['Row', 'Field', 'Error', 'Value'];
    const rows = status.errors.map((e) => [
      e.row.toString(),
      e.field || '',
      e.message,
      e.value?.toString() || '',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-errors-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Success state */}
      {isSuccess && (
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
            <PartyPopper className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
          <h3 className="text-xl font-semibold text-green-700 dark:text-green-400">
            Import Successful!
          </h3>
          <p className="text-muted-foreground mt-2">
            All {status.successCount.toLocaleString()} {entityType} have been imported.
          </p>
        </div>
      )}

      {/* Partial success state */}
      {isPartialSuccess && (
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-yellow-100 dark:bg-yellow-900/30 mb-4">
            <AlertTriangle className="h-8 w-8 text-yellow-600 dark:text-yellow-400" />
          </div>
          <h3 className="text-xl font-semibold text-yellow-700 dark:text-yellow-400">
            Import Completed with Errors
          </h3>
          <p className="text-muted-foreground mt-2">
            {status.successCount.toLocaleString()} {entityType} imported,{' '}
            {status.failureCount.toLocaleString()} failed.
          </p>
        </div>
      )}

      {/* Failed state */}
      {isFailed && (
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 mb-4">
            <XCircle className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>
          <h3 className="text-xl font-semibold text-red-700 dark:text-red-400">
            Import Failed
          </h3>
          <p className="text-muted-foreground mt-2">
            The import could not be completed. Please check the errors and try again.
          </p>
        </div>
      )}

      {/* Cancelled state */}
      {isCancelled && (
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 mb-4">
            <XCircle className="h-8 w-8 text-gray-500" />
          </div>
          <h3 className="text-xl font-semibold">Import Cancelled</h3>
          <p className="text-muted-foreground mt-2">
            The import was cancelled. {status.successCount.toLocaleString()} {entityType} were imported before cancellation.
          </p>
        </div>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {status.successCount.toLocaleString()}
          </div>
          <div className="text-xs text-green-700 dark:text-green-300">Imported</div>
        </div>
        <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">
            {status.failureCount.toLocaleString()}
          </div>
          <div className="text-xs text-red-700 dark:text-red-300">Failed</div>
        </div>
        <div className="text-center p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
          <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {status.skippedCount.toLocaleString()}
          </div>
          <div className="text-xs text-yellow-700 dark:text-yellow-300">Skipped</div>
        </div>
        <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
            {status.duplicateCount.toLocaleString()}
          </div>
          <div className="text-xs text-blue-700 dark:text-blue-300">Duplicates</div>
        </div>
      </div>

      {/* Error download */}
      {status.errors.length > 0 && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div>
              <h4 className="font-medium text-red-900 dark:text-red-100">
                {status.errors.length} Error{status.errors.length > 1 ? 's' : ''} Occurred
              </h4>
              <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                Download the error report to see which records failed and why.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadErrors}
              className="border-red-300 dark:border-red-700 text-red-700 dark:text-red-300"
            >
              <Download className="h-4 w-4 mr-2" />
              Download Errors
            </Button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row justify-center gap-3 pt-4">
        {status.successCount > 0 && (
          <Button onClick={handleViewRecords}>
            <ExternalLink className="h-4 w-4 mr-2" />
            View {entityType.charAt(0).toUpperCase() + entityType.slice(1)}
          </Button>
        )}
        <Button variant="outline" onClick={onImportMore}>
          <Plus className="h-4 w-4 mr-2" />
          Import More
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}

export default ImportCompleteStep;
