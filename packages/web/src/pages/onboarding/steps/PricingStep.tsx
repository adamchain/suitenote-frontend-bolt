import { useState, useEffect } from 'react';
import { getPricingPlans, calculatePrice, PricingPlan, BusinessConfiguration } from '../../../services/onboarding';

interface PricingStepProps {
  configuration: BusinessConfiguration;
  selectedPlan: string;
  monthlyPrice: number;
  onSelectPlan: (planId: string) => Promise<void>;
  onNext: () => Promise<void>;
  onPrev: () => Promise<void>;
  saving: boolean;
}

export default function PricingStep({
  configuration,
  selectedPlan,
  monthlyPrice,
  onSelectPlan,
  onNext,
  onPrev,
  saving,
}: PricingStepProps) {
  const [plans, setPlans] = useState<Record<string, PricingPlan>>({});
  const [loading, setLoading] = useState(true);
  const [prices, setPrices] = useState<Record<string, number>>({});

  const userCount = configuration.estimatedUsers || 5;

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const data = await getPricingPlans();
        setPlans(data);

        // Calculate prices for each plan based on user count
        const calculatedPrices: Record<string, number> = {};
        for (const planId of Object.keys(data)) {
          const result = await calculatePrice(planId, userCount);
          calculatedPrices[planId] = result.monthlyPrice;
        }
        setPrices(calculatedPrices);
      } catch (err) {
        console.error('Failed to fetch pricing:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPlans();
  }, [userCount]);

  const handleSelectPlan = async (planId: string) => {
    await onSelectPlan(planId);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const planOrder = ['launch', 'business', 'enterprise'];

  return (
    <div className="space-y-8">
      {/* Team size info */}
      <div className="bg-gray-50 rounded-lg p-4 text-center">
        <p className="text-gray-600">
          Pricing based on <span className="font-semibold text-gray-900">{userCount} users</span>
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-3 gap-6">
        {planOrder.map((planId) => {
          const plan = plans[planId];
          if (!plan) return null;

          const isSelected = selectedPlan === planId;
          const isPopular = planId === 'business';
          const price = prices[planId] || plan.basePrice;

          return (
            <div
              key={planId}
              className={`
                relative rounded-2xl border-2 p-6 transition-all cursor-pointer
                ${isSelected ? 'border-primary-600 bg-primary-50 shadow-lg' : 'border-gray-300 bg-white hover:border-gray-300'}
                ${isPopular ? 'ring-2 ring-primary-200' : ''}
              `}
              onClick={() => handleSelectPlan(planId)}
            >
              {/* Popular badge */}
              {isPopular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="px-3 py-1 bg-primary-600 text-white text-xs font-semibold rounded-full">
                    Most Popular
                  </span>
                </div>
              )}

              {/* Selection indicator */}
              <div className="absolute top-4 right-4">
                <div
                  className={`
                    w-6 h-6 rounded-full border-2 flex items-center justify-center
                    ${isSelected ? 'bg-primary-600 border-primary-600' : 'border-gray-300'}
                  `}
                >
                  {isSelected && (
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </div>
              </div>

              {/* Plan name */}
              <h3 className="text-xl font-bold text-gray-900">{plan.name}</h3>

              {/* Price */}
              <div className="mt-4">
                <span className="text-4xl font-bold text-gray-900">${price}</span>
                <span className="text-gray-500">/month</span>
              </div>

              {/* User info */}
              <p className="mt-2 text-sm text-gray-500">
                {plan.includedUsers} users included
                {userCount > plan.includedUsers && (
                  <span>
                    {' '}
                    (+${plan.pricePerAdditionalUser}/user for {userCount - plan.includedUsers} extra)
                  </span>
                )}
              </p>

              {/* Divider */}
              <div className="my-6 border-t border-gray-300" />

              {/* Features */}
              <ul className="space-y-3">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-start text-sm">
                    <svg
                      className="w-5 h-5 text-green-500 mr-2 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span className="text-gray-600">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="bg-white rounded-lg border border-gray-300 p-6">
        <h4 className="font-semibold text-gray-900 mb-4">Order Summary</h4>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Selected Plan</span>
            <span className="font-semibold text-gray-900">
              {plans[selectedPlan]?.name || 'Professional'}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Team Size</span>
            <span className="font-semibold text-gray-900">{userCount} users</span>
          </div>
          <div className="border-t border-gray-300 pt-2 mt-2">
            <div className="flex justify-between">
              <span className="font-semibold text-gray-900">Monthly Total</span>
              <span className="text-xl font-bold text-primary-600">
                ${prices[selectedPlan] || monthlyPrice}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-between pt-6 border-t border-gray-300">
        <button
          onClick={onPrev}
          disabled={saving}
          className="px-6 py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={saving}
          className={`
            px-6 py-3 rounded-lg font-semibold transition-colors
            ${saving ? 'bg-gray-200 text-gray-400' : 'bg-primary-600 text-white hover:bg-primary-700'}
          `}
        >
          {saving ? (
            <span className="flex items-center">
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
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
              Saving...
            </span>
          ) : (
            'Continue to Agreement'
          )}
        </button>
      </div>
    </div>
  );
}
