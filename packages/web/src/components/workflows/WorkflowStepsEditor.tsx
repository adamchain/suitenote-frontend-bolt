import { useState } from 'react';
import { Button } from '../ui/Button';
import { Input, Select, TextArea } from '../ui/Form';
import type { WorkflowStep, WorkflowStepType } from '@standard/shared';
import { CaretDown, CaretUp, DotsSixVertical, Plus, Trash } from '@phosphor-icons/react';

interface WorkflowStepsEditorProps {
  steps: WorkflowStep[];
  onChange: (steps: WorkflowStep[]) => void;
}

interface StepOption {
  value: WorkflowStepType;
  label: string;
  description: string;
  category: 'actions' | 'communication' | 'data' | 'flow' | 'advanced';
}

const stepTypeOptions: StepOption[] = [
  // Actions
  { value: 'create_task', label: 'Create Task', description: 'Assign a task to a user or role', category: 'actions' },
  { value: 'require_document', label: 'Require Document', description: 'Request a document upload', category: 'actions' },
  { value: 'schedule_event', label: 'Schedule Event', description: 'Create a calendar event', category: 'actions' },
  { value: 'create_calendar_event', label: 'Create Calendar Event', description: 'Add event with specific details', category: 'actions' },
  { value: 'assign_owner', label: 'Assign Owner', description: 'Assign a user as the owner', category: 'actions' },
  { value: 'invite_to_portal', label: 'Invite to Portal', description: 'Send portal invitation', category: 'actions' },

  // Communication
  { value: 'send_message', label: 'Send Email', description: 'Send email notification', category: 'communication' },
  { value: 'send_sms', label: 'Send SMS', description: 'Send text message', category: 'communication' },
  { value: 'send_document_for_signature', label: 'Send for Signature', description: 'Request eSignature via DocuSeal', category: 'communication' },
  { value: 'create_and_send_invoice', label: 'Create & Send Invoice', description: 'Generate and send invoice', category: 'communication' },
  { value: 'create_and_send_quote', label: 'Create & Send Quote', description: 'Generate and send quote', category: 'communication' },

  // Data Updates
  { value: 'update_contact_state', label: 'Update Contact State', description: 'Change contact lifecycle state', category: 'data' },
  { value: 'update_custom_field', label: 'Update Field', description: 'Change a custom field value', category: 'data' },
  { value: 'add_tag', label: 'Add Tag', description: 'Add tags to the record', category: 'data' },
  { value: 'remove_tag', label: 'Remove Tag', description: 'Remove tags from the record', category: 'data' },
  { value: 'create_note', label: 'Create Note', description: 'Add a note to the record', category: 'data' },
  { value: 'update_deal_stage', label: 'Update Deal Stage', description: 'Move deal to another stage', category: 'data' },
  { value: 'create_deal', label: 'Create Deal', description: 'Create a new deal', category: 'data' },

  // Flow Control
  { value: 'wait', label: 'Wait', description: 'Pause for a duration', category: 'flow' },
  { value: 'delay_until', label: 'Delay Until', description: 'Wait until condition or date', category: 'flow' },
  { value: 'conditional', label: 'If/Then Condition', description: 'Branch based on conditions', category: 'flow' },
  { value: 'split_test', label: 'A/B Split Test', description: 'Randomly split into paths', category: 'flow' },
  { value: 'go_to_step', label: 'Go To Step', description: 'Jump to another step', category: 'flow' },

  // Advanced
  { value: 'webhook', label: 'Call Webhook', description: 'Send data to external API', category: 'advanced' },
];

const stepCategories = [
  { id: 'actions', label: 'Actions' },
  { id: 'communication', label: 'Communication' },
  { id: 'data', label: 'Data Updates' },
  { id: 'flow', label: 'Flow Control' },
  { id: 'advanced', label: 'Advanced' },
];

const generateId = () => `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export function WorkflowStepsEditor({ steps, onChange }: WorkflowStepsEditorProps) {
  const [expandedStep, setExpandedStep] = useState<string | null>(null);

  const addStep = () => {
    const newStep: WorkflowStep = {
      id: generateId(),
      name: 'New Step',
      type: 'create_task',
      config: { title: '', dueDaysFromNow: 1 },
      order: steps.length,
    };
    onChange([...steps, newStep]);
    setExpandedStep(newStep.id);
  };

  const removeStep = (stepId: string) => {
    const newSteps = steps
      .filter((s) => s.id !== stepId)
      .map((s, idx) => ({ ...s, order: idx }));
    onChange(newSteps);
    if (expandedStep === stepId) {
      setExpandedStep(null);
    }
  };

  const updateStep = (stepId: string, updates: Partial<WorkflowStep>) => {
    onChange(
      steps.map((s) =>
        s.id === stepId ? { ...s, ...updates } : s
      )
    );
  };

  const updateStepConfig = (stepId: string, configUpdates: Record<string, unknown>) => {
    onChange(
      steps.map((s) =>
        s.id === stepId ? { ...s, config: { ...s.config, ...configUpdates } } : s
      )
    );
  };

  const moveStep = (stepId: string, direction: 'up' | 'down') => {
    const idx = steps.findIndex((s) => s.id === stepId);
    if (
      (direction === 'up' && idx === 0) ||
      (direction === 'down' && idx === steps.length - 1)
    ) {
      return;
    }

    const newSteps = [...steps];
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    [newSteps[idx], newSteps[swapIdx]] = [newSteps[swapIdx], newSteps[idx]];

    onChange(newSteps.map((s, i) => ({ ...s, order: i })));
  };

  const renderStepConfig = (step: WorkflowStep) => {
    const config = step.config as Record<string, unknown>;

    switch (step.type) {
      case 'create_task':
        return (
          <div className="space-y-3">
            <Input
              label="Task Title"
              value={(config.title as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { title: e.target.value })}
              placeholder="e.g., Review application (supports {{variables}})"
              required
            />
            <TextArea
              label="Description"
              value={(config.description as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { description: e.target.value })}
              placeholder="Task details..."
              rows={2}
            />
            <Input
              label="Due (days from start)"
              type="number"
              value={(config.dueDaysFromNow as number) || 1}
              onChange={(e) => updateStepConfig(step.id, { dueDaysFromNow: parseInt(e.target.value) || 1 })}
              min={0}
            />
          </div>
        );

      case 'require_document':
        return (
          <div className="space-y-3">
            <Select
              label="Document Type"
              value={(config.documentType as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { documentType: e.target.value })}
              options={[
                { value: '', label: 'Select type...' },
                { value: 'id_verification', label: 'ID Verification' },
                { value: 'proof_of_income', label: 'Proof of Income' },
                { value: 'signed_contract', label: 'Signed Contract' },
                { value: 'insurance', label: 'Insurance Document' },
                { value: 'tax_document', label: 'Tax Document' },
                { value: 'bank_statement', label: 'Bank Statement' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <TextArea
              label="Instructions"
              value={(config.description as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { description: e.target.value })}
              placeholder="Instructions for the document request..."
              rows={2}
            />
          </div>
        );

      case 'update_contact_state':
        return (
          <div className="space-y-3">
            <Select
              label="New State"
              value={(config.newState as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { newState: e.target.value })}
              options={[
                { value: '', label: 'Select state...' },
                { value: 'lead', label: 'Lead' },
                { value: 'prospect', label: 'Prospect' },
                { value: 'qualified', label: 'Qualified' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
                { value: 'churned', label: 'Churned' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
        );

      case 'schedule_event':
        return (
          <div className="space-y-3">
            <Select
              label="Event Type"
              value={(config.eventType as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { eventType: e.target.value })}
              options={[
                { value: '', label: 'Select type...' },
                { value: 'meeting', label: 'Meeting' },
                { value: 'call', label: 'Phone Call' },
                { value: 'video_call', label: 'Video Call' },
                { value: 'appointment', label: 'Appointment' },
                { value: 'follow_up', label: 'Follow Up' },
                { value: 'demo', label: 'Demo' },
                { value: 'onboarding', label: 'Onboarding Session' },
              ]}
            />
            <Input
              label="Duration (minutes)"
              type="number"
              value={(config.defaultDuration as number) || 30}
              onChange={(e) => updateStepConfig(step.id, { defaultDuration: parseInt(e.target.value) || 30 })}
              min={5}
              step={5}
            />
            <TextArea
              label="Description"
              value={(config.description as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { description: e.target.value })}
              placeholder="Event details..."
              rows={2}
            />
          </div>
        );

      case 'send_message':
        return (
          <div className="space-y-3">
            <Select
              label="Recipient"
              value={(config.recipient as string) || 'contact'}
              onChange={(e) => updateStepConfig(step.id, { recipient: e.target.value })}
              options={[
                { value: 'contact', label: 'Contact' },
                { value: 'owner', label: 'Record Owner' },
                { value: 'custom', label: 'Custom Email' },
              ]}
            />
            {(config.recipient as string) === 'custom' && (
              <Input
                label="Email Address"
                type="email"
                value={(config.customRecipientEmail as string) || ''}
                onChange={(e) => updateStepConfig(step.id, { customRecipientEmail: e.target.value })}
                placeholder="email@example.com"
              />
            )}
            <Input
              label="Subject"
              value={(config.subject as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { subject: e.target.value })}
              placeholder="Email subject (supports {{contact.firstName}})"
            />
            <TextArea
              label="Body"
              value={(config.body as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { body: e.target.value })}
              placeholder="Email content (supports {{variables}})..."
              rows={4}
            />
          </div>
        );

      case 'send_sms':
        return (
          <div className="space-y-3">
            <Select
              label="Recipient"
              value={(config.to as string) || 'contact'}
              onChange={(e) => updateStepConfig(step.id, { to: e.target.value })}
              options={[
                { value: 'contact', label: 'Contact Phone' },
                { value: 'custom', label: 'Custom Number' },
              ]}
            />
            {(config.to as string) === 'custom' && (
              <Input
                label="Phone Number"
                value={(config.customPhoneNumber as string) || ''}
                onChange={(e) => updateStepConfig(step.id, { customPhoneNumber: e.target.value })}
                placeholder="+1234567890"
              />
            )}
            <TextArea
              label="Message"
              value={(config.message as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { message: e.target.value })}
              placeholder="SMS content (supports {{variables}})..."
              rows={3}
            />
          </div>
        );

      case 'send_document_for_signature':
        return (
          <div className="space-y-3">
            <Input
              label="DocuSeal Template ID"
              value={(config.docusealTemplateId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { docusealTemplateId: e.target.value })}
              placeholder="Your DocuSeal template ID"
              required
            />
            <Select
              label="Recipient"
              value={(config.recipient as string) || 'contact'}
              onChange={(e) => updateStepConfig(step.id, { recipient: e.target.value })}
              options={[
                { value: 'contact', label: 'Contact' },
                { value: 'custom', label: 'Custom Email' },
              ]}
            />
            {(config.recipient as string) === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Email"
                  value={(config.customRecipientEmail as string) || ''}
                  onChange={(e) => updateStepConfig(step.id, { customRecipientEmail: e.target.value })}
                />
                <Input
                  label="Name"
                  value={(config.customRecipientName as string) || ''}
                  onChange={(e) => updateStepConfig(step.id, { customRecipientName: e.target.value })}
                />
              </div>
            )}
            <Input
              label="Subject"
              value={(config.subject as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { subject: e.target.value })}
              placeholder="Signature request subject"
            />
            <TextArea
              label="Message"
              value={(config.message as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { message: e.target.value })}
              placeholder="Message to signer..."
              rows={2}
            />
            <Input
              label="Expire Days"
              type="number"
              value={(config.expireDays as number) || 30}
              onChange={(e) => updateStepConfig(step.id, { expireDays: parseInt(e.target.value) || 30 })}
              min={1}
            />
          </div>
        );

      case 'create_and_send_invoice':
        return (
          <div className="space-y-3">
            <div className="p-3 border border-border rounded-lg bg-muted">
              <p className="text-sm font-medium text-foreground mb-2">Line Items</p>
              <div className="space-y-2">
                <Input
                  label="Description"
                  value={(config.lineItemDescription as string) || ''}
                  onChange={(e) => updateStepConfig(step.id, { lineItemDescription: e.target.value })}
                  placeholder="Service description"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Quantity"
                    type="number"
                    value={(config.lineItemQuantity as number) || 1}
                    onChange={(e) => updateStepConfig(step.id, { lineItemQuantity: parseInt(e.target.value) || 1 })}
                    min={1}
                  />
                  <Input
                    label="Unit Price"
                    type="number"
                    value={(config.lineItemPrice as number) || 0}
                    onChange={(e) => updateStepConfig(step.id, { lineItemPrice: parseFloat(e.target.value) || 0 })}
                    min={0}
                    step={0.01}
                  />
                </div>
              </div>
            </div>
            <Input
              label="Due Days"
              type="number"
              value={(config.dueDays as number) || 30}
              onChange={(e) => updateStepConfig(step.id, { dueDays: parseInt(e.target.value) || 30 })}
              min={1}
            />
            <TextArea
              label="Notes"
              value={(config.notes as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { notes: e.target.value })}
              placeholder="Invoice notes..."
              rows={2}
            />
          </div>
        );

      case 'create_and_send_quote':
        return (
          <div className="space-y-3">
            <div className="p-3 border border-border rounded-lg bg-muted">
              <p className="text-sm font-medium text-foreground mb-2">Line Items</p>
              <div className="space-y-2">
                <Input
                  label="Description"
                  value={(config.lineItemDescription as string) || ''}
                  onChange={(e) => updateStepConfig(step.id, { lineItemDescription: e.target.value })}
                  placeholder="Service description"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Quantity"
                    type="number"
                    value={(config.lineItemQuantity as number) || 1}
                    onChange={(e) => updateStepConfig(step.id, { lineItemQuantity: parseInt(e.target.value) || 1 })}
                    min={1}
                  />
                  <Input
                    label="Unit Price"
                    type="number"
                    value={(config.lineItemPrice as number) || 0}
                    onChange={(e) => updateStepConfig(step.id, { lineItemPrice: parseFloat(e.target.value) || 0 })}
                    min={0}
                    step={0.01}
                  />
                </div>
              </div>
            </div>
            <Input
              label="Valid Days"
              type="number"
              value={(config.validDays as number) || 30}
              onChange={(e) => updateStepConfig(step.id, { validDays: parseInt(e.target.value) || 30 })}
              min={1}
            />
            <TextArea
              label="Notes"
              value={(config.notes as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { notes: e.target.value })}
              placeholder="Quote notes..."
              rows={2}
            />
          </div>
        );

      case 'assign_owner':
        return (
          <div className="space-y-3">
            <Input
              label="Role ID (optional)"
              value={(config.roleId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { roleId: e.target.value })}
              placeholder="Assign to role..."
            />
            <Input
              label="User ID (optional)"
              value={(config.userId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { userId: e.target.value })}
              placeholder="Or assign to specific user..."
            />
          </div>
        );

      case 'invite_to_portal':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`sendWelcome-${step.id}`}
                checked={(config.sendWelcomeEmail as boolean) ?? true}
                onChange={(e) => updateStepConfig(step.id, { sendWelcomeEmail: e.target.checked })}
                className="rounded border-border bg-background text-blue-500"
              />
              <label htmlFor={`sendWelcome-${step.id}`} className="text-sm text-foreground">
                Send welcome email
              </label>
            </div>
            <Input
              label="Portal Role ID (optional)"
              value={(config.portalRoleId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { portalRoleId: e.target.value })}
              placeholder="Default portal role"
            />
          </div>
        );

      case 'update_custom_field':
        return (
          <div className="space-y-3">
            <Input
              label="Field Key"
              value={(config.fieldKey as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { fieldKey: e.target.value })}
              placeholder="e.g., customFields.status"
              required
            />
            <Input
              label="Value"
              value={(config.value as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { value: e.target.value })}
              placeholder="New value (supports {{variables}})"
            />
            <Select
              label="Entity Type"
              value={(config.entityType as string) || 'contact'}
              onChange={(e) => updateStepConfig(step.id, { entityType: e.target.value })}
              options={[
                { value: 'contact', label: 'Contact' },
                { value: 'deal', label: 'Deal' },
                { value: 'asset', label: 'Asset' },
              ]}
            />
          </div>
        );

      case 'add_tag':
      case 'remove_tag':
        return (
          <div className="space-y-3">
            <Input
              label="Tags (comma-separated)"
              value={Array.isArray(config.tags) ? (config.tags as string[]).join(', ') : ''}
              onChange={(e) => updateStepConfig(step.id, { tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })}
              placeholder="tag1, tag2, tag3"
            />
          </div>
        );

      case 'create_note':
        return (
          <div className="space-y-3">
            <TextArea
              label="Note Content"
              value={(config.content as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { content: e.target.value })}
              placeholder="Note content (supports {{variables}})..."
              rows={3}
              required
            />
            <Select
              label="Visibility"
              value={(config.visibility as string) || 'internal'}
              onChange={(e) => updateStepConfig(step.id, { visibility: e.target.value })}
              options={[
                { value: 'internal', label: 'Internal (staff only)' },
                { value: 'portal', label: 'Portal (visible to contact)' },
              ]}
            />
          </div>
        );

      case 'update_deal_stage':
        return (
          <div className="space-y-3">
            <Input
              label="Stage ID"
              value={(config.stageId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { stageId: e.target.value })}
              placeholder="Target stage ID"
              required
            />
          </div>
        );

      case 'create_deal':
        return (
          <div className="space-y-3">
            <Input
              label="Deal Title"
              value={(config.title as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { title: e.target.value })}
              placeholder="e.g., {{contact.company}} - New Deal"
              required
            />
            <Input
              label="Value"
              type="number"
              value={(config.value as number) || 0}
              onChange={(e) => updateStepConfig(step.id, { value: parseFloat(e.target.value) || 0 })}
              min={0}
              step={0.01}
            />
            <Input
              label="Pipeline ID (optional)"
              value={(config.pipelineId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { pipelineId: e.target.value })}
            />
            <Input
              label="Initial Stage ID (optional)"
              value={(config.stageId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { stageId: e.target.value })}
            />
          </div>
        );

      case 'create_calendar_event':
        return (
          <div className="space-y-3">
            <Input
              label="Event Title"
              value={(config.title as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { title: e.target.value })}
              placeholder="e.g., Follow-up with {{contact.firstName}}"
              required
            />
            <TextArea
              label="Description"
              value={(config.description as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { description: e.target.value })}
              placeholder="Event description..."
              rows={2}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Duration (minutes)"
                type="number"
                value={(config.duration as number) || 30}
                onChange={(e) => updateStepConfig(step.id, { duration: parseInt(e.target.value) || 30 })}
                min={5}
              />
              <Input
                label="Days from now"
                type="number"
                value={(config.daysFromNow as number) || 1}
                onChange={(e) => updateStepConfig(step.id, { daysFromNow: parseInt(e.target.value) || 1 })}
                min={0}
              />
            </div>
            <Input
              label="Time of Day"
              type="time"
              value={(config.timeOfDay as string) || '09:00'}
              onChange={(e) => updateStepConfig(step.id, { timeOfDay: e.target.value })}
            />
          </div>
        );

      case 'wait':
        return (
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Days"
              type="number"
              value={(config.days as number) || 0}
              onChange={(e) => updateStepConfig(step.id, { days: parseInt(e.target.value) || 0 })}
              min={0}
            />
            <Input
              label="Hours"
              type="number"
              value={(config.hours as number) || 0}
              onChange={(e) => updateStepConfig(step.id, { hours: parseInt(e.target.value) || 0 })}
              min={0}
              max={23}
            />
          </div>
        );

      case 'delay_until':
        return (
          <div className="space-y-3">
            <Select
              label="Delay Type"
              value={(config.type as string) || 'date'}
              onChange={(e) => updateStepConfig(step.id, { type: e.target.value })}
              options={[
                { value: 'date', label: 'Specific Date' },
                { value: 'field_value', label: 'Field Date Value' },
                { value: 'time_of_day', label: 'Time of Day' },
                { value: 'day_of_week', label: 'Day of Week' },
              ]}
            />
            {(config.type as string) === 'date' && (
              <Input
                label="Date"
                type="date"
                value={(config.date as string) || ''}
                onChange={(e) => updateStepConfig(step.id, { date: e.target.value })}
              />
            )}
            {(config.type as string) === 'field_value' && (
              <Input
                label="Field Path"
                value={(config.fieldPath as string) || ''}
                onChange={(e) => updateStepConfig(step.id, { fieldPath: e.target.value })}
                placeholder="e.g., contact.customFields.contractEndDate"
              />
            )}
            {(config.type as string) === 'time_of_day' && (
              <Input
                label="Time"
                type="time"
                value={(config.timeOfDay as string) || '09:00'}
                onChange={(e) => updateStepConfig(step.id, { timeOfDay: e.target.value })}
              />
            )}
            {(config.type as string) === 'day_of_week' && (
              <Select
                label="Day"
                value={String((config.dayOfWeek as number) || 1)}
                onChange={(e) => updateStepConfig(step.id, { dayOfWeek: parseInt(e.target.value) })}
                options={[
                  { value: '0', label: 'Sunday' },
                  { value: '1', label: 'Monday' },
                  { value: '2', label: 'Tuesday' },
                  { value: '3', label: 'Wednesday' },
                  { value: '4', label: 'Thursday' },
                  { value: '5', label: 'Friday' },
                  { value: '6', label: 'Saturday' },
                ]}
              />
            )}
            <Input
              label="Max Wait Days"
              type="number"
              value={(config.maxWaitDays as number) || 30}
              onChange={(e) => updateStepConfig(step.id, { maxWaitDays: parseInt(e.target.value) || 30 })}
              min={1}
            />
          </div>
        );

      case 'conditional':
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Define conditions to branch the workflow based on field values.
            </p>
            <Input
              label="Field Path"
              value={(config.field as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { field: e.target.value })}
              placeholder="e.g., contact.state or previousStep.result"
            />
            <Select
              label="Operator"
              value={(config.operator as string) || 'equals'}
              onChange={(e) => updateStepConfig(step.id, { operator: e.target.value })}
              options={[
                { value: 'equals', label: 'Equals' },
                { value: 'not_equals', label: 'Not Equals' },
                { value: 'contains', label: 'Contains' },
                { value: 'greater_than', label: 'Greater Than' },
                { value: 'less_than', label: 'Less Than' },
              ]}
            />
            <Input
              label="Value"
              value={(config.value as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { value: e.target.value })}
              placeholder="Value to compare"
            />
            <Input
              label="If True, Go To Step ID"
              value={(config.nextStepId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { nextStepId: e.target.value })}
              placeholder="Step ID to jump to"
            />
            <Input
              label="Otherwise, Go To Step ID"
              value={(config.defaultNextStepId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { defaultNextStepId: e.target.value })}
              placeholder="Step ID if condition is false"
            />
          </div>
        );

      case 'split_test':
        return (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Randomly split workflow execution between variants for A/B testing.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Input
                  label="Variant A Name"
                  value={(config.variantAName as string) || 'Variant A'}
                  onChange={(e) => updateStepConfig(step.id, { variantAName: e.target.value })}
                />
                <Input
                  label="Weight %"
                  type="number"
                  value={(config.variantAWeight as number) || 50}
                  onChange={(e) => updateStepConfig(step.id, { variantAWeight: parseInt(e.target.value) || 50 })}
                  min={0}
                  max={100}
                />
                <Input
                  label="Go To Step ID"
                  value={(config.variantAStepId as string) || ''}
                  onChange={(e) => updateStepConfig(step.id, { variantAStepId: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Input
                  label="Variant B Name"
                  value={(config.variantBName as string) || 'Variant B'}
                  onChange={(e) => updateStepConfig(step.id, { variantBName: e.target.value })}
                />
                <Input
                  label="Weight %"
                  type="number"
                  value={(config.variantBWeight as number) || 50}
                  onChange={(e) => updateStepConfig(step.id, { variantBWeight: parseInt(e.target.value) || 50 })}
                  min={0}
                  max={100}
                />
                <Input
                  label="Go To Step ID"
                  value={(config.variantBStepId as string) || ''}
                  onChange={(e) => updateStepConfig(step.id, { variantBStepId: e.target.value })}
                />
              </div>
            </div>
          </div>
        );

      case 'go_to_step':
        return (
          <div className="space-y-3">
            <Input
              label="Target Step ID"
              value={(config.targetStepId as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { targetStepId: e.target.value })}
              placeholder="Step ID to jump to"
              required
            />
            <Input
              label="Max Loops"
              type="number"
              value={(config.maxLoops as number) || 3}
              onChange={(e) => updateStepConfig(step.id, { maxLoops: parseInt(e.target.value) || 3 })}
              min={1}
              max={10}
            />
            <p className="text-xs text-muted-foreground">
              Prevents infinite loops by limiting iterations.
            </p>
          </div>
        );

      case 'webhook':
        return (
          <div className="space-y-3">
            <Input
              label="URL"
              value={(config.url as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { url: e.target.value })}
              placeholder="https://api.example.com/webhook"
              required
            />
            <Select
              label="Method"
              value={(config.method as string) || 'POST'}
              onChange={(e) => updateStepConfig(step.id, { method: e.target.value })}
              options={[
                { value: 'GET', label: 'GET' },
                { value: 'POST', label: 'POST' },
                { value: 'PUT', label: 'PUT' },
                { value: 'PATCH', label: 'PATCH' },
                { value: 'DELETE', label: 'DELETE' },
              ]}
            />
            <TextArea
              label="Headers (JSON)"
              value={(config.headersJson as string) || '{}'}
              onChange={(e) => updateStepConfig(step.id, { headersJson: e.target.value })}
              placeholder='{"Authorization": "Bearer xxx"}'
              rows={2}
            />
            <TextArea
              label="Body (JSON)"
              value={(config.body as string) || ''}
              onChange={(e) => updateStepConfig(step.id, { body: e.target.value })}
              placeholder='{"contact": "{{contact.id}}"}'
              rows={3}
            />
            <Input
              label="Timeout (ms)"
              type="number"
              value={(config.timeout as number) || 30000}
              onChange={(e) => updateStepConfig(step.id, { timeout: parseInt(e.target.value) || 30000 })}
              min={1000}
              max={60000}
            />
          </div>
        );

      default:
        return (
          <p className="text-sm text-muted-foreground italic">
            Configuration for this step type is not yet available.
          </p>
        );
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-foreground">
          Workflow Steps
        </label>
        <span className="text-sm text-muted-foreground">{steps.length} step(s)</span>
      </div>

      {steps.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-border rounded-lg bg-background">
          <p className="text-sm text-muted-foreground mb-3">No steps configured</p>
          <Button type="button" variant="outline" size="sm" onClick={addStep}>
            <Plus className="h-4 w-4 mr-1" />
            Add First Step
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {steps.map((step, idx) => {
            const isExpanded = expandedStep === step.id;
            const stepTypeInfo = stepTypeOptions.find((t) => t.value === step.type);

            return (
              <div
                key={step.id}
                className="border border-border rounded-lg bg-card"
              >
                {/* Step Header */}
                <div
                  className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-accent rounded-t-lg"
                  onClick={() => setExpandedStep(isExpanded ? null : step.id)}
                >
                  <DotsSixVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm font-semibold text-muted-foreground w-6">
                    {idx + 1}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {step.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {stepTypeInfo?.label || step.type}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveStep(step.id, 'up');
                      }}
                      disabled={idx === 0}
                      className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <CaretUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveStep(step.id, 'down');
                      }}
                      disabled={idx === steps.length - 1}
                      className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <CaretDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeStep(step.id);
                      }}
                      className="p-1 text-muted-foreground hover:text-red-400"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Step Details (Expanded) */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-border space-y-3">
                    <Input
                      label="Step Name"
                      value={step.name}
                      onChange={(e) => updateStep(step.id, { name: e.target.value })}
                      placeholder="Name this step..."
                    />
                    <div>
                      <label className="block text-sm font-semibold text-muted-foreground mb-1">
                        Step Type
                      </label>
                      <select
                        value={step.type}
                        onChange={(e) =>
                          updateStep(step.id, {
                            type: e.target.value as WorkflowStepType,
                            config: getDefaultConfig(e.target.value as WorkflowStepType),
                          })
                        }
                        className="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      >
                        {stepCategories.map((category) => {
                          const categorySteps = stepTypeOptions.filter((t) => t.category === category.id);
                          if (categorySteps.length === 0) return null;
                          return (
                            <optgroup key={category.id} label={category.label} className="bg-background text-muted-foreground">
                              {categorySteps.map((t) => (
                                <option key={t.value} value={t.value} className="bg-background text-foreground">
                                  {t.label}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                      <p className="text-xs text-muted-foreground mt-1">
                        {stepTypeOptions.find((t) => t.value === step.type)?.description}
                      </p>
                    </div>
                    <div className="bg-muted rounded-lg p-3">
                      {renderStepConfig(step)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {steps.length > 0 && (
        <Button type="button" variant="outline" size="sm" onClick={addStep}>
          <Plus className="h-4 w-4 mr-1" />
          Add Step
        </Button>
      )}
    </div>
  );
}

function getDefaultConfig(type: WorkflowStepType): Record<string, unknown> {
  switch (type) {
    case 'create_task':
      return { title: '', description: '', dueDaysFromNow: 1 };
    case 'require_document':
      return { documentType: '', description: '' };
    case 'update_contact_state':
      return { newState: '' };
    case 'schedule_event':
      return { eventType: '', defaultDuration: 30, description: '' };
    case 'send_message':
      return { recipient: 'contact', subject: '', body: '' };
    case 'send_sms':
      return { to: 'contact', message: '' };
    case 'send_document_for_signature':
      return { docusealTemplateId: '', recipient: 'contact', subject: '', message: '', expireDays: 30 };
    case 'create_and_send_invoice':
      return { lineItemDescription: '', lineItemQuantity: 1, lineItemPrice: 0, dueDays: 30, notes: '' };
    case 'create_and_send_quote':
      return { lineItemDescription: '', lineItemQuantity: 1, lineItemPrice: 0, validDays: 30, notes: '' };
    case 'assign_owner':
      return { roleId: '', userId: '' };
    case 'invite_to_portal':
      return { sendWelcomeEmail: true, portalRoleId: '' };
    case 'update_custom_field':
      return { fieldKey: '', value: '', entityType: 'contact' };
    case 'add_tag':
    case 'remove_tag':
      return { tags: [] };
    case 'create_note':
      return { content: '', visibility: 'internal' };
    case 'update_deal_stage':
      return { stageId: '' };
    case 'create_deal':
      return { title: '', value: 0, pipelineId: '', stageId: '' };
    case 'create_calendar_event':
      return { title: '', description: '', duration: 30, daysFromNow: 1, timeOfDay: '09:00' };
    case 'wait':
      return { days: 0, hours: 0 };
    case 'delay_until':
      return { type: 'date', date: '', maxWaitDays: 30 };
    case 'conditional':
      return { field: '', operator: 'equals', value: '', nextStepId: '', defaultNextStepId: '' };
    case 'split_test':
      return { variantAName: 'Variant A', variantAWeight: 50, variantAStepId: '', variantBName: 'Variant B', variantBWeight: 50, variantBStepId: '' };
    case 'go_to_step':
      return { targetStepId: '', maxLoops: 3 };
    case 'webhook':
      return { url: '', method: 'POST', headersJson: '{}', body: '', timeout: 30000 };
    default:
      return {};
  }
}
