import { useState, useEffect, useRef } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import {
  Check,
  User,
  Buildings,
  Gear,
  ArrowRight,
  CircleNotch,
  AddressBook,
  Calendar,
  FileText,
  ChartBar,
  Lightning,
  Envelope,
  CheckSquare,
  Folder,
  CurrencyDollar,
  Receipt,
  Users,
} from '@phosphor-icons/react';
import { post } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/notificationStore';
import type { User as UserType, Organization, AuthTokens, Capability } from '@standard/shared';

// Types
interface SetupFormData {
  organizationName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

interface OtpFormData {
  otp: string;
}

interface DemoConfiguration {
  businessName: string;
  businessDescription: string;
  industry: string;
  niche: string;
  modules: { moduleId: string; singularLabel: string; pluralLabel: string }[];
  contactTypes: { name: string; label: string; states: string[] }[];
  lifecycleStatuses: { value: string; label: string }[];
  pipelineStages: { name: string; description: string }[];
  forms: { name: string; category: string; fields: any[] }[];
  documentTypes: { name: string; label: string; description?: string }[];
  workflows: { name: string; description?: string; triggerType?: string }[];
  customModules: { name: string; singularLabel: string; pluralLabel: string; description?: string; fields?: any[] }[];
  teamRoles: { name: string; permissions: string }[];
  createdAt: string;
}

interface SignupResponse {
  message: string;
  expiresIn: number;
}

interface VerifyResponse {
  user: UserType;
  organization: Organization;
  tokens: AuthTokens;
  capabilities: Capability[];
}

// Storage keys
const DEMO_CONFIG_KEY = 'standardsoftware_demo_config';

// Core modules always shown (these are platform features, not business-specific)
const CORE_MODULES = [
  { id: 'crm', name: 'CRM & Contacts', icon: AddressBook },
  { id: 'calendar', name: 'Calendar', icon: Calendar },
  { id: 'tasks', name: 'Tasks', icon: CheckSquare },
  { id: 'documents', name: 'Documents', icon: FileText },
  { id: 'email', name: 'Email', icon: Envelope },
  { id: 'files', name: 'Files', icon: Folder },
];

// Optional modules that may be enabled based on business type
const OPTIONAL_MODULES = [
  { id: 'invoices', name: 'Invoices', icon: Receipt },
  { id: 'financials', name: 'Financials', icon: CurrencyDollar },
  { id: 'reports', name: 'Reports', icon: ChartBar },
  { id: 'workflows', name: 'Workflows', icon: Lightning },
  { id: 'team', name: 'Team', icon: Users },
];

type Step = 'account' | 'otp' | 'provisioning' | 'complete';

// OTP Input Component
function OtpInput({
  value,
  onChange,
  disabled,
  onComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  onComplete?: (value: string) => void;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(6, '').split('').slice(0, 6);

  useEffect(() => {
    // Focus first input on mount
    inputRefs.current[0]?.focus();
  }, []);

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleChange = (index: number, digit: string) => {
    if (!/^\d*$/.test(digit)) return;

    const newDigits = [...digits];
    newDigits[index] = digit.slice(-1);
    const newValue = newDigits.join('');
    onChange(newValue);

    // Move to next input or auto-submit if complete
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else if (digit && index === 5 && newValue.length === 6 && onComplete) {
      onComplete(newValue);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    onChange(pasted);
    const nextIndex = Math.min(pasted.length, 5);
    inputRefs.current[nextIndex]?.focus();
    if (pasted.length === 6 && onComplete) {
      onComplete(pasted);
    }
  };

  return (
    <div className="flex gap-2 justify-center">
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <input
          key={index}
          ref={(el) => (inputRefs.current[index] = el)}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digits[index] || ''}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          disabled={disabled}
          className="w-12 h-14 text-center text-xl font-semibold rounded-xl border border-border bg-transparent text-foreground focus:outline-none focus:border-primary transition-all disabled:opacity-50"
        />
      ))}
    </div>
  );
}

// Sophisticated configuration animation component
function ConfigurationAnimation({
  onComplete,
  organizationName,
  demoConfig,
}: {
  onComplete: () => void;
  organizationName: string;
  demoConfig: DemoConfiguration | null;
}) {
  const [activeModules, setActiveModules] = useState<string[]>([]);
  const [connectedModules, setConnectedModules] = useState<string[]>([]);
  const [currentPhase, setCurrentPhase] = useState<'loading' | 'connecting' | 'complete'>('loading');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Icon mapping for dynamic modules from demoConfig
  const moduleIconMap: Record<string, typeof AddressBook> = {
    contacts: AddressBook,
    assets: Folder,
    properties: Folder,
    customers: Users,
    calendar: Calendar,
    tasks: CheckSquare,
    documents: FileText,
    email: Envelope,
    files: Folder,
    invoices: Receipt,
    financials: CurrencyDollar,
    reports: ChartBar,
    workflows: Lightning,
    team: Users,
  };

  // Build modules to show from demoConfig or use defaults
  const modulesToShow = (() => {
    // Always start with core platform modules
    const modules = [...CORE_MODULES];

    if (demoConfig) {
      // Add business-specific modules from demoConfig
      if (demoConfig.modules?.length) {
        demoConfig.modules.forEach(dm => {
          // Don't add if already in core modules
          if (!modules.some(m => m.id === dm.moduleId)) {
            modules.push({
              id: dm.moduleId,
              name: dm.pluralLabel || dm.singularLabel,
              icon: moduleIconMap[dm.moduleId] || Folder,
            });
          }
        });
      }

      // Add custom modules if any
      if (demoConfig.customModules?.length) {
        demoConfig.customModules.forEach(cm => {
          const id = cm.name.toLowerCase().replace(/\s+/g, '_');
          if (!modules.some(m => m.id === id)) {
            modules.push({
              id,
              name: cm.pluralLabel || cm.singularLabel,
              icon: Folder,
            });
          }
        });
      }

      // Add workflows module if workflows are configured
      if (demoConfig.workflows?.length && !modules.some(m => m.id === 'workflows')) {
        modules.push({ id: 'workflows', name: 'Workflows', icon: Lightning });
      }

      // Add team module if team roles are configured
      if (demoConfig.teamRoles?.length && !modules.some(m => m.id === 'team')) {
        modules.push({ id: 'team', name: 'Team', icon: Users });
      }
    } else {
      // No config - add some optional modules for a fuller animation
      modules.push(...OPTIONAL_MODULES.slice(0, 3));
    }

    return modules;
  })();

  // Draw connection lines between modules
  useEffect(() => {
    if (currentPhase !== 'connecting' || connectedModules.length < 2) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    ctx.scale(2, 2);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const moduleElements = document.querySelectorAll('[data-module-id]');
    const positions: { id: string; x: number; y: number }[] = [];

    moduleElements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      const id = el.getAttribute('data-module-id') || '';
      if (connectedModules.includes(id)) {
        positions.push({
          id,
          x: rect.left - canvasRect.left + rect.width / 2,
          y: rect.top - canvasRect.top + rect.height / 2,
        });
      }
    });

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    for (let i = 0; i < positions.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(positions[i].x, positions[i].y);
      ctx.lineTo(positions[i + 1].x, positions[i + 1].y);
      ctx.stroke();
    }
  }, [connectedModules, currentPhase]);

  // Animate modules loading
  useEffect(() => {
    let timeout: NodeJS.Timeout;

    const loadModules = async () => {
      for (let i = 0; i < modulesToShow.length; i++) {
        await new Promise(resolve => {
          timeout = setTimeout(resolve, 200);
        });
        setActiveModules(prev => [...prev, modulesToShow[i].id]);
      }

      await new Promise(resolve => {
        timeout = setTimeout(resolve, 400);
      });

      setCurrentPhase('connecting');

      for (let i = 0; i < modulesToShow.length; i++) {
        await new Promise(resolve => {
          timeout = setTimeout(resolve, 150);
        });
        setConnectedModules(prev => [...prev, modulesToShow[i].id]);
      }

      await new Promise(resolve => {
        timeout = setTimeout(resolve, 600);
      });

      setCurrentPhase('complete');

      await new Promise(resolve => {
        timeout = setTimeout(resolve, 800);
      });

      onComplete();
    };

    loadModules();

    return () => clearTimeout(timeout);
  }, [onComplete, modulesToShow]);

  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 min-h-[500px]">
      <div className="text-center mb-10">
        <div className="w-14 h-14 bg-foreground rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
          <Gear className={`w-7 h-7 text-background ${currentPhase !== 'complete' ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">
          {currentPhase === 'loading' && 'Installing modules...'}
          {currentPhase === 'connecting' && 'Configuring your workspace...'}
          {currentPhase === 'complete' && 'All systems ready!'}
        </h2>
        <p className="text-muted-foreground">
          Setting up {organizationName}
        </p>
      </div>

      <div className="relative w-full max-w-lg">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 0 }}
        />

        <div className="grid grid-cols-4 gap-3 relative" style={{ zIndex: 1 }}>
          {modulesToShow.map((module) => {
            const Icon = module.icon;
            const isActive = activeModules.includes(module.id);
            const isConnected = connectedModules.includes(module.id);

            return (
              <div
                key={module.id}
                data-module-id={module.id}
                className={`
                  relative p-3 rounded-xl border transition-all duration-300
                  ${isActive ? 'bg-muted/50 border-border' : 'bg-muted/20 border-transparent'}
                  ${isConnected ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background' : ''}
                  ${!isActive ? 'opacity-30 scale-95' : 'opacity-100 scale-100'}
                `}
              >
                <div className={`
                  w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2 transition-all duration-300
                  ${isConnected ? 'bg-foreground' : isActive ? 'bg-muted' : 'bg-muted/50'}
                `}>
                  <Icon className={`w-5 h-5 ${isConnected ? 'text-background' : isActive ? 'text-foreground' : 'text-muted-foreground'}`} weight="fill" />
                </div>
                <p className={`text-xs font-medium text-center truncate transition-colors ${isConnected ? 'text-foreground' : isActive ? 'text-foreground/80' : 'text-muted-foreground'}`}>
                  {module.name}
                </p>

                {isConnected && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-foreground rounded-full flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3 text-background" weight="bold" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-10 w-full max-w-xs">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span>Progress</span>
          <span>{Math.round((connectedModules.length / modulesToShow.length) * 100)}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-foreground rounded-full transition-all duration-300"
            style={{ width: `${(connectedModules.length / modulesToShow.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default function SetupWizard() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [currentStep, setCurrentStep] = useState<Step>('account');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoConfig, setDemoConfig] = useState<DemoConfiguration | null>(null);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [formData, setFormData] = useState<SetupFormData | null>(null);

  // Load demo config from localStorage
  useEffect(() => {
    const configStr = localStorage.getItem(DEMO_CONFIG_KEY);
    if (configStr) {
      try {
        const config = JSON.parse(configStr);
        setDemoConfig(config);
      } catch (e) {
        console.error('Failed to parse demo config:', e);
      }
    }
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<SetupFormData>({
    defaultValues: {
      organizationName: '',
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
    },
  });

  // Pre-populate organization name from demoConfig
  useEffect(() => {
    if (demoConfig?.businessName) {
      setValue('organizationName', demoConfig.businessName);
    }
  }, [demoConfig, setValue]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const formatPhoneNumber = (value: string) => {
    let digits = value.replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('1')) {
      digits = digits.slice(1);
    }
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  };

  const handleAccountSubmit: SubmitHandler<SetupFormData> = async (data) => {
    setIsSubmitting(true);
    setError(null);
    setFormData(data);

    try {
      // Call phone signup API
      await post<SignupResponse>('/auth/phone/signup', {
        phone: data.phone.replace(/\D/g, ''),
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        organizationName: data.organizationName,
        demoConfig: demoConfig, // Send the full demo configuration
      });

      setPhone(data.phone);
      setCurrentStep('otp');
      setCountdown(60);
      toast.success('Verification code sent to your phone');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create account. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpSubmit = async (otpValue?: string) => {
    const codeToSubmit = otpValue || otp;
    if (codeToSubmit.length !== 6) {
      setError('Please enter the 6-digit code');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      // Verify OTP and complete signup
      const response = await post<VerifyResponse>('/auth/phone/verify-signup', {
        phone: phone.replace(/\D/g, ''),
        otp: codeToSubmit,
      });

      // Show provisioning animation
      setCurrentStep('provisioning');

      // Store auth but don't navigate yet - let animation finish
      setTimeout(() => {
        // Clear demo config after successful signup
        localStorage.removeItem(DEMO_CONFIG_KEY);

        toast.success('Welcome to Suitenote!');
        setAuth(
          response.user,
          response.organization,
          response.tokens,
          response.capabilities
        );
        navigate('/', { replace: true });
      }, 5000); // Wait for animation to complete

    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid verification code';
      setError(message);
      toast.error(message);
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;

    setError(null);
    setIsSubmitting(true);

    try {
      await post<SignupResponse>('/auth/phone/signup', {
        phone: phone.replace(/\D/g, ''),
        email: formData?.email,
        firstName: formData?.firstName,
        lastName: formData?.lastName,
        organizationName: formData?.organizationName,
        demoConfig: demoConfig,
      });

      setCountdown(60);
      setOtp('');
      toast.success('New verification code sent');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to resend code';
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToAccount = () => {
    setCurrentStep('account');
    setOtp('');
    setError(null);
  };

  const steps = [
    { id: 'account', label: 'Account', icon: User },
    { id: 'otp', label: 'Verify', icon: Buildings },
    { id: 'provisioning', label: 'Setup', icon: Gear },
  ];

  const currentStepIndex = steps.findIndex(s => s.id === currentStep);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none dark:opacity-100 opacity-30"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(128,128,128,0.15) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Header */}
      <header className="relative z-50 bg-background/60 backdrop-blur-md border-b border-border">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-6 w-auto max-w-[120px] object-contain dark:brightness-0 dark:invert" />
          </Link>
          <Link to="/login" className="text-[10px] font-bold tracking-widest text-muted-foreground hover:text-foreground transition-colors">
            SIGN IN INSTEAD
          </Link>
        </div>
      </header>

      {/* Progress Steps */}
      <div className="relative z-10 bg-background/60 backdrop-blur-md border-b border-border">
        <div className="max-w-3xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id || currentStepIndex > index;
              const isComplete = currentStepIndex > index || currentStep === 'complete';

              return (
                <div key={step.id} className="flex items-center">
                  <div className="flex items-center">
                    <div className={`
                      w-10 h-10 rounded-xl flex items-center justify-center transition-all
                      ${isComplete ? 'bg-foreground' : isActive ? 'bg-muted' : 'bg-muted/50'}
                    `}>
                      {isComplete ? (
                        <Check className="w-5 h-5 text-background" weight="bold" />
                      ) : (
                        <Icon className={`w-5 h-5 ${isActive ? 'text-foreground' : 'text-muted-foreground'}`} />
                      )}
                    </div>
                    <div className="ml-3 hidden sm:block">
                      <p className={`text-sm font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {step.label}
                      </p>
                    </div>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={`w-16 sm:w-24 h-0.5 mx-4 rounded ${currentStepIndex > index ? 'bg-foreground' : 'bg-border'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-md">
          {/* Account Step */}
          {currentStep === 'account' && (
            <div>
              <div className="text-center mb-8">
                <div className="w-14 h-14 bg-foreground rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <User className="w-7 h-7 text-background" />
                </div>
                <h1 className="text-2xl font-bold text-foreground mb-2">Create your account</h1>
                <p className="text-muted-foreground">
                  {demoConfig?.businessName
                    ? `Setting up ${demoConfig.businessName}`
                    : 'Enter your details to get started'
                  }
                </p>
              </div>

              <div className="bg-muted/50 rounded-2xl border border-border p-6">
                <form onSubmit={handleSubmit(handleAccountSubmit)}>
                  <div className="mb-4">
                    <label htmlFor="organizationName" className="block text-sm font-medium text-foreground/80 mb-1.5">
                      Organization name
                    </label>
                    <input
                      id="organizationName"
                      type="text"
                      placeholder="Acme Inc."
                      className="w-full h-11 px-4 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      {...register('organizationName', { required: 'Organization name is required' })}
                    />
                    {errors.organizationName && (
                      <p className="text-sm text-red-400 mt-1">{errors.organizationName.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label htmlFor="firstName" className="block text-sm font-medium text-foreground/80 mb-1.5">
                        First name
                      </label>
                      <input
                        id="firstName"
                        type="text"
                        placeholder="John"
                        className="w-full h-11 px-4 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                        {...register('firstName', { required: 'First name is required' })}
                      />
                      {errors.firstName && (
                        <p className="text-sm text-red-400 mt-1">{errors.firstName.message}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="lastName" className="block text-sm font-medium text-foreground/80 mb-1.5">
                        Last name
                      </label>
                      <input
                        id="lastName"
                        type="text"
                        placeholder="Doe"
                        className="w-full h-11 px-4 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                        {...register('lastName', { required: 'Last name is required' })}
                      />
                      {errors.lastName && (
                        <p className="text-sm text-red-400 mt-1">{errors.lastName.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="mb-4">
                    <label htmlFor="email" className="block text-sm font-medium text-foreground/80 mb-1.5">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      placeholder="john@acme.com"
                      className="w-full h-11 px-4 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      {...register('email', {
                        required: 'Email is required',
                        pattern: {
                          value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                          message: 'Please enter a valid email address',
                        },
                      })}
                    />
                    {errors.email && (
                      <p className="text-sm text-red-400 mt-1">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="mb-6">
                    <label htmlFor="phone" className="block text-sm font-medium text-foreground/80 mb-1.5">
                      Phone number
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      placeholder="(555) 123-4567"
                      className="w-full h-11 px-4 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      {...register('phone', {
                        required: 'Phone number is required',
                        validate: (value) => {
                          const digits = value.replace(/\D/g, '');
                          return digits.length === 10 || 'Please enter a valid 10-digit phone number';
                        },
                        onChange: (e) => {
                          e.target.value = formatPhoneNumber(e.target.value);
                        },
                      })}
                    />
                    {errors.phone && (
                      <p className="text-sm text-red-400 mt-1">{errors.phone.message}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      You'll sign in using SMS verification codes
                    </p>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 mb-4">
                      <p className="text-sm text-red-400">{error}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-11 bg-foreground text-background text-sm font-medium rounded-xl hover:opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <CircleNotch className="w-4 h-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        Create account
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>

              <p className="text-sm text-muted-foreground text-center mt-6">
                Already have an account?{' '}
                <Link to="/login" className="text-foreground hover:underline">
                  Sign in
                </Link>
              </p>
            </div>
          )}

          {/* OTP Verification Step */}
          {currentStep === 'otp' && (
            <div>
              <div className="text-center mb-8">
                <button
                  onClick={handleBackToAccount}
                  className="text-muted-foreground hover:text-foreground text-sm mb-4 flex items-center gap-1 transition-colors mx-auto"
                >
                  ← Back
                </button>
                <div className="w-14 h-14 bg-foreground rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <Buildings className="w-7 h-7 text-background" />
                </div>
                <h1 className="text-2xl font-bold text-foreground mb-2">Enter verification code</h1>
                <p className="text-muted-foreground">
                  We sent a 6-digit code to <span className="text-foreground">{phone}</span>
                </p>
              </div>

              <div className="space-y-6">
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  disabled={isSubmitting}
                  onComplete={handleOtpSubmit}
                />

                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                    <p className="text-sm text-red-400 text-center">{error}</p>
                  </div>
                )}

                <button
                  onClick={() => handleOtpSubmit()}
                  disabled={isSubmitting || otp.length !== 6}
                  className="w-full h-11 bg-foreground text-background text-sm font-medium rounded-xl hover:opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <CircleNotch className="w-4 h-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    'Verify & Continue'
                  )}
                </button>

                <div className="text-center">
                  {countdown > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Resend code in <span className="text-foreground">{countdown}s</span>
                    </p>
                  ) : (
                    <button
                      onClick={handleResendOtp}
                      disabled={isSubmitting}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Didn't receive a code? Resend
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Provisioning Animation */}
          {currentStep === 'provisioning' && (
            <ConfigurationAnimation
              onComplete={() => {}} // Navigation happens in handleOtpSubmit
              organizationName={formData?.organizationName || 'your workspace'}
              demoConfig={demoConfig}
            />
          )}
        </div>
      </div>
    </div>
  );
}
