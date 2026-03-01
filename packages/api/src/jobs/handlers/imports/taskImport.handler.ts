/**
 * Task Import Handler
 */

import { TaskModel } from '../../../models/schemas/task.schema';
import { ContactModel } from '../../../models/schemas/contact.schema';
import { UserModel } from '../../../models/schemas/user.schema';
import { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
import * as transforms from '../../../services/import/transforms';
import { mapStatusValue, mapPriorityValue } from '../../../services/import/fieldMapper';

export class TaskImportHandler extends BaseImportHandler {
  entityType = 'tasks';
  requiredFields = ['title'];
  optionalFields = [
    'description', 'dueDate', 'status', 'priority', 'assignedTo',
    'contactEmail', 'category', 'estimatedHours', 'startDate'
  ];

  // Valid status values
  private validStatuses = ['pending', 'in_progress', 'completed', 'blocked'];
  // Valid priority values
  private validPriorities = ['low', 'normal', 'high', 'urgent'];

  /**
   * Validate task record
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Title is required
    if (!record.title || String(record.title).trim() === '') {
      errors.push('Task title is required');
    }

    // Validate date if present
    if (record.dueDate) {
      const parsed = transforms.parseDate(record.dueDate);
      if (!parsed) {
        warnings.push('Could not parse due date');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Find duplicate task by title and due date
   */
  async findDuplicate(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any | null> {
    const { organizationId } = context;

    // Try to match by exact title
    const existing = await TaskModel.findOne({
      organizationId,
      title: { $regex: new RegExp(`^${record.title}$`, 'i') },
    });

    return existing;
  }

  /**
   * Create a new task
   */
  async create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const { organizationId, userId, job } = context;

    // Look up contact if email provided
    let contactId = null;
    if (record.contactEmail) {
      const contact = await ContactModel.findOne({
        organizationId,
        'attributes.email': transforms.normalizeEmail(record.contactEmail),
      });
      if (contact) {
        contactId = contact._id;
      }
    }

    // Look up assigned user
    let assignedUserId = job.options.assignToUser || null;
    if (!assignedUserId && record.assignedTo) {
      const user = await UserModel.findOne({
        organizationId,
        $or: [
          { 'profile.firstName': { $regex: new RegExp(record.assignedTo, 'i') } },
          { email: { $regex: new RegExp(record.assignedTo, 'i') } },
          { 'profile.lastName': { $regex: new RegExp(record.assignedTo, 'i') } },
        ],
      });
      if (user) {
        assignedUserId = user._id;
      }
    }

    // Map status value
    let status = job.options.taskStatus || 'pending';
    if (record.status) {
      const mappedStatus = mapStatusValue(record.status, 'tasks', job.sourcePlatform);
      if (this.validStatuses.includes(mappedStatus)) {
        status = mappedStatus;
      }
    }

    // Map priority value
    let priority = 'normal';
    if (record.priority) {
      const mappedPriority = mapPriorityValue(record.priority, job.sourcePlatform);
      if (this.validPriorities.includes(mappedPriority)) {
        priority = mappedPriority;
      }
    }

    // Build task data
    const taskData: Record<string, any> = {
      organizationId,
      title: record.title,
      description: record.description || '',
      status,
      priority,
      dueDate: record.dueDate ? transforms.parseDate(record.dueDate) : null,
      startDate: record.startDate ? transforms.parseDate(record.startDate) : null,
      estimatedHours: record.estimatedHours ? transforms.parseNumber(record.estimatedHours) : null,
      category: record.category || null,
      createdBy: userId,
    };

    if (contactId) {
      taskData.contactId = contactId;
    }

    if (assignedUserId) {
      taskData.assignedTo = assignedUserId;
    }

    // Create task
    const task = await TaskModel.create(taskData);

    return task;
  }

  /**
   * Update an existing task
   */
  async update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const updates: Record<string, any> = {};

    if (record.description) {
      updates.description = record.description;
    }
    if (record.dueDate) {
      updates.dueDate = transforms.parseDate(record.dueDate);
    }
    if (record.startDate) {
      updates.startDate = transforms.parseDate(record.startDate);
    }
    if (record.status) {
      const mappedStatus = mapStatusValue(record.status, 'tasks', context.job.sourcePlatform);
      if (this.validStatuses.includes(mappedStatus)) {
        updates.status = mappedStatus;
      }
    }
    if (record.priority) {
      const mappedPriority = mapPriorityValue(record.priority, context.job.sourcePlatform);
      if (this.validPriorities.includes(mappedPriority)) {
        updates.priority = mappedPriority;
      }
    }
    if (record.estimatedHours) {
      updates.estimatedHours = transforms.parseNumber(record.estimatedHours);
    }
    if (record.category) {
      updates.category = record.category;
    }

    if (Object.keys(updates).length > 0) {
      await TaskModel.updateOne({ _id: existing._id }, { $set: updates });
    }

    return existing;
  }
}

// Export singleton instance
export const taskImportHandler = new TaskImportHandler();
