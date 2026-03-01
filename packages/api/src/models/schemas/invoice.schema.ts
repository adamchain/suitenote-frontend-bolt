import mongoose, { Schema, Document, Types } from 'mongoose';
import type { Invoice, LineItem } from '@standard/shared';

export interface InvoiceDocument extends Document {
  organizationId: Types.ObjectId;
  contactId?: Types.ObjectId;
  // For invoices sent to non-contacts (external recipients)
  recipientEmail?: string;
  recipientName?: string;
  workflowInstanceId?: Types.ObjectId;
  workflowStepId?: string;
  invoiceNumber: string;
  status: 'draft' | 'sent' | 'viewed' | 'partial' | 'paid' | 'overdue' | 'cancelled' | 'refunded';
  issueDate: Date;
  dueDate: Date;
  lineItems: LineItem[];
  subtotal: number;
  taxTotal: number;
  discountAmount?: number;
  discountDescription?: string;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  paymentTerms?: string;
  notes?: string;
  portalVisible: boolean; // Whether this invoice is visible in the client portal
  sentAt?: Date;
  viewedAt?: Date;
  paidAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  createdBy: Types.ObjectId;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const LineItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 }, // In cents
    amount: { type: Number, required: true }, // quantity * unitPrice
    taxRate: { type: Number, default: 0 }, // Percentage (e.g., 8.5 for 8.5%)
    taxAmount: { type: Number, default: 0 }, // Calculated tax
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const InvoiceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' }, // Optional - either contactId or recipientEmail required
    // For invoices sent to non-contacts (external recipients)
    recipientEmail: { type: String, trim: true },
    recipientName: { type: String, trim: true },
    workflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    workflowStepId: { type: String },
    invoiceNumber: { type: String, required: true, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'sent', 'viewed', 'partial', 'paid', 'overdue', 'cancelled', 'refunded'],
      default: 'draft',
    },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    lineItems: [LineItemSchema],
    // Amounts (all in cents)
    subtotal: { type: Number, required: true },
    taxTotal: { type: Number, required: true, default: 0 },
    discountAmount: { type: Number, default: 0 },
    discountDescription: { type: String, trim: true },
    total: { type: Number, required: true },
    amountPaid: { type: Number, required: true, default: 0 },
    amountDue: { type: Number, required: true },
    // Currency
    currency: { type: String, required: true, default: 'USD', trim: true },
    // Payment info
    paymentTerms: { type: String, trim: true }, // e.g., "Net 30"
    notes: { type: String, trim: true },
    // Portal visibility
    portalVisible: { type: Boolean, default: true }, // Show in client portal by default
    // Tracking
    sentAt: { type: Date },
    viewedAt: { type: Date },
    paidAt: { type: Date },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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
InvoiceSchema.index({ organizationId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ organizationId: 1, createdAt: -1 });
InvoiceSchema.index({ organizationId: 1, contactId: 1 });
InvoiceSchema.index({ organizationId: 1, status: 1 });
InvoiceSchema.index({ organizationId: 1, dueDate: 1, status: 1 });
InvoiceSchema.index({ workflowInstanceId: 1 });

export const InvoiceModel = mongoose.model<InvoiceDocument>('Invoice', InvoiceSchema);
