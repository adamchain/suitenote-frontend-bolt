import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { acceptAgreement, createCheckoutSession, processPayment, OnboardingSession } from '../../../services/onboarding';
import { Check, CreditCard, ShieldCheck, ArrowRight } from '@phosphor-icons/react';

interface AgreementStepProps {
  session: OnboardingSession;
  onNext: () => Promise<void>;
  onPrev: () => Promise<void>;
  saving: boolean;
}

type BillingInterval = 'month' | 'year';

export default function AgreementStep({ session, onNext, onPrev, saving }: AgreementStepProps) {
  const [searchParams] = useSearchParams();
  const [agreed, setAgreed] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>(
    (searchParams.get('billing') as BillingInterval) || 'month'
  );

  // Check if returning from Stripe checkout
  const checkoutSessionId = searchParams.get('checkout_session_id');

  // If we have a checkout session ID, verify and proceed
  useState(() => {
    if (checkoutSessionId && session.status === 'agreement_accepted') {
      handleCheckoutComplete(checkoutSessionId);
    }
  });

  async function handleCheckoutComplete(checkoutId: string) {
    setProcessing(true);
    setError(null);
    try {
      await processPayment(session.sessionId, { checkoutSessionId: checkoutId });
      await onNext();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify payment');
    } finally {
      setProcessing(false);
    }
  }

  const handleAcceptAndCheckout = async () => {
    if (!agreed) return;

    setProcessing(true);
    setError(null);

    try {
      // First accept the agreement
      await acceptAgreement(session.sessionId);

      // Then create Stripe checkout session
      const { checkoutUrl } = await createCheckoutSession(session.sessionId, billingInterval);

      // Redirect to Stripe Checkout
      window.location.href = checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start checkout');
      setProcessing(false);
    }
  };

  // Calculate prices
  const monthlyPrice = session.monthlyPrice;
  const annualPrice = Math.round(monthlyPrice * 12 * 0.8);
  const displayPrice = billingInterval === 'year' ? Math.round(annualPrice / 12) : monthlyPrice;
  const savings = billingInterval === 'year' ? monthlyPrice * 12 - annualPrice : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Plan Summary Card */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-4">
          <h3 className="text-white font-semibold text-lg">Your Plan</h3>
        </div>
        <div className="p-6">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h4 className="text-xl font-bold text-gray-900 capitalize">{session.selectedPlan} Plan</h4>
              <p className="text-sm text-gray-500 mt-1">
                {session.configuration.businessName || 'Your Business'} • {session.configuration.estimatedUsers || 1} users
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-900">${displayPrice}</div>
              <div className="text-sm text-gray-500">/month</div>
              {billingInterval === 'year' && (
                <div className="text-xs text-green-600 font-medium">Billed ${annualPrice}/year</div>
              )}
            </div>
          </div>

          {/* Billing Toggle */}
          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-600">Billing:</span>
            <div className="flex-1 flex gap-2">
              <button
                onClick={() => setBillingInterval('month')}
                className={`flex-1 py-2 px-4 text-sm font-medium rounded-lg transition-all ${
                  billingInterval === 'month'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingInterval('year')}
                className={`flex-1 py-2 px-4 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
                  billingInterval === 'year'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Annual
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  billingInterval === 'year' ? 'bg-white/20' : 'bg-green-100 text-green-700'
                }`}>
                  Save 20%
                </span>
              </button>
            </div>
          </div>

          {billingInterval === 'year' && savings > 0 && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-700 text-sm">
              <Check className="w-5 h-5" weight="bold" />
              <span>You'll save <strong>${savings}</strong> per year with annual billing!</span>
            </div>
          )}

          {/* Trial info */}
          {session.selectedPlan !== 'enterprise' && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2 text-blue-700 text-sm">
              <ShieldCheck className="w-5 h-5" weight="fill" />
              <span>
                <strong>14-day free trial</strong> • No charge today. Cancel anytime during trial.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Terms of Service Summary */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">Terms of Service</h3>
        </div>
        <div className="h-48 overflow-y-auto p-4 text-sm text-gray-600 bg-gray-50">
          <h4 className="font-semibold text-gray-900 mb-2">Suitenote Terms of Service</h4>
          <p className="mb-3 text-xs text-gray-500">Effective: February 2026 • Suitenote, Inc.</p>

          <h5 className="font-semibold text-gray-800 mt-3 mb-1">1. Agreement to Terms</h5>
          <p className="mb-3 text-sm">
            By creating an account, you agree to be bound by these Terms of Service and our Privacy Policy.
            You represent that you are at least 18 years old and have authority to bind your organization.
          </p>

          <h5 className="font-semibold text-gray-800 mt-3 mb-1">2. Service Description</h5>
          <p className="mb-3 text-sm">
            Suitenote is a comprehensive business operations platform including CRM, contact management,
            tasks, calendar, documents, invoicing, e-signatures, workflows, forms, client portal, and AI features.
          </p>

          <h5 className="font-semibold text-gray-800 mt-3 mb-1">3. Data Ownership</h5>
          <p className="mb-3 text-sm">
            <strong>You retain all ownership rights to your data.</strong> We do not sell your data or
            use it to train public AI models.
          </p>

          <h5 className="font-semibold text-gray-800 mt-3 mb-1">4. Billing & Cancellation</h5>
          <p className="mb-3 text-sm">
            Subscriptions auto-renew unless cancelled. You may cancel anytime from your account settings.
            Upon cancellation, data is retained for 60 days for recovery.
          </p>

          <p className="mt-4 text-xs text-gray-500">
            View the full{' '}
            <Link to="/terms" target="_blank" className="text-primary-600 hover:underline">Terms of Service</Link>
            {' '}and{' '}
            <Link to="/privacy" target="_blank" className="text-primary-600 hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </div>

      {/* Agreement Checkbox */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}

        <label className="flex items-start cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1 h-5 w-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
          />
          <span className="ml-3 text-sm text-gray-600">
            I have read and agree to the{' '}
            <Link to="/terms" target="_blank" className="text-primary-600 font-semibold hover:underline">Terms of Service</Link> and{' '}
            <Link to="/privacy" target="_blank" className="text-primary-600 font-semibold hover:underline">Privacy Policy</Link>.
            {session.selectedPlan !== 'enterprise' ? (
              <span> I understand that my 14-day free trial starts today and I will be charged{' '}
                <span className="font-semibold text-gray-900">
                  ${billingInterval === 'year' ? annualPrice : monthlyPrice}/{billingInterval === 'year' ? 'year' : 'month'}
                </span> after the trial unless I cancel.
              </span>
            ) : (
              <span> I acknowledge that Enterprise pricing requires a minimum commitment.</span>
            )}
          </span>
        </label>
      </div>

      {/* What happens next */}
      <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl border border-gray-200 p-6">
        <h4 className="font-semibold text-gray-900 mb-4">What happens next?</h4>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold text-sm">1</div>
            <span className="text-sm text-gray-600">Secure checkout via Stripe (card details never touch our servers)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold text-sm">2</div>
            <span className="text-sm text-gray-600">Your workspace is created in seconds</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold text-sm">3</div>
            <span className="text-sm text-gray-600">Log in and start using Suitenote immediately</span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-between pt-6 border-t border-gray-200">
        <button
          onClick={onPrev}
          disabled={processing || saving}
          className="px-6 py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          Back
        </button>
        <button
          onClick={handleAcceptAndCheckout}
          disabled={!agreed || processing || saving}
          className={`
            px-8 py-3 rounded-lg font-semibold transition-all flex items-center gap-2
            ${
              !agreed || processing
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-primary-600 text-white hover:bg-primary-700 shadow-lg hover:shadow-xl'
            }
          `}
        >
          {processing ? (
            <>
              <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Processing...
            </>
          ) : (
            <>
              <CreditCard className="w-5 h-5" weight="fill" />
              Continue to Checkout
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
