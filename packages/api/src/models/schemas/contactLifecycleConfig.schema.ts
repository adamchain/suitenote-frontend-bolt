import mongoose, { Schema, Document } from 'mongoose';
import type { ContactLifecycleConfig, LifecycleState } from '@standard/shared';

export interface ContactLifecycleConfigDocument extends Omit<ContactLifecycleConfig, '_id'>, Document {}

const LifecycleStateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true }, // Internal name (e.g., 'active')
    label: { type: String, required: true, trim: true }, // Display label (e.g., 'Active')
    order: { type: Number, required: true },
    isInitial: { type: Boolean, required: true, default: false },
    isFinal: { type: Boolean, required: true, default: false },
    allowedTransitions: [{ type: String }], // State names this can transition to
  },
  { _id: false }
);

const ContactLifecycleConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    contactType: { type: String, required: true, trim: true },
    states: [LifecycleStateSchema],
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

// Unique constraint: one lifecycle config per contact type per org
ContactLifecycleConfigSchema.index({ organizationId: 1, contactType: 1 }, { unique: true });

// Validate that exactly one state is initial
ContactLifecycleConfigSchema.pre('save', function (next) {
  const initialStates = this.states.filter((s) => s.isInitial);
  if (initialStates.length !== 1) {
    return next(new Error('Exactly one state must be marked as initial'));
  }
  next();
});

export const ContactLifecycleConfigModel = mongoose.model<ContactLifecycleConfigDocument>(
  'ContactLifecycleConfig',
  ContactLifecycleConfigSchema
);
