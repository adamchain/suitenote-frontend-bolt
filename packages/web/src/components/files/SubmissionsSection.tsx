import { useState } from 'react';
import { Button } from '../ui/Button';
import {
  useDocuSealSubmissions,
  useSyncDocuSealSubmission,
  useSubmissionDocuments,
} from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import { formatRelativeTime } from '../../lib/utils';
import type { DocuSealSubmission } from '@standard/shared';
import { ArrowSquareOut, ArrowsClockwise, CheckCircle, Clock, Download, Eye, FilePdf, FileText, PaperPlaneTilt, User, WarningCircle, X } from '@phosphor-icons/react';

interface SubmissionsSectionProps {
  onClose: () => void;
}

type StatusFilter = 'all' | 'pending' | 'awaiting' | 'completed' | 'expired';

const statusConfig = {
  pending: { label: 'Pending', className: 'bg-yellow-100 text-yellow-700', icon: Clock },
  awaiting: { label: 'Awaiting', className: 'bg-primary-100 text-primary-600', icon: PaperPlaneTilt },
  completed: { label: 'Completed', className: 'bg-green-100 text-green-700', icon: CheckCircle },
  expired: { label: 'Expired', className: 'bg-gray-100 text-gray-500', icon: WarningCircle },
};

function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}

function ViewDocumentsModal({ submission, onClose }: { submission: DocuSealSubmission; onClose: () => void }) {
  const { data, isLoading, refetch } = useSubmissionDocuments(submission._id);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Signed Documents</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4">
          {/* Submission Info */}
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm font-medium text-gray-900">{submission.templateName}</p>
            <p className="text-xs text-gray-500 mt-1">
              Completed {submission.completedAt ? formatRelativeTime(submission.completedAt) : 'N/A'}
            </p>
          </div>

          {/* Signers */}
          <div className="mb-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Signers</h4>
            <div className="space-y-2">
              {submission.submitters.map((submitter, index) => (
                <div key={index} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-gray-400" />
                    <span className="text-gray-700">{submitter.name || submitter.email}</span>
                    <span className="text-xs text-gray-400">({submitter.role})</span>
                  </div>
                  {submitter.status === 'completed' && (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Documents */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium text-gray-700">Documents</h4>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => refetch()}
                isLoading={isLoading}
              >
                <ArrowsClockwise className="h-4 w-4" />
              </Button>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
              </div>
            ) : data?.documentUrls && data.documentUrls.length > 0 ? (
              <div className="space-y-2">
                {data.documentUrls.map((url, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-primary-600" />
                      <span className="text-sm text-gray-700">
                        Signed Document {data.documentUrls.length > 1 ? index + 1 : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded transition-colors"
                        title="View document"
                      >
                        <Eye className="h-4 w-4" />
                      </a>
                      <a
                        href={url}
                        download
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded transition-colors"
                        title="Download document"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 py-4 text-center">
                No documents available yet. Try refreshing.
              </p>
            )}
          </div>

          {/* Audit Log */}
          {submission.auditLogUrl && (
            <div className="mt-4 pt-4 border-t">
              <a
                href={submission.auditLogUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
              >
                View Audit Log
                <ArrowSquareOut className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t bg-gray-50 flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export function SubmissionsSection({ onClose }: SubmissionsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedSubmission, setSelectedSubmission] = useState<DocuSealSubmission | null>(null);

  const { data: submissions = [], isLoading, refetch } = useDocuSealSubmissions(
    statusFilter !== 'all' ? { status: statusFilter } : undefined
  );
  const syncMutation = useSyncDocuSealSubmission();

  const handleSync = async (submissionId: string) => {
    try {
      await syncMutation.mutateAsync(submissionId);
      toast.success('Submission synced');
      refetch();
    } catch (error) {
      toast.error('Failed to sync submission');
    }
  };

  const filterButtons: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'awaiting', label: 'Awaiting' },
    { value: 'completed', label: 'Completed' },
    { value: 'expired', label: 'Expired' },
  ];

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Signature Submissions</h2>
            <p className="text-sm text-gray-500 mt-1">
              Track documents sent for signature and download completed ones.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => refetch()}
              isLoading={isLoading}
              leftIcon={<ArrowsClockwise className="h-4 w-4" />}
            >
              Refresh
            </Button>
            <Button size="sm" variant="secondary" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          {filterButtons.map((filter) => (
            <button
              key={filter.value}
              onClick={() => setStatusFilter(filter.value)}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                statusFilter === filter.value
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* Submissions List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
        ) : submissions.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <FilePdf className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-2">No submissions found</p>
            <p className="text-sm text-gray-500">
              {statusFilter !== 'all'
                ? `No ${statusFilter} submissions. Try a different filter.`
                : 'Send a template for signature to see submissions here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {submissions.map((submission) => (
              <div
                key={submission._id}
                className="p-4 bg-white border border-gray-300 rounded-lg hover:border-gray-300 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="font-medium text-gray-900">{submission.templateName}</h4>
                      <StatusBadge status={submission.status} />
                    </div>

                    {/* Submitters */}
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600 mb-2">
                      {submission.submitters.map((submitter, index) => (
                        <span key={index} className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {submitter.name || submitter.email}
                          {submitter.status === 'completed' && (
                            <CheckCircle className="h-3 w-3 text-green-500" />
                          )}
                        </span>
                      ))}
                    </div>

                    {/* Dates */}
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>Sent {formatRelativeTime(submission.createdAt)}</span>
                      {submission.completedAt && (
                        <span className="text-green-600">
                          Completed {formatRelativeTime(submission.completedAt)}
                        </span>
                      )}
                      {submission.expireAt && submission.status !== 'completed' && (
                        <span>
                          Expires {formatRelativeTime(submission.expireAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 ml-4">
                    {submission.status === 'completed' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setSelectedSubmission(submission)}
                        leftIcon={<Eye className="h-4 w-4" />}
                      >
                        View
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleSync(submission._id)}
                      isLoading={syncMutation.isPending}
                      title="Sync status"
                    >
                      <ArrowsClockwise className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* View Documents Modal */}
      {selectedSubmission && (
        <ViewDocumentsModal
          submission={selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
        />
      )}
    </>
  );
}
