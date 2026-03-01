import { useState } from 'react';
import { X, Info, Warning, WarningCircle, Wrench } from '@phosphor-icons/react';
import { useActiveSystemAlerts, type SystemAlert } from '../../services/systemAlerts.api';
import { cn } from '../../lib/utils';

// Get dismissed alert IDs from localStorage
const getDismissedAlerts = (): string[] => {
  try {
    const stored = localStorage.getItem('dismissed-system-alerts');
    if (stored) return JSON.parse(stored);
  } catch {}
  return [];
};

// Save dismissed alert ID to localStorage
const dismissAlert = (alertId: string) => {
  const dismissed = getDismissedAlerts();
  if (!dismissed.includes(alertId)) {
    dismissed.push(alertId);
    localStorage.setItem('dismissed-system-alerts', JSON.stringify(dismissed));
  }
};

// Alert type configurations
const alertTypeConfig: Record<
  SystemAlert['type'],
  {
    bgClass: string;
    textClass: string;
    borderClass: string;
    icon: React.ElementType;
  }
> = {
  info: {
    bgClass: 'bg-blue-500/10',
    textClass: 'text-blue-600 dark:text-blue-400',
    borderClass: 'border-blue-500/20',
    icon: Info,
  },
  warning: {
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-600 dark:text-amber-400',
    borderClass: 'border-amber-500/20',
    icon: Warning,
  },
  error: {
    bgClass: 'bg-red-500/10',
    textClass: 'text-red-600 dark:text-red-400',
    borderClass: 'border-red-500/20',
    icon: WarningCircle,
  },
  maintenance: {
    bgClass: 'bg-purple-500/10',
    textClass: 'text-purple-600 dark:text-purple-400',
    borderClass: 'border-purple-500/20',
    icon: Wrench,
  },
};

interface AlertDetailModalProps {
  alert: SystemAlert;
  onClose: () => void;
}

function AlertDetailModal({ alert, onClose }: AlertDetailModalProps) {
  const config = alertTypeConfig[alert.type];
  const Icon = config.icon;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className={cn(
          'bg-card border rounded-xl max-w-lg w-full shadow-lg',
          config.borderClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={cn('flex items-center gap-3 px-6 py-4 border-b', config.borderClass)}>
          <div className={cn('p-2 rounded-lg', config.bgClass)}>
            <Icon className={cn('h-5 w-5', config.textClass)} weight="fill" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-foreground">{alert.title}</h2>
            <p className={cn('text-xs capitalize', config.textClass)}>{alert.type}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          <p className="text-foreground whitespace-pre-wrap">{alert.message}</p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export function SystemAlertBanner() {
  const { data: alerts, isLoading } = useActiveSystemAlerts();
  const [dismissedIds, setDismissedIds] = useState<string[]>(getDismissedAlerts);
  const [selectedAlert, setSelectedAlert] = useState<SystemAlert | null>(null);

  // Filter out dismissed alerts
  const visibleAlerts = alerts?.filter(
    (alert) => !dismissedIds.includes(alert._id)
  ) || [];

  // Get the most important alert to display (error > warning > maintenance > info)
  const priorityOrder: SystemAlert['type'][] = ['error', 'warning', 'maintenance', 'info'];
  const sortedAlerts = [...visibleAlerts].sort(
    (a, b) => priorityOrder.indexOf(a.type) - priorityOrder.indexOf(b.type)
  );
  const currentAlert = sortedAlerts[0];

  const handleDismiss = (alertId: string) => {
    dismissAlert(alertId);
    setDismissedIds([...dismissedIds, alertId]);
  };

  if (isLoading || !currentAlert) {
    return null;
  }

  const config = alertTypeConfig[currentAlert.type];
  const Icon = config.icon;

  return (
    <>
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-2 border-b cursor-pointer transition-colors',
          config.bgClass,
          config.borderClass,
          'hover:opacity-90'
        )}
        onClick={() => setSelectedAlert(currentAlert)}
      >
        <Icon className={cn('h-4 w-4 flex-shrink-0', config.textClass)} weight="fill" />
        <div className="flex-1 min-w-0">
          <span className={cn('text-sm font-medium', config.textClass)}>
            {currentAlert.title}
          </span>
          {currentAlert.message.length <= 80 && (
            <span className={cn('text-sm ml-2', config.textClass, 'opacity-80')}>
              — {currentAlert.message}
            </span>
          )}
        </div>
        {sortedAlerts.length > 1 && (
          <span className={cn('text-xs px-2 py-0.5 rounded-full', config.bgClass, config.textClass)}>
            +{sortedAlerts.length - 1} more
          </span>
        )}
        {currentAlert.dismissible && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDismiss(currentAlert._id);
            }}
            className={cn(
              'p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors',
              config.textClass
            )}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Detail Modal */}
      {selectedAlert && (
        <AlertDetailModal
          alert={selectedAlert}
          onClose={() => setSelectedAlert(null)}
        />
      )}
    </>
  );
}

export default SystemAlertBanner;
