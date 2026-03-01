import { cn } from '../../lib/utils';
import { CheckCircle, Circle, Clock, Warning, XCircle } from '@phosphor-icons/react';

interface Step {
  id: string;
  name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
}

interface WorkflowStepProgressProps {
  steps: Step[];
  className?: string;
}

export function WorkflowStepProgress({ steps, className }: WorkflowStepProgressProps) {
  const getStepIcon = (step: Step) => {
    switch (step.status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'in_progress':
        return <Clock className="h-5 w-5 text-primary-500" />;
      case 'skipped':
        return <XCircle className="h-5 w-5 text-gray-400" />;
      case 'failed':
        return <Warning className="h-5 w-5 text-red-600" />;
      default:
        return <Circle className="h-5 w-5 text-gray-300" />;
    }
  };

  return (
    <div className={cn('', className)}>
      <ol className="overflow-hidden">
        {steps.map((step, index) => (
          <li key={step.id} className={cn(index !== steps.length - 1 && 'pb-4')}>
            <div className="relative flex items-start group">
              {/* Connector line */}
              {index !== steps.length - 1 && (
                <span
                  className={cn(
                    'absolute left-2.5 top-6 -ml-px h-full w-0.5',
                    step.status === 'completed' ? 'bg-green-600' : 'bg-gray-200'
                  )}
                />
              )}

              {/* Step icon */}
              <span className="relative flex items-center justify-center flex-shrink-0">
                {getStepIcon(step)}
              </span>

              {/* Step content */}
              <span className="ml-3 flex min-w-0 flex-col">
                <span
                  className={cn(
                    'text-sm font-semibold',
                    step.status === 'in_progress' && 'text-primary-500',
                    step.status === 'completed' && 'text-green-600',
                    step.status === 'pending' && 'text-gray-500',
                    step.status === 'skipped' && 'text-gray-400 line-through',
                    step.status === 'failed' && 'text-red-600'
                  )}
                >
                  {step.name}
                </span>
                {step.status === 'in_progress' && (
                  <span className="text-xs text-primary-500">In progress</span>
                )}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
