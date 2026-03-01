import mongoose, { Schema, Document } from 'mongoose';
import type { Contact, ContactAttributes, Address } from '@standard/shared';

export interface ContactDocument extends Omit<Contact, '_id'>, Document {}

const AddressSchema = new Schema(
  {
    street1: { type: String, trim: true },
    street2: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, trim: true, default: 'US' },
  },
  { _id: false }
);

const ContactAttributesSchema = new Schema(
  {
    firstName: { type: String, trim: true, default: '' },
    lastName: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: AddressSchema },
    customFields: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const ContactSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    contactType: { type: String, required: true, trim: true }, // Patient, Tenant, Client, etc.
    status: { type: String, required: true, trim: true }, // Lifecycle state
    attributes: { type: ContactAttributesSchema, required: true },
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

// Indexes for efficient querying
ContactSchema.index({ organizationId: 1 });
ContactSchema.index({ organizationId: 1, contactType: 1 });
ContactSchema.index({ organizationId: 1, status: 1 });
ContactSchema.index({ organizationId: 1, 'attributes.email': 1 });
ContactSchema.index({ organizationId: 1, 'attributes.lastName': 1, 'attributes.firstName': 1 });
ContactSchema.index({ organizationId: 1, createdAt: -1 });

// Text index for search
ContactSchema.index({
  'attributes.firstName': 'text',
  'attributes.lastName': 'text',
  'attributes.email': 'text',
  'attributes.phone': 'text',
});

// Virtual for full name
ContactSchema.virtual('fullName').get(function () {
  return `${this.attributes.firstName} ${this.attributes.lastName}`;
});

export const ContactModel = mongoose.model<ContactDocument>('Contact', ContactSchema);
