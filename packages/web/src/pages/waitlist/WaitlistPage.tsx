import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { post, get } from '../../services/api';
import {
  Check,
  CircleNotch,
  ArrowRight,
  Users,
  Wrench,
} from '@phosphor-icons/react';

// Storage key for demo configuration (must match SetupChat)
const DEMO_CONFIG_KEY = 'standardsoftware_demo_config';
const WAITLIST_INFO_KEY = 'standardsoftware_waitlist_info';

interface WaitlistFormData {
  email: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  currentPlatforms: string[];
  teamSize: string;
}

interface WaitlistOptions {
  platforms: string[];
  teamSizes: string[];
}

type Step = 'platforms' | 'team' | 'submitting';

// Platform icons/categories for better UX
const PLATFORM_CATEGORIES = {
  'CRM & Sales': ['Salesforce', 'HubSpot', 'Zoho CRM', 'Pipedrive'],
  'Project Management': ['Monday.com', 'Asana', 'Trello', 'Notion', 'Airtable'],
  'Accounting': ['QuickBooks', 'Xero', 'FreshBooks'],
  'Communication': ['Slack', 'Microsoft Teams', 'Google Workspace', 'Microsoft 365'],
  'Marketing': ['Mailchimp', 'Constant Contact'],
  'Scheduling': ['Calendly', 'Acuity'],
  'Documents': ['DocuSign', 'Adobe Sign', 'Dropbox', 'Box'],
  'Support': ['Zendesk', 'Intercom', 'Freshdesk'],
};

export default function WaitlistPage() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState<Step>('platforms');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<WaitlistOptions | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<WaitlistFormData>({
    defaultValues: {
      email: '',
      firstName: '',
      lastName: '',
      organizationName: '',
      currentPlatforms: [],
      teamSize: '',
    },
  });

  const teamSize = watch('teamSize');

  // Load waitlist info from previous steps and fetch options
  useEffect(() => {
    // Get waitlist info from SetupWizard
    const waitlistInfo = localStorage.getItem(WAITLIST_INFO_KEY);
    if (waitlistInfo) {
      try {
        const info = JSON.parse(waitlistInfo);
        setValue('email', info.email || '');
        setValue('firstName', info.firstName || '');
        setValue('lastName', info.lastName || '');
        setValue('organizationName', info.organizationName || '');
      } catch (e) {
        console.error('Failed to parse waitlist info:', e);
      }
    }

    // Fetch platform options
    const fetchOptions = async () => {
      try {
        const data = await get<WaitlistOptions>('/waitlist/options');
        setOptions(data);
      } catch (e) {
        console.error('Failed to fetch waitlist options:', e);
        // Use defaults if API fails
        setOptions({
          platforms: Object.values(PLATFORM_CATEGORIES).flat(),
          teamSizes: ['Just me', '2-5', '6-10', '11-25', '26-50', '51-100', '100+'],
        });
      }
    };
    fetchOptions();
  }, [setValue]);

  const togglePlatform = (platform: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform]
    );
  };

  const handlePlatformsSubmit = () => {
    setValue('currentPlatforms', selectedPlatforms);
    setCurrentStep('team');
  };

  const onSubmit = async (data: WaitlistFormData) => {
    setError(null);
    setIsSubmitting(true);
    setCurrentStep('submitting');

    try {
      // Get demo config if available
      const demoConfig = localStorage.getItem(DEMO_CONFIG_KEY);

      await post('/waitlist/join', {
        ...data,
        currentPlatforms: selectedPlatforms,
        demoConfig: demoConfig || undefined,
      });

      // Clear stored data
      localStorage.removeItem(WAITLIST_INFO_KEY);
      localStorage.removeItem(DEMO_CONFIG_KEY);

      // Navigate to thank you page
      navigate('/waitlist/thank-you');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to join waitlist. Please try again.';
      setError(message);
      setCurrentStep('team');
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    { id: 'platforms', label: 'Current Tools', icon: Wrench },
    { id: 'team', label: 'Team Size', icon: Users },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Header */}
      <header className="relative z-50 bg-black/60 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-6 w-auto max-w-[120px] object-contain brightness-0 invert" />
          </Link>
          <span className="text-[10px] font-bold tracking-widest text-gray-400">
            JOIN WAITLIST
          </span>
        </div>
      </header>

      {/* Progress Steps */}
      {currentStep !== 'submitting' && (
        <div className="relative z-10 bg-black/60 backdrop-blur-md border-b border-white/10">
          <div className="max-w-3xl mx-auto px-6 py-6">
            <div className="flex items-center justify-center gap-8">
              {steps.map((step, index) => {
                const Icon = step.icon;
                const isActive = currentStep === step.id || currentStepIndex > index;
                const isComplete = currentStepIndex > index;

                return (
                  <div key={step.id} className="flex items-center">
                    <div className="flex items-center">
                      <div className={`
                        w-10 h-10 rounded-xl flex items-center justify-center transition-all
                        ${isComplete ? 'bg-white' : isActive ? 'bg-white/20' : 'bg-white/5'}
                      `}>
                        {isComplete ? (
                          <Check className="w-5 h-5 text-black" weight="bold" />
                        ) : (
                          <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-500'}`} />
                        )}
                      </div>
                      <div className="ml-3 hidden sm:block">
                        <p className={`text-sm font-medium ${isActive ? 'text-white' : 'text-gray-500'}`}>
                          {step.label}
                        </p>
                      </div>
                    </div>
                    {index < steps.length - 1 && (
                      <div className={`w-16 sm:w-24 h-0.5 mx-4 rounded ${currentStepIndex > index ? 'bg-white' : 'bg-white/10'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-2xl">
          {/* Platforms Step */}
          {currentStep === 'platforms' && (
            <div>
              <div className="text-center mb-8">
                <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-white/10">
                  <Wrench className="w-7 h-7 text-black" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">What tools do you currently use?</h1>
                <p className="text-gray-400">Select all platforms you're currently using (optional)</p>
              </div>

              <div className="space-y-6 mb-8">
                {Object.entries(PLATFORM_CATEGORIES).map(([category, platforms]) => (
                  <div key={category}>
                    <h3 className="text-sm font-medium text-gray-400 mb-3">{category}</h3>
                    <div className="flex flex-wrap gap-2">
                      {platforms.map((platform) => (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => togglePlatform(platform)}
                          className={`
                            px-4 py-2 rounded-xl text-sm font-medium transition-all
                            ${selectedPlatforms.includes(platform)
                              ? 'bg-white text-black'
                              : 'bg-white/5 text-gray-300 border border-white/10 hover:bg-white/10'
                            }
                          `}
                        >
                          {selectedPlatforms.includes(platform) && (
                            <Check className="w-4 h-4 inline mr-1.5" weight="bold" />
                          )}
                          {platform}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handlePlatformsSubmit}
                  className="flex-1 h-11 bg-white text-black text-sm font-medium rounded-xl hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                >
                  {selectedPlatforms.length === 0 ? 'Skip' : 'Continue'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {selectedPlatforms.length > 0 && (
                <p className="text-center text-sm text-gray-500 mt-4">
                  {selectedPlatforms.length} platform{selectedPlatforms.length !== 1 ? 's' : ''} selected
                </p>
              )}
            </div>
          )}

          {/* Team Size Step */}
          {currentStep === 'team' && (
            <div>
              <div className="text-center mb-8">
                <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-white/10">
                  <Users className="w-7 h-7 text-black" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">How big is your team?</h1>
                <p className="text-gray-400">This helps us prepare the right resources for you</p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)}>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">
                  {options?.teamSizes.map((size) => (
                    <label
                      key={size}
                      className={`
                        relative p-4 rounded-xl border cursor-pointer transition-all text-center
                        ${teamSize === size
                          ? 'bg-white border-white text-black'
                          : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                        }
                      `}
                    >
                      <input
                        type="radio"
                        value={size}
                        className="sr-only"
                        {...register('teamSize', { required: 'Please select your team size' })}
                      />
                      <span className="text-sm font-medium">{size}</span>
                      {teamSize === size && (
                        <div className="absolute top-2 right-2">
                          <Check className="w-4 h-4" weight="bold" />
                        </div>
                      )}
                    </label>
                  ))}
                </div>

                {errors.teamSize && (
                  <p className="text-sm text-red-400 text-center mb-4">{errors.teamSize.message}</p>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 mb-4">
                    <p className="text-sm text-red-400">{error}</p>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setCurrentStep('platforms')}
                    className="flex-1 h-11 border border-white/20 text-white text-sm font-medium rounded-xl hover:bg-white/5 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !teamSize}
                    className="flex-1 h-11 bg-white text-black text-sm font-medium rounded-xl hover:bg-gray-200 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <CircleNotch className="w-4 h-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        Join Waitlist
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Submitting State */}
          {currentStep === 'submitting' && (
            <div className="text-center">
              <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <CircleNotch className="w-8 h-8 text-white animate-spin" />
              </div>
              <h1 className="text-2xl font-bold text-white mb-2">Adding you to the waitlist...</h1>
              <p className="text-gray-400">Just a moment</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
