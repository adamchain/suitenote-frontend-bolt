import {
  IntegrationConfigModel,
  IntegrationConfigDoc,
  IntegrationProvider,
  IntegrationStatus,
} from '../models/schemas/integrationConfig.schema';
import { DataExportModel, DataExportDoc, ExportType, ExportFormat } from '../models/schemas/dataExport.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { PaymentModel } from '../models/schemas/payment.schema';
import { LeadModel } from '../models/schemas/lead.schema';
import { EventModel } from '../models/schemas/event.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';

// ============ Interfaces ============

interface SetupIntegrationInput {
  organizationId: string;
  provider: IntegrationProvider;
  credentials: Record<string, unknown>;
  scope?: string[];
  settings?: Record<string, unknown>;
}

interface RequestExportInput {
  organizationId: string;
  exportType: ExportType;
  format: ExportFormat;
  filters?: Record<string, unknown>;
  dateRange?: { startDate: Date; endDate: Date };
  requestedBy: string;
}

class IntegrationService {
  // ============ Integration Configuration ============

  async setupIntegration(input: SetupIntegrationInput, actorId: string): Promise<IntegrationConfigDoc> {
    // Check if integration already exists
    const existing = await IntegrationConfigModel.findOne({
      organizationId: input.organizationId,
      provider: input.provider,
    });

    if (existing) {
      // Update existing
      existing.credentials = input.credentials;
      existing.scope = input.scope || [];
      existing.settings = input.settings || {};
      existing.status = 'active';
      existing.connectedAt = new Date();
      existing.connectedBy = actorId as any;
      existing.errorCount = 0;
      existing.lastError = undefined;
      await existing.save();

      await auditService.log({
        organizationId: input.organizationId,
        actorId,
        actorType: 'user',
        action: 'integration.update',
        entityType: 'integration_config',
        entityId: existing._id.toString(),
        metadata: { provider: input.provider },
      });

      return existing;
    }

    // Create new
    const integration = await IntegrationConfigModel.create({
      organizationId: input.organizationId,
      provider: input.provider,
      credentials: input.credentials,
      scope: input.scope || [],
      settings: input.settings || {},
      status: 'active',
      connectedAt: new Date(),
      connectedBy: actorId,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'integration.setup',
      entityType: 'integration_config',
      entityId: integration._id.toString(),
      metadata: { provider: input.provider },
    });

    return integration;
  }

  async getIntegrations(organizationId: string): Promise<IntegrationConfigDoc[]> {
    return IntegrationConfigModel.find({ organizationId })
      .select('-credentials') // Never return credentials
      .sort({ provider: 1 })
      .exec();
  }

  async getIntegrationByProvider(
    organizationId: string,
    provider: IntegrationProvider
  ): Promise<IntegrationConfigDoc | null> {
    return IntegrationConfigModel.findOne({ organizationId, provider }).select('-credentials');
  }

  async getIntegrationWithCredentials(
    organizationId: string,
    provider: IntegrationProvider
  ): Promise<IntegrationConfigDoc | null> {
    // Only for internal use - includes credentials
    return IntegrationConfigModel.findOne({ organizationId, provider });
  }

  async updateIntegrationSettings(
    organizationId: string,
    provider: IntegrationProvider,
    settings: Record<string, unknown>,
    actorId: string
  ): Promise<IntegrationConfigDoc> {
    const integration = await IntegrationConfigModel.findOne({ organizationId, provider });
    if (!integration) throw new NotFoundError('Integration');

    integration.settings = { ...integration.settings, ...settings };
    await integration.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'integration.settings_update',
      entityType: 'integration_config',
      entityId: integration._id.toString(),
      metadata: { provider, settings },
    });

    // Remove credentials before returning
    const result = integration.toJSON() as Record<string, unknown>;
    delete result.credentials;
    return result as any;
  }

  async disableIntegration(
    organizationId: string,
    provider: IntegrationProvider,
    actorId: string
  ): Promise<IntegrationConfigDoc> {
    const integration = await IntegrationConfigModel.findOne({ organizationId, provider });
    if (!integration) throw new NotFoundError('Integration');

    integration.status = 'disabled';
    await integration.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'integration.disable',
      entityType: 'integration_config',
      entityId: integration._id.toString(),
      metadata: { provider },
    });

    return integration;
  }

  async deleteIntegration(
    organizationId: string,
    provider: IntegrationProvider,
    actorId: string
  ): Promise<void> {
    const result = await IntegrationConfigModel.deleteOne({ organizationId, provider });
    if (result.deletedCount === 0) throw new NotFoundError('Integration');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'integration.delete',
      entityType: 'integration_config',
      entityId: 'deleted',
      metadata: { provider },
    });
  }

  // Record integration error (called internally)
  async recordIntegrationError(
    organizationId: string,
    provider: IntegrationProvider,
    error: string
  ): Promise<void> {
    await IntegrationConfigModel.updateOne(
      { organizationId, provider },
      {
        $set: {
          lastError: error,
          lastErrorAt: new Date(),
        },
        $inc: { errorCount: 1 },
      }
    );

    // Auto-disable after too many errors
    const integration = await IntegrationConfigModel.findOne({ organizationId, provider });
    if (integration && integration.errorCount >= 10) {
      integration.status = 'error';
      await integration.save();
    }
  }

  // Record successful sync
  async recordSyncSuccess(
    organizationId: string,
    provider: IntegrationProvider
  ): Promise<void> {
    await IntegrationConfigModel.updateOne(
      { organizationId, provider },
      {
        $set: {
          lastSyncAt: new Date(),
          lastSyncStatus: 'success',
          errorCount: 0,
          status: 'active',
        },
      }
    );
  }

  // ============ Data Export ============

  async requestExport(input: RequestExportInput): Promise<DataExportDoc> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

    const dataExport = await DataExportModel.create({
      organizationId: input.organizationId,
      exportType: input.exportType,
      format: input.format,
      filters: input.filters,
      dateRange: input.dateRange,
      requestedBy: input.requestedBy,
      status: 'pending',
      expiresAt,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId: input.requestedBy,
      actorType: 'user',
      action: 'data_export.request',
      entityType: 'data_export',
      entityId: dataExport._id.toString(),
      metadata: { exportType: input.exportType, format: input.format },
    });

    // In production, this would queue a background job
    // For now, process immediately
    await this.processExport(dataExport._id.toString());

    return DataExportModel.findById(dataExport._id) as any;
  }

  async processExport(exportId: string): Promise<void> {
    const dataExport = await DataExportModel.findById(exportId);
    if (!dataExport) return;

    dataExport.status = 'processing';
    dataExport.startedAt = new Date();
    await dataExport.save();

    try {
      let data: any[] = [];
      const organizationId = dataExport.organizationId.toString();
      const dateFilter = dataExport.dateRange
        ? {
            createdAt: {
              $gte: dataExport.dateRange.startDate,
              $lte: dataExport.dateRange.endDate,
            },
          }
        : {};

      switch (dataExport.exportType) {
        case 'contacts':
          data = await ContactModel.find({ organizationId, ...dateFilter }).lean();
          break;
        case 'invoices':
          data = await InvoiceModel.find({ organizationId, ...dateFilter }).lean();
          break;
        case 'payments':
          data = await PaymentModel.find({ organizationId, ...dateFilter }).lean();
          break;
        case 'leads':
          data = await LeadModel.find({ organizationId, ...dateFilter }).lean();
          break;
        case 'events':
          data = await EventModel.find({ organizationId, ...dateFilter }).lean();
          break;
        case 'tasks':
          data = await TaskModel.find({ organizationId, ...dateFilter }).lean();
          break;
        case 'full':
          // Combine all data types
          const [contacts, invoices, payments, leads, events, tasks] = await Promise.all([
            ContactModel.find({ organizationId, ...dateFilter }).lean(),
            InvoiceModel.find({ organizationId, ...dateFilter }).lean(),
            PaymentModel.find({ organizationId, ...dateFilter }).lean(),
            LeadModel.find({ organizationId, ...dateFilter }).lean(),
            EventModel.find({ organizationId, ...dateFilter }).lean(),
            TaskModel.find({ organizationId, ...dateFilter }).lean(),
          ]);
          data = { contacts, invoices, payments, leads, events, tasks } as any;
          break;
      }

      // Generate file content
      let content: string;
      let fileName: string;

      if (dataExport.format === 'json') {
        content = JSON.stringify(data, null, 2);
        fileName = `${dataExport.exportType}_export_${Date.now()}.json`;
      } else {
        // CSV format
        if (Array.isArray(data) && data.length > 0) {
          const headers = Object.keys(this.flattenObject(data[0]));
          const rows = data.map((item) => {
            const flat = this.flattenObject(item);
            return headers.map((h) => this.csvEscape(flat[h])).join(',');
          });
          content = [headers.join(','), ...rows].join('\n');
        } else {
          content = '';
        }
        fileName = `${dataExport.exportType}_export_${Date.now()}.csv`;
      }

      // In production, upload to GCS and store path
      // For now, store the content in metadata (not recommended for large exports)
      dataExport.fileName = fileName;
      dataExport.fileSizeBytes = Buffer.byteLength(content, 'utf8');
      dataExport.recordCount = Array.isArray(data) ? data.length : 0;
      dataExport.status = 'completed';
      dataExport.completedAt = new Date();
      dataExport.metadata = { content }; // In production, remove this and use GCS

      await dataExport.save();
    } catch (error) {
      dataExport.status = 'failed';
      dataExport.error = error instanceof Error ? error.message : 'Unknown error';
      await dataExport.save();
    }
  }

  private flattenObject(obj: any, prefix = ''): Record<string, any> {
    const result: Record<string, any> = {};

    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const newKey = prefix ? `${prefix}.${key}` : key;
        if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key]) && !(obj[key] instanceof Date)) {
          Object.assign(result, this.flattenObject(obj[key], newKey));
        } else if (Array.isArray(obj[key])) {
          result[newKey] = JSON.stringify(obj[key]);
        } else if (obj[key] instanceof Date) {
          result[newKey] = obj[key].toISOString();
        } else {
          result[newKey] = obj[key];
        }
      }
    }

    return result;
  }

  private csvEscape(value: any): string {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  async getExports(organizationId: string, limit: number = 20): Promise<DataExportDoc[]> {
    return DataExportModel.find({ organizationId })
      .select('-metadata.content') // Don't return content in list
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('requestedBy', 'firstName lastName')
      .exec();
  }

  async getExportById(id: string, organizationId: string): Promise<DataExportDoc> {
    const dataExport = await DataExportModel.findOne({ _id: id, organizationId })
      .populate('requestedBy', 'firstName lastName');
    if (!dataExport) throw new NotFoundError('Data export');
    return dataExport;
  }

  async getExportContent(id: string, organizationId: string): Promise<{ content: string; fileName: string; mimeType: string }> {
    const dataExport = await DataExportModel.findOne({ _id: id, organizationId });
    if (!dataExport) throw new NotFoundError('Data export');

    if (dataExport.status !== 'completed') {
      throw new ValidationError('Export is not complete');
    }

    if (dataExport.expiresAt && dataExport.expiresAt < new Date()) {
      throw new ValidationError('Export has expired');
    }

    // In production, fetch from GCS using storagePath
    const content = dataExport.metadata?.content as string || '';
    const mimeType = dataExport.format === 'json' ? 'application/json' : 'text/csv';

    return {
      content,
      fileName: dataExport.fileName || 'export',
      mimeType,
    };
  }

  // ============ Provider-specific helpers ============

  // Validate Stripe API key
  async validateStripeKey(apiKey: string): Promise<boolean> {
    // In production, make a test API call to Stripe
    return apiKey.startsWith('sk_');
  }

  // Validate SendGrid API key
  async validateSendGridKey(apiKey: string): Promise<boolean> {
    // In production, make a test API call to SendGrid
    return apiKey.startsWith('SG.');
  }

  // Get integration status summary
  async getIntegrationStatus(organizationId: string): Promise<{
    configured: IntegrationProvider[];
    active: IntegrationProvider[];
    errors: IntegrationProvider[];
  }> {
    const integrations = await IntegrationConfigModel.find({ organizationId }).select('provider status');

    const configured: IntegrationProvider[] = [];
    const active: IntegrationProvider[] = [];
    const errors: IntegrationProvider[] = [];

    for (const int of integrations) {
      configured.push(int.provider);
      if (int.status === 'active') active.push(int.provider);
      if (int.status === 'error') errors.push(int.provider);
    }

    return { configured, active, errors };
  }
}

export const integrationService = new IntegrationService();
