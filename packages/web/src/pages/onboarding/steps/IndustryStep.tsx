import { useState, useEffect } from 'react';
import { getIndustries, getIndustryPreset, Industry, BusinessConfiguration } from '../../../services/onboarding';

interface IndustryStepProps {
  configuration: BusinessConfiguration;
  onUpdate: (updates: Partial<BusinessConfiguration>) => Promise<void>;
  onNext: () => Promise<void>;
  saving: boolean;
}

export default function IndustryStep({ configuration, onUpdate, onNext, saving }: IndustryStepProps) {
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [selectedIndustry, setSelectedIndustry] = useState<string>(configuration.industry || '');
  const [loading, setLoading] = useState(true);
  const [applyingPreset, setApplyingPreset] = useState(false);

  useEffect(() => {
    const fetchIndustries = async () => {
      try {
        const data = await getIndustries();
        setIndustries(data);
      } catch (err) {
        console.error('Failed to fetch industries:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchIndustries();
  }, []);

  const handleSelectIndustry = async (industryValue: string) => {
    setSelectedIndustry(industryValue);
    setApplyingPreset(true);

    try {
      // Fetch industry preset
      const preset = await getIndustryPreset(industryValue);

      // Apply preset to configuration
      await onUpdate({
        industry: industryValue,
        contactTypes: preset.contactTypes,
        lifecycleStatuses: preset.lifecycleStatuses,
        pipelineStages: preset.pipelineStages,
      });
    } catch (err) {
      console.error('Failed to apply industry preset:', err);
    } finally {
      setApplyingPreset(false);
    }
  };

  const handleContinue = async () => {
    if (!selectedIndustry) return;
    await onNext();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {industries.map((industry) => (
          <button
            key={industry.value}
            onClick={() => handleSelectIndustry(industry.value)}
            disabled={applyingPreset}
            className={`
              relative p-6 rounded-lg border-2 text-left transition-all
              ${
                selectedIndustry === industry.value
                  ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-200'
                  : 'border-gray-300 bg-white hover:border-gray-300 hover:shadow-sm'
              }
              ${applyingPreset ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
          >
            {selectedIndustry === industry.value && (
              <div className="absolute top-2 right-2">
                <svg
                  className="h-5 w-5 text-primary-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            )}
            <h3 className="font-semibold text-gray-900">{industry.label}</h3>
            <p className="mt-1 text-sm text-gray-500">{industry.description}</p>
          </button>
        ))}
      </div>

      {selectedIndustry && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start">
            <svg
              className="h-5 w-5 text-primary-500 mt-0.5 mr-3 flex-shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <h4 className="text-sm font-semibold text-blue-800">Industry preset applied</h4>
              <p className="mt-1 text-sm text-primary-600">
                We've pre-configured your contact types, pipeline stages, and workflows based on{' '}
                {industries.find((i) => i.value === selectedIndustry)?.label} best practices. You
                can customize these in the next steps.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-6 border-t border-gray-300">
        <button
          onClick={handleContinue}
          disabled={!selectedIndustry || saving || applyingPreset}
          className={`
            px-6 py-3 rounded-lg font-semibold transition-colors
            ${
              selectedIndustry && !saving && !applyingPreset
                ? 'bg-primary-600 text-white hover:bg-primary-700'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }
          `}
        >
          {saving || applyingPreset ? (
            <span className="flex items-center">
              <svg
                className="animate-spin -ml-1 mr-2 h-4 w-4"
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
              Saving...
            </span>
          ) : (
            'Continue'
          )}
        </button>
      </div>
    </div>
  );
}
