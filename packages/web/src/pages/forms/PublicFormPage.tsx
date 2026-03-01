import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { SignaturePad } from '../../components/ui/SignaturePad';
import { CheckCircle, CircleNotch, WarningCircle } from '@phosphor-icons/react';

interface PublicFormField {
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: Array<{ value: string; label: string }>;
  validation?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;
  };
}

interface PublicFormData {
  id: string;
  name: string;
  description?: string;
  fields: PublicFormField[];
  submitButtonText: string;
  requiresAuthentication: boolean;
  organizationName?: string;
  logoUrl?: string;
}

interface SubmissionResponse {
  success: boolean;
  submissionId: string;
  message?: string;
  redirectUrl?: string;
}

// Clean background - uses CSS variables for theme support
const backgroundStyles = {
  background: 'hsl(var(--muted))',
};

export default function PublicFormPage() {
  const { organizationId, formId } = useParams<{ organizationId: string; formId: string }>();
  const [form, setForm] = useState<PublicFormData | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<{ message?: string; redirectUrl?: string } | null>(null);

  // Fetch form data on mount
  useEffect(() => {
    async function fetchForm() {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL || '/api/v1'}/public/forms/${organizationId}/${formId}`
        );
        if (!response.ok) {
          throw new Error('Form not found');
        }
        const data = await response.json();
        setForm(data);

        // Initialize form data with default values
        const initialData: Record<string, unknown> = {};
        data.fields.forEach((field: PublicFormField) => {
          if (field.type === 'checkbox') {
            initialData[field.key] = false;
          } else if (field.type === 'multiselect') {
            initialData[field.key] = [];
          } else {
            initialData[field.key] = '';
          }
        });
        setFormData(initialData);
      } catch (error) {
        setSubmitError('Form not found or no longer available');
      } finally {
        setIsLoading(false);
      }
    }
    fetchForm();
  }, [organizationId, formId]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    form?.fields.forEach((field) => {
      const value = formData[field.key];

      // Required validation
      if (field.required) {
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
          newErrors[field.key] = `${field.label} is required`;
          return;
        }
      }

      // Skip further validation if empty and not required
      if (!value && !field.required) return;

      // Type-specific validation
      if (field.validation) {
        const strValue = String(value);

        if (field.validation.minLength && strValue.length < field.validation.minLength) {
          newErrors[field.key] = `${field.label} must be at least ${field.validation.minLength} characters`;
        }

        if (field.validation.maxLength && strValue.length > field.validation.maxLength) {
          newErrors[field.key] = `${field.label} must be no more than ${field.validation.maxLength} characters`;
        }

        if (field.type === 'number' && field.validation.min !== undefined) {
          if (Number(value) < field.validation.min) {
            newErrors[field.key] = `${field.label} must be at least ${field.validation.min}`;
          }
        }

        if (field.type === 'number' && field.validation.max !== undefined) {
          if (Number(value) > field.validation.max) {
            newErrors[field.key] = `${field.label} must be no more than ${field.validation.max}`;
          }
        }

        if (field.validation.pattern) {
          const regex = new RegExp(field.validation.pattern);
          if (!regex.test(strValue)) {
            newErrors[field.key] = `${field.label} format is invalid`;
          }
        }
      }

      // Email validation
      if (field.type === 'email' && value) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(String(value))) {
          newErrors[field.key] = 'Please enter a valid email address';
        }
      }

      // Phone validation
      if (field.type === 'phone' && value) {
        const phoneRegex = /^[\d\s\-+()]+$/;
        if (!phoneRegex.test(String(value))) {
          newErrors[field.key] = 'Please enter a valid phone number';
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || '/api/v1'}/public/forms/${organizationId}/${formId}/submit`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            data: formData,
            utmSource: new URLSearchParams(window.location.search).get('utm_source'),
            utmMedium: new URLSearchParams(window.location.search).get('utm_medium'),
            utmCampaign: new URLSearchParams(window.location.search).get('utm_campaign'),
          }),
        }
      );

      const result: SubmissionResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to submit form');
      }

      setSubmitSuccess({
        message: result.message,
        redirectUrl: result.redirectUrl,
      });

      // Redirect if URL provided
      if (result.redirectUrl) {
        setTimeout(() => {
          window.location.href = result.redirectUrl!;
        }, 2000);
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to submit form');
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateField = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    // Clear error when user starts typing
    if (errors[key]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[key];
        return newErrors;
      });
    }
  };

  const renderField = (field: PublicFormField) => {
    const value = formData[field.key];
    const error = errors[field.key];

    const baseInputClass = "w-full px-4 py-3 bg-muted/50 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 focus:bg-background transition-colors";
    const errorInputClass = "border-destructive focus:border-destructive focus:ring-destructive/30";

    switch (field.type) {
      case 'textarea':
        return (
          <div>
            <textarea
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              placeholder={field.placeholder}
              rows={4}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'select':
        return (
          <div>
            <select
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            >
              <option value="">{field.placeholder || 'Select...'}</option>
              {field.options?.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'multiselect':
        return (
          <div className="space-y-2">
            {field.options?.map((option) => (
              <label key={option.value} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Array.isArray(value) && value.includes(option.value)}
                  onChange={(e) => {
                    const current = Array.isArray(value) ? value : [];
                    if (e.target.checked) {
                      updateField(field.key, [...current, option.value]);
                    } else {
                      updateField(field.key, current.filter((v) => v !== option.value));
                    }
                  }}
                  className="w-5 h-5 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-0"
                />
                <span className="text-sm text-foreground">{option.label}</span>
              </label>
            ))}
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'checkbox':
        return (
          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) => updateField(field.key, e.target.checked)}
                className="w-5 h-5 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-0"
              />
              <span className="text-sm text-foreground">{field.placeholder || field.label}</span>
            </label>
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'radio':
        return (
          <div className="space-y-2">
            {field.options?.map((option) => (
              <label key={option.value} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name={field.key}
                  value={option.value}
                  checked={value === option.value}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="w-5 h-5 border-border bg-background text-primary focus:ring-primary focus:ring-offset-0"
                />
                <span className="text-sm text-foreground">{option.label}</span>
              </label>
            ))}
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'date':
        return (
          <div>
            <input
              type="date"
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'datetime':
        return (
          <div>
            <input
              type="datetime-local"
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'number':
        return (
          <div>
            <input
              type="number"
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              placeholder={field.placeholder}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'email':
        return (
          <div>
            <input
              type="email"
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              placeholder={field.placeholder || 'email@example.com'}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'phone':
        return (
          <div>
            <input
              type="tel"
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              placeholder={field.placeholder || '(555) 555-5555'}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'file':
        return (
          <div>
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  updateField(field.key, file.name);
                }
              }}
              className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-muted file:text-foreground hover:file:bg-muted/80 cursor-pointer"
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      case 'signature':
        return (
          <div>
            <SignaturePad
              value={String(value || '')}
              onChange={(dataUrl) => updateField(field.key, dataUrl)}
              width={Math.min(400, window.innerWidth - 80)}
              height={150}
              error={!!error}
              variant="light"
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );

      default:
        return (
          <div>
            <input
              type="text"
              value={String(value || '')}
              onChange={(e) => updateField(field.key, e.target.value)}
              placeholder={field.placeholder}
              className={`${baseInputClass} ${error ? errorInputClass : ''}`}
            />
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
        );
    }
  };

  if (isLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-muted"
      >
        <CircleNotch className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (submitSuccess) {
    return (
      <div className="min-h-screen flex flex-col bg-muted">
        <div className="flex-1 flex items-center justify-center p-4 md:p-8">
          <div className="w-full max-w-md">
            <div className="bg-card rounded-2xl shadow-xl border border-border p-8 text-center">
              <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
                <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                Thank You!
              </h2>
              <p className="text-muted-foreground">
                {submitSuccess.message || 'Your submission has been received.'}
              </p>
              {submitSuccess.redirectUrl && (
                <p className="text-sm text-muted-foreground/70 mt-4">
                  Redirecting you shortly...
                </p>
              )}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (submitError && !form) {
    return (
      <div className="min-h-screen flex flex-col bg-muted">
        <div className="flex-1 flex items-center justify-center p-4 md:p-8">
          <div className="w-full max-w-md">
            <div className="bg-card rounded-2xl shadow-xl border border-border p-8 text-center">
              <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                <WarningCircle className="h-8 w-8 text-destructive" />
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                Form Not Available
              </h2>
              <p className="text-muted-foreground">{submitError}</p>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!form) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-muted">
      {/* Organization Header with Logo */}
      {(form.organizationName || form.logoUrl) && (
        <header className="py-6 px-4 md:px-8 flex flex-col items-center gap-3">
          {form.logoUrl && (
            <img
              src={form.logoUrl.startsWith('http') ? form.logoUrl : `${import.meta.env.VITE_API_URL || ''}/uploads/${form.logoUrl}`}
              alt={form.organizationName || 'Logo'}
              className="h-12 w-auto object-contain"
            />
          )}
          {form.organizationName && (
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              {form.organizationName}
            </h2>
          )}
        </header>
      )}

      <div className="flex-1 py-4 md:py-8 px-4 md:px-8 flex items-start justify-center">
        <div className="w-full max-w-2xl">

          {/* Form Card */}
          <div className="bg-card rounded-2xl shadow-xl border border-border">
            {/* Form Header */}
            <div className="p-6 md:p-8 border-b border-border">
              <h1 className="text-2xl md:text-3xl font-semibold text-foreground">
                {form.name}
              </h1>
              {form.description && (
                <p className="mt-2 text-muted-foreground leading-relaxed">{form.description}</p>
              )}
            </div>

            {/* Form Body */}
            <div className="p-6 md:p-8">
              {/* Error Alert */}
              {submitError && (
                <div className="mb-6 p-4 bg-destructive/10 border border-destructive/30 rounded-lg flex items-start gap-3">
                  <WarningCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-destructive">{submitError}</p>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                {form.fields
                  .sort((a, b) => (a as any).sortOrder - (b as any).sortOrder)
                  .map((field) => (
                    <div key={field.key}>
                      {field.type !== 'checkbox' && (
                        <label className="block text-sm font-medium text-foreground mb-2">
                          {field.label}
                          {field.required && <span className="text-destructive ml-1">*</span>}
                        </label>
                      )}
                      {renderField(field)}
                      {field.helpText && (
                        <p className="mt-1.5 text-xs text-muted-foreground">{field.helpText}</p>
                      )}
                    </div>
                  ))}

                <Button
                  type="submit"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-medium py-3 rounded-lg shadow-md"
                  isLoading={isSubmitting}
                  disabled={isSubmitting}
                >
                  {form.submitButtonText || 'Submit'}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="py-6 text-center">
      <a
        href="https://www.suitenote.com"
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        Powered by Suitenote
      </a>
    </footer>
  );
}
