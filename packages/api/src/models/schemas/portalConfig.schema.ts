import mongoose, { Schema, Document } from 'mongoose';

// Portal feature toggles
export interface PortalFeatures {
  documents: boolean;
  schedule: boolean;
  messages: boolean;
  invoices: boolean;
  assets: boolean;
  forms: boolean;
}

// Portal branding customization
export interface PortalBranding {
  welcomeTitle?: string;
  welcomeMessage?: string;
  logoPosition: 'left' | 'center';
  showPoweredBy: boolean;
  customCss?: string;
  // Theme options
  theme: 'dark' | 'light' | 'auto';
  accentColor?: string;
  // Login page
  loginBackgroundUrl?: string;
  loginLogoUrl?: string;
  loginHeadline?: string;
  loginSubheadline?: string;
  // Support info
  supportEmail?: string;
  supportPhone?: string;
  supportUrl?: string;
  // Terms and privacy
  termsUrl?: string;
  privacyUrl?: string;
  // Custom footer text
  footerText?: string;
}

// Portal notification settings
export interface PortalNotifications {
  sendWelcomeEmail: boolean;
  welcomeEmailSubject?: string;
  welcomeEmailBody?: string;
  sendPasswordResetEmail: boolean;
  notifyOnNewDocument: boolean;
  notifyOnNewInvoice: boolean;
  notifyOnEventReminder: boolean;
  notifyOnMessage: boolean;
}

// Portal configuration document
export interface PortalConfig {
  _id: string;
  organizationId: string;
  enabled: boolean;
  // Custom subdomain (e.g., "acme" for acme.portal.standard.com)
  subdomain?: string;
  // Custom domain (e.g., "portal.acme.com")
  customDomain?: string;
  // Feature toggles
  features: PortalFeatures;
  // Branding
  branding: PortalBranding;
  // Notifications
  notifications: PortalNotifications;
  // Security settings
  requirePasswordChange: boolean;
  sessionTimeoutMinutes: number;
  allowSelfRegistration: boolean;
  // Auto-create portal user settings
  autoCreateOnContactCreate: boolean;
  defaultPortalRoleId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PortalConfigDocument extends Omit<PortalConfig, '_id'>, Document {}

const PortalFeaturesSchema = new Schema(
  {
    documents: { type: Boolean, default: true },
    schedule: { type: Boolean, default: true },
    messages: { type: Boolean, default: true },
    invoices: { type: Boolean, default: true },
    assets: { type: Boolean, default: false },
    forms: { type: Boolean, default: false },
  },
  { _id: false }
);

const PortalBrandingSchema = new Schema(
  {
    welcomeTitle: { type: String, trim: true },
    welcomeMessage: { type: String, trim: true },
    logoPosition: { type: String, enum: ['left', 'center'], default: 'center' },
    showPoweredBy: { type: Boolean, default: true },
    customCss: { type: String },
    // Theme options
    theme: { type: String, enum: ['dark', 'light', 'auto'], default: 'dark' },
    accentColor: { type: String, trim: true },
    // Login page
    loginBackgroundUrl: { type: String, trim: true },
    loginLogoUrl: { type: String, trim: true },
    loginHeadline: { type: String, trim: true },
    loginSubheadline: { type: String, trim: true },
    // Support info
    supportEmail: { type: String, trim: true },
    supportPhone: { type: String, trim: true },
    supportUrl: { type: String, trim: true },
    // Terms and privacy
    termsUrl: { type: String, trim: true },
    privacyUrl: { type: String, trim: true },
    // Custom footer text
    footerText: { type: String, trim: true },
  },
  { _id: false }
);

const PortalNotificationsSchema = new Schema(
  {
    sendWelcomeEmail: { type: Boolean, default: true },
    welcomeEmailSubject: { type: String, trim: true },
    welcomeEmailBody: { type: String },
    sendPasswordResetEmail: { type: Boolean, default: true },
    notifyOnNewDocument: { type: Boolean, default: true },
    notifyOnNewInvoice: { type: Boolean, default: true },
    notifyOnEventReminder: { type: Boolean, default: true },
    notifyOnMessage: { type: Boolean, default: true },
  },
  { _id: false }
);

const PortalConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    enabled: { type: Boolean, default: false },
    subdomain: { type: String, trim: true, lowercase: true },
    customDomain: { type: String, trim: true, lowercase: true },
    features: { type: PortalFeaturesSchema, default: () => ({}) },
    branding: { type: PortalBrandingSchema, default: () => ({}) },
    notifications: { type: PortalNotificationsSchema, default: () => ({}) },
    requirePasswordChange: { type: Boolean, default: false },
    sessionTimeoutMinutes: { type: Number, default: 480 }, // 8 hours
    allowSelfRegistration: { type: Boolean, default: false },
    autoCreateOnContactCreate: { type: Boolean, default: false },
    defaultPortalRoleId: { type: Schema.Types.ObjectId, ref: 'Role' },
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
PortalConfigSchema.index({ organizationId: 1 }, { unique: true });
PortalConfigSchema.index({ subdomain: 1 }, { unique: true, sparse: true });
PortalConfigSchema.index({ customDomain: 1 }, { unique: true, sparse: true });

export const PortalConfigModel = mongoose.model<PortalConfigDocument>('PortalConfig', PortalConfigSchema);
