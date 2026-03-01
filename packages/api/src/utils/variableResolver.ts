/**
 * Variable Resolver for Workflow Automation
 *
 * Resolves placeholders like {{contact.firstName}}, {{organization.displayName}}, etc.
 * from workflow context (subject entity, organization, user, etc.)
 */

import mongoose from 'mongoose';

export interface WorkflowContext {
  organizationId: string;
  subjectType: string;
  subjectId: string;
  ownerId?: string;
  metadata?: Record<string, unknown>;
  previousStepResult?: Record<string, unknown>;
}

export interface ResolvedContext {
  contact?: Record<string, unknown>;
  lead?: Record<string, unknown>;
  deal?: Record<string, unknown>;
  asset?: Record<string, unknown>;
  task?: Record<string, unknown>;
  project?: Record<string, unknown>;
  ticket?: Record<string, unknown>;
  subject?: Record<string, unknown>; // Generic subject reference
  organization?: Record<string, unknown>;
  owner?: Record<string, unknown>;
  previousStep?: Record<string, unknown>;
  custom?: Record<string, unknown>; // Custom module record
  now?: Date;
  metadata?: Record<string, unknown>;
}

/**
 * Load context data from database for variable resolution
 */
export async function loadWorkflowContext(context: WorkflowContext): Promise<ResolvedContext> {
  const resolved: ResolvedContext = {
    now: new Date(),
    metadata: context.metadata,
    previousStep: context.previousStepResult,
  };

  // Load organization
  const { OrganizationModel } = await import('../models/schemas/organization.schema');
  const org = await OrganizationModel.findById(context.organizationId).lean() as any;
  if (org) {
    resolved.organization = {
      _id: org._id.toString(),
      name: org.legalName,
      displayName: org.displayName || org.legalName,
      email: org.billingEmail || org.settings?.billingEmail,
      phone: org.phone,
      address: org.address,
      website: org.website,
    };
  }

  // Load owner if present
  if (context.ownerId) {
    const { UserModel } = await import('../models/schemas/user.schema');
    const owner = await UserModel.findById(context.ownerId).lean() as any;
    if (owner) {
      resolved.owner = {
        _id: owner._id.toString(),
        firstName: owner.firstName,
        lastName: owner.lastName,
        fullName: `${owner.firstName} ${owner.lastName}`,
        email: owner.email,
        phone: owner.phone || owner.attributes?.phone,
      };
    }
  }

  // Load subject based on type
  const subjectId = context.subjectId;

  switch (context.subjectType) {
    case 'contact': {
      const { ContactModel } = await import('../models/schemas/contact.schema');
      const contact = await ContactModel.findById(subjectId).lean() as any;
      if (contact) {
        const attrs = contact.attributes || contact;
        const contactData = {
          _id: contact._id.toString(),
          firstName: attrs.firstName,
          lastName: attrs.lastName,
          fullName: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
          email: attrs.email,
          phone: attrs.phone,
          company: attrs.company,
          state: contact.status || contact.state,
          source: contact.source,
          ...flattenCustomFields(attrs.customFields),
        };
        resolved.contact = contactData;
        resolved.subject = contactData;
      }
      break;
    }

    case 'asset': {
      const { AssetModel } = await import('../models/schemas/asset.schema');
      const asset = await AssetModel.findById(subjectId).lean() as any;
      if (asset) {
        const assetData = {
          _id: asset._id.toString(),
          name: asset.name,
          assetNumber: asset.code, // 'code' is the serial/VIN field
          type: asset.assetTypeId?.toString(),
          status: asset.status,
          value: asset.currentValue || asset.purchasePrice,
          ...flattenCustomFields(asset.attributes),
        };
        resolved.asset = assetData;
        resolved.subject = assetData;
      }
      break;
    }

    case 'lead':
    case 'deal': {
      // For CRM entities stored in sales module
      try {
        const { LeadModel } = await import('../models/schemas/lead.schema');
        const lead = await LeadModel.findById(subjectId).lean() as any;
        if (lead) {
          const attrs = lead.attributes || lead;
          const leadData = {
            _id: lead._id.toString(),
            // Include individual attributes for template variables
            firstName: attrs.firstName,
            lastName: attrs.lastName,
            email: attrs.email,
            phone: attrs.phone,
            company: attrs.company,
            // Computed fields
            name: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
            fullName: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
            value: lead.dealValue || lead.qualificationScore,
            stage: lead.stageId?.toString(),
            status: lead.status || (lead.convertedToContactId ? 'converted' : 'active'),
            source: lead.source,
            ...flattenCustomFields(attrs.customFields),
          };
          if (context.subjectType === 'lead') {
            resolved.lead = leadData;
          } else {
            resolved.deal = leadData;
          }
          resolved.subject = leadData;
          // Also populate contact for lead workflows so {{contact.firstName}} works
          resolved.contact = leadData;
        }
      } catch {
        // Lead model might not exist or be different
      }
      break;
    }

    case 'task': {
      const { TaskModel } = await import('../models/schemas/task.schema');
      const task = await TaskModel.findById(subjectId).lean() as any;
      if (task) {
        const taskData = {
          _id: task._id.toString(),
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          dueAt: task.dueAt,
          completedAt: task.completedAt,
        };
        resolved.task = taskData;
        resolved.subject = taskData;

        // Try to resolve linked entity for contact/lead variables
        if (task.leadId) {
          const { LeadModel } = await import('../models/schemas/lead.schema');
          const lead = await LeadModel.findById(task.leadId).lean() as any;
          if (lead) {
            const attrs = lead.attributes || lead;
            const leadData = {
              _id: lead._id.toString(),
              firstName: attrs.firstName,
              lastName: attrs.lastName,
              email: attrs.email,
              phone: attrs.phone,
              company: attrs.company,
              fullName: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
            };
            resolved.lead = leadData;
            resolved.contact = leadData;
          }
        } else if (task.contactId) {
          const { ContactModel } = await import('../models/schemas/contact.schema');
          const contact = await ContactModel.findById(task.contactId).lean() as any;
          if (contact) {
            const attrs = contact.attributes || contact;
            const contactData = {
              _id: contact._id.toString(),
              firstName: attrs.firstName,
              lastName: attrs.lastName,
              email: attrs.email,
              phone: attrs.phone,
              company: attrs.company,
              fullName: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
            };
            resolved.contact = contactData;
          }
        }
      }
      break;
    }

    case 'project': {
      const { ProjectModel } = await import('../models/schemas/project.schema');
      const project = await ProjectModel.findById(subjectId).lean() as any;
      if (project) {
        const projectData = {
          _id: project._id.toString(),
          name: project.name,
          description: project.description,
          status: project.status,
          startDate: project.startDate,
          targetDate: project.targetDate,
          completedAt: project.completedAt,
          progressPercent: project.progressPercent,
        };
        resolved.project = projectData;
        resolved.subject = projectData;

        // Try to resolve linked contact for contact variables
        if (project.contactId) {
          const { ContactModel } = await import('../models/schemas/contact.schema');
          const contact = await ContactModel.findById(project.contactId).lean() as any;
          if (contact) {
            const attrs = contact.attributes || contact;
            const contactData = {
              _id: contact._id.toString(),
              firstName: attrs.firstName,
              lastName: attrs.lastName,
              email: attrs.email,
              phone: attrs.phone,
              company: attrs.company,
              fullName: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
            };
            resolved.contact = contactData;
          }
        }
      }
      break;
    }

    case 'ticket': {
      const { TicketModel } = await import('../models/schemas/ticket.schema');
      const ticket = await TicketModel.findById(subjectId).lean() as any;
      if (ticket) {
        const ticketData = {
          _id: ticket._id.toString(),
          ticketNumber: ticket.ticketNumber,
          subject: ticket.subject,
          description: ticket.description,
          status: ticket.status,
          priority: ticket.priority,
          requesterName: ticket.requesterName,
          requesterEmail: ticket.requesterEmail,
        };
        resolved.ticket = ticketData;
        resolved.subject = ticketData;

        // Try to resolve linked contact for contact variables
        if (ticket.contactId) {
          const { ContactModel } = await import('../models/schemas/contact.schema');
          const contact = await ContactModel.findById(ticket.contactId).lean() as any;
          if (contact) {
            const attrs = contact.attributes || contact;
            const contactData = {
              _id: contact._id.toString(),
              firstName: attrs.firstName,
              lastName: attrs.lastName,
              email: attrs.email,
              phone: attrs.phone,
              company: attrs.company,
              fullName: `${attrs.firstName || ''} ${attrs.lastName || ''}`.trim(),
            };
            resolved.contact = contactData;
          }
        }
      }
      break;
    }

    default: {
      // Custom module - try to load from custom records
      try {
        const { CustomModuleRecordModel } = await import('../models/schemas/customModuleRecord.schema');
        const record = await CustomModuleRecordModel.findById(subjectId).lean() as any;
        if (record) {
          const customData = {
            _id: record._id.toString(),
            name: record.displayName || record.data?.name || record._id.toString(),
            ...flattenCustomFields(record.data),
          };
          resolved.custom = customData;
          resolved.subject = customData;
        }
      } catch {
        // Custom module model might not exist
      }
      break;
    }
  }

  return resolved;
}

/**
 * Flatten custom fields for easy variable access
 * Converts { fieldKey: { value: 'x' } } to { fieldKey: 'x' }
 */
function flattenCustomFields(customFields?: Record<string, unknown>): Record<string, unknown> {
  if (!customFields) return {};

  const flattened: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(customFields)) {
    if (value && typeof value === 'object' && 'value' in value) {
      flattened[key] = (value as { value: unknown }).value;
    } else {
      flattened[key] = value;
    }
  }
  return flattened;
}

/**
 * Resolve a single variable path like "contact.firstName"
 * Also supports simple names like "firstName" by checking subject, contact, lead, etc.
 */
function resolveVariablePath(context: ResolvedContext, path: string): string {
  const parts = path.split('.');
  let current: unknown = context;

  // If path has no dots (simple name like "firstName"), try common sources
  if (parts.length === 1) {
    const simpleName = parts[0];
    // Check in order: subject, contact, lead, deal, asset, task, project, ticket
    const sources = [
      context.subject,
      context.contact,
      context.lead,
      context.deal,
      context.asset,
      context.task,
      context.project,
      context.ticket,
    ];
    for (const source of sources) {
      if (source && simpleName in source) {
        const value = source[simpleName];
        if (value !== null && value !== undefined) {
          if (value instanceof Date) {
            return value.toLocaleDateString();
          }
          return String(value);
        }
      }
    }
    return '';
  }

  for (const part of parts) {
    if (current === null || current === undefined) {
      return '';
    }
    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[part];
    } else {
      return '';
    }
  }

  if (current === null || current === undefined) {
    return '';
  }

  // Format dates
  if (current instanceof Date) {
    return current.toLocaleDateString();
  }

  // Format numbers with currency if looks like money
  if (typeof current === 'number') {
    return current.toString();
  }

  return String(current);
}

/**
 * Resolve all variables in a template string
 * e.g., "Hello {{contact.firstName}}, your case is {{subject.status}}"
 */
export function resolveVariables(template: string, context: ResolvedContext): string {
  if (!template) return template;

  // Match {{variable.path}} patterns
  const variablePattern = /\{\{([^}]+)\}\}/g;

  return template.replace(variablePattern, (match, variablePath) => {
    const trimmedPath = variablePath.trim();
    const resolved = resolveVariablePath(context, trimmedPath);
    return resolved || match; // Keep original if not resolved
  });
}

/**
 * Resolve variables in an object (recursively)
 */
export function resolveVariablesInObject<T>(obj: T, context: ResolvedContext): T {
  if (typeof obj === 'string') {
    return resolveVariables(obj, context) as T;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => resolveVariablesInObject(item, context)) as T;
  }

  if (obj && typeof obj === 'object') {
    const resolved: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      resolved[key] = resolveVariablesInObject(value, context);
    }
    return resolved as T;
  }

  return obj;
}

/**
 * Get recipient email based on config
 */
export async function resolveRecipientEmail(
  recipient: 'contact' | 'owner' | 'custom',
  context: ResolvedContext,
  customEmail?: string
): Promise<string | null> {
  switch (recipient) {
    case 'contact':
      return (context.contact?.email as string) || (context.subject?.email as string) || null;
    case 'owner':
      return (context.owner?.email as string) || null;
    case 'custom':
      return customEmail || null;
    default:
      return null;
  }
}

/**
 * Get available variables for documentation/UI
 */
export function getAvailableVariables(subjectType: string): string[] {
  const common = [
    'organization.name',
    'organization.displayName',
    'organization.email',
    'organization.phone',
    'owner.firstName',
    'owner.lastName',
    'owner.fullName',
    'owner.email',
    'now',
  ];

  const bySubjectType: Record<string, string[]> = {
    contact: [
      'contact.firstName',
      'contact.lastName',
      'contact.fullName',
      'contact.email',
      'contact.phone',
      'contact.company',
      'contact.state',
    ],
    asset: [
      'asset.name',
      'asset.assetNumber',
      'asset.type',
      'asset.status',
      'asset.value',
    ],
    lead: [
      'lead.firstName',
      'lead.lastName',
      'lead.fullName',
      'lead.email',
      'lead.phone',
      'lead.company',
      'lead.name',
      'lead.value',
      'lead.stage',
      'lead.status',
      'lead.source',
      // Also available as contact.* for consistency
      'contact.firstName',
      'contact.lastName',
      'contact.email',
    ],
    deal: [
      'deal.name',
      'deal.value',
      'deal.stage',
      'deal.status',
      'deal.expectedCloseDate',
    ],
    task: [
      'task.title',
      'task.description',
      'task.status',
      'task.priority',
      'task.dueAt',
      // Also includes linked contact/lead variables
      'contact.firstName',
      'contact.lastName',
      'contact.email',
      'lead.firstName',
      'lead.lastName',
      'lead.email',
    ],
    project: [
      'project.name',
      'project.description',
      'project.status',
      'project.startDate',
      'project.targetDate',
      'project.progressPercent',
      // Also includes linked contact variables
      'contact.firstName',
      'contact.lastName',
      'contact.email',
    ],
    ticket: [
      'ticket.ticketNumber',
      'ticket.subject',
      'ticket.description',
      'ticket.status',
      'ticket.priority',
      'ticket.requesterName',
      'ticket.requesterEmail',
      // Also includes linked contact variables
      'contact.firstName',
      'contact.lastName',
      'contact.email',
    ],
  };

  const subjectVars = bySubjectType[subjectType] || [];

  // Always include generic subject reference
  const subject = subjectVars.map(v => v.replace(`${subjectType}.`, 'subject.'));

  return [...common, ...subjectVars, ...subject];
}
