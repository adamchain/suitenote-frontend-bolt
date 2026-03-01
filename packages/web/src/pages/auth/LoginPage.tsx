import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { post } from '../../services/api';
import { toast } from '../../stores/notificationStore';
import type { User, Organization, AuthTokens, Capability } from '@standard/shared';
import type { DemoConfiguration } from '../LandingPage';

// Storage key for demo configuration (must match LandingPage)
const DEMO_CONFIG_KEY = 'standardsoftware_demo_config';

interface PhoneFormData {
  phone: string;
}

interface OtpFormData {
  otp: string;
}

interface LoginResponse {
  user: User;
  organization: Organization;
  tokens: AuthTokens;
  capabilities: Capability[];
}

interface OtpRequestResponse {
  message: string;
  expiresIn: number;
}

interface WaitlistCheckResponse {
  onWaitlist: boolean;
  status?: string;
}

// Apply demo configuration after login
async function applyDemoConfiguration(
  demoConfig: DemoConfiguration,
  accessToken: string
): Promise<void> {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`,
  };

  // Apply module label customizations
  for (const module of demoConfig.modules) {
    try {
      await fetch(`/api/v1/config/modules/${module.moduleId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          singularLabel: module.singularLabel,
          pluralLabel: module.pluralLabel,
        }),
      });
    } catch (err) {
      console.error(`Failed to configure module ${module.moduleId}:`, err);
    }
  }

  // Create contact types (lifecycle configs)
  for (const contactType of demoConfig.contactTypes) {
    try {
      await fetch('/api/v1/contacts/lifecycle-configs', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contactType: contactType.name,
          states: contactType.states.map((s, i) => ({
            name: s,
            label: s.charAt(0).toUpperCase() + s.slice(1),
            order: i + 1,
            isInitial: i === 0,
            isFinal: i === contactType.states.length - 1,
            allowedTransitions: i < contactType.states.length - 1 ? [contactType.states[i + 1]] : [],
          })),
        }),
      });
    } catch (err) {
      console.error(`Failed to create contact type ${contactType.name}:`, err);
    }
  }

  // Create intake forms
  for (const form of demoConfig.forms) {
    try {
      await fetch('/api/v1/forms/schemas', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: form.name,
          category: form.category || 'intake',
          fields: form.fields.map((f, i) => ({
            key: f.key,
            label: f.label,
            type: f.type || 'text',
            required: f.required || false,
            sortOrder: i,
          })),
          submitButtonText: 'Submit',
          successMessage: 'Thank you for your submission!',
        }),
      });
    } catch (err) {
      console.error(`Failed to create form ${form.name}:`, err);
    }
  }

  // Create document types
  for (const docType of demoConfig.documentTypes) {
    try {
      await fetch('/api/v1/documents/types', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: docType.name,
          label: docType.label,
          description: docType.description,
          defaultVisibility: 'internal',
        }),
      });
    } catch (err) {
      console.error(`Failed to create document type ${docType.name}:`, err);
    }
  }

  // Create workflows
  for (const workflow of demoConfig.workflows) {
    try {
      await fetch('/api/v1/workflows/templates', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: workflow.name,
          description: workflow.description,
          triggerType: workflow.triggerType || 'manual',
          allowedSubjectTypes: ['contact'],
          steps: workflow.steps || [],
          isActive: false, // Create as draft
        }),
      });
    } catch (err) {
      console.error(`Failed to create workflow ${workflow.name}:`, err);
    }
  }

  // Create custom modules
  for (const customModule of demoConfig.customModules) {
    try {
      await fetch('/api/v1/config/custom-modules', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: customModule.name,
          singularLabel: customModule.singularLabel,
          pluralLabel: customModule.pluralLabel,
          description: customModule.description,
          fields: customModule.fields || [],
          enabled: true,
        }),
      });
    } catch (err) {
      console.error(`Failed to create custom module ${customModule.name}:`, err);
    }
  }

  // Clear the demo config from localStorage after successful application
  localStorage.removeItem(DEMO_CONFIG_KEY);
}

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
    // Focus the next empty input or the last one
    const nextIndex = Math.min(pasted.length, 5);
    inputRefs.current[nextIndex]?.focus();
    // Auto-submit if pasted a complete code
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

export default function LoginPage() {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [applyingConfig, setApplyingConfig] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const { setAuth } = useAuthStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Check if user just completed onboarding
  const isNewUser = searchParams.get('onboarded') === 'true';
  // Check if user was logged out due to inactivity
  const wasInactive = searchParams.get('reason') === 'inactivity';

  const phoneForm = useForm<PhoneFormData>({
    defaultValues: { phone: '' },
  });

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const formatPhoneNumber = (value: string) => {
    // Remove all non-digits
    let digits = value.replace(/\D/g, '');

    // Strip leading country code '1' if present (11 digits starting with 1)
    if (digits.length === 11 && digits.startsWith('1')) {
      digits = digits.slice(1);
    }

    // Format as (XXX) XXX-XXXX
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  };

  const handlePhoneSubmit = async (data: PhoneFormData) => {
    setError(null);
    setIsLoading(true);

    try {
      // Request OTP
      const response = await post<OtpRequestResponse>('/auth/phone/request-otp', {
        phone: data.phone.replace(/\D/g, ''), // Send only digits
      });

      // Check if the response indicates phone wasn't found
      // The API returns a generic message for security, but we can detect it
      if (response.message?.includes('If this phone number is registered')) {
        setError('No account found with this phone number. Please create an account first.');
        toast.error('No account found with this phone number');
        return;
      }

      setPhone(data.phone);
      setStep('otp');
      setCountdown(60); // 60 second cooldown for resend
      toast.success('Verification code sent to your phone');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send verification code';
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (otpValue?: string) => {
    const codeToSubmit = otpValue || otp;
    if (codeToSubmit.length !== 6) {
      setError('Please enter the 6-digit code');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const response = await post<LoginResponse>('/auth/phone/login', {
        phone: phone.replace(/\D/g, ''),
        otp: codeToSubmit,
      });

      // Check if there's a demo config to apply (only for new users from onboarding)
      const demoConfigStr = localStorage.getItem(DEMO_CONFIG_KEY);
      if (demoConfigStr && isNewUser) {
        setApplyingConfig(true);
        try {
          const demoConfig: DemoConfiguration = JSON.parse(demoConfigStr);
          await applyDemoConfiguration(demoConfig, response.tokens.accessToken);
        } catch (configErr) {
          console.error('Failed to apply demo configuration:', configErr);
        }
        setApplyingConfig(false);
      }

      toast.success('Signed in successfully');
      setAuth(
        response.user,
        response.organization,
        response.tokens,
        response.capabilities
      );
      // Navigate to dashboard to clear any URL params (like ?reason=inactivity)
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid verification code';
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;

    setError(null);
    setIsLoading(true);

    try {
      await post<OtpRequestResponse>('/auth/phone/request-otp', {
        phone: phone.replace(/\D/g, ''),
      });

      setCountdown(60);
      setOtp('');
      toast.success('New verification code sent');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to resend code';
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToPhone = () => {
    setStep('phone');
    setOtp('');
    setError(null);
  };

  return (
    <div className="auth-page relative">
      {/* Gradient background */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-purple-500/10 dark:from-blue-900/20 dark:to-purple-900/20 blur-3xl pointer-events-none"
        aria-hidden
      />

      {/* Header */}
      <header className="relative z-10 px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center">
          <img src="/logo.png" alt="Suitenote" className="h-10 w-auto max-w-[200px] object-contain dark:brightness-0 dark:invert" />
        </Link>
        <Link
          to="/setup-chat"
          className="text-[10px] font-bold tracking-widest text-muted-foreground hover:text-foreground transition-colors"
        >
          CREATE ACCOUNT
        </Link>
      </header>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-lg">
          {step === 'phone' ? (
            <>
              {/* Phone Number Step */}
              {wasInactive && (
                <div className="mb-6 p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
                  <p className="text-sm text-yellow-600 dark:text-yellow-400">
                    You were signed out due to inactivity. Please sign in again.
                  </p>
                </div>
              )}
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-foreground mb-2">Sign in</h1>
                <p className="text-muted-foreground">Enter your phone number to continue</p>
              </div>

              <form className="space-y-5" onSubmit={phoneForm.handleSubmit(handlePhoneSubmit)}>
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-muted-foreground mb-2">
                    Phone Number
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="(555) 555-5555"
                    className="w-full h-12 px-4 rounded-xl border border-border bg-transparent text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-all"
                    {...phoneForm.register('phone', {
                      required: 'Phone number is required',
                      minLength: {
                        value: 10,
                        message: 'Please enter a valid phone number',
                      },
                      onChange: (e) => {
                        e.target.value = formatPhoneNumber(e.target.value);
                      },
                    })}
                  />
                  {phoneForm.formState.errors.phone && (
                    <p className="text-sm text-red-500 dark:text-red-400 mt-1.5">{phoneForm.formState.errors.phone.message}</p>
                  )}
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                    <p className="text-sm text-red-500 dark:text-red-400">{error}</p>
                    {error.includes('No account found') && (
                      <Link
                        to="/setup-chat"
                        className="text-sm text-primary-500 hover:text-primary-400 mt-2 inline-block"
                      >
                        Create an account
                      </Link>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center mt-6"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-background border-t-transparent rounded-full animate-spin mr-2" />
                      Sending code...
                    </>
                  ) : (
                    'Continue'
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              {/* OTP Verification Step */}
              <div className="mb-8">
                <button
                  onClick={handleBackToPhone}
                  className="text-muted-foreground hover:text-foreground text-sm mb-4 flex items-center gap-1 transition-colors"
                >
                  ← Back
                </button>
                <h1 className="text-3xl font-bold text-foreground mb-2">Enter verification code</h1>
                <p className="text-muted-foreground">
                  We sent a 6-digit code to <span className="text-foreground">{phone}</span>
                </p>
              </div>

              <div className="space-y-6">
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  disabled={isLoading || applyingConfig}
                  onComplete={handleOtpSubmit}
                />

                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                    <p className="text-sm text-red-500 dark:text-red-400 text-center">{error}</p>
                  </div>
                )}

                <button
                  onClick={() => handleOtpSubmit()}
                  disabled={isLoading || applyingConfig || otp.length !== 6}
                  className="w-full h-12 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                >
                  {isLoading || applyingConfig ? (
                    <>
                      <div className="w-4 h-4 border-2 border-background border-t-transparent rounded-full animate-spin mr-2" />
                      {applyingConfig ? 'Setting up your workspace...' : 'Verifying...'}
                    </>
                  ) : (
                    'Verify & Sign in'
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
                      disabled={isLoading}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Didn't receive a code? Resend
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          <p className="text-sm text-muted-foreground text-center mt-8">
            Don't have an account?{' '}
            <Link to="/setup-chat" className="text-foreground hover:underline">
              Get started
            </Link>
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-4 text-center space-y-2">
        <p className="text-xs text-muted-foreground">
          By signing in, you confirm that you have read and agree to our{' '}
          <Link to="/terms" className="text-muted-foreground hover:text-foreground transition-colors">Terms of Service</Link>
          {' '}and{' '}
          <Link to="/privacy" className="text-muted-foreground hover:text-foreground transition-colors">Privacy Policy</Link>.
        </p>
        <p className="text-[10px] text-muted-foreground">© 2026 Suitenote, Inc.</p>
      </footer>
    </div>
  );
}
