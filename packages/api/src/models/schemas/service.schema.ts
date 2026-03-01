import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IInventoryConsumption {
  inventoryItemId: Types.ObjectId;
  quantityPerService: number;
  unit: string;
}

export interface IService extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // Basic Info
  name: string;
  description?: string;
  categoryId?: Types.ObjectId;

  // Pricing
  priceType: 'fixed' | 'starting_at' | 'varies' | 'free';
  price: number;
  priceMax?: number;

  // Duration
  duration: number;
  bufferBefore: number;
  bufferAfter: number;

  // Scheduling
  allowOnlineBooking: boolean;
  requiresDeposit: boolean;
  depositAmount: number;
  depositType: 'fixed' | 'percentage';

  // Inventory Requirements
  inventoryConsumption: IInventoryConsumption[];

  // Display
  imageUrl?: string;
  color?: string;
  isPopular: boolean;

  // Restrictions
  minAdvanceBooking: number;
  maxAdvanceBooking: number;

  // Status
  status: 'active' | 'inactive';
  sortOrder: number;

  createdAt: Date;
  updatedAt: Date;
}

const InventoryConsumptionSchema = new Schema(
  {
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: true,
    },
    quantityPerService: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const ServiceSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceCategory',
    },
    priceType: {
      type: String,
      enum: ['fixed', 'starting_at', 'varies', 'free'],
      default: 'fixed',
    },
    price: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    priceMax: {
      type: Number,
      min: 0,
    },
    duration: {
      type: Number,
      required: true,
      default: 60,
      min: 5,
    },
    bufferBefore: {
      type: Number,
      default: 0,
      min: 0,
    },
    bufferAfter: {
      type: Number,
      default: 0,
      min: 0,
    },
    allowOnlineBooking: {
      type: Boolean,
      default: true,
    },
    requiresDeposit: {
      type: Boolean,
      default: false,
    },
    depositAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    depositType: {
      type: String,
      enum: ['fixed', 'percentage'],
      default: 'fixed',
    },
    inventoryConsumption: {
      type: [InventoryConsumptionSchema],
      default: [],
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    color: {
      type: String,
      trim: true,
      default: '#6366f1',
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    minAdvanceBooking: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAdvanceBooking: {
      type: Number,
      default: 90,
      min: 1,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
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
ServiceSchema.index({ organizationId: 1, categoryId: 1 });
ServiceSchema.index({ organizationId: 1, status: 1, allowOnlineBooking: 1 });
ServiceSchema.index({ organizationId: 1, status: 1, sortOrder: 1 });

// Virtual for total duration including buffers
ServiceSchema.virtual('totalDuration').get(function () {
  return this.bufferBefore + this.duration + this.bufferAfter;
});

export const ServiceModel = mongoose.model<IService>('Service', ServiceSchema);
