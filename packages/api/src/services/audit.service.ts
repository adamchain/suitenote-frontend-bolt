import { AuditLogModel } from '../models/schemas/auditLog.schema';
import type { PaginationParams } from '@standard/shared';

interface AuditLogInput {
  organizationId: string;
  actorId: string;
  actorType: 'user' | 'external_user' | 'system';
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

interface AuditLogQuery extends PaginationParams {
  organizationId: string;
  actorId?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  startDate?: Date;
  endDate?: Date;
}

class AuditService {
  // Create audit log entry
  async log(input: AuditLogInput): Promise<void> {
    try {
      await AuditLogModel.create({
        organizationId: input.organizationId,
        actorId: input.actorId,
        actorType: input.actorType,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata || {},
        ipAddress: input.ipAddress,
      });
    } catch (error) {
      // Log error but don't throw - audit logging should not break the main flow
      console.error('Failed to create audit log:', error);
    }
  }

  // Query audit logs
  async query(query: AuditLogQuery): Promise<{ logs: any[]; total: number }> {
    const {
      organizationId,
      actorId,
      entityType,
      entityId,
      action,
      startDate,
      endDate,
      page = 1,
      limit = 20,
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (actorId) {
      filter.actorId = actorId;
    }

    if (entityType) {
      filter.entityType = entityType;
    }

    if (entityId) {
      filter.entityId = entityId;
    }

    if (action) {
      filter.action = action;
    }

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = startDate;
      }
      if (endDate) {
        filter.createdAt.$lte = endDate;
      }
    }

    const [logs, total] = await Promise.all([
      AuditLogModel.find(filter)
        .sort({ createdAt: sortOrder === 'desc' ? -1 : 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      AuditLogModel.countDocuments(filter),
    ]);

    return { logs, total };
  }

  // Get logs for a specific entity
  async getEntityHistory(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<any[]> {
    return AuditLogModel.find({
      organizationId,
      entityType,
      entityId,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();
  }
}

export const auditService = new AuditService();
