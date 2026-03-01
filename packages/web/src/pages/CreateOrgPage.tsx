import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '../stores/authStore';
import { toast } from '../stores/notificationStore';
import { post } from '../services/api';
import { getProvisioningStatus, type ProvisioningModuleStatus } from '../services/provisioning';
import {
  Buildings, ArrowLeft, CircleNotch, ArrowRight, Check, CheckCircle,
  AddressBook, Kanban, CheckSquare, Calendar, Folder, Lightning, Globe,
  CaretDown, X, Camera
} from '@phosphor-icons/react';

// Storage key for demo configuration (must match SetupChat)
const DEMO_CONFIG_KEY = 'standardsoftware_demo_config';

// Demo configuration interface
interface DemoConfiguration {
  businessName?: string;
  businessDescription?: string;
  industry?: string;
  niche?: string;
  modules?: { moduleId: string; singularLabel: string; pluralLabel: string }[];
  contactTypes?: { name: string; label: string; states: string[] }[];
  pipelineStages?: { name: string; description: string }[];
  forms?: any[];
  workflows?: any[];
  customModules?: any[];
}

interface CreateOrgFormData {
  displayName: string;
  legalName: string;
  industry: string;
  businessDescription: string;
}

const INDUSTRIES = [
  { value: 'property_management', label: 'Property Management', icon: '🏢' },
  { value: 'real_estate', label: 'Real Estate', icon: '🏠' },
  { value: 'home_services', label: 'Home Services', icon: '🔧' },
  { value: 'professional_services', label: 'Professional Services', icon: '💼' },
  { value: 'behavioral_health', label: 'Behavioral Health', icon: '🧠' },
  { value: 'legal', label: 'Legal', icon: '⚖️' },
  { value: 'accounting', label: 'Accounting', icon: '📊' },
  { value: 'fitness_wellness', label: 'Fitness & Wellness', icon: '💪' },
  { value: 'auto_repair', label: 'Auto Repair', icon: '🚗' },
  { value: 'coworking', label: 'Coworking', icon: '🏬' },
  { value: 'financial_services', label: 'Financial Services', icon: '💰' },
  { value: 'salon', label: 'Salon & Spa', icon: '💇' },
];

// Module display info
const MODULE_DISPLAY: Record<string, { label: string; icon: React.ReactNode }> = {
  contacts: { label: 'Contacts', icon: <AddressBook className="w-5 h-5" weight="fill" /> },
  crm: { label: 'CRM & Pipeline', icon: <Kanban className="w-5 h-5" weight="fill" /> },
  tasks: { label: 'Tasks', icon: <CheckSquare className="w-5 h-5" weight="fill" /> },
  calendar: { label: 'Calendar', icon: <Calendar className="w-5 h-5" weight="fill" /> },
  files: { label: 'Files', icon: <Folder className="w-5 h-5" weight="fill" /> },
  workflows: { label: 'Workflows', icon: <Lightning className="w-5 h-5" weight="fill" /> },
  portal: { label: 'Client Portal', icon: <Globe className="w-5 h-5" weight="fill" /> },
};

interface CreateOrgResponse {
  organization: {
    _id: string;
    legalName: string;
    displayName: string;
    industry: string;
  };
  user: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  };
  capabilities: string[];
}

type Step = 'form' | 'provisioning' | 'complete';

export default function CreateOrgPage() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [step, setStep] = useState<Step>('form');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createResult, setCreateResult] = useState<CreateOrgResponse | null>(null);
  const [moduleStatus, setModuleStatus] = useState<ProvisioningModuleStatus[]>([]);
  const [showIndustryPicker, setShowIndustryPicker] = useState(false);
  const [demoConfig, setDemoConfig] = useState<DemoConfiguration | null>(null);
  const [orgImagePreview, setOrgImagePreview] = useState<string | null>(null);
  const [orgImageFile, setOrgImageFile] = useState<File | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateOrgFormData>({
    defaultValues: {
      displayName: '',
      legalName: '',
      industry: 'other',
      businessDescription: '',
    },
  });

  const displayName = watch('displayName');
  const selectedIndustry = watch('industry');
  const businessDescription = watch('businessDescription');

  // Load demo config from localStorage if available
  useEffect(() => {
    try {
      const storedConfig = localStorage.getItem(DEMO_CONFIG_KEY);
      if (storedConfig) {
        const config: DemoConfiguration = JSON.parse(storedConfig);
        setDemoConfig(config);

        // Pre-fill form with demo config values
        if (config.businessName) {
          setValue('displayName', config.businessName);
        }
        if (config.businessDescription) {
          setValue('businessDescription', config.businessDescription);
        }
        if (config.industry && config.industry !== 'other') {
          // Map the demo config industry to our industry values
          const industryMap: Record<string, string> = {
            'home_services': 'home_services',
            'professional_services': 'professional_services',
            'real_estate': 'real_estate',
            'healthcare': 'behavioral_health',
            'fitness_wellness': 'fitness_wellness',
            'automotive': 'auto_repair',
            'beauty': 'salon',
          };
          const mappedIndustry = industryMap[config.industry] || 'other';
          setValue('industry', mappedIndustry);
        }
      }
    } catch (err) {
      console.error('Failed to load demo config:', err);
    }
  }, [setValue]);

  // Handle org image selection
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image must be less than 5MB');
        return;
      }
      setOrgImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setOrgImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setOrgImageFile(null);
    setOrgImagePreview(null);
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  const startPolling = (organizationId: string) => {
    const poll = async () => {
      try {
        const status = await getProvisioningStatus(organizationId);
        setModuleStatus(status.modules);

        if (status.status === 'completed' || status.status === 'failed') {
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
          }
          // Move to complete step after a brief delay
          setTimeout(() => setStep('complete'), 500);
        }
      } catch (err) {
        console.error('Error polling provisioning status:', err);
      }
    };

    // Poll immediately
    poll();
    // Then poll every 500ms
    pollingRef.current = setInterval(poll, 500);
  };

  const onSubmit = async (data: CreateOrgFormData) => {
    setIsSubmitting(true);

    try {
      const result = await post<CreateOrgResponse>('/organizations/new', {
        displayName: data.displayName,
        legalName: data.legalName || data.displayName,
        industry: data.industry,
        businessDescription: data.businessDescription || undefined,
        // Pass demo config for module setup if available
        demoConfig: demoConfig ? {
          modules: demoConfig.modules,
          contactTypes: demoConfig.contactTypes,
          pipelineStages: demoConfig.pipelineStages,
        } : undefined,
      });

      setCreateResult(result);
      setStep('provisioning');

      // Start polling for provisioning status
      startPolling(result.organization._id);
    } catch (error: any) {
      toast.error(error.message || 'Failed to create organization');
      setIsSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!createResult) return;

    // Update auth store with new org context
    setAuth(
      createResult.user as any,
      createResult.organization as any,
      createResult.tokens,
      createResult.capabilities as any[]
    );

    // Upload org logo if one was selected
    if (orgImageFile) {
      try {
        const formData = new FormData();
        formData.append('logo', orgImageFile);

        const apiBase = import.meta.env.VITE_API_URL || '/api/v1';
        await fetch(`${apiBase}/organizations/current/branding/logo`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${createResult.tokens.accessToken}`,
          },
          body: formData,
        });
      } catch (err) {
        console.error('Failed to upload logo:', err);
        // Don't block org creation if logo upload fails
      }
    }

    // Clean up demo config from localStorage
    localStorage.removeItem(DEMO_CONFIG_KEY);

    toast.success(`Created ${createResult.organization.displayName}!`);

    // Reload to refresh all data for the new org
    window.location.href = '/';
  };

  const handleSelectIndustry = (value: string) => {
    setValue('industry', value);
    setShowIndustryPicker(false);
  };

  const selectedIndustryData = INDUSTRIES.find(i => i.value === selectedIndustry);
  const industryLabel = selectedIndustryData?.label || 'your business';

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-background/60 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center justify-between">
          {step === 'form' ? (
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <div className="w-16" />
          )}
          <img
            src="/logo.png"
            alt="Suitenote"
            className="h-6 w-auto brightness-0 invert"
          />
          <div className="w-16" />
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-6">
        {/* Step 1: Form */}
        {step === 'form' && (
          <div className="w-full max-w-lg">
            <div className="text-center mb-8">
              {/* Organization Image Upload */}
              <div className="relative w-20 h-20 mx-auto mb-4 group">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleImageSelect}
                  className="hidden"
                  id="org-image-input"
                />
                {orgImagePreview ? (
                  <>
                    <img
                      src={orgImagePreview}
                      alt="Organization"
                      className="w-20 h-20 rounded-2xl object-cover shadow-lg"
                    />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    >
                      <X className="w-3 h-3" weight="bold" />
                    </button>
                    <label
                      htmlFor="org-image-input"
                      className="absolute inset-0 bg-black/50 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Camera className="w-6 h-6 text-white" />
                    </label>
                  </>
                ) : (
                  <label
                    htmlFor="org-image-input"
                    className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg cursor-pointer hover:opacity-90 transition-opacity group"
                  >
                    <Buildings className="w-8 h-8 text-white group-hover:hidden" />
                    <Camera className="w-6 h-6 text-white hidden group-hover:block" />
                  </label>
                )}
              </div>
              <p className="text-xs text-muted-foreground mb-2">
                {orgImagePreview ? 'Click to change image' : 'Click to add organization logo'}
              </p>
              <h1 className="text-2xl font-bold text-foreground mb-2">
                Create a new organization
              </h1>
              <p className="text-muted-foreground">
                Start fresh with a new workspace and team
              </p>
            </div>

            <div className="bg-card rounded-2xl border border-border p-6">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                {/* Display Name */}
                <div>
                  <label
                    htmlFor="displayName"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Organization name
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    placeholder="Acme Inc."
                    className="w-full h-11 px-4 rounded-xl border border-border bg-muted text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    {...register('displayName', {
                      required: 'Organization name is required',
                    })}
                  />
                  {errors.displayName && (
                    <p className="text-sm text-red-400 mt-1">
                      {errors.displayName.message}
                    </p>
                  )}
                </div>

                {/* Legal Name (optional) */}
                <div>
                  <label
                    htmlFor="legalName"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Legal name{' '}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    id="legalName"
                    type="text"
                    placeholder={displayName || 'Same as organization name'}
                    className="w-full h-11 px-4 rounded-xl border border-border bg-muted text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    {...register('legalName')}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Used for invoices and legal documents
                  </p>
                </div>

                {/* Business Description */}
                <div>
                  <label
                    htmlFor="businessDescription"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Describe your business
                  </label>
                  <textarea
                    id="businessDescription"
                    rows={3}
                    placeholder="e.g., We're a boutique architecture firm specializing in sustainable residential design..."
                    className="w-full px-4 py-3 rounded-xl border border-border bg-muted text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                    {...register('businessDescription')}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Help us configure your workspace with relevant defaults
                  </p>
                </div>

                {/* Industry Selection */}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">
                    Or select an industry
                  </label>

                  {/* Selected industry chip or picker trigger */}
                  {selectedIndustry !== 'other' ? (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30">
                        <span className="text-lg">{selectedIndustryData?.icon}</span>
                        <span className="text-sm text-foreground font-medium">{selectedIndustryData?.label}</span>
                        <button
                          type="button"
                          onClick={() => setValue('industry', 'other')}
                          className="ml-1 p-0.5 rounded hover:bg-accent transition-colors"
                        >
                          <X className="w-4 h-4 text-muted-foreground" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowIndustryPicker(!showIndustryPicker)}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-border bg-muted text-muted-foreground hover:border-zinc-600 transition-all"
                    >
                      <span className="text-sm">Choose from common industries...</span>
                      <CaretDown className={`w-4 h-4 transition-transform ${showIndustryPicker ? 'rotate-180' : ''}`} />
                    </button>
                  )}

                  {/* Industry Grid */}
                  {showIndustryPicker && (
                    <div className="mt-3 grid grid-cols-2 gap-2 p-3 rounded-xl bg-card border border-border">
                      {INDUSTRIES.map((industry) => (
                        <button
                          key={industry.value}
                          type="button"
                          onClick={() => handleSelectIndustry(industry.value)}
                          className={`flex items-center gap-2 p-3 rounded-lg border transition-all text-left ${
                            selectedIndustry === industry.value
                              ? 'border-blue-500 bg-blue-500/10'
                              : 'border-transparent hover:bg-muted/50'
                          }`}
                        >
                          <span className="text-lg">{industry.icon}</span>
                          <span className="text-sm text-foreground">{industry.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 bg-white text-black text-sm font-medium rounded-xl hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <CircleNotch className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Create organization
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            <p className="text-center text-xs text-muted-foreground mt-6">
              You'll be the admin of this organization. You can invite team
              members after it's created.
            </p>
          </div>
        )}

        {/* Step 2: Provisioning Animation */}
        {step === 'provisioning' && (
          <div className="w-full max-w-lg">
            <div className="text-center mb-8">
              <h2 className="text-xl font-bold text-foreground mb-2">
                {businessDescription
                  ? 'Configuring your workspace'
                  : `Configuring for ${industryLabel}`
                }
              </h2>
              <p className="text-muted-foreground text-sm">
                Setting up your workspace with industry-specific defaults...
              </p>
            </div>

            {/* Progress bar */}
            <div className="mb-8">
              <div className="h-1.5 bg-accent rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${moduleStatus.length === 0 ? 10 : (moduleStatus.filter(m => m.status === 'installed').length / moduleStatus.length) * 100}%`
                  }}
                />
              </div>
            </div>

            {/* Module Installation Status */}
            <div className="bg-card rounded-2xl border border-border p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
                {Object.entries(MODULE_DISPLAY).map(([key, { label, icon }]) => {
                  const module = moduleStatus.find(m => m.moduleKey === key);
                  const isInstalled = module?.status === 'installed';
                  const isInstalling = module?.status === 'installing';

                  return (
                    <div
                      key={key}
                      className={`flex flex-col items-center p-4 rounded-xl transition-all ${
                        isInstalled ? 'bg-muted/50' : ''
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-2 transition-all ${
                        isInstalled
                          ? 'bg-white text-black'
                          : isInstalling
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-muted/50 text-muted-foreground'
                      }`}>
                        {isInstalled ? (
                          <CheckCircle className="w-6 h-6" weight="fill" />
                        ) : isInstalling ? (
                          <CircleNotch className="w-5 h-5 animate-spin" />
                        ) : (
                          icon
                        )}
                      </div>
                      <span className={`text-xs font-medium text-center ${
                        isInstalled ? 'text-foreground' : isInstalling ? 'text-blue-400' : 'text-muted-foreground'
                      }`}>
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Status messages */}
              <div className="border-t border-border pt-4">
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {moduleStatus.map((module) => {
                    const display = MODULE_DISPLAY[module.moduleKey];
                    if (!display) return null;
                    const isInstalled = module.status === 'installed';
                    const isInstalling = module.status === 'installing';

                    return (
                      <div
                        key={module.moduleKey}
                        className="flex items-center gap-2 text-sm"
                      >
                        {isInstalled ? (
                          <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
                        ) : isInstalling ? (
                          <CircleNotch className="w-4 h-4 text-blue-400 animate-spin flex-shrink-0" />
                        ) : (
                          <div className="w-4 h-4 flex-shrink-0" />
                        )}
                        <span className={isInstalled ? 'text-foreground' : isInstalling ? 'text-blue-400' : 'text-muted-foreground'}>
                          {isInstalled ? `${display.label} configured` : isInstalling ? `Setting up ${display.label}...` : display.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Complete */}
        {step === 'complete' && createResult && (
          <div className="w-full max-w-md text-center">
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-8 h-8 text-green-400" weight="fill" />
            </div>

            <h2 className="text-2xl font-bold text-foreground mb-2">
              You're all set!
            </h2>
            <p className="text-muted-foreground mb-8">
              <strong className="text-foreground">{createResult.organization.displayName}</strong> has been created and configured.
            </p>

            {/* What's included */}
            <div className="bg-card rounded-2xl border border-border p-6 mb-6 text-left">
              <h3 className="text-sm font-semibold text-foreground mb-4">What's been set up:</h3>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(MODULE_DISPLAY).map(([key, { label, icon }]) => (
                  <div key={key} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center text-muted-foreground">
                      {icon}
                    </div>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleComplete}
              className="w-full h-12 bg-white text-black font-semibold rounded-xl hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2"
            >
              Go to Dashboard
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
