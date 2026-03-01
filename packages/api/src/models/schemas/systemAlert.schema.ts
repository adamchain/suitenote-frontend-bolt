import mongoose, { Schema, Document } from 'mongoose';

export interface SystemAlert {
  _id: mongoose.Types.ObjectId;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'maintenance';
  isActive: boolean;
  startAt?: Date;
  endAt?: Date;
  dismissible: boolean;
  showOnPortal: boolean; // Also show on client portal
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SystemAlertDocument extends Omit<SystemAlert, '_id'>, Document {}

const SystemAlertSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    type: {
      type: String,
      required: true,
      enum: ['info', 'warning', 'error', 'maintenance'],
      default: 'info',
    },
    isActive: { type: Boolean, default: true },
    startAt: { type: Date },
    endAt: { type: Date },
    dismissible: { type: Boolean, default: true },
    showOnPortal: { type: Boolean, default: false },
    createdBy: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        return ret;
      },
    },
  }
);

// Indexes
SystemAlertSchema.index({ isActive: 1 });
SystemAlertSchema.index({ startAt: 1, endAt: 1 });
SystemAlertSchema.index({ createdAt: -1 });

export const SystemAlertModel = mongoose.model<SystemAlertDocument>('SystemAlert', SystemAlertSchema);
