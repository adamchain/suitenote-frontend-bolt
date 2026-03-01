import { Link } from 'react-router-dom';
import { X, Warning, Sparkle, CheckCircle, ArrowRight, ShieldCheck } from '@phosphor-icons/react';
import { useTrialStatus } from '../../hooks/useSubscription';
import { cn } from '../../lib/utils';

export function TrialBanner() {
  const {
    needsSubscription,
    trialExpired,
    daysRemaining,
    dismissed,
    dismissBanner,
    isDismissing,
    isLoading,
  } = useTrialStatus();

  // Don't show if loading, no subscription needed, or already dismissed
  if (isLoading || !needsSubscription || dismissed || trialExpired) {
    return null;
  }

  // Determine urgency
  const isUrgent = daysRemaining !== null && daysRemaining <= 2;
  const isWarning = daysRemaining !== null && daysRemaining <= 5;

  const getMessage = () => {
    if (daysRemaining === null) return 'Start your subscription';
    if (daysRemaining === 0) return 'Your free trial ends today!';
    if (daysRemaining === 1) return 'Your free trial ends tomorrow!';
    return `${daysRemaining} days left in your free trial`;
  };

  return (
    <div
      className={cn(
        "px-4 py-2.5 flex items-center justify-center gap-3 relative",
        isUrgent
          ? "bg-gradient-to-r from-red-600 to-red-500 text-white"
          : isWarning
          ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white"
          : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
      )}
    >
      <div className="flex items-center gap-2">
        {isUrgent ? (
          <Warning className="h-4 w-4" weight="fill" />
        ) : (
          <Sparkle className="h-4 w-4" weight="fill" />
        )}
        <span className="text-sm font-medium">{getMessage()}</span>
      </div>
      <Link
        to="/settings/billing"
        className="px-3 py-1.5 bg-white text-gray-900 text-sm font-semibold rounded-lg hover:bg-gray-100 transition-colors flex items-center gap-1.5 shadow-sm"
      >
        Subscribe Now
        <ArrowRight className="h-3.5 w-3.5" weight="bold" />
      </Link>
      <button
        onClick={() => dismissBanner()}
        disabled={isDismissing}
        className="absolute right-3 p-1.5 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
        title="Dismiss for today"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

// Full-screen blocking component when trial is expired
export function TrialExpiredBlock() {
  const { needsSubscription, trialExpired, isLoading } = useTrialStatus();

  // Don't show if loading, no subscription needed, or trial still active
  if (isLoading || !needsSubscription || !trialExpired) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
        {/* Header gradient */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-6 text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center">
            <Sparkle className="h-8 w-8 text-white" weight="fill" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">
            Your Free Trial Has Ended
          </h1>
          <p className="text-blue-100 text-sm">
            Subscribe to continue using Suitenote
          </p>
        </div>

        {/* Content */}
        <div className="px-8 py-6">
          <p className="text-muted-foreground text-center mb-6">
            Your 14-day free trial has expired. Choose a plan to unlock all features and keep your data safe.
          </p>

          {/* Benefits */}
          <div className="bg-muted/50 rounded-xl p-4 mb-6">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              What you'll get
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle className="h-4 w-4 text-green-500" weight="fill" />
                <span>Access to all your existing data</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle className="h-4 w-4 text-green-500" weight="fill" />
                <span>CRM, Tasks, Calendar & more</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle className="h-4 w-4 text-green-500" weight="fill" />
                <span>Email & document management</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle className="h-4 w-4 text-green-500" weight="fill" />
                <span>AI-powered automation</span>
              </div>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="space-y-3">
            <Link
              to="/settings/billing"
              className="flex items-center justify-center gap-2 w-full px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-xl hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
            >
              Choose a Plan
              <ArrowRight className="h-4 w-4" weight="bold" />
            </Link>
            <Link
              to="/pricing"
              className="flex items-center justify-center gap-2 w-full px-6 py-3 bg-secondary text-secondary-foreground font-medium rounded-xl hover:bg-secondary/80 transition-colors"
            >
              View Pricing Details
            </Link>
          </div>

          {/* Security note */}
          <div className="flex items-center justify-center gap-2 mt-6 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            <span>Your data is secure and will be available once you subscribe</span>
          </div>
        </div>
      </div>
    </div>
  );
}
