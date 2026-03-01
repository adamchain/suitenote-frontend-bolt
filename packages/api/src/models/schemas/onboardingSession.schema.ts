import mongoose, { Schema, Document } from 'mongoose';
import type { IndustryType } from '@standard/shared';

// Industry-specific configuration presets
export interface IndustryPreset {
  contactTypes: Array<{ value: string; label: string }>;
  lifecycleStatuses: Array<{ value: string; label: string }>;
  pipelineStages: Array<{ name: string; description: string }>;
  eventTypes: Array<{ name: string; duration: number; color: string }>;
  documentTypes: Array<{ name: string; label: string }>;
  workflowTemplates: Array<{ name: string; description: string; triggerType: string }>;
  assetTypes?: Array<{ name: string; singularLabel: string; pluralLabel: string }>;
}

// Module configuration
export interface ModuleConfig {
  enabled: boolean;
  settings?: Record<string, unknown>;
}

// Complete business configuration
export interface BusinessConfiguration {
  // Step 1: Industry
  industry: IndustryType;
  industryOther?: string;

  // Step 2: Business Details
  businessName: string;
  legalName?: string;
  website?: string;
  phone?: string;
  address?: {
    street1: string;
    street2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  timezone: string;

  // Step 3: Team Size
  estimatedUsers: number;
  estimatedContacts: number;

  // Step 4: Module Selection
  modules: {
    crm: ModuleConfig;
    sales: ModuleConfig;
    workflows: ModuleConfig;
    tasks: ModuleConfig;
    scheduling: ModuleConfig;
    documents: ModuleConfig;
    communication: ModuleConfig;
    financial: ModuleConfig;
    assets: ModuleConfig;
    portal: ModuleConfig;
    forms: ModuleConfig;
    broadcast: ModuleConfig;
  };

  // Step 5: Customization
  contactTypes: Array<{ value: string; label: string }>;
  lifecycleStatuses: Array<{ value: string; label: string }>;
  pipelineStages: Array<{ name: string; description: string }>;

  // Step 6: Team Roles
  teamRoles?: Array<{ name: string; permissions: string }>;

  // Step 7: Branding
  branding?: {
    primaryColor: string;
    secondaryColor: string;
    logoUrl?: string;
  };
}

export interface OnboardingSessionDoc extends Document {
  // Session tracking
  sessionId: string; // UUID for anonymous tracking
  email?: string;
  phone?: string;

  // Progress tracking
  currentStep: number;
  completedSteps: number[];

  // Configuration data
  configuration: Partial<BusinessConfiguration>;

  // Pricing
  selectedPlan: 'launch' | 'business' | 'enterprise';
  monthlyPrice: number;

  // Status
  status: 'in_progress' | 'pending_payment' | 'payment_complete' | 'provisioning' | 'completed' | 'abandoned';

  // Payment
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  paymentIntentId?: string;

  // Agreement
  agreementAcceptedAt?: Date;
  agreementVersion?: string;
  agreementIpAddress?: string;

  // Provisioning
  provisioningStartedAt?: Date;
  provisioningCompletedAt?: Date;
  organizationId?: mongoose.Types.ObjectId;
  adminUserId?: mongoose.Types.ObjectId;

  // Tracking
  referralSource?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;

  metadata?: Record<string, unknown>;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OnboardingSessionSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    currentStep: { type: Number, default: 1 },
    completedSteps: [{ type: Number }],
    configuration: { type: Schema.Types.Mixed, default: {} },
    selectedPlan: {
      type: String,
      enum: ['launch', 'business', 'enterprise'],
      default: 'business',
    },
    monthlyPrice: { type: Number, default: 0 },
    status: {
      type: String,
      required: true,
      enum: ['in_progress', 'pending_payment', 'payment_complete', 'provisioning', 'completed', 'abandoned'],
      default: 'in_progress',
    },
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    paymentIntentId: { type: String },
    agreementAcceptedAt: { type: Date },
    agreementVersion: { type: String },
    agreementIpAddress: { type: String },
    provisioningStartedAt: { type: Date },
    provisioningCompletedAt: { type: Date },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization' },
    adminUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    referralSource: { type: String },
    utmSource: { type: String },
    utmMedium: { type: String },
    utmCampaign: { type: String },
    metadata: { type: Schema.Types.Mixed, default: {} },
    expiresAt: { type: Date, required: true },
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
OnboardingSessionSchema.index({ sessionId: 1 });
OnboardingSessionSchema.index({ email: 1 });
OnboardingSessionSchema.index({ status: 1 });
OnboardingSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL

export const OnboardingSessionModel = mongoose.model<OnboardingSessionDoc>(
  'OnboardingSession',
  OnboardingSessionSchema
);

// Industry presets
export const INDUSTRY_PRESETS: Record<IndustryType, IndustryPreset> = {
  property_management: {
    contactTypes: [
      { value: 'tenant', label: 'Tenant' },
      { value: 'owner', label: 'Property Owner' },
      { value: 'vendor', label: 'Vendor/Contractor' },
      { value: 'applicant', label: 'Applicant' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'applicant', label: 'Applicant' },
      { value: 'approved', label: 'Approved' },
      { value: 'active', label: 'Active Tenant' },
      { value: 'notice', label: 'Notice Given' },
      { value: 'former', label: 'Former Tenant' },
    ],
    pipelineStages: [
      { name: 'Inquiry', description: 'Initial contact' },
      { name: 'Showing Scheduled', description: 'Property viewing scheduled' },
      { name: 'Application Received', description: 'Application submitted' },
      { name: 'Background Check', description: 'Screening in progress' },
      { name: 'Approved', description: 'Application approved' },
      { name: 'Lease Signing', description: 'Ready for lease' },
    ],
    eventTypes: [
      { name: 'Property Showing', duration: 30, color: '#3B82F6' },
      { name: 'Move-In Inspection', duration: 60, color: '#10B981' },
      { name: 'Maintenance Visit', duration: 60, color: '#F59E0B' },
      { name: 'Move-Out Inspection', duration: 60, color: '#EF4444' },
    ],
    documentTypes: [
      { name: 'lease_agreement', label: 'Lease Agreement' },
      { name: 'application', label: 'Rental Application' },
      { name: 'inspection_report', label: 'Inspection Report' },
      { name: 'notice', label: 'Notice' },
      { name: 'invoice', label: 'Invoice' },
    ],
    workflowTemplates: [
      { name: 'New Tenant Onboarding', description: 'From application to move-in', triggerType: 'manual' },
      { name: 'Lease Renewal', description: 'Renewal process 60 days before expiry', triggerType: 'scheduled' },
      { name: 'Move-Out Process', description: 'Notice to deposit return', triggerType: 'manual' },
    ],
    assetTypes: [
      { name: 'rental_unit', singularLabel: 'Unit', pluralLabel: 'Units' },
      { name: 'property', singularLabel: 'Property', pluralLabel: 'Properties' },
    ],
  },
  real_estate: {
    contactTypes: [
      { value: 'buyer', label: 'Buyer' },
      { value: 'seller', label: 'Seller' },
      { value: 'agent', label: 'Agent' },
      { value: 'lender', label: 'Lender' },
    ],
    lifecycleStatuses: [
      { value: 'lead', label: 'Lead' },
      { value: 'active', label: 'Active Client' },
      { value: 'under_contract', label: 'Under Contract' },
      { value: 'closed', label: 'Closed' },
      { value: 'past_client', label: 'Past Client' },
    ],
    pipelineStages: [
      { name: 'New Lead', description: 'Initial inquiry' },
      { name: 'Consultation', description: 'Needs assessment' },
      { name: 'Property Search', description: 'Actively searching' },
      { name: 'Showing Properties', description: 'Viewing listings' },
      { name: 'Offer Made', description: 'Offer submitted' },
      { name: 'Under Contract', description: 'Contract accepted' },
      { name: 'Closing', description: 'Final steps' },
    ],
    eventTypes: [
      { name: 'Consultation', duration: 60, color: '#3B82F6' },
      { name: 'Property Showing', duration: 60, color: '#10B981' },
      { name: 'Open House', duration: 180, color: '#8B5CF6' },
      { name: 'Closing', duration: 120, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'listing_agreement', label: 'Listing Agreement' },
      { name: 'purchase_agreement', label: 'Purchase Agreement' },
      { name: 'disclosure', label: 'Disclosure' },
      { name: 'inspection', label: 'Inspection Report' },
    ],
    workflowTemplates: [
      { name: 'Buyer Journey', description: 'From lead to closing', triggerType: 'manual' },
      { name: 'Listing Process', description: 'New listing to sold', triggerType: 'manual' },
      { name: 'Post-Close Follow-up', description: 'After closing touchpoints', triggerType: 'manual' },
    ],
  },
  home_services: {
    contactTypes: [
      { value: 'customer', label: 'Customer' },
      { value: 'lead', label: 'Lead' },
      { value: 'commercial', label: 'Commercial Client' },
    ],
    lifecycleStatuses: [
      { value: 'lead', label: 'Lead' },
      { value: 'quoted', label: 'Quoted' },
      { value: 'scheduled', label: 'Scheduled' },
      { value: 'active', label: 'Active Customer' },
      { value: 'inactive', label: 'Inactive' },
    ],
    pipelineStages: [
      { name: 'New Request', description: 'Service inquiry' },
      { name: 'Quote Sent', description: 'Estimate provided' },
      { name: 'Quote Accepted', description: 'Ready to schedule' },
      { name: 'Scheduled', description: 'Job scheduled' },
      { name: 'Completed', description: 'Work done' },
    ],
    eventTypes: [
      { name: 'Estimate Visit', duration: 60, color: '#3B82F6' },
      { name: 'Service Appointment', duration: 120, color: '#10B981' },
      { name: 'Follow-up Visit', duration: 60, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'estimate', label: 'Estimate' },
      { name: 'contract', label: 'Service Contract' },
      { name: 'invoice', label: 'Invoice' },
      { name: 'photo', label: 'Job Photo' },
    ],
    workflowTemplates: [
      { name: 'New Job', description: 'From request to completion', triggerType: 'form_submission' },
      { name: 'Recurring Service', description: 'Scheduled maintenance', triggerType: 'scheduled' },
    ],
  },
  professional_services: {
    contactTypes: [
      { value: 'client', label: 'Client' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'partner', label: 'Partner' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'proposal', label: 'Proposal Sent' },
      { value: 'active', label: 'Active Client' },
      { value: 'completed', label: 'Project Complete' },
      { value: 'inactive', label: 'Inactive' },
    ],
    pipelineStages: [
      { name: 'Discovery', description: 'Initial consultation' },
      { name: 'Proposal', description: 'Proposal development' },
      { name: 'Negotiation', description: 'Terms discussion' },
      { name: 'Onboarding', description: 'Client onboarding' },
      { name: 'Active', description: 'Active engagement' },
    ],
    eventTypes: [
      { name: 'Discovery Call', duration: 60, color: '#3B82F6' },
      { name: 'Strategy Session', duration: 90, color: '#10B981' },
      { name: 'Check-in Meeting', duration: 30, color: '#8B5CF6' },
    ],
    documentTypes: [
      { name: 'proposal', label: 'Proposal' },
      { name: 'contract', label: 'Contract' },
      { name: 'deliverable', label: 'Deliverable' },
      { name: 'invoice', label: 'Invoice' },
    ],
    workflowTemplates: [
      { name: 'Client Onboarding', description: 'New client setup', triggerType: 'manual' },
      { name: 'Project Lifecycle', description: 'Project management', triggerType: 'manual' },
    ],
  },
  behavioral_health: {
    contactTypes: [
      { value: 'patient', label: 'Patient' },
      { value: 'family', label: 'Family Member' },
      { value: 'referral', label: 'Referral Source' },
    ],
    lifecycleStatuses: [
      { value: 'inquiry', label: 'Inquiry' },
      { value: 'assessment', label: 'Assessment' },
      { value: 'active', label: 'Active Treatment' },
      { value: 'aftercare', label: 'Aftercare' },
      { value: 'alumni', label: 'Alumni' },
    ],
    pipelineStages: [
      { name: 'Initial Contact', description: 'First inquiry' },
      { name: 'Insurance Verification', description: 'Benefits check' },
      { name: 'Clinical Assessment', description: 'Evaluation' },
      { name: 'Admission', description: 'Ready for treatment' },
    ],
    eventTypes: [
      { name: 'Assessment', duration: 90, color: '#3B82F6' },
      { name: 'Individual Session', duration: 60, color: '#10B981' },
      { name: 'Group Session', duration: 90, color: '#8B5CF6' },
      { name: 'Family Session', duration: 60, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'consent', label: 'Consent Form' },
      { name: 'assessment', label: 'Assessment' },
      { name: 'treatment_plan', label: 'Treatment Plan' },
      { name: 'progress_note', label: 'Progress Note' },
    ],
    workflowTemplates: [
      { name: 'Intake Process', description: 'Admission workflow', triggerType: 'manual' },
      { name: 'Discharge Planning', description: 'Transition to aftercare', triggerType: 'manual' },
    ],
  },
  legal: {
    contactTypes: [
      { value: 'client', label: 'Client' },
      { value: 'prospect', label: 'Prospective Client' },
      { value: 'opposing', label: 'Opposing Party' },
      { value: 'expert', label: 'Expert Witness' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'consultation', label: 'Consultation' },
      { value: 'retained', label: 'Retained' },
      { value: 'active', label: 'Active Matter' },
      { value: 'closed', label: 'Closed' },
    ],
    pipelineStages: [
      { name: 'Intake', description: 'Initial contact' },
      { name: 'Consultation', description: 'Case review' },
      { name: 'Engagement', description: 'Retainer signing' },
      { name: 'Active', description: 'Matter in progress' },
    ],
    eventTypes: [
      { name: 'Consultation', duration: 60, color: '#3B82F6' },
      { name: 'Client Meeting', duration: 60, color: '#10B981' },
      { name: 'Court Date', duration: 240, color: '#EF4444' },
      { name: 'Deposition', duration: 180, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'retainer', label: 'Retainer Agreement' },
      { name: 'pleading', label: 'Pleading' },
      { name: 'correspondence', label: 'Correspondence' },
      { name: 'evidence', label: 'Evidence' },
    ],
    workflowTemplates: [
      { name: 'New Matter', description: 'Case intake and setup', triggerType: 'manual' },
      { name: 'Litigation Timeline', description: 'Case milestones', triggerType: 'manual' },
    ],
  },
  accounting: {
    contactTypes: [
      { value: 'client', label: 'Client' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'vendor', label: 'Vendor' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'onboarding', label: 'Onboarding' },
      { value: 'active', label: 'Active Client' },
      { value: 'seasonal', label: 'Seasonal' },
      { value: 'inactive', label: 'Inactive' },
    ],
    pipelineStages: [
      { name: 'Inquiry', description: 'Service inquiry' },
      { name: 'Proposal', description: 'Engagement letter' },
      { name: 'Onboarding', description: 'Document collection' },
      { name: 'Active', description: 'Ongoing service' },
    ],
    eventTypes: [
      { name: 'Consultation', duration: 60, color: '#3B82F6' },
      { name: 'Tax Planning', duration: 90, color: '#10B981' },
      { name: 'Document Review', duration: 60, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'engagement_letter', label: 'Engagement Letter' },
      { name: 'tax_return', label: 'Tax Return' },
      { name: 'financial_statement', label: 'Financial Statement' },
      { name: 'supporting_doc', label: 'Supporting Document' },
    ],
    workflowTemplates: [
      { name: 'Tax Season', description: 'Annual tax preparation', triggerType: 'scheduled' },
      { name: 'New Client Setup', description: 'Onboarding workflow', triggerType: 'manual' },
    ],
  },
  fitness_wellness: {
    contactTypes: [
      { value: 'member', label: 'Member' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'trainer', label: 'Trainer' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'trial', label: 'Trial' },
      { value: 'active', label: 'Active Member' },
      { value: 'paused', label: 'Paused' },
      { value: 'cancelled', label: 'Cancelled' },
    ],
    pipelineStages: [
      { name: 'Inquiry', description: 'Initial interest' },
      { name: 'Tour Scheduled', description: 'Facility tour' },
      { name: 'Trial', description: 'Trial period' },
      { name: 'Membership', description: 'Ready to join' },
    ],
    eventTypes: [
      { name: 'Facility Tour', duration: 30, color: '#3B82F6' },
      { name: 'Personal Training', duration: 60, color: '#10B981' },
      { name: 'Class', duration: 60, color: '#8B5CF6' },
      { name: 'Assessment', duration: 45, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'membership_agreement', label: 'Membership Agreement' },
      { name: 'waiver', label: 'Liability Waiver' },
      { name: 'health_form', label: 'Health Questionnaire' },
    ],
    workflowTemplates: [
      { name: 'New Member', description: 'Onboarding journey', triggerType: 'manual' },
      { name: 'Renewal Reminder', description: 'Membership renewal', triggerType: 'scheduled' },
    ],
  },
  auto_repair: {
    contactTypes: [
      { value: 'customer', label: 'Customer' },
      { value: 'fleet', label: 'Fleet Account' },
      { value: 'vendor', label: 'Parts Vendor' },
    ],
    lifecycleStatuses: [
      { value: 'new', label: 'New Customer' },
      { value: 'active', label: 'Active' },
      { value: 'scheduled', label: 'Service Scheduled' },
      { value: 'inactive', label: 'Inactive' },
    ],
    pipelineStages: [
      { name: 'Estimate Request', description: 'Service inquiry' },
      { name: 'Diagnosis', description: 'Vehicle inspection' },
      { name: 'Estimate Approved', description: 'Work authorized' },
      { name: 'In Progress', description: 'Repair underway' },
      { name: 'Ready', description: 'Ready for pickup' },
    ],
    eventTypes: [
      { name: 'Drop Off', duration: 15, color: '#3B82F6' },
      { name: 'Service Appointment', duration: 120, color: '#10B981' },
      { name: 'Pickup', duration: 15, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'estimate', label: 'Estimate' },
      { name: 'work_order', label: 'Work Order' },
      { name: 'invoice', label: 'Invoice' },
      { name: 'inspection', label: 'Inspection Report' },
    ],
    workflowTemplates: [
      { name: 'Service Visit', description: 'From drop-off to pickup', triggerType: 'manual' },
      { name: 'Maintenance Reminder', description: 'Service due notification', triggerType: 'scheduled' },
    ],
    assetTypes: [
      { name: 'vehicle', singularLabel: 'Vehicle', pluralLabel: 'Vehicles' },
      { name: 'equipment', singularLabel: 'Equipment', pluralLabel: 'Equipment' },
    ],
  },
  coworking: {
    contactTypes: [
      { value: 'member', label: 'Member' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'company', label: 'Company' },
      { value: 'vendor', label: 'Vendor' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'tour', label: 'Tour Scheduled' },
      { value: 'trial', label: 'Trial' },
      { value: 'active', label: 'Active Member' },
      { value: 'paused', label: 'Paused' },
      { value: 'former', label: 'Former Member' },
    ],
    pipelineStages: [
      { name: 'Inquiry', description: 'Initial interest' },
      { name: 'Tour Scheduled', description: 'Space tour booked' },
      { name: 'Trial', description: 'Day pass or trial' },
      { name: 'Proposal', description: 'Membership proposal' },
      { name: 'Signed', description: 'Agreement signed' },
    ],
    eventTypes: [
      { name: 'Space Tour', duration: 30, color: '#3B82F6' },
      { name: 'Community Event', duration: 120, color: '#10B981' },
      { name: 'Meeting Room', duration: 60, color: '#8B5CF6' },
      { name: 'Member Check-in', duration: 15, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'membership_agreement', label: 'Membership Agreement' },
      { name: 'invoice', label: 'Invoice' },
      { name: 'access_card', label: 'Access Card Form' },
      { name: 'company_profile', label: 'Company Profile' },
    ],
    workflowTemplates: [
      { name: 'New Member Onboarding', description: 'From tour to first day', triggerType: 'manual' },
      { name: 'Membership Renewal', description: 'Renewal process', triggerType: 'scheduled' },
      { name: 'Meeting Room Booking', description: 'Room reservation flow', triggerType: 'form_submission' },
    ],
    assetTypes: [
      { name: 'desk', singularLabel: 'Desk', pluralLabel: 'Desks' },
      { name: 'office', singularLabel: 'Office', pluralLabel: 'Offices' },
      { name: 'meeting_room', singularLabel: 'Meeting Room', pluralLabel: 'Meeting Rooms' },
    ],
  },
  financial_services: {
    contactTypes: [
      { value: 'client', label: 'Client' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'borrower', label: 'Borrower' },
      { value: 'guarantor', label: 'Guarantor' },
    ],
    lifecycleStatuses: [
      { value: 'prospect', label: 'Prospect' },
      { value: 'application', label: 'Application' },
      { value: 'underwriting', label: 'Underwriting' },
      { value: 'approved', label: 'Approved' },
      { value: 'active', label: 'Active' },
      { value: 'collections', label: 'Collections' },
      { value: 'paid_off', label: 'Paid Off' },
    ],
    pipelineStages: [
      { name: 'Lead', description: 'Initial inquiry' },
      { name: 'Pre-Qualification', description: 'Initial assessment' },
      { name: 'Application', description: 'Full application' },
      { name: 'Document Collection', description: 'Gathering documents' },
      { name: 'Underwriting', description: 'Review and approval' },
      { name: 'Closing', description: 'Final documents' },
      { name: 'Funded', description: 'Loan disbursed' },
    ],
    eventTypes: [
      { name: 'Consultation', duration: 60, color: '#3B82F6' },
      { name: 'Application Review', duration: 45, color: '#10B981' },
      { name: 'Closing Meeting', duration: 90, color: '#8B5CF6' },
      { name: 'Payment Follow-up', duration: 30, color: '#F59E0B' },
    ],
    documentTypes: [
      { name: 'application', label: 'Loan Application' },
      { name: 'financial_statement', label: 'Financial Statement' },
      { name: 'collateral', label: 'Collateral Documentation' },
      { name: 'agreement', label: 'Loan Agreement' },
      { name: 'payment_schedule', label: 'Payment Schedule' },
    ],
    workflowTemplates: [
      { name: 'Loan Application', description: 'From inquiry to funding', triggerType: 'form_submission' },
      { name: 'Payment Reminder', description: 'Automated payment reminders', triggerType: 'scheduled' },
      { name: 'Collections Process', description: 'Delinquent account workflow', triggerType: 'manual' },
    ],
    assetTypes: [
      { name: 'loan', singularLabel: 'Loan', pluralLabel: 'Loans' },
      { name: 'collateral', singularLabel: 'Collateral', pluralLabel: 'Collateral' },
    ],
  },
  salon: {
    contactTypes: [
      { value: 'client', label: 'Client' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'vip', label: 'VIP Client' },
    ],
    lifecycleStatuses: [
      { value: 'new', label: 'New Client' },
      { value: 'active', label: 'Active' },
      { value: 'vip', label: 'VIP' },
      { value: 'inactive', label: 'Inactive' },
    ],
    pipelineStages: [
      { name: 'Inquiry', description: 'Initial contact' },
      { name: 'Consultation', description: 'Service consultation' },
      { name: 'Booked', description: 'Appointment scheduled' },
      { name: 'Regular', description: 'Regular client' },
    ],
    eventTypes: [
      { name: 'Consultation', duration: 15, color: '#3B82F6' },
      { name: 'Haircut', duration: 45, color: '#10B981' },
      { name: 'Color Service', duration: 120, color: '#8B5CF6' },
      { name: 'Styling', duration: 60, color: '#F59E0B' },
      { name: 'Spa Treatment', duration: 90, color: '#EC4899' },
    ],
    documentTypes: [
      { name: 'consent', label: 'Service Consent' },
      { name: 'consultation', label: 'Consultation Form' },
      { name: 'invoice', label: 'Invoice' },
    ],
    workflowTemplates: [
      { name: 'New Client', description: 'First visit workflow', triggerType: 'manual' },
      { name: 'Appointment Reminder', description: 'Automated reminders', triggerType: 'scheduled' },
      { name: 'Rebooking Follow-up', description: 'Post-visit follow-up', triggerType: 'manual' },
    ],
  },
  other: {
    contactTypes: [
      { value: 'customer', label: 'Customer' },
      { value: 'lead', label: 'Lead' },
      { value: 'vendor', label: 'Vendor' },
    ],
    lifecycleStatuses: [
      { value: 'lead', label: 'Lead' },
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Inactive' },
    ],
    pipelineStages: [
      { name: 'New', description: 'New inquiry' },
      { name: 'Qualified', description: 'Qualified lead' },
      { name: 'Proposal', description: 'Proposal sent' },
      { name: 'Won', description: 'Deal closed' },
    ],
    eventTypes: [
      { name: 'Meeting', duration: 60, color: '#3B82F6' },
      { name: 'Call', duration: 30, color: '#10B981' },
    ],
    documentTypes: [
      { name: 'contract', label: 'Contract' },
      { name: 'invoice', label: 'Invoice' },
      { name: 'document', label: 'Document' },
    ],
    workflowTemplates: [
      { name: 'Customer Onboarding', description: 'New customer setup', triggerType: 'manual' },
    ],
  },
};
