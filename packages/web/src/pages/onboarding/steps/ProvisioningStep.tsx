import { useState, useEffect, useRef } from 'react';
import { provisionOrganization, OnboardingSession, ProvisioningResult } from '../../../services/onboarding';
import { getProvisioningStatus, type ProvisioningStatus, type ProvisioningModuleStatus } from '../../../services/provisioning';

interface ProvisioningStepProps {
  session: OnboardingSession;
  onComplete: () => void;
}

// Initial provisioning steps (before module installation)
const INITIAL_STEPS = [
  { id: 'org', label: 'Creating organization' },
  { id: 'user', label: 'Setting up admin account' },
  { id: 'config', label: 'Applying configuration' },
];

// Module icons and display names
const MODULE_DISPLAY: Record<string, { label: string; icon: string }> = {
  contacts: { label: 'Installing Contacts', icon: '👥' },
  crm: { label: 'Installing CRM & Pipeline', icon: '📊' },
  tasks: { label: 'Installing Tasks', icon: '✅' },
  calendar: { label: 'Installing Calendar', icon: '📅' },
  files: { label: 'Installing Files & Documents', icon: '📁' },
  workflows: { label: 'Installing Workflows', icon: '⚡' },
  portal: { label: 'Installing Client Portal', icon: '🌐' },
};

export default function ProvisioningStep({ session, onComplete }: ProvisioningStepProps) {
  const [initialStep, setInitialStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProvisioningResult | null>(null);
  const [moduleStatus, setModuleStatus] = useState<ProvisioningModuleStatus[]>([]);
  const [provisioningComplete, setProvisioningComplete] = useState(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const provision = async () => {
      try {
        // Animate through initial steps
        for (let i = 0; i < INITIAL_STEPS.length; i++) {
          setInitialStep(i);
          await new Promise((resolve) => setTimeout(resolve, 800));
        }

        // Actually provision organization (this triggers module installation)
        const provisionResult = await provisionOrganization(session.sessionId);
        setResult(provisionResult);
        setInitialStep(INITIAL_STEPS.length);

        // Start polling for module installation status
        if (provisionResult.organization._id) {
          startPolling(provisionResult.organization._id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Provisioning failed');
      }
    };

    provision();

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, [session.sessionId]);

  const startPolling = (organizationId: string) => {
    // Poll immediately
    pollStatus(organizationId);

    // Then poll every 500ms for responsive UI
    pollingRef.current = setInterval(() => {
      pollStatus(organizationId);
    }, 500);
  };

  const pollStatus = async (organizationId: string) => {
    try {
      const status = await getProvisioningStatus(organizationId);
      setModuleStatus(status.modules);

      if (status.status === 'completed' || status.status === 'failed') {
        setProvisioningComplete(true);
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
      }
    } catch (err) {
      console.error('Error polling provisioning status:', err);
    }
  };

  if (error) {
    return (
      <div className="max-w-xl mx-auto text-center">
        <div className="bg-white rounded-lg border border-red-200 p-8">
          <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <span className="text-red-600 text-2xl font-bold">!</span>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Setup Failed</h3>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-primary-600 text-white rounded-lg font-semibold hover:bg-primary-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (result && provisioningComplete) {
    return (
      <div className="max-w-xl mx-auto space-y-8">
        {/* Success Message */}
        <div className="text-center">
          <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <span className="text-green-600 text-3xl font-bold">✓</span>
          </div>
          <h3 className="text-2xl font-bold text-gray-900 mb-2">You're All Set!</h3>
          <p className="text-gray-600">
            Your organization <strong>{result.organization.displayName}</strong> has been created
            successfully.
          </p>
        </div>

        {/* Login Info Card */}
        <div className="bg-white rounded-lg border border-gray-300 p-6">
          <h4 className="font-semibold text-gray-900 mb-4">Your Login Information</h4>

          <div className="bg-gray-50 rounded-lg p-4 font-mono text-sm space-y-2">
            <div>
              <span className="text-gray-500">Email:</span>
              <span className="ml-2 text-gray-900">{result.adminUser.email}</span>
            </div>
            {result.adminUser.phone && (
              <div>
                <span className="text-gray-500">Phone:</span>
                <span className="ml-2 text-gray-900">{result.adminUser.phone}</span>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-start text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">
            <svg className="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>
              Sign in using your phone number. We'll send you a verification code via SMS.
            </span>
          </div>
        </div>

        {/* What's Next */}
        <div className="bg-white rounded-lg border border-gray-300 p-6">
          <h4 className="font-semibold text-gray-900 mb-4">What's Next?</h4>
          <ul className="space-y-3">
            <li className="flex items-start">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-sm font-semibold mr-3">
                1
              </span>
              <span className="text-gray-600">
                Sign in with your phone number and SMS verification code
              </span>
            </li>
            <li className="flex items-start">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-sm font-semibold mr-3">
                2
              </span>
              <span className="text-gray-600">Invite your team members to join your organization</span>
            </li>
            <li className="flex items-start">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-sm font-semibold mr-3">
                3
              </span>
              <span className="text-gray-600">Start adding contacts and setting up your workflows</span>
            </li>
          </ul>
        </div>

        {/* Login Button */}
        <div className="text-center">
          <button
            onClick={onComplete}
            className="px-8 py-3 bg-primary-600 text-white rounded-lg font-semibold hover:bg-primary-700 transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  // Provisioning in progress - show real-time status
  const allInitialComplete = initialStep >= INITIAL_STEPS.length;

  return (
    <div className="max-w-xl mx-auto">
      <div className="text-center mb-8">
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Setting Up Your Account</h3>
        <p className="text-gray-600">We're configuring your personalized workspace...</p>
      </div>

      <div className="bg-white rounded-lg border border-gray-300 p-6">
        <div className="space-y-3">
          {/* Initial steps */}
          {INITIAL_STEPS.map((step, index) => {
            const isComplete = index < initialStep;
            const isCurrent = index === initialStep && !allInitialComplete;

            return (
              <StepItem
                key={step.id}
                label={step.label}
                isComplete={isComplete}
                isCurrent={isCurrent}
              />
            );
          })}

          {/* Module installation steps */}
          {allInitialComplete && moduleStatus.length > 0 && (
            <>
              {moduleStatus.map((module) => {
                const display = MODULE_DISPLAY[module.moduleKey] || {
                  label: `Installing ${module.moduleName}`,
                  icon: '📦',
                };
                const isComplete = module.status === 'installed';
                const isCurrent = module.status === 'installing';
                const isFailed = module.status === 'failed';

                return (
                  <StepItem
                    key={module.moduleKey}
                    label={display.label}
                    icon={display.icon}
                    isComplete={isComplete}
                    isCurrent={isCurrent}
                    isFailed={isFailed}
                    error={module.error}
                  />
                );
              })}
            </>
          )}

          {/* Finalizing step */}
          {allInitialComplete && moduleStatus.length > 0 && (
            <StepItem
              label="Finalizing setup"
              isComplete={provisioningComplete}
              isCurrent={moduleStatus.every(m => m.status === 'installed') && !provisioningComplete}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface StepItemProps {
  label: string;
  icon?: string;
  isComplete: boolean;
  isCurrent: boolean;
  isFailed?: boolean;
  error?: string;
}

function StepItem({ label, icon, isComplete, isCurrent, isFailed, error }: StepItemProps) {
  return (
    <div
      className={`flex items-center p-3 rounded-lg transition-all ${
        isCurrent ? 'bg-primary-50' : isComplete ? 'bg-gray-50' : isFailed ? 'bg-red-50' : ''
      }`}
    >
      <div className="flex-shrink-0 mr-4">
        {isComplete ? (
          <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-green-600"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        ) : isCurrent ? (
          <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-primary-600 animate-spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </div>
        ) : isFailed ? (
          <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-red-600"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
            {icon ? (
              <span className="text-base">{icon}</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-gray-400" />
            )}
          </div>
        )}
      </div>
      <div className="flex-1">
        <span
          className={`font-semibold ${
            isComplete
              ? 'text-green-700'
              : isCurrent
              ? 'text-primary-700'
              : isFailed
              ? 'text-red-700'
              : 'text-gray-400'
          }`}
        >
          {label}
        </span>
        {isFailed && error && (
          <p className="text-sm text-red-600 mt-1">{error}</p>
        )}
      </div>
    </div>
  );
}
