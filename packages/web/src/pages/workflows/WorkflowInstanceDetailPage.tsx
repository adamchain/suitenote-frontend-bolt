import { useParams, useNavigate, Link } from 'react-router-dom';
import { useWorkflowInstance, useCancelWorkflow } from '../../services/workflows.api';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { WorkflowStatusBadge, WorkflowStepProgress } from '../../components/workflows';
import { formatDateTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { ArrowLeft, Calendar, Clock, XCircle } from '@phosphor-icons/react';

export default function WorkflowInstanceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: instance, isLoading } = useWorkflowInstance(id!);
  const cancelMutation = useCancelWorkflow();

  if (isLoading) {
    return <PageLoader />;
  }

  if (!instance) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-semibold text-gray-900">Workflow not found</h2>
        <p className="mt-2 text-sm text-gray-500">The workflow you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/workflows')} className="mt-4">
          Back to Workflows
        </Button>
      </div>
    );
  }

  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync({ instanceId: instance._id, reason: 'Cancelled by user' });
      toast.success('Workflow cancelled');
    } catch (error) {
      toast.error('Failed to cancel workflow');
    }
  };

  // Map steps to the format expected by WorkflowStepProgress
  const steps = instance.steps?.map((step) => ({
    id: step.stepId,
    name: step.stepName || step.stepId,
    status: step.status as 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed',
  })) || [];

  const completedSteps = steps.filter((s) => s.status === 'completed').length;
  const totalSteps = steps.length;
  const progressPercentage = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        to="/workflows"
        className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-4"
      >
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back to Workflows
      </Link>

      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-6 mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <WorkflowStatusBadge status={instance.status} />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">{instance.templateName || 'Workflow'}</h1>
            <p className="mt-1 text-gray-500 capitalize">{instance.subjectType}</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-500">Progress</span>
            <span className="font-semibold">{progressPercentage}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-600 rounded-full transition-all"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        {/* Action Buttons */}
        {instance.status === 'active' && (
          <div className="flex gap-2 pt-4 border-t border-gray-300">
            <Button
              variant="outline"
              onClick={handleCancel}
              isLoading={cancelMutation.isPending}
              leftIcon={<XCircle className="h-4 w-4" />}
            >
              Cancel Workflow
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Steps */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Workflow Steps</CardTitle>
            </CardHeader>
            <CardContent>
              {steps.length > 0 ? (
                <WorkflowStepProgress steps={steps} />
              ) : (
                <p className="text-gray-500">No steps found</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Details Card */}
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-gray-500">Started</label>
                <div className="flex items-center mt-1 text-gray-900">
                  <Calendar className="h-4 w-4 mr-2" />
                  {formatDateTime(instance.startedAt)}
                </div>
              </div>

              {instance.completedAt && (
                <div>
                  <label className="text-sm font-semibold text-gray-500">Completed</label>
                  <div className="flex items-center mt-1 text-gray-900">
                    <Clock className="h-4 w-4 mr-2" />
                    {formatDateTime(instance.completedAt)}
                  </div>
                </div>
              )}

              {instance.dueDate && (
                <div>
                  <label className="text-sm font-semibold text-gray-500">Due Date</label>
                  <div className="flex items-center mt-1 text-gray-900">
                    <Calendar className="h-4 w-4 mr-2" />
                    {formatDateTime(instance.dueDate)}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Items */}
          {instance.subjectId && (
            <Card>
              <CardHeader>
                <CardTitle>Related</CardTitle>
              </CardHeader>
              <CardContent>
                <Link
                  to={`/${instance.subjectType}s/${instance.subjectId}`}
                  className="block p-2 rounded-lg hover:bg-gray-50 text-sm text-primary-600 hover:text-primary-700 capitalize"
                >
                  View {instance.subjectType}
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
