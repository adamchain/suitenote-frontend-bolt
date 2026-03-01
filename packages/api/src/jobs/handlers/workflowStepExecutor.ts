/**
 * Workflow Step Executor
 *
 * Automatically executes workflow steps that are marked for auto-execution.
 * Handles: send_message, send_document_for_signature, create_and_send_invoice, etc.
 */

import { WorkflowInstanceModel } from '../../models/schemas/workflowInstance.schema';
import { WorkflowTemplateModel } from '../../models/schemas/workflowTemplate.schema';
import {
  loadWorkflowContext,
  resolveVariables,
  resolveVariablesInObject,
  resolveRecipientEmail,
  type WorkflowContext,
  type ResolvedContext,
} from '../../utils/variableResolver';
import type {
  WorkflowStepType,
  SendMessageConfig,
  SendDocumentForSignatureConfig,
  CreateAndSendInvoiceConfig,
  CreateAndSendQuoteConfig,
  WaitConfig,
} from '@standard/shared';

// Config for create_task step
interface CreateTaskConfig {
  title: string;
  description?: string;
  dueDaysFromNow?: number;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  assignToOwner?: boolean;
  assignToUserId?: string;
}

// Config for create_calendar_event step
interface CreateCalendarEventConfig {
  title: string;
  description?: string;
  durationMinutes?: number; // Default 60
  delayHours?: number; // Hours from now to schedule (default 0 = now)
  delayDays?: number; // Days from now to schedule (default 0)
  assignToOwner?: boolean;
  assignToUserId?: string;
}

// Config for send_sms step
interface SendSmsConfig {
  recipient?: 'contact' | 'lead' | 'custom';
  customPhoneNumber?: string;
  message: string;
}

// Config for update_custom_field step
interface UpdateCustomFieldConfig {
  fieldKey: string;
  value: string;
}

// Config for tag steps
interface TagConfig {
  tagName: string;
}

// Config for create_note step
interface CreateNoteConfig {
  content: string;
  visibility?: 'internal' | 'portal';
}

// Config for update_deal_stage step
interface UpdateDealStageConfig {
  pipelineId?: string;
  stageId: string;
}

// Config for create_deal step
interface CreateDealConfig {
  name: string;
  pipelineId: string;
  stageId?: string;
  value?: number;
  expectedCloseDate?: string;
  assignToOwner?: boolean;
  assignToUserId?: string;
}

// Config for assign_owner step
interface AssignOwnerConfig {
  userId: string;
  reassignTasks?: boolean;
}

// Config for webhook step
interface WebhookConfig {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  headers?: Record<string, string>;
  body?: string;
}

// Config for delay_until step
interface DelayUntilConfig {
  dateField?: string; // Field path to get date from subject (e.g., 'dueDate')
  specificDate?: string; // ISO date string
  time?: string; // Time of day (HH:mm format)
}

// Config for schedule_event step (different from create_calendar_event - this schedules with attendees)
interface ScheduleEventConfig {
  title: string;
  description?: string;
  durationMinutes?: number;
  schedulingLinkId?: string;
  inviteSubject?: boolean; // Invite the workflow subject (contact/lead)
}

// Step types that can be auto-executed
const AUTO_EXECUTABLE_STEPS: WorkflowStepType[] = [
  'send_message',
  'send_sms',
  'send_document_for_signature',
  'create_and_send_invoice',
  'create_and_send_quote',
  'wait',
  'delay_until',
  'update_contact_state',
  'update_custom_field',
  'add_tag',
  'remove_tag',
  'create_note',
  'update_deal_stage',
  'create_deal',
  'assign_owner',
  'invite_to_portal',
  'create_task',
  'create_calendar_event',
  'schedule_event',
  'webhook',
];

// Step types that require manual completion (user interaction needed)
const MANUAL_STEPS: WorkflowStepType[] = [
  'require_document', // User must upload a document
  'conditional', // Flow control - handled differently
  'split_test', // Flow control - handled differently
  'go_to_step', // Flow control - handled differently
];

interface StepExecutionResult {
  success: boolean;
  result?: Record<string, unknown>;
  error?: string;
}

let isProcessing = false;

/**
 * Main job handler - processes active workflow instances
 */
export async function processWorkflowSteps(): Promise<void> {
  if (isProcessing) return;

  isProcessing = true;

  try {
    // Find active instances with in_progress steps that can be auto-executed
    const instances = await WorkflowInstanceModel.find({
      status: 'active',
      'steps.status': 'in_progress',
    }).limit(50); // Process in batches

    if (instances.length > 0) {
      console.log(`[WorkflowExecutor] Found ${instances.length} active instance(s) with in_progress steps`);
    }

    for (const instance of instances) {
      try {
        await processInstance(instance);
      } catch (error) {
        console.error(`[WorkflowExecutor] Error processing instance ${instance._id}:`, error);
        // Mark instance as failed if critical error
        instance.status = 'failed';
        const currentStep = instance.steps[instance.currentStepIndex];
        if (currentStep) {
          currentStep.status = 'failed';
          currentStep.error = error instanceof Error ? error.message : 'Unknown error';
        }
        await instance.save();
      }
    }
  } finally {
    isProcessing = false;
  }
}

/**
 * Process a single workflow instance
 */
async function processInstance(instance: any): Promise<void> {
  console.log(`[WorkflowExecutor] Processing instance ${instance._id}, currentStepIndex: ${instance.currentStepIndex}`);

  const currentStep = instance.steps[instance.currentStepIndex];
  if (!currentStep || currentStep.status !== 'in_progress') {
    console.log(`[WorkflowExecutor] Skipping - no current step or status not in_progress (status: ${currentStep?.status})`);
    return;
  }

  // Get the template to check step configuration
  const template = await WorkflowTemplateModel.findById(instance.templateId);
  if (!template) {
    console.error(`[WorkflowExecutor] Template not found for instance ${instance._id}`);
    return;
  }

  const templateStep = template.steps.find(s => s.id === currentStep.stepId);
  if (!templateStep) {
    console.error(`[WorkflowExecutor] Step ${currentStep.stepId} not found in template. Template steps: ${template.steps.map(s => s.id).join(', ')}`);
    return;
  }

  // Determine if this step should auto-execute
  // Auto-executable step types always run automatically unless explicitly disabled
  const isAutoExecutableType = AUTO_EXECUTABLE_STEPS.includes(templateStep.type as WorkflowStepType);
  const shouldAutoExecute = isAutoExecutableType || templateStep.execution === 'auto';

  console.log(`[WorkflowExecutor] Step ${currentStep.stepId} type=${templateStep.type}, isAutoExecutableType=${isAutoExecutableType}, shouldAutoExecute=${shouldAutoExecute}`);

  if (!shouldAutoExecute) {
    // Manual step - skip auto-execution
    console.log(`[WorkflowExecutor] Skipping - step type requires manual completion`);
    return;
  }

  // Load context for variable resolution (needed for delay_until checks and execution)
  const context: WorkflowContext = {
    organizationId: instance.organizationId.toString(),
    subjectType: instance.subjectType,
    subjectId: instance.subjectId.toString(),
    ownerId: instance.ownerId?.toString(),
    metadata: instance.metadata,
    previousStepResult: instance.currentStepIndex > 0
      ? instance.steps[instance.currentStepIndex - 1]?.result
      : undefined,
  };

  const resolvedContext = await loadWorkflowContext(context);

  // Check for wait steps
  if (templateStep.type === 'wait') {
    const waitResult = await checkWaitStep(currentStep, templateStep.config as WaitConfig);
    if (!waitResult.ready) {
      // Save the instance to persist startedAt timestamp
      await instance.save();
      return; // Still waiting
    }
  }

  // Check for delay_until steps
  if (templateStep.type === 'delay_until') {
    const delayResult = await checkDelayUntilStep(currentStep, templateStep.config as DelayUntilConfig, resolvedContext);
    if (!delayResult.ready) {
      // Save the instance to persist startedAt timestamp
      await instance.save();
      return; // Still waiting
    }
  }

  console.log(`[WorkflowExecutor] Auto-executing step ${currentStep.stepId} (${templateStep.type}) for instance ${instance._id}`);

  // Execute the step
  const result = await executeStep(
    templateStep.type as WorkflowStepType,
    templateStep.config,
    resolvedContext,
    instance
  );

  // Update step status
  if (result.success) {
    currentStep.status = 'completed';
    currentStep.completedAt = new Date();
    currentStep.result = result.result;

    // Advance to next step
    await advanceToNextStep(instance);
  } else {
    currentStep.status = 'failed';
    currentStep.error = result.error;
    // Don't fail the whole instance - allow retry or manual intervention
  }

  await instance.save();
}

/**
 * Check if a wait step is ready to proceed
 */
async function checkWaitStep(
  stepInstance: any,
  config: WaitConfig
): Promise<{ ready: boolean }> {
  const waitDays = config.days || 0;
  const waitHours = config.hours || 0;
  const waitMs = (waitDays * 24 * 60 + waitHours * 60) * 60 * 1000;

  if (!stepInstance.startedAt) {
    stepInstance.startedAt = new Date();
    console.log(`[WorkflowExecutor] Wait step started - waiting ${waitDays} days, ${waitHours} hours`);
    return { ready: false };
  }

  const elapsed = Date.now() - new Date(stepInstance.startedAt).getTime();
  const remaining = waitMs - elapsed;
  const ready = elapsed >= waitMs;

  if (!ready) {
    const remainingHours = Math.ceil(remaining / (1000 * 60 * 60));
    console.log(`[WorkflowExecutor] Wait step not ready - ${remainingHours} hours remaining`);
  } else {
    console.log(`[WorkflowExecutor] Wait step complete - ${waitDays} days, ${waitHours} hours elapsed`);
  }

  return { ready };
}

/**
 * Execute a workflow step based on its type
 */
async function executeStep(
  stepType: WorkflowStepType,
  config: unknown,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  try {
    switch (stepType) {
      case 'send_message':
        return await executeSendMessage(config as SendMessageConfig, context, instance);

      case 'send_sms':
        return await executeSendSms(config as SendSmsConfig, context, instance);

      case 'send_document_for_signature':
        return await executeSendDocumentForSignature(config as SendDocumentForSignatureConfig, context, instance);

      case 'create_and_send_invoice':
        return await executeCreateAndSendInvoice(config as CreateAndSendInvoiceConfig, context, instance);

      case 'create_and_send_quote':
        return await executeCreateAndSendQuote(config as CreateAndSendQuoteConfig, context, instance);

      case 'update_contact_state':
        return await executeUpdateContactState(config as { newState: string }, context, instance);

      case 'wait':
        // Wait steps are handled by checkWaitStep
        return { success: true, result: { waited: true } };

      case 'delay_until':
        return await executeDelayUntil(config as DelayUntilConfig, context, instance);

      case 'update_custom_field':
        return await executeUpdateCustomField(config as UpdateCustomFieldConfig, context, instance);

      case 'add_tag':
        return await executeAddTag(config as TagConfig, context, instance);

      case 'remove_tag':
        return await executeRemoveTag(config as TagConfig, context, instance);

      case 'create_note':
        return await executeCreateNote(config as CreateNoteConfig, context, instance);

      case 'update_deal_stage':
        return await executeUpdateDealStage(config as UpdateDealStageConfig, context, instance);

      case 'create_deal':
        return await executeCreateDeal(config as CreateDealConfig, context, instance);

      case 'assign_owner':
        return await executeAssignOwner(config as AssignOwnerConfig, context, instance);

      case 'invite_to_portal':
        return await executeInviteToPortal(config as { sendWelcomeEmail?: boolean; portalRoleId?: string }, context, instance);

      case 'create_task':
        return await executeCreateTask(config as CreateTaskConfig, context, instance);

      case 'create_calendar_event':
        return await executeCreateCalendarEvent(config as CreateCalendarEventConfig, context, instance);

      case 'schedule_event':
        return await executeScheduleEvent(config as ScheduleEventConfig, context, instance);

      case 'webhook':
        return await executeWebhook(config as WebhookConfig, context, instance);

      default:
        return { success: false, error: `Step type ${stepType} is not auto-executable` };
    }
  } catch (error) {
    console.error(`[WorkflowExecutor] Error executing ${stepType}:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Execute send_message step
 */
async function executeSendMessage(
  config: SendMessageConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  console.log(`[WorkflowExecutor] send_message config:`, JSON.stringify(config));

  // Resolve recipient email
  const recipientEmail = await resolveRecipientEmail(
    config.recipient || 'contact',
    context,
    config.customRecipientEmail
  );

  console.log(`[WorkflowExecutor] Resolved recipient email: ${recipientEmail}`);

  if (!recipientEmail) {
    return { success: false, error: 'Could not resolve recipient email' };
  }

  // Resolve subject and body
  const subject = resolveVariables(config.subject || '', context);
  const body = resolveVariables(config.body || '', context);

  // Default to email channel if not specified
  const channel = config.channel || 'email';

  if (channel === 'email') {
    try {
      // Check if we should use Gmail
      if (config.useGmail) {
        const { gmailService } = await import('../../services/gmail.service');
        const { GmailConnectionModel } = await import('../../models/schemas/gmailConnection.schema');

        // Find any active Gmail connection for this org (use first available)
        const connection = await GmailConnectionModel.findOne({
          organizationId: instance.organizationId,
          isActive: true,
        }).lean();

        if (!connection) {
          return { success: false, error: 'No Gmail connection available for this organization' };
        }

        const result = await gmailService.sendGmailMessage(
          instance.organizationId.toString(),
          connection.userId.toString(),
          recipientEmail,
          subject,
          body
        );

        return {
          success: true,
          result: {
            recipientEmail,
            subject,
            sentAt: new Date().toISOString(),
            via: 'gmail',
            messageId: result.messageId,
            threadId: result.threadId,
          },
        };
      } else {
        // Use communication service (Postmark) to send email
        const { communicationService } = await import('../../services/communication.service');

        await communicationService.sendEmail({
          organizationId: instance.organizationId.toString(),
          to: recipientEmail,
          subject,
          html: body,
          templateId: config.templateId?.toString(),
          metadata: {
            workflowInstanceId: instance._id.toString(),
            subjectType: instance.subjectType,
            subjectId: instance.subjectId.toString(),
          },
        });

        return {
          success: true,
          result: {
            recipientEmail,
            subject,
            sentAt: new Date().toISOString(),
            via: 'postmark',
          },
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email',
      };
    }
  }

  return { success: false, error: `Channel ${channel} not yet supported` };
}

/**
 * Execute send_document_for_signature step
 */
async function executeSendDocumentForSignature(
  config: SendDocumentForSignatureConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const { docusealService } = await import('../../services/docuseal.service');

  // Resolve recipient
  let recipientEmail: string | null;
  let recipientName: string | undefined;

  if (config.recipient === 'custom') {
    recipientEmail = config.customRecipientEmail || null;
    recipientName = config.customRecipientName;
  } else {
    recipientEmail = (context.contact?.email as string) || (context.subject?.email as string) || null;
    recipientName = (context.contact?.fullName as string) || (context.subject?.name as string);
  }

  if (!recipientEmail) {
    return { success: false, error: 'Could not resolve recipient email for signature' };
  }

  try {
    // Get the template
    const template = await docusealService.getTemplateById(
      config.docusealTemplateId,
      instance.organizationId.toString()
    );

    // Determine the role (use first role from template or default)
    const role = template.roles?.[0] || 'Signer';

    // Create submission
    const submission = await docusealService.createSubmission(
      {
        organizationId: instance.organizationId.toString(),
        templateId: config.docusealTemplateId,
        submitters: [{
          email: recipientEmail,
          name: recipientName,
          role,
        }],
        sendEmail: config.sendEmail ?? true,
        expireDays: config.expireDays || 30,
        createdBy: instance.ownerId?.toString() || instance.organizationId.toString(),
      },
      instance.ownerId?.toString() || 'system'
    );

    return {
      success: true,
      result: {
        submissionId: submission._id.toString(),
        docusealSubmissionId: submission.docusealId,
        recipientEmail,
        sentAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send for signature',
    };
  }
}

/**
 * Execute create_and_send_invoice step
 */
async function executeCreateAndSendInvoice(
  config: CreateAndSendInvoiceConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const { financialService } = await import('../../services/financial.service');

  // Resolve line items with variables
  const resolvedLineItems = config.lineItems.map(item => ({
    description: resolveVariables(item.description, context),
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }));

  // Get contact ID from subject
  const contactId = context.contact?._id || context.subject?._id;
  if (!contactId) {
    return { success: false, error: 'Could not determine contact for invoice' };
  }

  try {
    const dueDate = new Date(Date.now() + config.dueDays * 24 * 60 * 60 * 1000);
    const actorId = instance.ownerId?.toString() || 'system';

    const invoice = await financialService.createInvoice({
      organizationId: instance.organizationId.toString(),
      contactId: contactId as string,
      issueDate: new Date(),
      dueDate,
      lineItems: resolvedLineItems.map(item => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      notes: config.notes ? resolveVariables(config.notes, context) : undefined,
      paymentTerms: config.terms ? resolveVariables(config.terms, context) : undefined,
      workflowInstanceId: instance._id.toString(),
      createdBy: actorId,
    }, actorId);

    // Send the invoice if configured
    if (config.sendEmail !== false) {
      await financialService.sendInvoice(
        invoice._id.toString(),
        instance.organizationId.toString(),
        actorId
      );
    }

    return {
      success: true,
      result: {
        invoiceId: invoice._id.toString(),
        invoiceNumber: invoice.invoiceNumber,
        total: invoice.total,
        sentAt: config.sendEmail !== false ? new Date().toISOString() : undefined,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create/send invoice',
    };
  }
}

/**
 * Execute create_and_send_quote step
 */
async function executeCreateAndSendQuote(
  config: CreateAndSendQuoteConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const { quoteService } = await import('../../services/quote.service');

  // Get contact ID from subject
  const contactId = context.contact?._id || context.subject?._id;
  if (!contactId) {
    return { success: false, error: 'Could not determine contact for quote' };
  }

  // Resolve line items with variables (if provided)
  const lineItems = config.lineItems || [];
  const resolvedLineItems = lineItems.map(item => ({
    description: resolveVariables(item.description, context),
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }));

  try {
    const actorId = instance.ownerId?.toString() || 'system';

    const quote = await quoteService.createQuote({
      organizationId: instance.organizationId.toString(),
      contactId: contactId as string,
      templateId: config.quoteTemplateId,
      lineItems: resolvedLineItems,
      validDays: config.validDays || 30,
      notes: config.notes ? resolveVariables(config.notes, context) : undefined,
      terms: config.terms ? resolveVariables(config.terms, context) : undefined,
      workflowInstanceId: instance._id.toString(),
      workflowStepId: instance.steps[instance.currentStepIndex]?.stepId,
    }, actorId);

    // Send the quote if configured
    if (config.sendEmail !== false) {
      await quoteService.sendQuote(
        quote._id.toString(),
        instance.organizationId.toString(),
        actorId
      );
    }

    return {
      success: true,
      result: {
        quoteId: quote._id.toString(),
        quoteNumber: quote.quoteNumber,
        total: quote.total,
        validUntil: quote.validUntil.toISOString(),
        sentAt: config.sendEmail !== false ? new Date().toISOString() : undefined,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create/send quote',
    };
  }
}

/**
 * Execute update_contact_state step
 */
async function executeUpdateContactState(
  config: { newState: string },
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  if (instance.subjectType !== 'contact') {
    return { success: false, error: 'update_contact_state only works with contact subjects' };
  }

  const { ContactModel } = await import('../../models/schemas/contact.schema');

  try {
    await ContactModel.findByIdAndUpdate(instance.subjectId, {
      state: config.newState,
    });

    return {
      success: true,
      result: {
        previousState: context.contact?.state,
        newState: config.newState,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update contact state',
    };
  }
}

/**
 * Execute invite_to_portal step
 */
async function executeInviteToPortal(
  config: { sendWelcomeEmail?: boolean; portalRoleId?: string },
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  if (instance.subjectType !== 'contact') {
    return { success: false, error: 'invite_to_portal only works with contact subjects' };
  }

  const { portalConfigService } = await import('../../services/portalConfig.service');

  // Get contact email
  const contactEmail = context.contact?.email as string;
  if (!contactEmail) {
    return { success: false, error: 'Contact does not have an email address' };
  }

  try {
    const result = await portalConfigService.createPortalUser(
      {
        organizationId: instance.organizationId.toString(),
        contactId: instance.subjectId.toString(),
        email: contactEmail,
        portalRoleId: config.portalRoleId,
        sendWelcomeEmail: config.sendWelcomeEmail ?? true,
      },
      instance.ownerId?.toString() || 'system'
    );

    return {
      success: true,
      result: {
        portalUserId: result.user._id.toString(),
        email: result.user.email,
        welcomeEmailSent: result.welcomeEmailSent,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    // If portal user already exists, consider it a success
    if (error instanceof Error && error.message.includes('already exists')) {
      return {
        success: true,
        result: {
          alreadyExists: true,
          message: 'Portal user already exists for this contact',
        },
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create portal user',
    };
  }
}

/**
 * Execute create_task step
 */
async function executeCreateTask(
  config: CreateTaskConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const { taskService } = await import('../../services/task.service');

  try {
    // Resolve title with variables (e.g., "Follow Up with {{contact.firstName}}")
    const title = resolveVariables(config.title || 'Task', context);
    const description = config.description ? resolveVariables(config.description, context) : undefined;

    // Calculate due date
    const dueDays = config.dueDaysFromNow ?? 7;
    const dueAt = new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000);

    // Determine assignee
    let assignedTo: string;
    if (config.assignToUserId) {
      assignedTo = config.assignToUserId;
    } else if (config.assignToOwner && instance.ownerId) {
      assignedTo = instance.ownerId.toString();
    } else {
      // Default to workflow owner or first org user
      assignedTo = instance.ownerId?.toString() || instance.organizationId.toString();
    }

    // Determine related entity based on subject type
    const taskInput: any = {
      organizationId: instance.organizationId.toString(),
      workflowInstanceId: instance._id.toString(),
      workflowStepId: instance.steps[instance.currentStepIndex]?.stepId,
      title,
      description,
      assignedTo,
      priority: config.priority || 'normal',
      dueAt,
    };

    // Link to the subject entity
    if (instance.subjectType === 'lead') {
      taskInput.leadId = instance.subjectId.toString();
    } else if (instance.subjectType === 'contact') {
      taskInput.contactId = instance.subjectId.toString();
    } else if (instance.subjectType === 'asset') {
      taskInput.assetId = instance.subjectId.toString();
    }

    const task = await taskService.create(taskInput, instance.ownerId?.toString() || 'system');

    return {
      success: true,
      result: {
        taskId: task._id.toString(),
        title: task.title,
        dueAt: task.dueAt?.toISOString(),
        assignedTo: task.assignedTo?.toString(),
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create task',
    };
  }
}

/**
 * Execute create_calendar_event step
 */
async function executeCreateCalendarEvent(
  config: CreateCalendarEventConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const { EventModel } = await import('../../models/schemas/event.schema');

  try {
    // Resolve title with variables
    const title = resolveVariables(config.title || 'Calendar Event', context);
    const description = config.description ? resolveVariables(config.description, context) : undefined;

    // Calculate start time (delay from now)
    const delayMs = ((config.delayDays || 0) * 24 * 60 + (config.delayHours || 0) * 60) * 60 * 1000;
    const startAt = new Date(Date.now() + delayMs);

    // Calculate end time based on duration
    const durationMs = (config.durationMinutes || 60) * 60 * 1000;
    const endAt = new Date(startAt.getTime() + durationMs);

    // Determine assignee/owner
    let ownerId: string | undefined;
    if (config.assignToUserId) {
      ownerId = config.assignToUserId;
    } else if (config.assignToOwner && instance.ownerId) {
      ownerId = instance.ownerId.toString();
    } else {
      ownerId = instance.ownerId?.toString();
    }

    // Create the event
    const eventData: any = {
      organizationId: instance.organizationId,
      title,
      description,
      startAt,
      endAt,
      allDay: false,
      status: 'scheduled',
      createdBy: instance.ownerId || instance.organizationId,
      metadata: {
        workflowInstanceId: instance._id.toString(),
        workflowStepId: instance.steps[instance.currentStepIndex]?.stepId,
      },
    };

    // Link to the subject entity
    if (instance.subjectType === 'lead') {
      eventData.leadId = instance.subjectId;
    } else if (instance.subjectType === 'contact') {
      eventData.contactId = instance.subjectId;
    } else if (instance.subjectType === 'task') {
      eventData.taskId = instance.subjectId;
    }

    // Add assignee if specified
    if (ownerId) {
      eventData.assignedTo = [ownerId];
    }

    const event = await EventModel.create(eventData);

    console.log(`[WorkflowExecutor] Created calendar event: ${event._id} - "${title}" at ${startAt.toISOString()}`);

    return {
      success: true,
      result: {
        eventId: event._id.toString(),
        title: event.title,
        startAt: event.startAt.toISOString(),
        endAt: event.endAt.toISOString(),
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error(`[WorkflowExecutor] Failed to create calendar event:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create calendar event',
    };
  }
}

/**
 * Check if a delay_until step is ready to proceed
 */
async function checkDelayUntilStep(
  stepInstance: any,
  config: DelayUntilConfig,
  context: ResolvedContext
): Promise<{ ready: boolean }> {
  let targetDate: Date | null = null;

  // Determine target date from config
  if (config.specificDate) {
    targetDate = new Date(config.specificDate);
  } else if (config.dateField) {
    // Get date from subject field (e.g., 'dueDate', 'expectedCloseDate')
    const fieldValue = config.dateField.split('.').reduce((obj: any, key: string) => obj?.[key], context.subject);
    if (fieldValue) {
      targetDate = new Date(fieldValue);
    }
  }

  if (!targetDate || isNaN(targetDate.getTime())) {
    // Can't determine date - proceed immediately
    console.log(`[WorkflowExecutor] delay_until - no valid target date, proceeding`);
    return { ready: true };
  }

  // Apply time if specified
  if (config.time) {
    const [hours, minutes] = config.time.split(':').map(Number);
    targetDate.setHours(hours, minutes, 0, 0);
  }

  if (!stepInstance.startedAt) {
    stepInstance.startedAt = new Date();
    console.log(`[WorkflowExecutor] delay_until started - waiting until ${targetDate.toISOString()}`);
  }

  // Check if we've reached the target date
  const ready = Date.now() >= targetDate.getTime();

  if (!ready) {
    const remainingMs = targetDate.getTime() - Date.now();
    const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));
    console.log(`[WorkflowExecutor] delay_until not ready - ${remainingHours} hours until ${targetDate.toISOString()}`);
  } else {
    console.log(`[WorkflowExecutor] delay_until complete - target date ${targetDate.toISOString()} reached`);
  }

  return { ready };
}

/**
 * Execute send_sms step
 * Note: SMS integration requires Twilio to be configured. If not available, step is skipped.
 */
async function executeSendSms(
  config: SendSmsConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  console.log(`[WorkflowExecutor] send_sms config:`, JSON.stringify(config));

  // Resolve recipient phone number
  let phoneNumber: string | null = null;

  if (config.recipient === 'custom' && config.customPhoneNumber) {
    phoneNumber = resolveVariables(config.customPhoneNumber, context);
  } else {
    // Get phone from contact/lead attributes
    const contactAttrs = context.contact?.attributes as Record<string, unknown> | undefined;
    const leadAttrs = context.lead?.attributes as Record<string, unknown> | undefined;
    const subjectAttrs = (context.subject as any)?.attributes as Record<string, unknown> | undefined;

    phoneNumber = (contactAttrs?.phone as string) ||
                  (leadAttrs?.phone as string) ||
                  (subjectAttrs?.phone as string) ||
                  null;
  }

  if (!phoneNumber) {
    return { success: false, error: 'Could not resolve recipient phone number' };
  }

  // Resolve message with variables
  const message = resolveVariables(config.message || '', context);

  // SMS service is not implemented yet - skip gracefully
  console.log(`[WorkflowExecutor] SMS would be sent to ${phoneNumber}: ${message.substring(0, 50)}...`);

  return {
    success: true,
    result: {
      skipped: true,
      reason: 'SMS service not yet implemented',
      phoneNumber,
      message,
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Execute delay_until step - waits until a specific date/time
 * Note: The actual waiting is handled by checkDelayUntilStep in processInstance
 */
async function executeDelayUntil(
  config: DelayUntilConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  // If we get here, the delay is complete (checkDelayUntilStep returned ready: true)
  let targetDate: Date | null = null;

  if (config.specificDate) {
    targetDate = new Date(config.specificDate);
  } else if (config.dateField) {
    const fieldValue = config.dateField.split('.').reduce((obj: any, key: string) => obj?.[key], context.subject);
    if (fieldValue) {
      targetDate = new Date(fieldValue);
    }
  }

  return {
    success: true,
    result: {
      delayedUntil: targetDate?.toISOString() || 'unknown',
      completedAt: new Date().toISOString(),
    },
  };
}

/**
 * Execute update_custom_field step
 */
async function executeUpdateCustomField(
  config: UpdateCustomFieldConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const resolvedValue = resolveVariables(config.value || '', context);

  try {
    // Get the appropriate model based on subject type
    let Model: any;

    switch (instance.subjectType) {
      case 'contact':
        const { ContactModel } = await import('../../models/schemas/contact.schema');
        Model = ContactModel;
        break;
      case 'lead':
        const { LeadModel } = await import('../../models/schemas/lead.schema');
        Model = LeadModel;
        break;
      case 'deal':
        const { DealModel } = await import('../../models/schemas/deal.schema');
        Model = DealModel;
        break;
      default:
        return { success: false, error: `Cannot update custom field on ${instance.subjectType}` };
    }

    // Update the custom field in attributes
    const updatePath = `attributes.${config.fieldKey}`;
    await Model.findByIdAndUpdate(instance.subjectId, {
      $set: { [updatePath]: resolvedValue },
    });

    return {
      success: true,
      result: {
        fieldKey: config.fieldKey,
        value: resolvedValue,
        subjectType: instance.subjectType,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update custom field',
    };
  }
}

/**
 * Execute add_tag step
 */
async function executeAddTag(
  config: TagConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const tagName = resolveVariables(config.tagName || '', context);

  if (!tagName) {
    return { success: false, error: 'Tag name is required' };
  }

  try {
    let Model: any;

    switch (instance.subjectType) {
      case 'contact':
        const { ContactModel } = await import('../../models/schemas/contact.schema');
        Model = ContactModel;
        break;
      case 'lead':
        const { LeadModel } = await import('../../models/schemas/lead.schema');
        Model = LeadModel;
        break;
      case 'deal':
        const { DealModel } = await import('../../models/schemas/deal.schema');
        Model = DealModel;
        break;
      default:
        return { success: false, error: `Cannot add tag to ${instance.subjectType}` };
    }

    // Add tag using $addToSet to avoid duplicates
    await Model.findByIdAndUpdate(instance.subjectId, {
      $addToSet: { tags: tagName },
    });

    return {
      success: true,
      result: {
        tagAdded: tagName,
        subjectType: instance.subjectType,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to add tag',
    };
  }
}

/**
 * Execute remove_tag step
 */
async function executeRemoveTag(
  config: TagConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const tagName = resolveVariables(config.tagName || '', context);

  if (!tagName) {
    return { success: false, error: 'Tag name is required' };
  }

  try {
    let Model: any;

    switch (instance.subjectType) {
      case 'contact':
        const { ContactModel } = await import('../../models/schemas/contact.schema');
        Model = ContactModel;
        break;
      case 'lead':
        const { LeadModel } = await import('../../models/schemas/lead.schema');
        Model = LeadModel;
        break;
      case 'deal':
        const { DealModel } = await import('../../models/schemas/deal.schema');
        Model = DealModel;
        break;
      default:
        return { success: false, error: `Cannot remove tag from ${instance.subjectType}` };
    }

    // Remove tag using $pull
    await Model.findByIdAndUpdate(instance.subjectId, {
      $pull: { tags: tagName },
    });

    return {
      success: true,
      result: {
        tagRemoved: tagName,
        subjectType: instance.subjectType,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to remove tag',
    };
  }
}

/**
 * Execute create_note step
 */
async function executeCreateNote(
  config: CreateNoteConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  const content = resolveVariables(config.content || '', context);

  if (!content) {
    return { success: false, error: 'Note content is required' };
  }

  try {
    const authorId = instance.ownerId || instance.organizationId;
    const isInternal = config.visibility !== 'portal';

    // Use the appropriate note model based on subject type
    if (instance.subjectType === 'contact') {
      const { ContactNoteModel } = await import('../../models/schemas/contactNote.schema');
      const note = await ContactNoteModel.create({
        organizationId: instance.organizationId,
        contactId: instance.subjectId,
        authorId,
        content,
        isInternal,
      });

      return {
        success: true,
        result: {
          noteId: note._id.toString(),
          noteType: 'contact',
          content: note.content,
          isInternal: note.isInternal,
          createdAt: new Date().toISOString(),
        },
      };
    } else if (instance.subjectType === 'lead') {
      const { LeadNoteModel } = await import('../../models/schemas/leadNote.schema');
      const note = await LeadNoteModel.create({
        organizationId: instance.organizationId,
        leadId: instance.subjectId,
        authorId,
        content,
        // Lead notes have isStarred/isCompleted, not isInternal
      });

      return {
        success: true,
        result: {
          noteId: note._id.toString(),
          noteType: 'lead',
          content: note.content,
          createdAt: new Date().toISOString(),
        },
      };
    } else if (instance.subjectType === 'task') {
      const { TaskNoteModel } = await import('../../models/schemas/taskNote.schema');
      const note = await TaskNoteModel.create({
        organizationId: instance.organizationId,
        taskId: instance.subjectId,
        authorId,
        content,
        // Task notes have isStarred/isCompleted, not isInternal
      });

      return {
        success: true,
        result: {
          noteId: note._id.toString(),
          noteType: 'task',
          content: note.content,
          createdAt: new Date().toISOString(),
        },
      };
    } else {
      return {
        success: false,
        error: `Cannot create note for subject type: ${instance.subjectType}`,
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create note',
    };
  }
}

/**
 * Execute update_deal_stage step
 */
async function executeUpdateDealStage(
  config: UpdateDealStageConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  // This can work on deals directly, or on contacts/leads that have associated deals
  try {
    const { DealModel } = await import('../../models/schemas/deal.schema');

    let dealId: string | null = null;

    if (instance.subjectType === 'deal') {
      dealId = instance.subjectId.toString();
    } else {
      // Find deal associated with the contact/lead
      const query: any = { organizationId: instance.organizationId };
      if (instance.subjectType === 'contact') {
        query.contactId = instance.subjectId;
      } else if (instance.subjectType === 'lead') {
        query.leadId = instance.subjectId;
      }

      const deal = await DealModel.findOne(query).sort({ createdAt: -1 });
      if (deal) {
        dealId = deal._id.toString();
      }
    }

    if (!dealId) {
      return { success: false, error: 'No deal found for this workflow subject' };
    }

    // Deal uses 'stage' field (string enum), not 'stageId'
    const updateData: any = { stage: config.stageId };

    const previousDeal = await DealModel.findById(dealId);
    const previousStage = previousDeal?.stage;

    await DealModel.findByIdAndUpdate(dealId, updateData);

    return {
      success: true,
      result: {
        dealId,
        previousStage,
        newStage: config.stageId,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update deal stage',
    };
  }
}

/**
 * Execute create_deal step
 */
async function executeCreateDeal(
  config: CreateDealConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  try {
    const { dealService } = await import('../../services/deal.service');

    const name = resolveVariables(config.name || 'New Deal', context);

    // Determine owner
    let assignedTo: string | undefined;
    if (config.assignToUserId) {
      assignedTo = config.assignToUserId;
    } else if (config.assignToOwner && instance.ownerId) {
      assignedTo = instance.ownerId.toString();
    } else {
      assignedTo = instance.ownerId?.toString();
    }

    // Build deal input matching CreateDealInput interface
    const dealInput: any = {
      name,
      dealType: 'service', // Default deal type
      requestedAmount: config.value || 0,
      assignedTo,
    };

    if (config.expectedCloseDate) {
      dealInput.expectedCloseDate = config.expectedCloseDate;
    }

    // Link to subject
    if (instance.subjectType === 'contact') {
      dealInput.contactId = instance.subjectId.toString();
    }

    const deal = await dealService.createDeal(
      instance.organizationId.toString(),
      dealInput,
      instance.ownerId?.toString() || 'system'
    );

    return {
      success: true,
      result: {
        dealId: deal._id.toString(),
        dealNumber: deal.dealNumber,
        name: deal.name,
        stage: deal.stage,
        requestedAmount: deal.requestedAmount,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create deal',
    };
  }
}

/**
 * Execute assign_owner step
 */
async function executeAssignOwner(
  config: AssignOwnerConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  if (!config.userId) {
    return { success: false, error: 'User ID is required for assign_owner' };
  }

  try {
    let Model: any;
    let ownerField = 'ownerId';

    switch (instance.subjectType) {
      case 'contact':
        const { ContactModel } = await import('../../models/schemas/contact.schema');
        Model = ContactModel;
        break;
      case 'lead':
        const { LeadModel } = await import('../../models/schemas/lead.schema');
        Model = LeadModel;
        ownerField = 'assignedTo';
        break;
      case 'deal':
        const { DealModel } = await import('../../models/schemas/deal.schema');
        Model = DealModel;
        break;
      default:
        return { success: false, error: `Cannot assign owner to ${instance.subjectType}` };
    }

    const subject = await Model.findById(instance.subjectId);
    const previousOwner = subject?.[ownerField]?.toString();

    await Model.findByIdAndUpdate(instance.subjectId, {
      [ownerField]: config.userId,
    });

    // Optionally reassign tasks
    if (config.reassignTasks && previousOwner) {
      const { TaskModel } = await import('../../models/schemas/task.schema');

      const taskQuery: any = {
        organizationId: instance.organizationId,
        assignedTo: previousOwner,
        status: { $ne: 'completed' },
      };

      // Link tasks to the subject
      if (instance.subjectType === 'contact') {
        taskQuery.contactId = instance.subjectId;
      } else if (instance.subjectType === 'lead') {
        taskQuery.leadId = instance.subjectId;
      } else if (instance.subjectType === 'deal') {
        taskQuery.dealId = instance.subjectId;
      }

      await TaskModel.updateMany(taskQuery, { assignedTo: config.userId });
    }

    return {
      success: true,
      result: {
        previousOwner,
        newOwner: config.userId,
        tasksReassigned: config.reassignTasks || false,
        subjectType: instance.subjectType,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to assign owner',
    };
  }
}

/**
 * Execute schedule_event step (sends scheduling link or creates event with attendee)
 */
async function executeScheduleEvent(
  config: ScheduleEventConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  try {
    const { EventModel } = await import('../../models/schemas/event.schema');

    const title = resolveVariables(config.title || 'Scheduled Event', context);
    const description = config.description ? resolveVariables(config.description, context) : undefined;

    // For now, create an event and mark it as needing scheduling
    // In a full implementation, this would integrate with a scheduling service
    const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // Default to tomorrow
    const durationMs = (config.durationMinutes || 30) * 60 * 1000;
    const endAt = new Date(startAt.getTime() + durationMs);

    const eventData: any = {
      organizationId: instance.organizationId,
      title,
      description,
      startAt,
      endAt,
      allDay: false,
      status: 'tentative', // Needs confirmation
      createdBy: instance.ownerId || instance.organizationId,
      metadata: {
        workflowInstanceId: instance._id.toString(),
        workflowStepId: instance.steps[instance.currentStepIndex]?.stepId,
        schedulingLinkId: config.schedulingLinkId,
        needsScheduling: true,
      },
    };

    // Link to subject and optionally invite them
    if (instance.subjectType === 'contact') {
      eventData.contactId = instance.subjectId;
      if (config.inviteSubject) {
        const contactAttrs = context.contact?.attributes as Record<string, unknown> | undefined;
        eventData.attendees = [{
          email: (contactAttrs?.email as string) || '',
          name: context.contact?.fullName as string,
          status: 'pending',
        }];
      }
    } else if (instance.subjectType === 'lead') {
      eventData.leadId = instance.subjectId;
      if (config.inviteSubject) {
        const leadAttrs = context.lead?.attributes as Record<string, unknown> | undefined;
        eventData.attendees = [{
          email: (leadAttrs?.email as string) || '',
          name: `${leadAttrs?.firstName || ''} ${leadAttrs?.lastName || ''}`.trim(),
          status: 'pending',
        }];
      }
    }

    const event = await EventModel.create(eventData);

    return {
      success: true,
      result: {
        eventId: event._id.toString(),
        title: event.title,
        status: 'tentative',
        schedulingLinkId: config.schedulingLinkId,
        inviteSubject: config.inviteSubject,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to schedule event',
    };
  }
}

/**
 * Execute webhook step
 */
async function executeWebhook(
  config: WebhookConfig,
  context: ResolvedContext,
  instance: any
): Promise<StepExecutionResult> {
  if (!config.url) {
    return { success: false, error: 'Webhook URL is required' };
  }

  try {
    const url = resolveVariables(config.url, context);
    const method = config.method || 'POST';

    // Resolve variables in headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.headers) {
      for (const [key, value] of Object.entries(config.headers)) {
        headers[key] = resolveVariables(value, context);
      }
    }

    // Build request body
    let body: string | undefined;
    if (config.body) {
      body = resolveVariables(config.body, context);
    } else if (method !== 'GET') {
      // Default body with workflow context
      body = JSON.stringify({
        workflowInstanceId: instance._id.toString(),
        subjectType: instance.subjectType,
        subjectId: instance.subjectId.toString(),
        organizationId: instance.organizationId.toString(),
        subject: context.subject,
        contact: context.contact,
        lead: context.lead,
        timestamp: new Date().toISOString(),
      });
    }

    const fetchOptions: RequestInit = {
      method,
      headers,
    };

    if (body && method !== 'GET') {
      fetchOptions.body = body;
    }

    console.log(`[WorkflowExecutor] Calling webhook: ${method} ${url}`);

    const response = await fetch(url, fetchOptions);
    const responseText = await response.text();

    let responseData: any;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }

    if (!response.ok) {
      return {
        success: false,
        error: `Webhook returned ${response.status}: ${responseText.substring(0, 200)}`,
      };
    }

    return {
      success: true,
      result: {
        url,
        method,
        statusCode: response.status,
        response: responseData,
        calledAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to call webhook',
    };
  }
}

/**
 * Advance workflow to the next step
 */
async function advanceToNextStep(instance: any): Promise<void> {
  const nextIndex = instance.currentStepIndex + 1;

  if (nextIndex >= instance.steps.length) {
    // Workflow complete
    instance.status = 'completed';
    instance.completedAt = new Date();
    console.log(`[WorkflowExecutor] Workflow ${instance._id} completed`);
  } else {
    // Move to next step
    instance.currentStepIndex = nextIndex;
    instance.steps[nextIndex].status = 'in_progress';
    instance.steps[nextIndex].startedAt = new Date();
    console.log(`[WorkflowExecutor] Workflow ${instance._id} advanced to step ${nextIndex}`);
  }
}

export default processWorkflowSteps;
