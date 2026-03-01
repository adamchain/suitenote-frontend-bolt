import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, TextArea } from '../ui/Form';
import { Badge } from '../ui/Badge';
import {
  usePreviewAudience,
  useCreateCampaign,
  useSendCampaign,
  type AudienceFilter,
} from '../../services/campaigns.api';
import { toast } from '../../stores/notificationStore';
import {
  Envelope,
  Users,
  PaperPlaneTilt,
  Warning,
  CheckCircle,
  CaretRight,
  CaretLeft,
} from '@phosphor-icons/react';

interface BulkEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  contactType?: string;
  status?: string;
}

type Step = 'preview' | 'compose' | 'confirm';

export function BulkEmailModal({
  isOpen,
  onClose,
  contactType,
  status,
}: BulkEmailModalProps) {
  const [step, setStep] = useState<Step>('preview');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [campaignName, setCampaignName] = useState('');

  const previewMutation = usePreviewAudience();
  const createCampaignMutation = useCreateCampaign();
  const sendCampaignMutation = useSendCampaign();

  // Build audience filters from props
  const audienceFilters: AudienceFilter[] = [];
  if (contactType) {
    audienceFilters.push({
      field: 'contactType',
      operator: 'equals',
      value: contactType,
    });
  }
  if (status) {
    audienceFilters.push({
      field: 'status',
      operator: 'equals',
      value: status,
    });
  }

  // Fetch preview when modal opens or filters change
  useEffect(() => {
    if (isOpen && audienceFilters.length > 0) {
      previewMutation.mutate({ filters: audienceFilters, limit: 10 });
    }
  }, [isOpen, contactType, status]);

  const preview = previewMutation.data;
  const recipientCount = preview?.count || 0;
  const sampleContacts = preview?.sample || [];

  const handleClose = () => {
    setStep('preview');
    setSubject('');
    setBody('');
    setCampaignName('');
    onClose();
  };

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) {
      toast.error('Please enter a subject and message');
      return;
    }

    try {
      // Create campaign
      const name = campaignName.trim() || `Email to ${contactType || 'contacts'}${status ? ` (${status})` : ''} - ${new Date().toLocaleDateString()}`;

      const campaign = await createCampaignMutation.mutateAsync({
        name,
        subject: subject.trim(),
        body: body.trim(),
        audienceFilters,
      });

      // Send immediately
      await sendCampaignMutation.mutateAsync(campaign._id);

      toast.success(`Email sent to ${recipientCount} contacts!`);
      handleClose();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to send email');
    }
  };

  const isLoading = createCampaignMutation.isPending || sendCampaignMutation.isPending;

  // Filter description for display
  const filterDescription = [
    contactType && `Type: ${contactType}`,
    status && `Status: ${status}`,
  ].filter(Boolean).join(' • ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Send Bulk Email"
      size="lg"
    >
      {/* Step Indicator */}
      <div className="flex items-center justify-center gap-2 mb-6">
        {(['preview', 'compose', 'confirm'] as Step[]).map((s, i) => (
          <div key={s} className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                step === s
                  ? 'bg-white text-black'
                  : i < ['preview', 'compose', 'confirm'].indexOf(step)
                  ? 'bg-green-500 text-white'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {i < ['preview', 'compose', 'confirm'].indexOf(step) ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                i + 1
              )}
            </div>
            {i < 2 && (
              <div className={`w-12 h-0.5 mx-1 ${
                i < ['preview', 'compose', 'confirm'].indexOf(step)
                  ? 'bg-green-500'
                  : 'bg-zinc-800'
              }`} />
            )}
          </div>
        ))}
      </div>

      {/* Step: Preview Recipients */}
      {step === 'preview' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 rounded-lg p-4 border border-zinc-800">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-zinc-400" />
                <span className="text-sm font-medium text-white">Recipients</span>
              </div>
              <Badge variant="primary" className="text-lg px-3 py-1">
                {previewMutation.isPending ? '...' : recipientCount}
              </Badge>
            </div>

            {filterDescription && (
              <p className="text-sm text-zinc-400 mb-3">
                Filters: <span className="text-zinc-300">{filterDescription}</span>
              </p>
            )}

            {!audienceFilters.length && (
              <div className="flex items-center gap-2 text-amber-400 bg-amber-900/20 rounded-lg p-3">
                <Warning className="h-5 w-5 flex-shrink-0" />
                <p className="text-sm">
                  No filters selected. Please select a contact type and/or status from the contacts page first.
                </p>
              </div>
            )}
          </div>

          {sampleContacts.length > 0 && (
            <div>
              <p className="text-sm text-zinc-400 mb-2">Preview (showing first {sampleContacts.length}):</p>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {sampleContacts.map((contact) => (
                  <div
                    key={contact._id}
                    className="flex items-center justify-between px-3 py-2 bg-zinc-900 rounded-lg"
                  >
                    <div>
                      <p className="text-sm text-white">
                        {contact.firstName} {contact.lastName}
                      </p>
                      <p className="text-xs text-zinc-500">{contact.email}</p>
                    </div>
                  </div>
                ))}
              </div>
              {recipientCount > sampleContacts.length && (
                <p className="text-xs text-zinc-500 mt-2 text-center">
                  And {recipientCount - sampleContacts.length} more contacts...
                </p>
              )}
            </div>
          )}

          {recipientCount === 0 && !previewMutation.isPending && audienceFilters.length > 0 && (
            <div className="text-center py-8 text-zinc-500">
              <Users className="h-12 w-12 mx-auto mb-3 text-zinc-600" />
              <p>No contacts match the current filters</p>
            </div>
          )}
        </div>
      )}

      {/* Step: Compose Email */}
      {step === 'compose' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 rounded-lg p-3 border border-zinc-800 flex items-center gap-2">
            <Envelope className="h-4 w-4 text-zinc-400" />
            <span className="text-sm text-zinc-300">
              Sending to <span className="text-white font-medium">{recipientCount}</span> contacts
            </span>
          </div>

          <Input
            label="Campaign Name (optional)"
            placeholder="e.g., Welcome Email - January 2024"
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
          />

          <Input
            label="Subject"
            placeholder="Enter email subject..."
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
          />

          <TextArea
            label="Message"
            placeholder="Enter your email message..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={8}
            required
            hint="You can use {{firstName}}, {{lastName}}, {{email}} as placeholders"
          />
        </div>
      )}

      {/* Step: Confirm */}
      {step === 'confirm' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 rounded-lg p-4 border border-zinc-800">
            <h3 className="text-white font-medium mb-3">Review Before Sending</h3>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-400">Recipients:</span>
                <span className="text-white font-medium">{recipientCount} contacts</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Filters:</span>
                <span className="text-zinc-300">{filterDescription || 'None'}</span>
              </div>
              <div className="border-t border-zinc-800 pt-3">
                <span className="text-zinc-400">Subject:</span>
                <p className="text-white mt-1">{subject}</p>
              </div>
              <div className="border-t border-zinc-800 pt-3">
                <span className="text-zinc-400">Message:</span>
                <p className="text-zinc-300 mt-1 whitespace-pre-wrap text-xs bg-zinc-950 rounded p-3 max-h-32 overflow-y-auto">
                  {body}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-amber-900/20 rounded-lg p-3 border border-amber-800/30 flex items-start gap-2">
            <Warning className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-amber-200">
              This will send an email to <strong>{recipientCount}</strong> contacts immediately.
              This action cannot be undone.
            </p>
          </div>
        </div>
      )}

      <ModalFooter>
        {step === 'preview' && (
          <>
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              onClick={() => setStep('compose')}
              disabled={recipientCount === 0 || previewMutation.isPending}
              rightIcon={<CaretRight className="h-4 w-4" />}
            >
              Next: Compose Email
            </Button>
          </>
        )}

        {step === 'compose' && (
          <>
            <Button
              variant="outline"
              onClick={() => setStep('preview')}
              leftIcon={<CaretLeft className="h-4 w-4" />}
            >
              Back
            </Button>
            <Button
              onClick={() => setStep('confirm')}
              disabled={!subject.trim() || !body.trim()}
              rightIcon={<CaretRight className="h-4 w-4" />}
            >
              Next: Review
            </Button>
          </>
        )}

        {step === 'confirm' && (
          <>
            <Button
              variant="outline"
              onClick={() => setStep('compose')}
              leftIcon={<CaretLeft className="h-4 w-4" />}
            >
              Back
            </Button>
            <Button
              onClick={handleSend}
              isLoading={isLoading}
              leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
            >
              Send to {recipientCount} Contacts
            </Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
