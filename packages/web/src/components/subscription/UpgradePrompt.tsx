import { Link } from 'react-router-dom';
import { ArrowUp, Sparkle, X } from '@phosphor-icons/react';
import { useState } from 'react';

interface UpgradePromptProps {
  feature?: string;
  title?: string;
  description?: string;
  variant?: 'banner' | 'card' | 'inline' | 'modal';
  dismissible?: boolean;
  className?: string;
}

export function UpgradePrompt({
  feature,
  title,
  description,
  variant = 'inline',
  dismissible = true,
  className = '',
}: UpgradePromptProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const defaultTitle = feature
    ? `Upgrade to unlock ${feature}`
    : 'Upgrade your plan';

  const defaultDescription = feature
    ? `${feature} is available on higher plans. Upgrade to get access.`
    : 'Get access to more features and higher limits.';

  if (variant === 'banner') {
    return (
      <div className={`bg-gradient-to-r from-primary-600 to-primary-700 text-white px-4 py-3 flex items-center justify-between ${className}`}>
        <div className="flex items-center gap-3">
          <Sparkle className="h-5 w-5" weight="fill" />
          <span className="text-sm font-medium">{title || defaultTitle}</span>
          <span className="text-sm text-white/80 hidden sm:inline">{description || defaultDescription}</span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/settings/billing"
            className="px-3 py-1.5 bg-white text-primary-700 text-sm font-semibold rounded-lg hover:bg-gray-100 transition-colors flex items-center gap-1"
          >
            Upgrade
            <ArrowUp className="h-3 w-3 rotate-45" />
          </Link>
          {dismissible && (
            <button
              onClick={() => setDismissed(true)}
              className="p-1 hover:bg-white/10 rounded transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className={`bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-950 dark:to-primary-900 border border-primary-200 dark:border-primary-800 rounded-xl p-6 ${className}`}>
        {dismissible && (
          <button
            onClick={() => setDismissed(true)}
            className="absolute top-4 right-4 p-1 text-primary-400 hover:text-primary-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <div className="flex items-start gap-4">
          <div className="p-3 bg-primary-600 rounded-xl">
            <Sparkle className="h-6 w-6 text-white" weight="fill" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-primary-900 dark:text-primary-100">{title || defaultTitle}</h3>
            <p className="text-sm text-primary-700 dark:text-primary-300 mt-1">{description || defaultDescription}</p>
            <Link
              to="/settings/billing"
              className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
            >
              View Plans
              <ArrowUp className="h-4 w-4 rotate-45" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Default inline variant
  return (
    <div className={`flex items-center gap-2 px-3 py-2 bg-primary-50 dark:bg-primary-950 border border-primary-200 dark:border-primary-800 rounded-lg text-sm ${className}`}>
      <Sparkle className="h-4 w-4 text-primary-600" weight="fill" />
      <span className="text-primary-700 dark:text-primary-300">{title || defaultTitle}</span>
      <Link
        to="/settings/billing"
        className="ml-auto text-primary-600 dark:text-primary-400 font-semibold hover:underline flex items-center gap-1"
      >
        Upgrade
        <ArrowUp className="h-3 w-3 rotate-45" />
      </Link>
      {dismissible && (
        <button
          onClick={() => setDismissed(true)}
          className="p-1 text-primary-400 hover:text-primary-600 transition-colors"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

// Limit warning component
interface LimitWarningProps {
  type: 'users' | 'contacts' | 'storage' | 'esignatures';
  current: number;
  limit: number | 'Unlimited';
  className?: string;
}

export function LimitWarning({ type, current, limit, className = '' }: LimitWarningProps) {
  if (limit === 'Unlimited' || limit === Infinity) return null;

  const percentage = (current / (limit as number)) * 100;
  const isNearLimit = percentage >= 80;
  const isAtLimit = current >= (limit as number);

  if (!isNearLimit) return null;

  const typeLabels = {
    users: 'users',
    contacts: 'contacts',
    storage: 'GB storage',
    esignatures: 'e-signatures this month',
  };

  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-lg ${
      isAtLimit
        ? 'bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800'
        : 'bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800'
    } ${className}`}>
      <div className="flex-1">
        <p className={`text-sm font-medium ${isAtLimit ? 'text-red-700 dark:text-red-300' : 'text-yellow-700 dark:text-yellow-300'}`}>
          {isAtLimit ? `You've reached your ${type} limit` : `Approaching ${type} limit`}
        </p>
        <p className={`text-xs mt-0.5 ${isAtLimit ? 'text-red-600 dark:text-red-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
          {current} of {limit} {typeLabels[type]} used ({Math.round(percentage)}%)
        </p>
      </div>
      <Link
        to="/settings/billing"
        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
          isAtLimit
            ? 'bg-red-600 text-white hover:bg-red-700'
            : 'bg-yellow-600 text-white hover:bg-yellow-700'
        }`}
      >
        Upgrade
      </Link>
    </div>
  );
}

// Trial banner component
interface TrialBannerProps {
  daysRemaining: number;
  dismissible?: boolean;
}

export function TrialBanner({ daysRemaining, dismissible = true }: TrialBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || daysRemaining <= 0) return null;

  const urgency = daysRemaining <= 3 ? 'urgent' : daysRemaining <= 7 ? 'warning' : 'info';

  const colors = {
    urgent: 'from-red-600 to-red-700',
    warning: 'from-yellow-600 to-yellow-700',
    info: 'from-blue-600 to-blue-700',
  };

  return (
    <div className={`bg-gradient-to-r ${colors[urgency]} text-white px-4 py-2 flex items-center justify-center gap-3`}>
      <span className="text-sm font-medium">
        {daysRemaining === 1
          ? 'Last day of your free trial!'
          : `${daysRemaining} days left in your free trial`}
      </span>
      <Link
        to="/settings/billing"
        className="px-3 py-1 bg-white/20 hover:bg-white/30 text-sm font-semibold rounded transition-colors"
      >
        Add payment method
      </Link>
      {dismissible && (
        <button
          onClick={() => setDismissed(true)}
          className="p-1 hover:bg-white/10 rounded transition-colors ml-2"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
