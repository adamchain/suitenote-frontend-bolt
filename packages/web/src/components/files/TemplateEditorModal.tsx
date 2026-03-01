import { useEffect, useRef, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Form';
import {
  useTemplateBuilderToken,
  useSyncDocuSealTemplate,
  useDocuSealSettings,
  useUpdateDocuSealSettings,
} from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import type { DocuSealTemplate } from '@standard/shared';
import { ArrowSquareOut, CheckCircle, CircleNotch, Envelope, FloppyDisk, Gear, User, X } from '@phosphor-icons/react';

interface TemplateEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  template: DocuSealTemplate;
  onSave?: () => void;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'docuseal-builder': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          'data-token'?: string;
          'data-template-id'?: number;
          'data-with-send-button'?: string;
          'data-with-sign-yourself-button'?: string;
          'data-autosave'?: string;
          'data-preview'?: string;
        },
        HTMLElement
      >;
    }
  }
}

export function TemplateEditorModal({
  isOpen,
  onClose,
  template,
  onSave,
}: TemplateEditorModalProps) {
  const [isScriptLoaded, setIsScriptLoaded] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [localAdminEmail, setLocalAdminEmail] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Get DocuSeal settings
  const { data: settings } = useDocuSealSettings();
  const updateSettingsMutation = useUpdateDocuSealSettings();

  // Determine which email mode to use
  const useUserEmail = settings?.useUserEmail ?? true;

  const { data: tokenData, isLoading: isLoadingToken, error: tokenError, refetch: refetchToken } = useTemplateBuilderToken(
    isOpen ? template._id : '',
    useUserEmail
  );
  const syncMutation = useSyncDocuSealTemplate();

  // Initialize local email from settings
  useEffect(() => {
    if (settings?.adminEmail) {
      setLocalAdminEmail(settings.adminEmail);
    }
  }, [settings?.adminEmail]);

  // Load DocuSeal builder script
  useEffect(() => {
    if (!isOpen) return;

    const existingScript = document.querySelector('script[src*="docuseal.com/js/builder.js"]');
    if (existingScript) {
      setIsScriptLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.docuseal.com/js/builder.js';
    script.async = true;
    script.onload = () => setIsScriptLoaded(true);
    script.onerror = () => {
      console.error('Failed to load DocuSeal builder script');
      toast.error('Failed to load template editor');
    };
    document.body.appendChild(script);

    return () => {
      // Don't remove script - it can be reused
    };
  }, [isOpen]);

  // Listen for DocuSeal builder events
  useEffect(() => {
    if (!isOpen || !containerRef.current) return;

    const handleSave = (event: Event) => {
      console.log('DocuSeal template saved', event);
      setIsSaved(true);
      // Sync the template to get updated fields/roles
      syncMutation.mutate(template._id, {
        onSuccess: () => {
          toast.success('Template saved and synced');
          onSave?.();
        },
        onError: () => {
          toast.error('Template saved but sync failed');
        },
      });
    };

    const handleLoad = (event: Event) => {
      console.log('DocuSeal builder loaded', event);
    };

    const container = containerRef.current;
    container.addEventListener('save', handleSave);
    container.addEventListener('load', handleLoad);

    return () => {
      container.removeEventListener('save', handleSave);
      container.removeEventListener('load', handleLoad);
    };
  }, [isOpen, template._id, syncMutation, onSave]);

  const handleClose = () => {
    if (isSaved) {
      onClose();
    } else {
      // Confirm if user wants to close without saving
      if (window.confirm('You have unsaved changes. Are you sure you want to close?')) {
        onClose();
      }
    }
  };

  const handleManualSave = () => {
    // Sync the template to get updated fields/roles from DocuSeal
    syncMutation.mutate(template._id, {
      onSuccess: () => {
        setIsSaved(true);
        toast.success('Template synced successfully');
        onSave?.();
      },
      onError: () => {
        toast.error('Failed to sync template');
      },
    });
  };

  const handleSaveAndClose = () => {
    syncMutation.mutate(template._id, {
      onSuccess: () => {
        toast.success('Template saved');
        onSave?.();
        onClose();
      },
      onError: () => {
        toast.error('Failed to save template');
      },
    });
  };

  const handleSaveSettings = async () => {
    try {
      await updateSettingsMutation.mutateAsync({
        adminEmail: localAdminEmail || null,
        useUserEmail: !localAdminEmail, // If no admin email, use user email
      });
      toast.success('DocuSeal settings saved');
      setShowSettings(false);
      // Refetch token with new email
      refetchToken();
    } catch (error) {
      toast.error('Failed to save settings');
    }
  };

  const handleToggleUseUserEmail = async () => {
    try {
      await updateSettingsMutation.mutateAsync({
        useUserEmail: !useUserEmail,
      });
      toast.success(useUserEmail ? 'Now using DocuSeal admin email' : 'Now using your account email');
      refetchToken();
    } catch (error) {
      toast.error('Failed to update setting');
    }
  };

  const isReady = isScriptLoaded && tokenData?.token;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="" size="full">
      <div className="flex flex-col h-[calc(100vh-120px)]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/50">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              PencilSimple Template: {template.name}
            </h2>
            {isSaved && (
              <span className="flex items-center gap-1 text-sm text-green-600">
                <CheckCircle className="h-4 w-4" />
                Saved
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Email Gear Dropdown */}
            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowSettings(!showSettings)}
                className="flex items-center gap-1"
              >
                <Gear className="h-4 w-4" />
                <span className="text-xs">Email</span>
              </Button>

              {showSettings && (
                <div className="absolute right-0 top-full mt-1 w-80 bg-white rounded-lg shadow-lg border border-border p-4 z-50">
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-medium text-foreground mb-2">DocuSeal Email Settings</h4>
                      <p className="text-xs text-muted-foreground mb-3">
                        Choose which email is used for template editing in DocuSeal.
                      </p>
                    </div>

                    {/* Use User Email Toggle */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-foreground">Use my account email</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleUseUserEmail}
                        disabled={updateSettingsMutation.isPending}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          useUserEmail ? 'bg-primary-600' : 'bg-gray-200'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            useUserEmail ? 'translate-x-5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Custom Admin Email */}
                    {!useUserEmail && (
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-sm text-foreground">
                          <Envelope className="h-4 w-4 text-muted-foreground" />
                          DocuSeal Admin Email
                        </label>
                        <Input
                          type="email"
                          value={localAdminEmail}
                          onChange={(e) => setLocalAdminEmail(e.target.value)}
                          placeholder="admin@company.com"
                          className="text-sm"
                        />
                        <Button
                          size="sm"
                          onClick={handleSaveSettings}
                          disabled={updateSettingsMutation.isPending || !localAdminEmail}
                          className="w-full"
                        >
                          {updateSettingsMutation.isPending ? 'Saving...' : 'Save Email'}
                        </Button>
                      </div>
                    )}

                    {/* Current Status */}
                    <div className="pt-2 border-t border-border">
                      <p className="text-xs text-muted-foreground">
                        Currently using: {useUserEmail ? 'Your account email' : (settings?.adminEmail || 'Not configured')}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <a
              href={`https://docuseal.com/templates/${template.docusealId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              Open in DocuSeal
              <ArrowSquareOut className="h-3 w-3" />
            </a>
            <Button variant="secondary" size="sm" onClick={handleClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Builder Container */}
        <div ref={containerRef} className="flex-1 min-h-0 overflow-hidden bg-white">
          {isLoadingToken && (
            <div className="flex items-center justify-center h-full">
              <CircleNotch className="h-8 w-8 animate-spin text-primary-600" />
              <span className="ml-2 text-foreground/80">Loading editor...</span>
            </div>
          )}

          {tokenError && (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
              <p className="text-red-600 mb-4">Failed to load template editor</p>
              <p className="text-sm text-muted-foreground mb-4">
                Please try again or edit the template directly in DocuSeal.
              </p>
              <a
                href={`https://docuseal.com/templates/${template.docusealId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-600 hover:underline flex items-center gap-1"
              >
                Open in DocuSeal
                <ArrowSquareOut className="h-4 w-4" />
              </a>
            </div>
          )}

          {isReady && (
            <docuseal-builder
              data-token={tokenData.token}
              data-template-id={tokenData.templateId}
              data-with-send-button="false"
              data-with-sign-yourself-button="false"
              data-autosave="true"
              style={{ width: '100%', height: '100%' }}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t bg-muted/50 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Add signature fields, text fields, dates, and more. Click <strong>Save</strong> when done.
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={handleManualSave}
              isLoading={syncMutation.isPending}
              leftIcon={<FloppyDisk className="h-4 w-4" />}
            >
              FloppyDisk
            </Button>
            <Button
              onClick={handleSaveAndClose}
              isLoading={syncMutation.isPending}
              leftIcon={<CheckCircle className="h-4 w-4" />}
            >
              FloppyDisk & Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
