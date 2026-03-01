import mongoose, { Schema, Document } from 'mongoose';

export type ExportType = 'contacts' | 'invoices' | 'payments' | 'leads' | 'events' | 'tasks' | 'full';
export type ExportFormat = 'csv' | 'json';
export type ExportStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'expired';

export interface DataExportDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  exportType: ExportType;
  format: ExportFormat;
  status: ExportStatus;
  // Filters applied
  filters?: Record<string, unknown>;
  dateRange?: {
    startDate: Date;
    endDate: Date;
  };
  // File info
  fileName?: string;
  storagePath?: string; // GCS path
  fileSizeBytes?: number;
  recordCount?: number;
  // Execution
  requestedBy: mongoose.Types.ObjectId;
  startedAt?: Date;
  completedAt?: Date;
  expiresAt?: Date; // When the download link expires
  // Error handling
  error?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const DataExportSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    exportType: {
      type: String,
      required: true,
      enum: ['contacts', 'invoices', 'payments', 'leads', 'events', 'tasks', 'full'],
    },
    format: {
      type: String,
      required: true,
      enum: ['csv', 'json'],
      default: 'csv',
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'processing', 'completed', 'failed', 'expired'],
      default: 'pending',
    },
    filters: { type: Schema.Types.Mixed },
    dateRange: {
      startDate: { type: Date },
      endDate: { type: Date },
    },
    fileName: { type: String },
    storagePath: { type: String },
    fileSizeBytes: { type: Number },
    recordCount: { type: Number },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    expiresAt: { type: Date },
    error: { type: String },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
DataExportSchema.index({ organizationId: 1, createdAt: -1 });
DataExportSchema.index({ organizationId: 1, status: 1 });
DataExportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

export const DataExportModel = mongoose.model<DataExportDoc>('DataExport', DataExportSchema);
