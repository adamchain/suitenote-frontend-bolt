import mongoose, { Schema, Document } from 'mongoose';

export interface CalculatorField {
  key: string;
  label: string;
  type: 'number' | 'currency' | 'percentage' | 'formula' | 'contact_field';
  formula?: string; // For formula fields
  contactField?: string; // For contact_field type (e.g., 'attributes.customFields.annualRevenue')
  defaultValue?: number;
  format?: 'currency' | 'percentage' | 'number';
  decimals?: number;
}

export interface CalculatorTemplate {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  category?: string;
  fields: CalculatorField[];
  createdBy: string;
  isShared: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CalculatorTemplateDocument extends Omit<CalculatorTemplate, '_id'>, Document {}

const CalculatorFieldSchema = new Schema({
  key: { type: String, required: true },
  label: { type: String, required: true },
  type: { type: String, required: true, enum: ['number', 'currency', 'percentage', 'formula', 'contact_field'] },
  formula: { type: String },
  contactField: { type: String },
  defaultValue: { type: Number },
  format: { type: String, enum: ['currency', 'percentage', 'number'] },
  decimals: { type: Number, default: 2 },
}, { _id: false });

const CalculatorTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true },
    description: { type: String },
    category: { type: String },
    fields: [CalculatorFieldSchema],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isShared: { type: Boolean, default: true },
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

CalculatorTemplateSchema.index({ organizationId: 1, name: 1 });
CalculatorTemplateSchema.index({ organizationId: 1, category: 1 });

export const CalculatorTemplateModel = mongoose.model<CalculatorTemplateDocument>('CalculatorTemplate', CalculatorTemplateSchema);
