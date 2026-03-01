import { useState, useEffect } from 'react';
import { BusinessConfiguration } from '../../../services/onboarding';

interface CustomizationStepProps {
  configuration: BusinessConfiguration;
  onUpdate: (updates: Partial<BusinessConfiguration>) => Promise<void>;
  onNext: () => Promise<void>;
  onPrev: () => Promise<void>;
  saving: boolean;
}

export default function CustomizationStep({
  configuration,
  onUpdate,
  onNext,
  onPrev,
  saving,
}: CustomizationStepProps) {
  const [contactTypes, setContactTypes] = useState(configuration.contactTypes || []);
  const [lifecycleStatuses, setLifecycleStatuses] = useState(configuration.lifecycleStatuses || []);
  const [pipelineStages, setPipelineStages] = useState(configuration.pipelineStages || []);
  const [branding, setBranding] = useState({
    primaryColor: configuration.branding?.primaryColor || '#3B82F6',
    secondaryColor: configuration.branding?.secondaryColor || '#10B981',
  });

  const [newContactType, setNewContactType] = useState({ value: '', label: '' });
  const [newStatus, setNewStatus] = useState({ value: '', label: '' });
  const [newStage, setNewStage] = useState({ name: '', description: '' });

  useEffect(() => {
    if (configuration.contactTypes) setContactTypes(configuration.contactTypes);
    if (configuration.lifecycleStatuses) setLifecycleStatuses(configuration.lifecycleStatuses);
    if (configuration.pipelineStages) setPipelineStages(configuration.pipelineStages);
    if (configuration.branding) {
      setBranding({
        primaryColor: configuration.branding.primaryColor || '#3B82F6',
        secondaryColor: configuration.branding.secondaryColor || '#10B981',
      });
    }
  }, [configuration]);

  const addContactType = () => {
    if (!newContactType.label.trim()) return;
    const value = newContactType.value || newContactType.label.toLowerCase().replace(/\s+/g, '_');
    setContactTypes([...contactTypes, { value, label: newContactType.label }]);
    setNewContactType({ value: '', label: '' });
  };

  const removeContactType = (index: number) => {
    setContactTypes(contactTypes.filter((_, i) => i !== index));
  };

  const addLifecycleStatus = () => {
    if (!newStatus.label.trim()) return;
    const value = newStatus.value || newStatus.label.toLowerCase().replace(/\s+/g, '_');
    setLifecycleStatuses([...lifecycleStatuses, { value, label: newStatus.label }]);
    setNewStatus({ value: '', label: '' });
  };

  const removeLifecycleStatus = (index: number) => {
    setLifecycleStatuses(lifecycleStatuses.filter((_, i) => i !== index));
  };

  const addPipelineStage = () => {
    if (!newStage.name.trim()) return;
    setPipelineStages([...pipelineStages, { name: newStage.name, description: newStage.description }]);
    setNewStage({ name: '', description: '' });
  };

  const removePipelineStage = (index: number) => {
    setPipelineStages(pipelineStages.filter((_, i) => i !== index));
  };

  const handleContinue = async () => {
    await onUpdate({
      contactTypes,
      lifecycleStatuses,
      pipelineStages,
      branding,
    });
    await onNext();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Branding */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Brand Colors</h3>
        <p className="text-sm text-gray-600 mb-4">
          Choose colors that match your brand. These will be used throughout your system and client
          portal.
        </p>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Primary Color</label>
            <div className="flex items-center space-x-3">
              <input
                type="color"
                value={branding.primaryColor}
                onChange={(e) => setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                className="w-12 h-12 rounded cursor-pointer border border-gray-300"
              />
              <input
                type="text"
                value={branding.primaryColor}
                onChange={(e) => setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-28"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Secondary Color</label>
            <div className="flex items-center space-x-3">
              <input
                type="color"
                value={branding.secondaryColor}
                onChange={(e) =>
                  setBranding((prev) => ({ ...prev, secondaryColor: e.target.value }))
                }
                className="w-12 h-12 rounded cursor-pointer border border-gray-300"
              />
              <input
                type="text"
                value={branding.secondaryColor}
                onChange={(e) =>
                  setBranding((prev) => ({ ...prev, secondaryColor: e.target.value }))
                }
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-28"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Contact Types */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Contact Types</h3>
        <p className="text-sm text-gray-600 mb-4">
          Define the types of contacts you work with (e.g., Client, Vendor, Lead).
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          {contactTypes.map((ct, index) => (
            <span
              key={index}
              className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-800"
            >
              {ct.label}
              <button
                onClick={() => removeContactType(index)}
                className="ml-2 text-gray-400 hover:text-gray-600"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </span>
          ))}
        </div>
        <div className="flex space-x-2">
          <input
            type="text"
            placeholder="Add contact type..."
            value={newContactType.label}
            onChange={(e) => setNewContactType({ value: '', label: e.target.value })}
            onKeyPress={(e) => e.key === 'Enter' && addContactType()}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <button
            onClick={addContactType}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-semibold"
          >
            Add
          </button>
        </div>
      </div>

      {/* Lifecycle Statuses */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Contact Lifecycle Statuses</h3>
        <p className="text-sm text-gray-600 mb-4">
          Define the stages a contact goes through (e.g., Lead, Prospect, Active Client).
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          {lifecycleStatuses.map((status, index) => (
            <span
              key={index}
              className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-100 text-blue-800"
            >
              {status.label}
              <button
                onClick={() => removeLifecycleStatus(index)}
                className="ml-2 text-blue-400 hover:text-primary-500"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </span>
          ))}
        </div>
        <div className="flex space-x-2">
          <input
            type="text"
            placeholder="Add lifecycle status..."
            value={newStatus.label}
            onChange={(e) => setNewStatus({ value: '', label: e.target.value })}
            onKeyPress={(e) => e.key === 'Enter' && addLifecycleStatus()}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <button
            onClick={addLifecycleStatus}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-semibold"
          >
            Add
          </button>
        </div>
      </div>

      {/* Pipeline Stages */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Sales Pipeline Stages</h3>
        <p className="text-sm text-gray-600 mb-4">
          Define the stages of your sales process from first contact to closed deal.
        </p>
        <div className="space-y-2 mb-4">
          {pipelineStages.map((stage, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
            >
              <div>
                <span className="font-semibold text-gray-900">{stage.name}</span>
                {stage.description && (
                  <p className="text-sm text-gray-500">{stage.description}</p>
                )}
              </div>
              <button
                onClick={() => removePipelineStage(index)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>
        <div className="flex space-x-2">
          <input
            type="text"
            placeholder="Stage name"
            value={newStage.name}
            onChange={(e) => setNewStage((prev) => ({ ...prev, name: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={newStage.description}
            onChange={(e) => setNewStage((prev) => ({ ...prev, description: e.target.value }))}
            onKeyPress={(e) => e.key === 'Enter' && addPipelineStage()}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <button
            onClick={addPipelineStage}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-semibold"
          >
            Add
          </button>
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
          onClick={handleContinue}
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
            'Continue'
          )}
        </button>
      </div>
    </div>
  );
}
