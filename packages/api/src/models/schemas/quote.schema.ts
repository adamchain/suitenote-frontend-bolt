import mongoose, { Schema, Document } from 'mongoose';

export type QuoteStatus = 'draft' | 'sent' | 'viewed' | 'accepted' | 'declined' | 'expired';

export interface QuoteLineItem {
  description: string;
  quantity: number;
  unitPrice: number; // In cents
  amount: number; // quantity * unitPrice
  taxRate?: number; // Percentage
  taxAmount?: number;
}

export interface QuoteDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  quoteNumber: string;
  status: QuoteStatus;
  // From template (optional)
  templateId?: mongoose.Types.ObjectId;
  templateName?: string;
  // Dates
  issueDate: Date;
  validUntil: Date;
  sentAt?: Date;
  viewedAt?: Date;
  acceptedAt?: Date;
  declinedAt?: Date;
  // Line items
  lineItems: QuoteLineItem[];
  subtotal: number;
  taxTotal: number;
  discountAmount?: number;
  discountDescription?: string;
  total: number;
  currency: string;
  // Content
  title?: string;
  introduction?: string;
  notes?: string;
  terms?: string;
  // Workflow integration
  workflowInstanceId?: mongoose.Types.ObjectId;
  workflowStepId?: string;
  // Conversion to invoice
  convertedToInvoiceId?: mongoose.Types.ObjectId;
  convertedAt?: Date;
  // Tracking
  createdBy: mongoose.Types.ObjectId;
  sentBy?: mongoose.Types.ObjectId;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const QuoteLineItemSchema = new Schema(
  {
    description: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true },
    taxRate: { type: Number, min: 0 },
    taxAmount: { type: Number },
  },
  { _id: false }
);

const QuoteSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    quoteNumber: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'sent', 'viewed', 'accepted', 'declined', 'expired'],
      default: 'draft',
    },
    templateId: { type: Schema.Types.ObjectId, ref: 'QuoteTemplate' },
    templateName: { type: String },
    issueDate: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    sentAt: { type: Date },
    viewedAt: { type: Date },
    acceptedAt: { type: Date },
    declinedAt: { type: Date },
    lineItems: [QuoteLineItemSchema],
    subtotal: { type: Number, required: true },
    taxTotal: { type: Number, required: true, default: 0 },
    discountAmount: { type: Number },
    discountDescription: { type: String },
    total: { type: Number, required: true },
    currency: { type: String, required: true, default: 'USD' },
    title: { type: String },
    introduction: { type: String },
    notes: { type: String },
    terms: { type: String },
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    workflowStepId: { type: String },
    convertedToInvoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    convertedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sentBy: { type: Schema.Types.ObjectId, ref: 'User' },
    metadata: { type: Schema.Types.Mixed },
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
QuoteSchema.index({ organizationId: 1 });
QuoteSchema.index({ organizationId: 1, quoteNumber: 1 }, { unique: true });
QuoteSchema.index({ organizationId: 1, contactId: 1 });
QuoteSchema.index({ organizationId: 1, status: 1 });
QuoteSchema.index({ organizationId: 1, validUntil: 1 });
QuoteSchema.index({ workflowInstanceId: 1 });

export const QuoteModel = mongoose.model<QuoteDocument>('Quote', QuoteSchema);
