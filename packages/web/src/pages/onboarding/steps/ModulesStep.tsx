import { useState, useEffect } from 'react';
import { BusinessConfiguration } from '../../../services/onboarding';

interface ModulesStepProps {
  configuration: BusinessConfiguration;
  onUpdate: (updates: Partial<BusinessConfiguration>) => Promise<void>;
  onNext: () => Promise<void>;
  onPrev: () => Promise<void>;
  saving: boolean;
}

interface ModuleInfo {
  id: string;
  name: string;
  description: string;
  icon: string;
  features: string[];
  recommended?: boolean;
}

const MODULES: ModuleInfo[] = [
  {
    id: 'crm',
    name: 'CRM & Contacts',
    description: 'Manage all your business relationships',
    icon: '👥',
    features: ['Contact database', 'Lifecycle tracking', 'Notes & activity', 'Custom fields'],
    recommended: true,
  },
  {
    id: 'sales',
    name: 'Sales Pipeline',
    description: 'Track deals from lead to close',
    icon: '💰',
    features: ['Deal tracking', 'Pipeline stages', 'Revenue forecasting', 'Win/loss analysis'],
    recommended: true,
  },
  {
    id: 'workflows',
    name: 'Workflows & Automation',
    description: 'Automate your business processes',
    icon: '⚡',
    features: ['Process automation', 'Trigger-based actions', 'Email sequences', 'Task automation'],
  },
  {
    id: 'tasks',
    name: 'Tasks & Operations',
    description: 'Manage work and assignments',
    icon: '✅',
    features: ['Task management', 'Assignments', 'Due dates', 'Checklists'],
    recommended: true,
  },
  {
    id: 'scheduling',
    name: 'Scheduling & Calendar',
    description: 'Manage appointments and availability',
    icon: '📅',
    features: ['Appointment booking', 'Calendar sync', 'Availability management', 'Reminders'],
  },
  {
    id: 'documents',
    name: 'Documents & Files',
    description: 'Store and manage business documents',
    icon: '📁',
    features: ['File storage', 'Document templates', 'Version history', 'Access control'],
  },
  {
    id: 'communication',
    name: 'Communication',
    description: 'Email and SMS messaging',
    icon: '💬',
    features: ['Email integration', 'SMS messaging', 'Message templates', 'Communication history'],
  },
  {
    id: 'financial',
    name: 'Financial Operations',
    description: 'Invoicing and payment tracking',
    icon: '💵',
    features: ['Invoice creation', 'Payment tracking', 'Financial reports', 'Late payment alerts'],
  },
  {
    id: 'assets',
    name: 'Inventory & Assets',
    description: 'Track equipment and inventory',
    icon: '📦',
    features: ['Asset tracking', 'Inventory management', 'Maintenance schedules', 'Check-in/out'],
  },
  {
    id: 'portal',
    name: 'Client Portal',
    description: 'Self-service portal for clients',
    icon: '🌐',
    features: ['Client login', 'Document sharing', 'Invoice viewing', 'Appointment booking'],
  },
];

type ModuleConfig = { enabled: boolean; priority: string };

export default function ModulesStep({
  configuration,
  onUpdate,
  onNext,
  onPrev,
  saving,
}: ModulesStepProps) {
  const [modules, setModules] = useState<Record<string, ModuleConfig>>(() => {
    const initial: Record<string, ModuleConfig> = {};
    MODULES.forEach((m) => {
      initial[m.id] = configuration.modules?.[m.id as keyof typeof configuration.modules] || {
        enabled: m.recommended || false,
        priority: 'medium',
      };
    });
    return initial;
  });

  useEffect(() => {
    if (configuration.modules) {
      setModules((prev) => {
        const updated = { ...prev };
        Object.entries(configuration.modules!).forEach(([key, value]) => {
          if (value) {
            updated[key] = value;
          }
        });
        return updated;
      });
    }
  }, [configuration.modules]);

  const toggleModule = (moduleId: string) => {
    setModules((prev) => ({
      ...prev,
      [moduleId]: { ...prev[moduleId], enabled: !prev[moduleId].enabled },
    }));
  };

  const enabledCount = Object.values(modules).filter((m) => m.enabled).length;

  const handleContinue = async () => {
    await onUpdate({ modules: modules as any });
    await onNext();
  };

  return (
    <div className="space-y-8">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>Tip:</strong> Start with the modules you need most. You can always enable
          additional modules later as your business grows.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MODULES.map((module) => {
          const isEnabled = modules[module.id]?.enabled;

          return (
            <div
              key={module.id}
              className={`
                relative p-5 rounded-lg border-2 cursor-pointer transition-all
                ${
                  isEnabled
                    ? 'border-primary-600 bg-primary-50'
                    : 'border-gray-300 bg-white hover:border-gray-300'
                }
              `}
              onClick={() => toggleModule(module.id)}
            >
              {/* Checkbox */}
              <div className="absolute top-4 right-4">
                <div
                  className={`
                    w-5 h-5 rounded border-2 flex items-center justify-center
                    ${isEnabled ? 'bg-primary-600 border-primary-600' : 'border-gray-300'}
                  `}
                >
                  {isEnabled && (
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </div>
              </div>

              {/* Module Info */}
              <div className="flex items-start space-x-3">
                <span className="text-2xl">{module.icon}</span>
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <h3 className="font-semibold text-gray-900">{module.name}</h3>
                    {module.recommended && (
                      <span className="px-2 py-0.5 text-xs font-semibold bg-green-100 text-green-700 rounded-full">
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 mt-1">{module.description}</p>
                  <ul className="mt-3 space-y-1">
                    {module.features.map((feature) => (
                      <li key={feature} className="text-xs text-gray-500 flex items-center">
                        <svg
                          className="w-3 h-3 mr-1.5 text-gray-400"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="bg-gray-50 rounded-lg p-4 flex items-center justify-between">
        <div>
          <span className="text-sm text-gray-600">Selected modules:</span>
          <span className="ml-2 font-semibold text-gray-900">{enabledCount} of {MODULES.length}</span>
        </div>
        {enabledCount === 0 && (
          <span className="text-sm text-amber-600">Please select at least one module</span>
        )}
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
          onClick={handleContinue}
          disabled={saving || enabledCount === 0}
          className={`
            px-6 py-3 rounded-lg font-semibold transition-colors
            ${
              saving || enabledCount === 0
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-primary-600 text-white hover:bg-primary-700'
            }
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
            'Continue'
          )}
        </button>
      </div>
    </div>
  );
}
