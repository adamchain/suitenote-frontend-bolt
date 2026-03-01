import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  createSession,
  getSession,
  updateSession,
  OnboardingSession,
  BusinessConfiguration,
} from '../../services/onboarding';
import type { DemoConfiguration } from '../LandingPage';

// Storage key for demo configuration (must match LandingPage)
const DEMO_CONFIG_KEY = 'standardsoftware_demo_config';
// Storage key for setup info (from SetupWizard)
const SETUP_INFO_KEY = 'standardsoftware_setup_info';

// Step Components
import IndustryStep from './steps/IndustryStep';
import BusinessDetailsStep from './steps/BusinessDetailsStep';
import ModulesStep from './steps/ModulesStep';
import CustomizationStep from './steps/CustomizationStep';
import PricingStep from './steps/PricingStep';
import AgreementStep from './steps/AgreementStep';
import ProvisioningStep from './steps/ProvisioningStep';

const STEPS = [
  { id: 1, name: 'Industry', description: 'Select your industry' },
  { id: 2, name: 'Business Details', description: 'Tell us about your business' },
  { id: 3, name: 'Modules', description: 'Choose your features' },
  { id: 4, name: 'Customization', description: 'Configure your workflow' },
  { id: 5, name: 'Plan & Pricing', description: 'Select your plan' },
  { id: 6, name: 'Agreement', description: 'Review and accept terms' },
  { id: 7, name: 'Setup', description: 'Creating your account' },
];

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [session, setSession] = useState<OnboardingSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [userPhone, setUserPhone] = useState<string>('');

  // Initialize or restore session
  useEffect(() => {
    const initSession = async () => {
      try {
        setLoading(true);
        const sessionId = searchParams.get('session');

        if (sessionId) {
          // Restore existing session
          const existingSession = await getSession(sessionId);
          setSession(existingSession);
        } else {
          // Create new session
          const utmSource = searchParams.get('utm_source') || undefined;
          const utmMedium = searchParams.get('utm_medium') || undefined;
          const utmCampaign = searchParams.get('utm_campaign') || undefined;
          const referral = searchParams.get('ref') || undefined;

          const newSession = await createSession({
            utmSource,
            utmMedium,
            utmCampaign,
            referralSource: referral,
          });

          // Update URL with session ID
          setSearchParams({ session: newSession.sessionId });

          // Fetch full session data
          let fullSession = await getSession(newSession.sessionId);

          // Check if there's setup info from the SetupWizard
          const setupInfoStr = localStorage.getItem(SETUP_INFO_KEY);
          if (setupInfoStr) {
            try {
              const setupInfo = JSON.parse(setupInfoStr);

              // Pre-fill session with setup info
              const configUpdates: Partial<BusinessConfiguration> = {
                businessName: setupInfo.organizationName,
              };

              // Update session with email and business name
              fullSession = await updateSession(newSession.sessionId, {
                email: setupInfo.email,
                configuration: { ...fullSession.configuration, ...configUpdates },
              });

              // Clear setup info after using it
              localStorage.removeItem(SETUP_INFO_KEY);
            } catch (parseErr) {
              console.error('Failed to parse setup info:', parseErr);
            }
          }

          // Check if there's a demo config from the landing page
          const demoConfigStr = localStorage.getItem(DEMO_CONFIG_KEY);
          if (demoConfigStr) {
            try {
              const demoConfig: DemoConfiguration = JSON.parse(demoConfigStr);

              // Pre-fill session with demo config data
              const configUpdates: Partial<BusinessConfiguration> = {
                businessName: demoConfig.businessName !== 'Your Business' ? demoConfig.businessName : fullSession.configuration.businessName,
              };

              // Map industry if available
              if (demoConfig.industry) {
                configUpdates.industry = demoConfig.industry;
              }

              // Map contact types from demo config
              if (demoConfig.contactTypes.length > 0) {
                configUpdates.contactTypes = demoConfig.contactTypes.map(ct => ({
                  value: ct.name,
                  label: ct.label,
                }));

                // Extract lifecycle statuses from contact type states
                const allStates = demoConfig.contactTypes.flatMap(ct => ct.states);
                const uniqueStates = [...new Set(allStates)];
                configUpdates.lifecycleStatuses = uniqueStates.map(s => ({
                  value: s,
                  label: s.charAt(0).toUpperCase() + s.slice(1),
                }));
              }

              // Update the session with pre-filled config
              if (Object.keys(configUpdates).some(k => configUpdates[k as keyof typeof configUpdates] !== undefined)) {
                const updatedSession = await updateSession(newSession.sessionId, {
                  configuration: { ...fullSession.configuration, ...configUpdates },
                });
                setSession(updatedSession);
              } else {
                setSession(fullSession);
              }
            } catch (parseErr) {
              console.error('Failed to parse demo config:', parseErr);
              setSession(fullSession);
            }
          } else {
            setSession(fullSession);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize session');
      } finally {
        setLoading(false);
      }
    };

    initSession();
  }, []);

  const handleUpdateConfiguration = async (updates: Partial<BusinessConfiguration>) => {
    if (!session) return;

    setSaving(true);
    try {
      const updatedSession = await updateSession(session.sessionId, {
        configuration: { ...session.configuration, ...updates },
      });
      setSession(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleNextStep = async () => {
    if (!session) return;

    setSaving(true);
    try {
      const updatedSession = await updateSession(session.sessionId, {
        currentStep: session.currentStep + 1,
      });
      setSession(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to proceed');
    } finally {
      setSaving(false);
    }
  };

  const handlePrevStep = async () => {
    if (!session || session.currentStep <= 1) return;

    setSaving(true);
    try {
      const updatedSession = await updateSession(session.sessionId, {
        currentStep: session.currentStep - 1,
      });
      setSession(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to go back');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPlan = async (planId: string) => {
    if (!session) return;

    setSaving(true);
    try {
      const updatedSession = await updateSession(session.sessionId, {
        selectedPlan: planId,
      });
      setSession(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select plan');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEmail = async (email: string) => {
    if (!session) return;

    setSaving(true);
    try {
      const updatedSession = await updateSession(session.sessionId, { email });
      setSession(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update email');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePhone = async (phone: string) => {
    if (!session) return;

    // Store locally for immediate use
    setUserPhone(phone);

    // Also persist to the session on the server
    setSaving(true);
    try {
      const updatedSession = await updateSession(session.sessionId, { phone });
      setSession(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update phone');
    } finally {
      setSaving(false);
    }
  };

  const handleProvisioningComplete = () => {
    // Redirect to login page after successful provisioning
    navigate('/login?onboarded=true');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full text-center">
          <div className="text-red-500 text-5xl mb-4">!</div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const currentStepData = STEPS.find((s) => s.id === session.currentStep);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <img src="/logo.png" alt="Suitenote" className="h-7 w-auto max-w-[140px] object-contain" />
            </div>
            <div className="text-sm text-gray-500">
              Step {session.currentStep} of {STEPS.length}
            </div>
          </div>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <nav aria-label="Progress">
          <ol className="flex items-center">
            {STEPS.map((step, index) => (
              <li
                key={step.id}
                className={`${index !== STEPS.length - 1 ? 'flex-1' : ''} relative`}
              >
                <div className="flex items-center">
                  <div
                    className={`
                      relative z-10 w-8 h-8 flex items-center justify-center rounded-full
                      ${
                        step.id < session.currentStep
                          ? 'bg-primary-600'
                          : step.id === session.currentStep
                          ? 'bg-primary-600'
                          : 'bg-gray-200'
                      }
                    `}
                  >
                    {step.id < session.currentStep ? (
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <span
                        className={`text-sm font-semibold ${
                          step.id === session.currentStep ? 'text-white' : 'text-gray-500'
                        }`}
                      >
                        {step.id}
                      </span>
                    )}
                  </div>
                  {index !== STEPS.length - 1 && (
                    <div
                      className={`hidden sm:block w-full h-0.5 mx-2 ${
                        step.id < session.currentStep ? 'bg-primary-600' : 'bg-gray-200'
                      }`}
                    />
                  )}
                </div>
                <div className="hidden sm:block absolute -bottom-6 left-0 w-max">
                  <span
                    className={`text-xs ${
                      step.id === session.currentStep
                        ? 'text-primary-600 font-semibold'
                        : 'text-gray-500'
                    }`}
                  >
                    {step.name}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {/* Step Title */}
      <div className="max-w-7xl mx-auto px-4 pt-12 pb-6 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-gray-900">{currentStepData?.name}</h1>
        <p className="mt-1 text-gray-600">{currentStepData?.description}</p>
      </div>

      {/* Step Content */}
      <div className="max-w-7xl mx-auto px-4 pb-12 sm:px-6 lg:px-8">
        {session.currentStep === 1 && (
          <IndustryStep
            configuration={session.configuration}
            onUpdate={handleUpdateConfiguration}
            onNext={handleNextStep}
            saving={saving}
          />
        )}
        {session.currentStep === 2 && (
          <BusinessDetailsStep
            configuration={session.configuration}
            email={session.email}
            phone={userPhone || session.phone}
            onUpdate={handleUpdateConfiguration}
            onUpdateEmail={handleUpdateEmail}
            onUpdatePhone={handleUpdatePhone}
            onNext={handleNextStep}
            onPrev={handlePrevStep}
            saving={saving}
          />
        )}
        {session.currentStep === 3 && (
          <ModulesStep
            configuration={session.configuration}
            onUpdate={handleUpdateConfiguration}
            onNext={handleNextStep}
            onPrev={handlePrevStep}
            saving={saving}
          />
        )}
        {session.currentStep === 4 && (
          <CustomizationStep
            configuration={session.configuration}
            onUpdate={handleUpdateConfiguration}
            onNext={handleNextStep}
            onPrev={handlePrevStep}
            saving={saving}
          />
        )}
        {session.currentStep === 5 && (
          <PricingStep
            configuration={session.configuration}
            selectedPlan={session.selectedPlan}
            monthlyPrice={session.monthlyPrice}
            onSelectPlan={handleSelectPlan}
            onNext={handleNextStep}
            onPrev={handlePrevStep}
            saving={saving}
          />
        )}
        {session.currentStep === 6 && (
          <AgreementStep
            session={session}
            onNext={handleNextStep}
            onPrev={handlePrevStep}
            saving={saving}
          />
        )}
        {session.currentStep === 7 && (
          <ProvisioningStep
            session={session}
            onComplete={handleProvisioningComplete}
          />
        )}
      </div>
    </div>
  );
}
