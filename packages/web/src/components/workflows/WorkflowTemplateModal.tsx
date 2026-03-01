import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input, Select, TextArea } from '../ui/Form';
import { Button } from '../ui/Button';
import { WorkflowStepsEditor } from './WorkflowStepsEditor';
import {
  useCreateWorkflowTemplate,
  useUpdateWorkflowTemplate,
} from '../../services/workflows.api';
import { post } from '../../services/api';
import { toast } from '../../stores/notificationStore';
import type { WorkflowTemplate, WorkflowStep, WorkflowTriggerType } from '@standard/shared';
import { Sparkle, CaretDown, CaretUp } from '@phosphor-icons/react';

interface WorkflowTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTemplate?: WorkflowTemplate | null;
}

interface TriggerOption {
  value: WorkflowTriggerType;
  label: string;
  description: string;
  category: 'general' | 'contacts' | 'deals' | 'tasks' | 'documents' | 'invoices' | 'calendar' | 'projects' | 'emails' | 'advanced';
}

const triggerTypeOptions: TriggerOption[] = [
  // General
  { value: 'manual', label: 'Manual Start', description: 'Started manually by a user', category: 'general' },
  { value: 'scheduled', label: 'Scheduled', description: 'Runs on a recurring schedule', category: 'general' },
  { value: 'webhook', label: 'Webhook Received', description: 'Triggered by external system via webhook', category: 'advanced' },

  // Contacts
  { value: 'contact_created', label: 'Contact Created', description: 'When a new contact is added', category: 'contacts' },
  { value: 'contact_updated', label: 'Contact Updated', description: 'When contact info is modified', category: 'contacts' },
  { value: 'contact_state_change', label: 'Contact State Change', description: 'When contact lifecycle state changes', category: 'contacts' },
  { value: 'custom_field_change', label: 'Custom Field Changed', description: 'When a specific field value changes', category: 'contacts' },

  // Deals & Leads
  { value: 'lead_created', label: 'Lead Created', description: 'When a new lead is added', category: 'deals' },
  { value: 'deal_stage_change', label: 'Deal Stage Change', description: 'When a deal moves to a new stage', category: 'deals' },
  { value: 'deal_won', label: 'Deal Won', description: 'When a deal is marked as won', category: 'deals' },
  { value: 'deal_lost', label: 'Deal Lost', description: 'When a deal is marked as lost', category: 'deals' },

  // Tasks
  { value: 'task_created', label: 'Task Created', description: 'When a new task is created', category: 'tasks' },
  { value: 'task_completed', label: 'Task Completed', description: 'When a task is marked complete', category: 'tasks' },
  { value: 'task_overdue', label: 'Task Overdue', description: 'When a task passes its due date', category: 'tasks' },

  // Documents & Forms
  { value: 'form_submitted', label: 'Form Submitted', description: 'When any form is submitted', category: 'documents' },
  { value: 'intake_completed', label: 'Intake Completed', description: 'When intake form is submitted', category: 'documents' },
  { value: 'document_uploaded', label: 'Document Uploaded', description: 'When a file is uploaded', category: 'documents' },
  { value: 'document_signed', label: 'Document Signed', description: 'When eSignature is completed', category: 'documents' },

  // Invoices
  { value: 'invoice_created', label: 'Invoice Created', description: 'When a new invoice is created', category: 'invoices' },
  { value: 'invoice_paid', label: 'Invoice Paid', description: 'When payment is received', category: 'invoices' },
  { value: 'invoice_overdue', label: 'Invoice Overdue', description: 'When invoice passes due date', category: 'invoices' },

  // Calendar & Meetings
  { value: 'event_created', label: 'Event Created', description: 'When calendar event is scheduled', category: 'calendar' },
  { value: 'event_completed', label: 'Event Completed', description: 'When event time passes', category: 'calendar' },
  { value: 'meeting_created', label: 'Meeting Scheduled', description: 'When a new meeting is created', category: 'calendar' },
  { value: 'meeting_completed', label: 'Meeting Completed', description: 'When a meeting is finished', category: 'calendar' },

  // Projects & Tickets
  { value: 'project_created', label: 'Project Created', description: 'When a new project is created', category: 'projects' },
  { value: 'project_completed', label: 'Project Completed', description: 'When a project is marked complete', category: 'projects' },
  { value: 'ticket_created', label: 'Ticket Created', description: 'When a new ticket is created', category: 'projects' },
  { value: 'ticket_resolved', label: 'Ticket Resolved', description: 'When a ticket is resolved', category: 'projects' },

  // Emails
  { value: 'email_received', label: 'Email Received', description: 'When an email is received', category: 'emails' },
  { value: 'email_sent', label: 'Email Sent', description: 'When an email is sent from the system', category: 'emails' },
];

const triggerCategories = [
  { id: 'general', label: 'General' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'deals', label: 'Leads & Deals' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'documents', label: 'Documents & Forms' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'calendar', label: 'Calendar & Meetings' },
  { id: 'projects', label: 'Projects & Tickets' },
  { id: 'emails', label: 'Emails' },
  { id: 'advanced', label: 'Advanced' },
];

const subjectTypeOptions = [
  { value: 'contact', label: 'Contact' },
  { value: 'lead', label: 'Lead' },
  { value: 'deal', label: 'Deal' },
  { value: 'asset', label: 'Asset' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'task', label: 'Task' },
  { value: 'project', label: 'Project' },
  { value: 'ticket', label: 'Ticket' },
  { value: 'document', label: 'Document' },
  { value: 'event', label: 'Calendar Event' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'form_submission', label: 'Form Submission' },
  { value: 'email', label: 'Email' },
];

export function WorkflowTemplateModal({
  isOpen,
  onClose,
  existingTemplate,
}: WorkflowTemplateModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerType, setTriggerType] = useState<WorkflowTriggerType>('manual');
  const [triggerConfig, setTriggerConfig] = useState<Record<string, unknown>>({});
  const [allowedSubjectTypes, setAllowedSubjectTypes] = useState<string[]>(['contact']);
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // AI Configuration
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [showAiSection, setShowAiSection] = useState(true);
  const [aiClarifyingQuestion, setAiClarifyingQuestion] = useState<string | null>(null);
  const [aiClarifyingResponse, setAiClarifyingResponse] = useState('');

  const createMutation = useCreateWorkflowTemplate();
  const updateMutation = useUpdateWorkflowTemplate();
  const isEditing = !!existingTemplate;

  useEffect(() => {
    if (existingTemplate) {
      setName(existingTemplate.name);
      setDescription(existingTemplate.description || '');
      setTriggerType(existingTemplate.trigger?.type || 'manual');
      setTriggerConfig(existingTemplate.trigger?.config || {});
      setAllowedSubjectTypes(existingTemplate.allowedSubjectTypes || ['contact']);
      setSteps(existingTemplate.steps || []);
    } else {
      setName('');
      setDescription('');
      setTriggerType('manual');
      setTriggerConfig({});
      setAllowedSubjectTypes(['contact']);
      setSteps([]);
    }
    setErrors({});
  }, [existingTemplate, isOpen]);

  // Auto-set appropriate subject types based on trigger type
  useEffect(() => {
    // Don't auto-change if editing an existing template
    if (existingTemplate) return;

    // Map trigger types to their required subject types
    const triggerSubjectTypeMap: Record<string, string[]> = {
      lead_created: ['lead'],
      deal_stage_change: ['lead', 'deal'],
      deal_won: ['lead', 'deal'],
      deal_lost: ['lead', 'deal'],
      contact_created: ['contact'],
      contact_updated: ['contact'],
      contact_state_change: ['contact'],
      task_created: ['task'],
      task_completed: ['task'],
      task_overdue: ['task'],
      invoice_created: ['invoice'],
      invoice_paid: ['invoice'],
      invoice_overdue: ['invoice'],
      document_uploaded: ['document'],
      document_signed: ['document'],
      event_created: ['event'],
      event_completed: ['event'],
      meeting_created: ['contact'], // meetings relate to contacts
      meeting_completed: ['contact'],
      form_submitted: ['form_submission', 'contact'],
      intake_completed: ['form_submission', 'contact', 'lead'],
    };

    const suggestedTypes = triggerSubjectTypeMap[triggerType];
    if (suggestedTypes) {
      setAllowedSubjectTypes(suggestedTypes);
    }
  }, [triggerType, existingTemplate]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (allowedSubjectTypes.length === 0) {
      newErrors.subjectTypes = 'Select at least one subject type';
    }

    if (steps.length === 0) {
      newErrors.steps = 'Add at least one step';
    }

    // Validate trigger config for specific trigger types
    if (triggerType === 'contact_state_change' && !triggerConfig.fromState && !triggerConfig.toState) {
      newErrors.triggerConfig = 'Specify at least one state condition';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const templateData = {
      name: name.trim(),
      description: description.trim() || undefined,
      trigger: {
        type: triggerType,
        config: triggerConfig,
      },
      allowedSubjectTypes,
      steps: steps.map((s, idx) => ({
        id: s.id,
        name: s.name,
        type: s.type,
        config: s.config as Record<string, unknown>,
        order: idx,
      })),
    };

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ _id: existingTemplate._id, ...templateData });
        toast.success('Workflow template updated');
      } else {
        await createMutation.mutateAsync(templateData);
        toast.success('Workflow template created');
      }
      onClose();
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.message;
      if (message === 'Duplicate entry') {
        toast.error('A template with this name already exists');
      } else {
        toast.error(isEditing ? 'Failed to update template' : 'Failed to create template');
      }
    }
  };

  const handleClose = () => {
    setName('');
    setDescription('');
    setTriggerType('manual');
    setTriggerConfig({});
    setAllowedSubjectTypes(['contact']);
    setSteps([]);
    setErrors({});
    setAiPrompt('');
    setAiClarifyingQuestion(null);
    setAiClarifyingResponse('');
    onClose();
  };

  // AI Workflow Generation
  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Please describe what you want the workflow to do');
      return;
    }

    setIsAiGenerating(true);
    setAiClarifyingQuestion(null);

    try {
      const result = await post<{
        needsClarification?: boolean;
        question?: string;
        workflow?: {
          name?: string;
          description?: string;
          triggerType?: WorkflowTriggerType;
          triggerConfig?: Record<string, unknown>;
          allowedSubjectTypes?: string[];
          steps?: WorkflowStep[];
        };
      }>('/ai/generate-workflow', {
        prompt: aiPrompt,
        clarifyingResponse: aiClarifyingResponse || undefined,
        existingConfig: aiClarifyingResponse ? {
          name,
          description,
          triggerType,
          triggerConfig,
          allowedSubjectTypes,
          steps,
        } : undefined,
      });

      if (result.needsClarification) {
        // AI needs more information
        setAiClarifyingQuestion(result.question);
        setAiClarifyingResponse('');
      } else if (result.workflow) {
        // Apply the generated workflow configuration
        const wf = result.workflow;
        if (wf.name) setName(wf.name);
        if (wf.description) setDescription(wf.description);
        if (wf.triggerType) setTriggerType(wf.triggerType);
        if (wf.triggerConfig) setTriggerConfig(wf.triggerConfig);
        if (wf.allowedSubjectTypes) setAllowedSubjectTypes(wf.allowedSubjectTypes);
        if (wf.steps && wf.steps.length > 0) setSteps(wf.steps);

        toast.success('Workflow configured! Review and adjust as needed.');
        setShowAiSection(false);
        setAiClarifyingQuestion(null);
      }
    } catch (error) {
      console.error('AI generation error:', error);
      toast.error('Failed to generate workflow. Please try again or configure manually.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAiClarifyingSubmit = () => {
    if (aiClarifyingResponse.trim()) {
      handleAiGenerate();
    }
  };

  const handleSubjectTypeToggle = (type: string) => {
    setAllowedSubjectTypes((prev) =>
      prev.includes(type)
        ? prev.filter((t) => t !== type)
        : [...prev, type]
    );
  };

  const renderTriggerConfig = () => {
    const config = triggerConfig || {};

    switch (triggerType) {
      case 'contact_state_change':
        return (
          <div className="grid grid-cols-2 gap-3 mt-3">
            <Select
              label="From State (optional)"
              value={(config.fromState as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, fromState: e.target.value || undefined })}
              options={[
                { value: '', label: 'Any state' },
                { value: 'lead', label: 'Lead' },
                { value: 'prospect', label: 'Prospect' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
            <Select
              label="To State"
              value={(config.toState as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, toState: e.target.value || undefined })}
              options={[
                { value: '', label: 'Any state' },
                { value: 'lead', label: 'Lead' },
                { value: 'prospect', label: 'Prospect' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
                { value: 'churned', label: 'Churned' },
              ]}
            />
          </div>
        );

      case 'scheduled':
        return (
          <div className="mt-3 space-y-3">
            <Select
              label="Frequency"
              value={(config.frequency as string) || 'daily'}
              onChange={(e) => setTriggerConfig({ ...config, frequency: e.target.value })}
              options={[
                { value: 'hourly', label: 'Hourly' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'biweekly', label: 'Bi-weekly' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'quarterly', label: 'Quarterly' },
                { value: 'yearly', label: 'Yearly' },
                { value: 'custom', label: 'Custom (cron)' },
              ]}
            />
            {(config.frequency as string) === 'custom' ? (
              <Input
                label="Cron Expression"
                value={(config.cronExpression as string) || ''}
                onChange={(e) => setTriggerConfig({ ...config, cronExpression: e.target.value })}
                placeholder="e.g., 0 9 * * 1-5 (weekdays at 9am)"
              />
            ) : (
              <>
                <Input
                  label="Time"
                  type="time"
                  value={(config.time as string) || '09:00'}
                  onChange={(e) => setTriggerConfig({ ...config, time: e.target.value })}
                />
                {(config.frequency as string) === 'weekly' && (
                  <Select
                    label="Day of Week"
                    value={(config.dayOfWeek as string) || 'monday'}
                    onChange={(e) => setTriggerConfig({ ...config, dayOfWeek: e.target.value })}
                    options={[
                      { value: 'sunday', label: 'Sunday' },
                      { value: 'monday', label: 'Monday' },
                      { value: 'tuesday', label: 'Tuesday' },
                      { value: 'wednesday', label: 'Wednesday' },
                      { value: 'thursday', label: 'Thursday' },
                      { value: 'friday', label: 'Friday' },
                      { value: 'saturday', label: 'Saturday' },
                    ]}
                  />
                )}
                {(config.frequency as string) === 'monthly' && (
                  <Input
                    label="Day of Month"
                    type="number"
                    min={1}
                    max={31}
                    value={(config.dayOfMonth as number) || 1}
                    onChange={(e) => setTriggerConfig({ ...config, dayOfMonth: parseInt(e.target.value) })}
                  />
                )}
              </>
            )}
          </div>
        );

      case 'intake_completed':
      case 'form_submitted':
        return (
          <div className="mt-3">
            <Input
              label="Form ID (optional)"
              value={(config.formId as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, formId: e.target.value || undefined })}
              placeholder="Specific form ID or leave empty for any form"
            />
          </div>
        );

      case 'deal_stage_change':
        return (
          <div className="grid grid-cols-2 gap-3 mt-3">
            <Input
              label="From Stage ID (optional)"
              value={(config.fromStageId as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, fromStageId: e.target.value || undefined })}
              placeholder="Any stage"
            />
            <Input
              label="To Stage ID (optional)"
              value={(config.toStageId as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, toStageId: e.target.value || undefined })}
              placeholder="Any stage"
            />
            <Input
              label="Pipeline ID (optional)"
              value={(config.pipelineId as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, pipelineId: e.target.value || undefined })}
              placeholder="Any pipeline"
              className="col-span-2"
            />
          </div>
        );

      case 'custom_field_change':
        return (
          <div className="mt-3 space-y-3">
            <Input
              label="Field Key"
              value={(config.fieldKey as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, fieldKey: e.target.value })}
              placeholder="e.g., customFields.contractStatus"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="From Value (optional)"
                value={(config.fromValue as string) || ''}
                onChange={(e) => setTriggerConfig({ ...config, fromValue: e.target.value || undefined })}
                placeholder="Any value"
              />
              <Input
                label="To Value (optional)"
                value={(config.toValue as string) || ''}
                onChange={(e) => setTriggerConfig({ ...config, toValue: e.target.value || undefined })}
                placeholder="Any value"
              />
            </div>
          </div>
        );

      case 'webhook':
        return (
          <div className="mt-3 space-y-3">
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm text-muted-foreground mb-2">Webhook URL:</p>
              <code className="text-xs bg-background text-foreground px-2 py-1 rounded block overflow-x-auto">
                {window.location.origin}/api/webhooks/workflow/{'{workflow_id}'}
              </code>
            </div>
            <Input
              label="Secret Key (optional)"
              value={(config.secretKey as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, secretKey: e.target.value || undefined })}
              placeholder="For signature verification"
            />
          </div>
        );

      case 'task_completed':
      case 'task_overdue':
        return (
          <div className="mt-3">
            <Input
              label="Task Type (optional)"
              value={(config.taskType as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, taskType: e.target.value || undefined })}
              placeholder="Filter by task type or leave empty for any"
            />
          </div>
        );

      case 'document_uploaded':
        return (
          <div className="mt-3">
            <Select
              label="Document Type (optional)"
              value={(config.documentType as string) || ''}
              onChange={(e) => setTriggerConfig({ ...config, documentType: e.target.value || undefined })}
              options={[
                { value: '', label: 'Any document type' },
                { value: 'id_verification', label: 'ID Verification' },
                { value: 'proof_of_income', label: 'Proof of Income' },
                { value: 'signed_contract', label: 'Signed Contract' },
                { value: 'insurance', label: 'Insurance Document' },
                { value: 'other', label: 'Other' },
              ]}
            />
          </div>
        );

      case 'invoice_paid':
      case 'invoice_overdue':
        return (
          <div className="mt-3">
            <Input
              label="Minimum Amount (optional)"
              type="number"
              value={(config.minAmount as number) || ''}
              onChange={(e) => setTriggerConfig({ ...config, minAmount: e.target.value ? parseFloat(e.target.value) : undefined })}
              placeholder="Trigger only for invoices above this amount"
            />
          </div>
        );

      case 'contact_created':
      case 'contact_updated':
      case 'deal_won':
      case 'deal_lost':
      case 'invoice_created':
      case 'document_signed':
      case 'event_created':
      case 'event_completed':
        // These triggers have no additional config needed
        return null;

      default:
        return null;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? 'Edit Workflow Template' : 'Create Workflow Template'}
      size="lg"
    >
      <form onSubmit={handleSubmit}>
        <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
          {/* AI Configuration Section */}
          {!isEditing && (
            <div className="border border-blue-500/30 rounded-lg bg-blue-500/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAiSection(!showAiSection)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-blue-500/20 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Sparkle className="h-5 w-5 text-blue-400" weight="fill" />
                  <span className="text-sm font-semibold text-foreground">
                    AI Workflow Builder
                  </span>
                  <span className="text-xs text-blue-400 bg-blue-500/20 px-2 py-0.5 rounded-full">
                    Describe what you need
                  </span>
                </div>
                {showAiSection ? (
                  <CaretUp className="h-4 w-4 text-blue-400" />
                ) : (
                  <CaretDown className="h-4 w-4 text-blue-400" />
                )}
              </button>

              {showAiSection && (
                <div className="px-4 pb-4 space-y-3">
                  {aiClarifyingQuestion ? (
                    // Clarifying question from AI
                    <div className="space-y-3">
                      <div className="p-3 bg-muted rounded-lg border border-border">
                        <p className="text-sm text-foreground">
                          <span className="font-semibold text-blue-400">AI: </span>
                          {aiClarifyingQuestion}
                        </p>
                      </div>
                      <TextArea
                        value={aiClarifyingResponse}
                        onChange={(e) => setAiClarifyingResponse(e.target.value)}
                        placeholder="Your answer..."
                        rows={2}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAiClarifyingSubmit}
                          isLoading={isAiGenerating}
                          disabled={!aiClarifyingResponse.trim()}
                        >
                          Continue
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAiClarifyingQuestion(null);
                            setAiClarifyingResponse('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    // Main AI prompt input
                    <>
                      <TextArea
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="Describe what you want this workflow to do in plain English. For example: 'When a new lead signs up, wait 1 day then send a welcome email, create a follow-up task for the sales rep, and if they don't respond within 3 days, send a reminder.'"
                        rows={3}
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          AI will configure triggers, steps, and conditions for you.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAiGenerate}
                          isLoading={isAiGenerating}
                          disabled={!aiPrompt.trim()}
                          leftIcon={<Sparkle className="h-4 w-4" />}
                        >
                          Generate Workflow
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Basic Info */}
          <div className="space-y-4">
            <Input
              label="Template Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., New Client Onboarding"
              error={errors.name}
              required
            />

            <TextArea
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this workflow does..."
              rows={2}
            />
          </div>

          {/* Trigger Configuration */}
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">Trigger</h3>
            <label className="block text-sm font-semibold text-muted-foreground mb-1">
              When should this workflow start?
            </label>
            <select
              value={triggerType}
              onChange={(e) => {
                setTriggerType(e.target.value as WorkflowTriggerType);
                setTriggerConfig({});
              }}
              className="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              {triggerCategories.map((category) => {
                const categoryTriggers = triggerTypeOptions.filter((t) => t.category === category.id);
                if (categoryTriggers.length === 0) return null;
                return (
                  <optgroup key={category.id} label={category.label} className="bg-background text-muted-foreground">
                    {categoryTriggers.map((t) => (
                      <option key={t.value} value={t.value} className="bg-background text-foreground">
                        {t.label}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              {triggerTypeOptions.find((t) => t.value === triggerType)?.description}
            </p>
            {errors.triggerConfig && (
              <p className="text-sm text-red-400 mt-1">{errors.triggerConfig}</p>
            )}
            {renderTriggerConfig()}
          </div>

          {/* Subject Types */}
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">Apply to Record Types</h3>
            <p className="text-xs text-muted-foreground mb-3">
              Which types of records can this workflow run on?
            </p>
            <div className="flex flex-wrap gap-2">
              {subjectTypeOptions.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => handleSubjectTypeToggle(type.value)}
                  className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                    allowedSubjectTypes.includes(type.value)
                      ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                      : 'bg-muted text-muted-foreground border border-border hover:bg-accent'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
            {errors.subjectTypes && (
              <p className="text-sm text-red-400 mt-1">{errors.subjectTypes}</p>
            )}
          </div>

          {/* Steps */}
          <div className="border-t border-border pt-4">
            <WorkflowStepsEditor steps={steps} onChange={setSteps} />
            {errors.steps && (
              <p className="text-sm text-red-400 mt-1">{errors.steps}</p>
            )}
          </div>
        </div>

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={createMutation.isPending || updateMutation.isPending}
          >
            {isEditing ? 'Save Changes' : 'Create Template'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
