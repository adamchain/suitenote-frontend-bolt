import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { usePortalLogin, useRequestAccessCode, useLookupPortals, useLookupPortalBySlug, type PortalInfo } from '../../services/portal.api';
import { toast } from '../../stores/notificationStore';
import { ArrowLeft, ArrowsClockwise, CaretRight, Envelope, WarningCircle } from '@phosphor-icons/react';

type Step = 'email' | 'select-portal' | 'code';

export default function PortalLoginPage() {
  const { orgSlug } = useParams<{ orgSlug?: string }>();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [availablePortals, setAvailablePortals] = useState<PortalInfo[]>([]);
  const [selectedPortal, setSelectedPortal] = useState<PortalInfo | null>(null);
  const [accessCode, setAccessCode] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const navigate = useNavigate();
  const loginMutation = usePortalLogin();
  const requestCodeMutation = useRequestAccessCode();
  const lookupMutation = useLookupPortals();
  const slugLookupMutation = useLookupPortalBySlug();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // If we have a slug, look up the organization
  useEffect(() => {
    if (orgSlug) {
      slugLookupMutation.mutate(orgSlug, {
        onSuccess: (portal) => {
          if (portal) {
            setSelectedPortal(portal);
          }
        },
        onError: () => {
          setError('Portal not found. Please check the URL.');
        },
      });
    }
  }, [orgSlug]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Please enter your email address');
      return;
    }

    try {
      // First, lookup available portals for this email
      const portals = await lookupMutation.mutateAsync({ email });

      if (portals.length === 0) {
        // No portals found - still send code request to avoid revealing account existence
        await requestCodeMutation.mutateAsync({ email });
        setStep('code');
        setCountdown(60);
        toast.success('If an account exists, an access code has been sent');
      } else if (portals.length === 1) {
        // Only one portal - go straight to code entry
        setSelectedPortal(portals[0]);
        setAvailablePortals(portals);
        await requestCodeMutation.mutateAsync({ email, organizationId: portals[0].organizationId });
        setStep('code');
        setCountdown(60);
        toast.success('Access code sent to your email');
      } else {
        // Multiple portals - let user choose
        setAvailablePortals(portals);
        setStep('select-portal');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to process request';
      setError(message);
    }
  };

  const handlePortalSelect = async (portal: PortalInfo) => {
    setSelectedPortal(portal);
    setError('');

    try {
      await requestCodeMutation.mutateAsync({ email, organizationId: portal.organizationId });
      setStep('code');
      setCountdown(60);
      toast.success('Access code sent to your email');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send access code';
      setError(message);
    }
  };

  const handleCodeChange = (index: number, value: string) => {
    // Only allow digits
    const digit = value.replace(/\D/g, '').slice(-1);

    const newCode = [...accessCode];
    newCode[index] = digit;
    setAccessCode(newCode);

    // Auto-focus next input
    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all digits are entered
    if (digit && index === 3 && newCode.every(d => d)) {
      handleCodeSubmit(newCode.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !accessCode[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (pastedData.length === 4) {
      const newCode = pastedData.split('');
      setAccessCode(newCode);
      inputRefs.current[3]?.focus();
      handleCodeSubmit(pastedData);
    }
  };

  const handleCodeSubmit = async (code?: string) => {
    setError('');
    const codeToSubmit = code || accessCode.join('');

    if (codeToSubmit.length !== 4) {
      setError('Please enter all 4 digits');
      return;
    }

    try {
      await loginMutation.mutateAsync({
        email,
        accessCode: codeToSubmit,
        organizationId: selectedPortal?.organizationId,
      });
      toast.success('Signed in successfully');
      // Navigate to the slug-based portal URL if we came from one
      navigate(orgSlug ? `/portal/${orgSlug}` : '/portal');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid access code';
      setError(message);
      // Clear the code on error
      setAccessCode(['', '', '', '']);
      inputRefs.current[0]?.focus();
    }
  };

  const handleResendCode = async () => {
    if (countdown > 0) return;

    try {
      await requestCodeMutation.mutateAsync({
        email,
        organizationId: selectedPortal?.organizationId,
      });
      setCountdown(60);
      toast.success('New access code sent');
      setAccessCode(['', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err) {
      toast.error('Failed to resend code');
    }
  };

  const handleBackToEmail = () => {
    setStep('email');
    setAccessCode(['', '', '', '']);
    setSelectedPortal(null);
    setAvailablePortals([]);
    setError('');
  };

  const handleBackToPortalSelect = () => {
    setStep('select-portal');
    setAccessCode(['', '', '', '']);
    setSelectedPortal(null);
    setError('');
  };

  const isLoading = lookupMutation.isPending || requestCodeMutation.isPending;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Main content */}
      <div className="flex-1 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          {/* Logo */}
          <div className="flex justify-center">
            <img src="/favicon.png" alt="Logo" className="w-16 h-16 rounded-xl" />
          </div>

          {/* Title with org name if available */}
          <h2 className="mt-6 text-center text-3xl font-bold text-foreground">
            {selectedPortal?.organizationName || 'Client Portal'}
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {step === 'email' && 'Enter your email to receive an access code'}
            {step === 'select-portal' && 'Select which portal you want to access'}
            {step === 'code' && 'Enter the 4-digit code sent to your email'}
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-sidebar border border-sidebar-border rounded-xl shadow-xl px-6 py-8 sm:px-10">
            {error && (
              <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg flex items-center gap-2">
                <WarningCircle className="h-5 w-5 flex-shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {step === 'email' && (
              <form className="space-y-6" onSubmit={handleEmailSubmit}>
                <div className="space-y-2">
                  <label htmlFor="email" className="block text-sm font-medium text-gray-300">
                    Email address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Envelope className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-card border border-border rounded-lg pl-10 pr-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-transparent transition-all"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-white text-black font-semibold py-3 px-4 rounded-lg hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {isLoading && <ArrowsClockwise className="h-5 w-5 animate-spin" />}
                  {isLoading ? 'Sending...' : 'Continue'}
                </button>
              </form>
            )}

            {step === 'select-portal' && (
              <div className="space-y-6">
                <button
                  onClick={handleBackToEmail}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Change email
                </button>

                <div className="text-center py-2">
                  <p className="text-sm text-muted-foreground mb-1">Signed in as:</p>
                  <p className="font-medium text-foreground">{email}</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-3">
                    Select a portal to access
                  </label>
                  <div className="space-y-2">
                    {availablePortals.map((portal) => (
                      <button
                        key={portal.organizationId}
                        onClick={() => handlePortalSelect(portal)}
                        disabled={requestCodeMutation.isPending}
                        className="w-full flex items-center justify-between p-4 bg-card border border-border rounded-lg hover:bg-accent hover:border-primary/50 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-accent rounded-lg flex items-center justify-center text-foreground font-bold">
                            {(portal.portalName || portal.organizationName).charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-foreground">
                              {portal.portalName || portal.organizationName}
                            </p>
                            {portal.portalName && portal.portalName !== portal.organizationName && (
                              <p className="text-sm text-muted-foreground">{portal.organizationName}</p>
                            )}
                            {portal.hasValidCode && (
                              <p className="text-xs text-green-400">Active code available</p>
                            )}
                          </div>
                        </div>
                        <CaretRight className="h-5 w-5 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 'code' && (
              <div className="space-y-6">
                <button
                  onClick={availablePortals.length > 1 ? handleBackToPortalSelect : handleBackToEmail}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {availablePortals.length > 1 ? 'Choose different portal' : 'Change email'}
                </button>

                <div className="text-center py-2">
                  <p className="text-sm text-muted-foreground mb-1">Code sent to:</p>
                  <p className="font-medium text-foreground">{email}</p>
                  {selectedPortal && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {selectedPortal.portalName || selectedPortal.organizationName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 text-center mb-4">
                    Enter your 4-digit access code
                  </label>
                  <div className="flex justify-center gap-3" onPaste={handlePaste}>
                    {[0, 1, 2, 3].map((index) => (
                      <input
                        key={index}
                        ref={(el) => (inputRefs.current[index] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={accessCode[index]}
                        onChange={(e) => handleCodeChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        className="w-14 h-14 text-center text-2xl font-bold bg-card border border-border text-foreground rounded-lg focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-transparent transition-all"
                        autoFocus={index === 0}
                      />
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => handleCodeSubmit()}
                  disabled={loginMutation.isPending || accessCode.some(d => !d)}
                  className="w-full bg-white text-black font-semibold py-3 px-4 rounded-lg hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {loginMutation.isPending && <ArrowsClockwise className="h-5 w-5 animate-spin" />}
                  {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
                </button>

                <div className="text-center">
                  <button
                    onClick={handleResendCode}
                    disabled={countdown > 0 || requestCodeMutation.isPending}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground disabled:text-foreground/80 disabled:cursor-not-allowed transition-colors"
                  >
                    {requestCodeMutation.isPending ? (
                      <ArrowsClockwise className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowsClockwise className="h-4 w-4" />
                    )}
                    {countdown > 0 ? `Resend code in ${countdown}s` : 'Resend code'}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-8">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-sidebar text-muted-foreground">Not a client?</span>
                </div>
              </div>

              <div className="mt-4 text-center">
                <Link
                  to="/login"
                  className="text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  Staff login
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="py-6 text-center">
        <a
          href="https://www.suitenote.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-muted-foreground transition-colors"
        >
          <span>Powered by</span>
          <img src="/favicon.png" alt="Suitenote" className="h-4 w-4" />
          <span className="font-medium">Suitenote</span>
        </a>
      </div>
    </div>
  );
}
