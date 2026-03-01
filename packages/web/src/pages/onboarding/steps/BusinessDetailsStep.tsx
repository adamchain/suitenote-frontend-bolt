import { useState, useEffect } from 'react';
import { BusinessConfiguration } from '../../../services/onboarding';

interface BusinessDetailsStepProps {
  configuration: BusinessConfiguration;
  email?: string;
  phone?: string;
  onUpdate: (updates: Partial<BusinessConfiguration>) => Promise<void>;
  onUpdateEmail: (email: string) => Promise<void>;
  onUpdatePhone?: (phone: string) => Promise<void>;
  onNext: () => Promise<void>;
  onPrev: () => Promise<void>;
  saving: boolean;
}

const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Phoenix', label: 'Arizona (no DST)' },
  { value: 'America/Anchorage', label: 'Alaska Time' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time' },
];

export default function BusinessDetailsStep({
  configuration,
  email,
  phone,
  onUpdate,
  onUpdateEmail,
  onUpdatePhone,
  onNext,
  onPrev,
  saving,
}: BusinessDetailsStepProps) {
  const [formData, setFormData] = useState({
    businessName: configuration.businessName || '',
    legalName: configuration.legalName || '',
    timezone: configuration.timezone || 'America/New_York',
    estimatedUsers: configuration.estimatedUsers || 5,
    estimatedContacts: configuration.estimatedContacts || 500,
    email: email || '',
    phone: phone || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      businessName: configuration.businessName || '',
      legalName: configuration.legalName || '',
      timezone: configuration.timezone || 'America/New_York',
      estimatedUsers: configuration.estimatedUsers || 5,
      estimatedContacts: configuration.estimatedContacts || 500,
      email: email || prev.email || '',
      phone: phone || prev.phone || '',
    }));
  }, [configuration, email, phone]);

  // Format phone number for display (e.g., (484) 571-2062)
  const formatPhoneForDisplay = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  };

  const handlePhoneChange = (value: string) => {
    // Only keep digits
    const digits = value.replace(/\D/g, '').slice(0, 10);
    handleChange('phone', formatPhoneForDisplay(digits));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.businessName.trim()) {
      newErrors.businessName = 'Business name is required';
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else {
      const phoneDigits = formData.phone.replace(/\D/g, '');
      if (phoneDigits.length !== 10) {
        newErrors.phone = 'Please enter a valid 10-digit phone number';
      }
    }
    if (formData.estimatedUsers < 1) {
      newErrors.estimatedUsers = 'Must have at least 1 user';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleContinue = async () => {
    if (!validateForm()) return;

    try {
      // Update email separately
      if (formData.email !== email) {
        await onUpdateEmail(formData.email);
      }

      // Update phone if provided
      const phoneDigits = formData.phone.replace(/\D/g, '');
      if (phoneDigits && onUpdatePhone) {
        await onUpdatePhone(phoneDigits);
      }

      // Update configuration
      await onUpdate({
        businessName: formData.businessName,
        legalName: formData.legalName || formData.businessName,
        timezone: formData.timezone,
        estimatedUsers: formData.estimatedUsers,
        estimatedContacts: formData.estimatedContacts,
      });

      await onNext();
    } catch (err) {
      console.error('Failed to save business details:', err);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-6 space-y-6">
        {/* Business Name */}
        <div>
          <label htmlFor="businessName" className="block text-sm font-semibold text-gray-700 mb-1">
            Business Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="businessName"
            value={formData.businessName}
            onChange={(e) => handleChange('businessName', e.target.value)}
            placeholder="Acme Corporation"
            className={`
              w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500
              ${errors.businessName ? 'border-red-300' : 'border-gray-300'}
            `}
          />
          {errors.businessName && (
            <p className="mt-1 text-sm text-red-600">{errors.businessName}</p>
          )}
        </div>

        {/* Legal Name */}
        <div>
          <label htmlFor="legalName" className="block text-sm font-semibold text-gray-700 mb-1">
            Legal Entity Name
            <span className="text-gray-400 font-normal ml-1">(optional)</span>
          </label>
          <input
            type="text"
            id="legalName"
            value={formData.legalName}
            onChange={(e) => handleChange('legalName', e.target.value)}
            placeholder="Acme Corporation, LLC"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
          <p className="mt-1 text-xs text-gray-500">
            If different from business name, used for invoices and legal documents
          </p>
        </div>

        {/* Email */}
        <div>
          <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-1">
            Admin Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="email"
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="you@company.com"
            className={`
              w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500
              ${errors.email ? 'border-red-300' : 'border-gray-300'}
            `}
          />
          {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
          <p className="mt-1 text-xs text-gray-500">
            This will be your admin login email
          </p>
        </div>

        {/* Phone */}
        <div>
          <label htmlFor="phone" className="block text-sm font-semibold text-gray-700 mb-1">
            Phone Number <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            id="phone"
            value={formData.phone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder="(555) 123-4567"
            className={`
              w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500
              ${errors.phone ? 'border-red-300' : 'border-gray-300'}
            `}
          />
          {errors.phone && <p className="mt-1 text-sm text-red-600">{errors.phone}</p>}
          <p className="mt-1 text-xs text-gray-500">
            You'll use this phone number to sign in via SMS verification code
          </p>
        </div>

        {/* Timezone */}
        <div>
          <label htmlFor="timezone" className="block text-sm font-semibold text-gray-700 mb-1">
            Timezone
          </label>
          <select
            id="timezone"
            value={formData.timezone}
            onChange={(e) => handleChange('timezone', e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
        </div>

        {/* Team Size */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="estimatedUsers" className="block text-sm font-semibold text-gray-700 mb-1">
              Team Size
            </label>
            <input
              type="number"
              id="estimatedUsers"
              min="1"
              max="1000"
              value={formData.estimatedUsers}
              onChange={(e) => handleChange('estimatedUsers', parseInt(e.target.value) || 1)}
              className={`
                w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500
                ${errors.estimatedUsers ? 'border-red-300' : 'border-gray-300'}
              `}
            />
            {errors.estimatedUsers && (
              <p className="mt-1 text-sm text-red-600">{errors.estimatedUsers}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">Number of staff who will use the system</p>
          </div>

          <div>
            <label htmlFor="estimatedContacts" className="block text-sm font-semibold text-gray-700 mb-1">
              Expected Contacts
            </label>
            <select
              id="estimatedContacts"
              value={formData.estimatedContacts}
              onChange={(e) => handleChange('estimatedContacts', parseInt(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value={100}>Under 100</option>
              <option value={500}>100 - 500</option>
              <option value={1000}>500 - 1,000</option>
              <option value={5000}>1,000 - 5,000</option>
              <option value={10000}>5,000 - 10,000</option>
              <option value={50000}>10,000+</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">Clients, leads, vendors, etc.</p>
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
