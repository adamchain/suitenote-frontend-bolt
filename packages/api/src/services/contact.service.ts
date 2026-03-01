import { ContactModel, ContactDocument } from '../models/schemas/contact.schema';
import { ContactLifecycleConfigModel } from '../models/schemas/contactLifecycleConfig.schema';
import { ContactNoteModel } from '../models/schemas/contactNote.schema';
import { RelationshipModel } from '../models/schemas/relationship.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { PortalConfigModel } from '../models/schemas/portalConfig.schema';
import { NotFoundError, ValidationError, LimitExceededError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import { trashService } from './trash.service';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { AUDIT_ACTIONS, getPlanLimits } from '@standard/shared';
import type { ContactAttributes, PaginationParams, Address, PlanId } from '@standard/shared';

interface CreateContactInput {
  organizationId: string;
  contactType: string;
  status?: string;
  attributes: ContactAttributes;
}

interface UpdateContactInput {
  contactType?: string;
  attributes?: Partial<ContactAttributes>;
}

interface ContactQuery extends PaginationParams {
  organizationId: string;
  contactType?: string;
  status?: string;
  search?: string;
}

interface CreateNoteInput {
  organizationId: string;
  contactId: string;
  authorId: string;
  content: string;
  isInternal?: boolean;
}

interface CreateRelationshipInput {
  organizationId: string;
  fromEntityType: string;
  fromEntityId: string;
  toEntityType: string;
  toEntityId: string;
  relationshipType: string;
  metadata?: Record<string, unknown>;
}

class ContactService {
  // Create contact
  async create(input: CreateContactInput, actorId: string): Promise<ContactDocument> {
    // Get organization to check plan-specific limits
    const org = await OrganizationModel.findById(input.organizationId).select('subscription').lean();
    const planId = org?.subscription?.planId as PlanId | undefined;
    const planLimits = getPlanLimits(planId);

    // Check usage limits based on plan
    const counters = await UsageCountersModel.findOne({ organizationId: input.organizationId });
    if (counters && counters.contactCount >= planLimits.maxContacts) {
      throw new LimitExceededError(`Contact limit reached for your plan (${planLimits.maxContacts.toLocaleString()} max)`);
    }

    // Get lifecycle config to determine initial state
    const lifecycleConfig = await ContactLifecycleConfigModel.findOne({
      organizationId: input.organizationId,
      contactType: input.contactType,
    });

    // Use provided status if valid, otherwise use initial state from lifecycle config
    let contactStatus = 'new'; // Default fallback
    if (input.status && lifecycleConfig) {
      // Validate the provided status exists in the lifecycle config
      const validStatus = lifecycleConfig.states.find((s) => s.name === input.status);
      if (validStatus) {
        contactStatus = input.status;
      } else {
        // Invalid status provided, fall back to initial state
        const initialState = lifecycleConfig.states.find((s) => s.isInitial);
        if (initialState) {
          contactStatus = initialState.name;
        }
      }
    } else if (input.status) {
      // No lifecycle config but status provided - use it directly
      contactStatus = input.status;
    } else if (lifecycleConfig) {
      // No status provided, use initial state from config
      const initialState = lifecycleConfig.states.find((s) => s.isInitial);
      if (initialState) {
        contactStatus = initialState.name;
      }
    }

    const contact = await ContactModel.create({
      organizationId: input.organizationId,
      contactType: input.contactType,
      status: contactStatus,
      attributes: input.attributes,
    });

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId: input.organizationId },
      { $inc: { contactCount: 1 } }
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.CONTACT_CREATE,
      entityType: 'contact',
      entityId: contact._id.toString(),
      metadata: {
        contactType: input.contactType,
        email: input.attributes.email,
      },
    });

    // Auto-create portal user if enabled and contact has email
    if (input.attributes.email) {
      await this.autoCreatePortalUserIfEnabled(contact, actorId);
    }

    return contact;
  }

  // Auto-create portal user for contact if portal config allows
  private async autoCreatePortalUserIfEnabled(contact: ContactDocument, actorId: string): Promise<void> {
    try {
      const portalConfig = await PortalConfigModel.findOne({
        organizationId: contact.organizationId,
        enabled: true,
        autoCreateOnContactCreate: true,
      });

      if (!portalConfig) return;

      // Import portalConfigService dynamically to avoid circular dependency
      const { portalConfigService } = await import('./portalConfig.service');

      await portalConfigService.createPortalUser(
        {
          organizationId: contact.organizationId.toString(),
          contactId: contact._id.toString(),
          email: contact.attributes.email!,
          portalRoleId: portalConfig.defaultPortalRoleId?.toString(),
          sendWelcomeEmail: portalConfig.notifications?.sendWelcomeEmail ?? true,
        },
        actorId
      );
    } catch (error) {
      // Log error but don't fail contact creation
      console.error('[ContactService] Failed to auto-create portal user:', error);
    }
  }

  // Get contact by ID
  async getById(id: string, organizationId: string): Promise<ContactDocument> {
    const contact = await ContactModel.findOne({ _id: id, organizationId });
    if (!contact) {
      throw new NotFoundError('Contact');
    }
    return contact;
  }

  // Query contacts
  async query(query: ContactQuery): Promise<{ contacts: ContactDocument[]; total: number }> {
    const {
      organizationId,
      contactType,
      status,
      search,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (contactType) {
      filter.contactType = contactType;
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      // Use text search if available, otherwise regex
      filter.$or = [
        { 'attributes.firstName': { $regex: search, $options: 'i' } },
        { 'attributes.lastName': { $regex: search, $options: 'i' } },
        { 'attributes.email': { $regex: search, $options: 'i' } },
        { 'attributes.phone': { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    if (sortBy === 'name') {
      sort['attributes.lastName'] = sortOrder === 'desc' ? -1 : 1;
      sort['attributes.firstName'] = sortOrder === 'desc' ? -1 : 1;
    } else {
      sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    }

    const [contacts, total] = await Promise.all([
      ContactModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      ContactModel.countDocuments(filter),
    ]);

    return { contacts, total };
  }

  // Update contact
  async update(
    id: string,
    organizationId: string,
    input: UpdateContactInput,
    actorId: string
  ): Promise<ContactDocument> {
    const contact = await ContactModel.findOne({ _id: id, organizationId });
    if (!contact) {
      throw new NotFoundError('Contact');
    }

    if (input.contactType !== undefined) {
      contact.contactType = input.contactType;
    }

    if (input.attributes !== undefined) {
      contact.attributes = {
        ...contact.attributes,
        ...input.attributes,
      } as any;
    }

    await contact.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.CONTACT_UPDATE,
      entityType: 'contact',
      entityId: id,
      metadata: { changes: input },
    });

    return contact;
  }

  // Change contact status (lifecycle state transition)
  async changeStatus(
    id: string,
    organizationId: string,
    newStatus: string,
    actorId: string
  ): Promise<ContactDocument> {
    const contact = await ContactModel.findOne({ _id: id, organizationId });
    if (!contact) {
      throw new NotFoundError('Contact');
    }

    // Validate transition is allowed
    const lifecycleConfig = await ContactLifecycleConfigModel.findOne({
      organizationId,
      contactType: contact.contactType,
    });

    if (lifecycleConfig) {
      const currentState = lifecycleConfig.states.find((s) => s.name === contact.status);
      if (currentState && !currentState.allowedTransitions.includes(newStatus)) {
        throw new ValidationError(`Cannot transition from ${contact.status} to ${newStatus}`);
      }

      // Verify new status exists
      const newState = lifecycleConfig.states.find((s) => s.name === newStatus);
      if (!newState) {
        throw new ValidationError(`Invalid status: ${newStatus}`);
      }
    }

    const oldStatus = contact.status;
    contact.status = newStatus;
    await contact.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.CONTACT_STATE_CHANGE,
      entityType: 'contact',
      entityId: id,
      metadata: { oldStatus, newStatus },
    });

    return contact;
  }

  // Delete contact (soft delete - moves to trash)
  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const contact = await ContactModel.findOne({ _id: id, organizationId });
    if (!contact) {
      throw new NotFoundError('Contact');
    }

    // Get related data for potential restore
    const notes = await ContactNoteModel.find({ contactId: id }).lean();
    const relationships = await RelationshipModel.find({
      organizationId,
      $or: [
        { fromEntityType: 'contact', fromEntityId: id },
        { toEntityType: 'contact', toEntityId: id },
      ],
    }).lean();

    // Create display name for trash
    const displayName = `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() ||
                        contact.attributes.email ||
                        `Contact ${id.slice(-6)}`;

    // Move to trash
    await trashService.moveToTrash({
      organizationId,
      entityType: 'contact',
      entityId: id,
      entityData: contact.toObject() as unknown as Record<string, unknown>,
      relatedData: {
        notes,
        relationships,
      },
      displayName,
      deletedBy: actorId,
    });

    // Delete related data
    await ContactNoteModel.deleteMany({ contactId: id });
    await RelationshipModel.deleteMany({
      organizationId,
      $or: [
        { fromEntityType: 'contact', fromEntityId: id },
        { toEntityType: 'contact', toEntityId: id },
      ],
    });

    await contact.deleteOne();

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { contactCount: -1 } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.CONTACT_DELETE,
      entityType: 'contact',
      entityId: id,
      metadata: {
        contactType: contact.contactType,
        email: contact.attributes.email,
        movedToTrash: true,
      },
    });
  }

  // ============ Notes ============

  // Add note to contact
  async addNote(input: CreateNoteInput): Promise<any> {
    // Verify contact exists
    const contact = await ContactModel.findOne({
      _id: input.contactId,
      organizationId: input.organizationId,
    });
    if (!contact) {
      throw new NotFoundError('Contact');
    }

    const note = await ContactNoteModel.create({
      organizationId: input.organizationId,
      contactId: input.contactId,
      authorId: input.authorId,
      content: input.content,
      isInternal: input.isInternal ?? true,
    });

    return note;
  }

  // Get notes for contact
  async getNotes(
    contactId: string,
    organizationId: string,
    includeInternal: boolean = true
  ): Promise<any[]> {
    const filter: any = { organizationId, contactId };
    if (!includeInternal) {
      filter.isInternal = false;
    }

    return ContactNoteModel.find(filter)
      .sort({ createdAt: -1 })
      .populate('authorId', 'firstName lastName')
      .exec();
  }

  // Delete note
  async deleteNote(
    noteId: string,
    contactId: string,
    organizationId: string
  ): Promise<void> {
    const result = await ContactNoteModel.deleteOne({
      _id: noteId,
      contactId,
      organizationId,
    });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Note');
    }
  }

  // ============ Relationships ============

  // Create relationship
  async createRelationship(input: CreateRelationshipInput, actorId: string): Promise<any> {
    // Verify the entities exist if they are contacts
    if (input.fromEntityType === 'contact') {
      const contact = await ContactModel.findOne({
        _id: input.fromEntityId,
        organizationId: input.organizationId,
      });
      if (!contact) {
        throw new NotFoundError('From contact');
      }
    }

    if (input.toEntityType === 'contact') {
      const contact = await ContactModel.findOne({
        _id: input.toEntityId,
        organizationId: input.organizationId,
      });
      if (!contact) {
        throw new NotFoundError('To contact');
      }
    }

    try {
      const relationship = await RelationshipModel.create(input);
      return relationship;
    } catch (error: any) {
      if (error.code === 11000) {
        throw new ConflictError('Relationship already exists');
      }
      throw error;
    }
  }

  // Get relationships for entity
  async getRelationships(
    entityType: string,
    entityId: string,
    organizationId: string
  ): Promise<any[]> {
    return RelationshipModel.find({
      organizationId,
      $or: [
        { fromEntityType: entityType, fromEntityId: entityId },
        { toEntityType: entityType, toEntityId: entityId },
      ],
    }).exec();
  }

  // Delete relationship
  async deleteRelationship(
    relationshipId: string,
    organizationId: string
  ): Promise<void> {
    const result = await RelationshipModel.deleteOne({
      _id: relationshipId,
      organizationId,
    });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Relationship');
    }
  }

  // ============ Lifecycle Configuration ============

  // Get lifecycle configs for organization
  async getLifecycleConfigs(organizationId: string): Promise<any[]> {
    return ContactLifecycleConfigModel.find({ organizationId }).exec();
  }

  // Get lifecycle config for contact type
  async getLifecycleConfig(organizationId: string, contactType: string): Promise<any> {
    const config = await ContactLifecycleConfigModel.findOne({
      organizationId,
      contactType,
    });
    if (!config) {
      throw new NotFoundError('Lifecycle configuration');
    }
    return config;
  }

  // Create or update lifecycle config
  async upsertLifecycleConfig(
    organizationId: string,
    contactType: string,
    states: any[],
    actorId: string
  ): Promise<any> {
    const config = await ContactLifecycleConfigModel.findOneAndUpdate(
      { organizationId, contactType },
      { $set: { states } },
      { new: true, upsert: true }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'contact_lifecycle.update',
      entityType: 'contact_lifecycle_config',
      entityId: config._id.toString(),
      metadata: { contactType, stateCount: states.length },
    });

    return config;
  }

  // ============ Stats ============

  // Get contact counts by type
  async getCountsByType(organizationId: string): Promise<Map<string, number>> {
    const results = await ContactModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$contactType', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id, r.count);
    });

    return countMap;
  }

  // Get contact counts by status
  async getCountsByStatus(organizationId: string, contactType?: string): Promise<Map<string, number>> {
    const match: any = { organizationId: organizationId };
    if (contactType) {
      match.contactType = contactType;
    }

    const results = await ContactModel.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id, r.count);
    });

    return countMap;
  }
}

export const contactService = new ContactService();
