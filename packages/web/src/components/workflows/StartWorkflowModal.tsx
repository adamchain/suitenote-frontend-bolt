import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalFooter } from '../ui/Modal';
import { Select } from '../ui/Form';
import { Button } from '../ui/Button';
import { useWorkflowTemplates, useStartWorkflow } from '../../services/workflows.api';
import { useContacts } from '../../services/contacts.api';
import { useInvoices } from '../../services/financial.api';
import { useDeals } from '../../services/deals.api';
import { useLeads } from '../../services/sales.api';
import { useTasks } from '../../services/tasks.api';
import { useEvents } from '../../services/scheduling.api';
import { toast } from '../../stores/notificationStore';
import { format } from 'date-fns';

const startWorkflowSchema = z.object({
  templateId: z.string().min(1, 'Please select a workflow template'),
  subjectType: z.string().min(1, 'Please select a subject type'),
  subjectId: z.string().min(1, 'Please enter a subject ID'),
});

type StartWorkflowFormData = z.infer<typeof startWorkflowSchema>;

interface StartWorkflowModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSubjectType?: string;
  defaultSubjectId?: string;
}

// Subject types that make sense for manual workflow starts
// These are records users actively manage and would want to run workflows on
const subjectTypeOptions = [
  { value: 'contact', label: 'Contact' },
  { value: 'lead', label: 'Lead' },
  { value: 'deal', label: 'Deal' },
  { value: 'asset', label: 'Asset' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'task', label: 'Task' },
  { value: 'event', label: 'Calendar Event' },
];

const subjectTypeLabels: Record<string, string> = {
  contact: 'Contact',
  lead: 'Lead',
  deal: 'Deal',
  asset: 'Asset',
  invoice: 'Invoice',
  task: 'Task',
  event: 'Calendar Event',
};

export function StartWorkflowModal({
  isOpen,
  onClose,
  defaultSubjectType,
  defaultSubjectId,
}: StartWorkflowModalProps) {
  const { data: templatesData, isLoading: isLoadingTemplates } = useWorkflowTemplates({ isActive: true });
  const startWorkflowMutation = useStartWorkflow();

  // Fetch subjects based on type
  const { data: contactsData } = useContacts({});
  const { data: leadsData } = useLeads({});
  const { data: invoicesData } = useInvoices({});
  const { data: dealsData } = useDeals({});
  const { data: tasksData } = useTasks({});
  const { data: eventsData } = useEvents({});

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StartWorkflowFormData>({
    resolver: zodResolver(startWorkflowSchema),
    defaultValues: {
      templateId: '',
      subjectType: defaultSubjectType || '',
      subjectId: defaultSubjectId || '',
    },
  });

  const selectedSubjectType = watch('subjectType');

  const templateOptions = (templatesData?.templates || [])
    .filter((t) => !selectedSubjectType || t.allowedSubjectTypes.includes(selectedSubjectType))
    .map((template) => ({
      value: template._id,
      label: template.name,
    }));

  // Build subject options based on selected type
  const getSubjectOptions = () => {
    switch (selectedSubjectType) {
      case 'contact':
        return (contactsData?.contacts || []).map((contact) => ({
          value: contact._id,
          label: `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() || contact._id,
        }));
      case 'lead':
        // Leads are stored in separate leads collection
        return (leadsData?.leads || []).map((lead) => ({
          value: lead._id,
          label: `${lead.attributes?.firstName || ''} ${lead.attributes?.lastName || ''}`.trim() || lead._id,
        }));
      case 'deal':
        return (dealsData?.deals || []).map((deal) => ({
          value: deal._id,
          label: deal.name || `Deal #${deal._id.slice(-6)}`,
        }));
      case 'asset':
        // Assets API not implemented yet - return empty for now
        return [];
      case 'invoice':
        return (invoicesData?.invoices || []).map((invoice) => ({
          value: invoice._id,
          label: invoice.invoiceNumber || `Invoice #${invoice._id.slice(-6)}`,
        }));
      case 'task':
        return (tasksData?.tasks || []).map((task) => ({
          value: task._id,
          label: task.title || `Task #${task._id.slice(-6)}`,
        }));
      case 'event':
        return (eventsData?.events || []).map((event) => ({
          value: event._id,
          label: event.title
            ? `${event.title} (${format(new Date(event.startAt), 'MMM d, yyyy')})`
            : `Event #${event._id.slice(-6)}`,
        }));
      default:
        return [];
    }
  };

  const subjectOptions = getSubjectOptions();

  const onSubmit = async (data: StartWorkflowFormData) => {
    try {
      await startWorkflowMutation.mutateAsync({
        templateId: data.templateId,
        subjectType: data.subjectType,
        subjectId: data.subjectId,
      });
      toast.success('Workflow started successfully');
      reset();
      onClose();
    } catch (error) {
      toast.error('Failed to start workflow');
    }
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Start Workflow" size="md">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <p className="text-sm text-muted-foreground -mt-2 mb-4">
          Run a workflow on a specific record. Use this to manually trigger a workflow that normally runs automatically, or to run a "Manual Start" workflow.
        </p>

        <Select
          label="Run workflow for"
          placeholder="Select record type"
          options={subjectTypeOptions}
          error={errors.subjectType?.message}
          required
          {...register('subjectType')}
        />

        <Select
          label="Workflow Template"
          placeholder={isLoadingTemplates ? 'Loading templates...' : 'Select a template'}
          options={templateOptions}
          error={errors.templateId?.message}
          required
          disabled={isLoadingTemplates || templateOptions.length === 0}
          {...register('templateId')}
        />

        {templateOptions.length === 0 && !isLoadingTemplates && selectedSubjectType && (
          <p className="text-sm text-amber-600">
            No active workflow templates available for {subjectTypeLabels[selectedSubjectType] || selectedSubjectType}s.
          </p>
        )}

        <Select
          label={selectedSubjectType ? `Select ${subjectTypeLabels[selectedSubjectType] || selectedSubjectType}` : 'Select Record'}
          placeholder={selectedSubjectType ? `Choose a ${subjectTypeLabels[selectedSubjectType]?.toLowerCase() || selectedSubjectType}` : 'Select record type first'}
          options={subjectOptions}
          error={errors.subjectId?.message}
          required
          disabled={!selectedSubjectType || subjectOptions.length === 0}
          {...register('subjectId')}
        />

        {selectedSubjectType && subjectOptions.length === 0 && (
          <p className="text-sm text-amber-600">
            No {subjectTypeLabels[selectedSubjectType]?.toLowerCase() || selectedSubjectType}s found. Please create one first.
          </p>
        )}

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={startWorkflowMutation.isPending}>
            Start Workflow
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
