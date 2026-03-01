/**
 * Import Progress Step
 * Shows real-time import progress
 */

import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/Button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useImportJobStatus, useCancelImportJob } from '@/services/import.api';
import {
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Ban,
} from 'lucide-react';

interface ImportProgressStepProps {
  jobId: string;
  onComplete: () => void;
}

export function ImportProgressStep({ jobId, onComplete }: ImportProgressStepProps) {
  const { data: status, isLoading } = useImportJobStatus(jobId);
  const cancelJob = useCancelImportJob();

  if (isLoading || !status) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground mt-2">Loading...</p>
      </div>
    );
  }

  const isProcessing = status.status === 'processing' || status.status === 'pending' || status.status === 'validating';
  const isComplete = status.status === 'completed';
  const isFailed = status.status === 'failed';
  const isCancelled = status.status === 'cancelled';

  const handleCancel = async () => {
    try {
      await cancelJob.mutateAsync(jobId);
    } catch (error) {
      console.error('Failed to cancel job:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status header */}
      <div className="flex items-center gap-3">
        {isProcessing && (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <div>
              <h3 className="font-medium">Importing...</h3>
              <p className="text-sm text-muted-foreground">
                Please wait while we process your data
              </p>
            </div>
          </>
        )}
        {isComplete && (
          <>
            <CheckCircle2 className="h-6 w-6 text-green-500" />
            <div>
              <h3 className="font-medium text-green-700 dark:text-green-400">
                Import Complete
              </h3>
              <p className="text-sm text-muted-foreground">
                Your data has been imported successfully
              </p>
            </div>
          </>
        )}
        {isFailed && (
          <>
            <XCircle className="h-6 w-6 text-red-500" />
            <div>
              <h3 className="font-medium text-red-700 dark:text-red-400">
                Import Failed
              </h3>
              <p className="text-sm text-muted-foreground">
                There was an error processing your data
              </p>
            </div>
          </>
        )}
        {isCancelled && (
          <>
            <Ban className="h-6 w-6 text-yellow-500" />
            <div>
              <h3 className="font-medium text-yellow-700 dark:text-yellow-400">
                Import Cancelled
              </h3>
              <p className="text-sm text-muted-foreground">
                The import was cancelled
              </p>
            </div>
          </>
        )}
      </div>

      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span>
            {status.processedRecords.toLocaleString()} of {status.totalRecords.toLocaleString()} records
          </span>
          <span>{status.progress}%</span>
        </div>
        <Progress value={status.progress} className="h-2" />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="text-center p-3 bg-muted/50 rounded-lg">
          <div className="text-2xl font-bold text-green-600">
            {status.successCount.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground">Imported</div>
        </div>
        <div className="text-center p-3 bg-muted/50 rounded-lg">
          <div className="text-2xl font-bold text-red-600">
            {status.failureCount.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground">Failed</div>
        </div>
        <div className="text-center p-3 bg-muted/50 rounded-lg">
          <div className="text-2xl font-bold text-yellow-600">
            {status.skippedCount.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground">Skipped</div>
        </div>
        <div className="text-center p-3 bg-muted/50 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">
            {status.duplicateCount.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground">Duplicates</div>
        </div>
      </div>

      {/* Errors preview */}
      {status.errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="font-medium mb-2">
              {status.errors.length} error{status.errors.length > 1 ? 's' : ''} occurred:
            </div>
            <ul className="text-sm space-y-1 max-h-32 overflow-y-auto">
              {status.errors.slice(0, 5).map((error, i) => (
                <li key={i}>
                  Row {error.row}: {error.message}
                </li>
              ))}
              {status.errors.length > 5 && (
                <li className="text-muted-foreground">
                  ...and {status.errors.length - 5} more errors
                </li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Elapsed time */}
      {status.startedAt && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>
            Started {new Date(status.startedAt).toLocaleTimeString()}
            {status.completedAt && (
              <> • Completed {new Date(status.completedAt).toLocaleTimeString()}</>
            )}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-4">
        {isProcessing && (
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={cancelJob.isPending}
          >
            {cancelJob.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Ban className="h-4 w-4 mr-2" />
            )}
            Cancel Import
          </Button>
        )}
        {(isComplete || isFailed || isCancelled) && (
          <Button onClick={onComplete}>
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}

export default ImportProgressStep;
