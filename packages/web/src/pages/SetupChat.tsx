import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Briefcase, CaretLeft, CaretRight, Check, PaperPlaneTilt, Users, Kanban, FileText,
  GitBranch, Gear, CheckCircle, CircleNotch, AddressBook, Calendar, CheckSquare,
  Envelope, Folder, Receipt, CurrencyDollar, ChartBar, Lightning, Globe, ChatCircle
} from '@phosphor-icons/react';

// Types
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: ConfigAction[];
  showGetStarted?: boolean;
}

interface ConfigAction {
  type: string;
  description: string;
  status: 'pending' | 'completed';
  details?: Record<string, unknown>;
}

interface DemoConfiguration {
  businessName: string;
  businessDescription: string;
  industry: string;
  niche: string;
  modules: { moduleId: string; singularLabel: string; pluralLabel: string }[];
  contactTypes: { name: string; label: string; states: string[] }[];
  lifecycleStatuses: { value: string; label: string }[];
  pipelineStages: { name: string; description: string }[];
  forms: { name: string; category: string; fields: any[] }[];
  documentTypes: { name: string; label: string; description?: string }[];
  workflows: { name: string; description?: string; triggerType?: string }[];
  customModules: { name: string; singularLabel: string; pluralLabel: string; description?: string; fields?: any[] }[];
  teamRoles: { name: string; permissions: string }[];
  createdAt: string;
}

// Storage keys
const DEMO_CONFIG_KEY = 'standardsoftware_demo_config';

// Industry and niche definitions with configurations
const INDUSTRIES: Record<string, {
  label: string;
  icon: string;
  niches: Record<string, {
    label: string;
    config: Partial<DemoConfiguration>;
  }>;
}> = {
  home_services: {
    label: 'Home Services',
    icon: '🏠',
    niches: {
      plumber: {
        label: 'Plumbing',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Customer', pluralLabel: 'Customers' },
            { moduleId: 'assets', singularLabel: 'Property', pluralLabel: 'Properties' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['lead', 'estimate_sent', 'scheduled', 'active', 'inactive'] },
            { name: 'vendor', label: 'Vendor', states: ['active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New Lead', description: 'New service request' },
            { name: 'Estimate Sent', description: 'Quote provided to customer' },
            { name: 'Scheduled', description: 'Job scheduled' },
            { name: 'In Progress', description: 'Work being performed' },
            { name: 'Complete', description: 'Job finished' },
            { name: 'Follow Up', description: 'Post-job follow up' },
          ],
          forms: [
            { name: 'Service Request', category: 'intake', fields: [
              { key: 'service_type', label: 'Service Type', type: 'select', options: ['Repair', 'Installation', 'Maintenance', 'Emergency'] },
              { key: 'description', label: 'Issue Description', type: 'textarea' },
              { key: 'preferred_date', label: 'Preferred Date', type: 'date' },
              { key: 'property_type', label: 'Property Type', type: 'select', options: ['Residential', 'Commercial'] },
            ]},
          ],
          documentTypes: [
            { name: 'estimate', label: 'Estimate' },
            { name: 'invoice', label: 'Invoice' },
            { name: 'work_order', label: 'Work Order' },
            { name: 'photo', label: 'Job Photo' },
          ],
          workflows: [
            { name: 'New Lead Follow Up', description: 'Send follow up after 24 hours if no response', triggerType: 'scheduled' },
            { name: 'Job Complete Notification', description: 'Send invoice and review request', triggerType: 'status_change' },
          ],
        },
      },
      electrician: {
        label: 'Electrical',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Customer', pluralLabel: 'Customers' },
            { moduleId: 'assets', singularLabel: 'Property', pluralLabel: 'Properties' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['lead', 'quoted', 'scheduled', 'active', 'inactive'] },
            { name: 'contractor', label: 'Contractor', states: ['active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Inquiry', description: 'Initial contact' },
            { name: 'Site Visit', description: 'Assessment scheduled' },
            { name: 'Quote Sent', description: 'Estimate provided' },
            { name: 'Approved', description: 'Work approved' },
            { name: 'Scheduled', description: 'Job scheduled' },
            { name: 'Complete', description: 'Work finished' },
          ],
          forms: [
            { name: 'Electrical Service Request', category: 'intake', fields: [
              { key: 'service_type', label: 'Service Type', type: 'select', options: ['Repair', 'Installation', 'Inspection', 'Upgrade', 'Emergency'] },
              { key: 'description', label: 'Description', type: 'textarea' },
              { key: 'property_age', label: 'Property Age', type: 'text' },
            ]},
          ],
          documentTypes: [
            { name: 'estimate', label: 'Estimate' },
            { name: 'permit', label: 'Permit' },
            { name: 'inspection_report', label: 'Inspection Report' },
          ],
          workflows: [
            { name: 'Permit Reminder', description: 'Remind about permit requirements', triggerType: 'scheduled' },
          ],
        },
      },
      hvac: {
        label: 'HVAC',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Customer', pluralLabel: 'Customers' },
            { moduleId: 'assets', singularLabel: 'Unit', pluralLabel: 'Units' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['lead', 'quoted', 'service_plan', 'active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New Request', description: 'Service request received' },
            { name: 'Diagnosed', description: 'Issue identified' },
            { name: 'Quote Approved', description: 'Customer approved work' },
            { name: 'Parts Ordered', description: 'Waiting on parts' },
            { name: 'Scheduled', description: 'Repair scheduled' },
            { name: 'Complete', description: 'Service complete' },
          ],
          forms: [
            { name: 'HVAC Service Request', category: 'intake', fields: [
              { key: 'issue_type', label: 'Issue Type', type: 'select', options: ['No Heat', 'No AC', 'Strange Noise', 'Maintenance', 'Installation'] },
              { key: 'unit_type', label: 'Unit Type', type: 'select', options: ['Central AC', 'Furnace', 'Heat Pump', 'Mini Split', 'Boiler'] },
              { key: 'unit_age', label: 'Unit Age (years)', type: 'number' },
            ]},
          ],
          documentTypes: [
            { name: 'service_agreement', label: 'Service Agreement' },
            { name: 'maintenance_checklist', label: 'Maintenance Checklist' },
          ],
          customModules: [
            { name: 'equipment', singularLabel: 'Equipment', pluralLabel: 'Equipment', description: 'Track customer HVAC units' },
          ],
          workflows: [
            { name: 'Maintenance Reminder', description: 'Annual maintenance reminder', triggerType: 'scheduled' },
          ],
        },
      },
      landscaping: {
        label: 'Landscaping',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
            { moduleId: 'assets', singularLabel: 'Property', pluralLabel: 'Properties' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['lead', 'quoted', 'recurring', 'one_time', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'New inquiry' },
            { name: 'Site Visit', description: 'Property assessment' },
            { name: 'Proposal Sent', description: 'Quote provided' },
            { name: 'Won', description: 'Contract signed' },
            { name: 'Active', description: 'Ongoing service' },
          ],
          forms: [
            { name: 'Landscaping Quote Request', category: 'intake', fields: [
              { key: 'service_type', label: 'Service Type', type: 'multiselect', options: ['Lawn Care', 'Garden Design', 'Hardscaping', 'Irrigation', 'Tree Service'] },
              { key: 'property_size', label: 'Property Size (sq ft)', type: 'number' },
              { key: 'frequency', label: 'Service Frequency', type: 'select', options: ['One-time', 'Weekly', 'Bi-weekly', 'Monthly'] },
            ]},
          ],
          workflows: [
            { name: 'Seasonal Service Reminder', description: 'Remind about seasonal services', triggerType: 'scheduled' },
          ],
        },
      },
      cleaning: {
        label: 'Cleaning Services',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
            { moduleId: 'assets', singularLabel: 'Location', pluralLabel: 'Locations' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['lead', 'trial', 'recurring', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Inquiry', description: 'New request' },
            { name: 'Quote Sent', description: 'Pricing provided' },
            { name: 'Trial Clean', description: 'First cleaning scheduled' },
            { name: 'Active', description: 'Recurring client' },
          ],
          forms: [
            { name: 'Cleaning Quote Request', category: 'intake', fields: [
              { key: 'property_type', label: 'Property Type', type: 'select', options: ['Residential', 'Commercial', 'Office', 'Retail'] },
              { key: 'square_footage', label: 'Square Footage', type: 'number' },
              { key: 'frequency', label: 'Frequency', type: 'select', options: ['One-time', 'Weekly', 'Bi-weekly', 'Monthly'] },
              { key: 'services', label: 'Services Needed', type: 'multiselect', options: ['Standard Clean', 'Deep Clean', 'Move-in/out', 'Windows', 'Carpet'] },
            ]},
          ],
          workflows: [
            { name: 'Post-Clean Follow Up', description: 'Request feedback after cleaning', triggerType: 'status_change' },
          ],
        },
      },
      roofing: {
        label: 'Roofing',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Customer', pluralLabel: 'Customers' },
            { moduleId: 'assets', singularLabel: 'Property', pluralLabel: 'Properties' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['lead', 'inspected', 'quoted', 'scheduled', 'complete'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'New inquiry' },
            { name: 'Inspection Scheduled', description: 'Roof inspection booked' },
            { name: 'Proposal Sent', description: 'Quote provided' },
            { name: 'Contract Signed', description: 'Work approved' },
            { name: 'Materials Ordered', description: 'Supplies ordered' },
            { name: 'In Progress', description: 'Work underway' },
            { name: 'Complete', description: 'Project finished' },
          ],
          documentTypes: [
            { name: 'inspection_report', label: 'Inspection Report' },
            { name: 'proposal', label: 'Proposal' },
            { name: 'warranty', label: 'Warranty' },
            { name: 'before_photo', label: 'Before Photo' },
            { name: 'after_photo', label: 'After Photo' },
          ],
        },
      },
    },
  },
  professional_services: {
    label: 'Professional Services',
    icon: '💼',
    niches: {
      accounting: {
        label: 'Accounting & Bookkeeping',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['prospect', 'onboarding', 'active', 'inactive'] },
            { name: 'referral_partner', label: 'Referral Partner', states: ['active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'Initial inquiry' },
            { name: 'Consultation', description: 'Discovery meeting' },
            { name: 'Proposal', description: 'Engagement letter sent' },
            { name: 'Onboarding', description: 'Setting up systems' },
            { name: 'Active', description: 'Ongoing client' },
          ],
          forms: [
            { name: 'New Client Intake', category: 'intake', fields: [
              { key: 'business_type', label: 'Business Type', type: 'select', options: ['Sole Proprietor', 'LLC', 'S-Corp', 'C-Corp', 'Partnership'] },
              { key: 'annual_revenue', label: 'Annual Revenue', type: 'select', options: ['< $100K', '$100K-500K', '$500K-1M', '$1M-5M', '$5M+'] },
              { key: 'services_needed', label: 'Services Needed', type: 'multiselect', options: ['Bookkeeping', 'Tax Prep', 'Payroll', 'CFO Services', 'Audit'] },
              { key: 'current_software', label: 'Current Accounting Software', type: 'text' },
            ]},
          ],
          documentTypes: [
            { name: 'engagement_letter', label: 'Engagement Letter' },
            { name: 'tax_return', label: 'Tax Return' },
            { name: 'financial_statement', label: 'Financial Statement' },
          ],
          workflows: [
            { name: 'Tax Season Reminder', description: 'Send document request before tax season', triggerType: 'scheduled' },
            { name: 'Monthly Close Reminder', description: 'Remind about month-end close', triggerType: 'scheduled' },
          ],
        },
      },
      legal: {
        label: 'Legal Services',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['prospect', 'consultation', 'retained', 'matter_closed', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Inquiry', description: 'Initial contact' },
            { name: 'Consultation', description: 'Initial meeting' },
            { name: 'Engagement', description: 'Retainer signed' },
            { name: 'Active Matter', description: 'Case in progress' },
            { name: 'Closed', description: 'Matter resolved' },
          ],
          forms: [
            { name: 'Client Intake', category: 'intake', fields: [
              { key: 'matter_type', label: 'Matter Type', type: 'select', options: ['Business', 'Real Estate', 'Estate Planning', 'Litigation', 'Family Law'] },
              { key: 'description', label: 'Brief Description', type: 'textarea' },
              { key: 'urgency', label: 'Urgency', type: 'select', options: ['Standard', 'Urgent', 'Emergency'] },
            ]},
          ],
          documentTypes: [
            { name: 'retainer_agreement', label: 'Retainer Agreement' },
            { name: 'pleading', label: 'Pleading' },
            { name: 'contract', label: 'Contract' },
            { name: 'correspondence', label: 'Correspondence' },
          ],
          customModules: [
            { name: 'matters', singularLabel: 'Matter', pluralLabel: 'Matters', description: 'Track legal matters and cases' },
          ],
        },
      },
      consulting: {
        label: 'Consulting',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['prospect', 'proposal', 'active', 'completed', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'Initial inquiry' },
            { name: 'Discovery', description: 'Needs assessment' },
            { name: 'Proposal', description: 'SOW sent' },
            { name: 'Negotiation', description: 'Contract discussion' },
            { name: 'Active', description: 'Engagement in progress' },
            { name: 'Complete', description: 'Project delivered' },
          ],
          forms: [
            { name: 'Consulting Inquiry', category: 'intake', fields: [
              { key: 'project_type', label: 'Project Type', type: 'select', options: ['Strategy', 'Operations', 'Technology', 'Marketing', 'HR'] },
              { key: 'timeline', label: 'Timeline', type: 'select', options: ['< 1 month', '1-3 months', '3-6 months', '6+ months'] },
              { key: 'budget', label: 'Budget Range', type: 'select', options: ['< $10K', '$10K-50K', '$50K-100K', '$100K+'] },
            ]},
          ],
          customModules: [
            { name: 'projects', singularLabel: 'Project', pluralLabel: 'Projects', description: 'Track consulting engagements' },
          ],
        },
      },
      marketing: {
        label: 'Marketing Agency',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['prospect', 'proposal', 'onboarding', 'active', 'churned'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'New inquiry' },
            { name: 'Discovery Call', description: 'Initial meeting' },
            { name: 'Proposal Sent', description: 'Proposal delivered' },
            { name: 'Negotiation', description: 'Discussing terms' },
            { name: 'Won', description: 'Contract signed' },
            { name: 'Onboarding', description: 'Getting started' },
          ],
          forms: [
            { name: 'Marketing Inquiry', category: 'intake', fields: [
              { key: 'services', label: 'Services Interested In', type: 'multiselect', options: ['SEO', 'PPC', 'Social Media', 'Content', 'Email', 'Web Design'] },
              { key: 'monthly_budget', label: 'Monthly Budget', type: 'select', options: ['< $2K', '$2K-5K', '$5K-10K', '$10K+'] },
              { key: 'goals', label: 'Primary Goals', type: 'textarea' },
            ]},
          ],
          customModules: [
            { name: 'campaigns', singularLabel: 'Campaign', pluralLabel: 'Campaigns', description: 'Track marketing campaigns' },
          ],
        },
      },
    },
  },
  real_estate: {
    label: 'Real Estate',
    icon: '🏢',
    niches: {
      residential_agent: {
        label: 'Residential Agent',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
            { moduleId: 'assets', singularLabel: 'Listing', pluralLabel: 'Listings' },
          ],
          contactTypes: [
            { name: 'buyer', label: 'Buyer', states: ['lead', 'active', 'under_contract', 'closed', 'inactive'] },
            { name: 'seller', label: 'Seller', states: ['lead', 'listed', 'under_contract', 'closed', 'inactive'] },
            { name: 'referral', label: 'Referral Partner', states: ['active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New Lead', description: 'Initial inquiry' },
            { name: 'Contacted', description: 'Reached out' },
            { name: 'Consultation', description: 'Meeting scheduled' },
            { name: 'Active Search', description: 'Showing properties' },
            { name: 'Under Contract', description: 'Offer accepted' },
            { name: 'Closed', description: 'Transaction complete' },
          ],
          forms: [
            { name: 'Buyer Intake', category: 'intake', fields: [
              { key: 'price_range', label: 'Price Range', type: 'text' },
              { key: 'bedrooms', label: 'Bedrooms', type: 'number' },
              { key: 'locations', label: 'Preferred Areas', type: 'text' },
              { key: 'timeline', label: 'Purchase Timeline', type: 'select', options: ['ASAP', '1-3 months', '3-6 months', '6+ months'] },
              { key: 'pre_approved', label: 'Pre-Approved?', type: 'checkbox' },
            ]},
          ],
          documentTypes: [
            { name: 'listing_agreement', label: 'Listing Agreement' },
            { name: 'purchase_agreement', label: 'Purchase Agreement' },
            { name: 'disclosure', label: 'Disclosure' },
          ],
          workflows: [
            { name: 'New Listing Alert', description: 'Notify buyers of new matching listings', triggerType: 'record_created' },
            { name: 'Closing Countdown', description: 'Milestone reminders before closing', triggerType: 'scheduled' },
          ],
        },
      },
      property_management: {
        label: 'Property Management',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Contact', pluralLabel: 'Contacts' },
            { moduleId: 'assets', singularLabel: 'Property', pluralLabel: 'Properties' },
          ],
          contactTypes: [
            { name: 'tenant', label: 'Tenant', states: ['applicant', 'active', 'notice', 'past'] },
            { name: 'owner', label: 'Property Owner', states: ['prospect', 'active', 'inactive'] },
            { name: 'vendor', label: 'Vendor', states: ['active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'New owner inquiry' },
            { name: 'Property Review', description: 'Assessing property' },
            { name: 'Proposal', description: 'Management agreement sent' },
            { name: 'Onboarding', description: 'Setting up property' },
            { name: 'Active', description: 'Under management' },
          ],
          forms: [
            { name: 'Rental Application', category: 'intake', fields: [
              { key: 'employment', label: 'Current Employer', type: 'text' },
              { key: 'income', label: 'Monthly Income', type: 'number' },
              { key: 'move_in_date', label: 'Desired Move-in Date', type: 'date' },
              { key: 'pets', label: 'Pets?', type: 'checkbox' },
            ]},
            { name: 'Maintenance Request', category: 'service', fields: [
              { key: 'issue_type', label: 'Issue Type', type: 'select', options: ['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'Other'] },
              { key: 'description', label: 'Description', type: 'textarea' },
              { key: 'urgency', label: 'Urgency', type: 'select', options: ['Emergency', 'Urgent', 'Normal'] },
            ]},
          ],
          documentTypes: [
            { name: 'lease', label: 'Lease Agreement' },
            { name: 'management_agreement', label: 'Management Agreement' },
            { name: 'inspection_report', label: 'Inspection Report' },
          ],
          customModules: [
            { name: 'units', singularLabel: 'Unit', pluralLabel: 'Units', description: 'Track rental units' },
            { name: 'maintenance', singularLabel: 'Work Order', pluralLabel: 'Work Orders', description: 'Track maintenance requests' },
          ],
        },
      },
      commercial: {
        label: 'Commercial Real Estate',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
            { moduleId: 'assets', singularLabel: 'Property', pluralLabel: 'Properties' },
          ],
          contactTypes: [
            { name: 'tenant', label: 'Tenant', states: ['prospect', 'negotiating', 'active', 'inactive'] },
            { name: 'buyer', label: 'Buyer', states: ['prospect', 'active', 'closed'] },
            { name: 'seller', label: 'Seller', states: ['prospect', 'listed', 'closed'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'Initial inquiry' },
            { name: 'Qualified', description: 'Needs identified' },
            { name: 'Tour', description: 'Property tour scheduled' },
            { name: 'LOI', description: 'Letter of Intent' },
            { name: 'Negotiation', description: 'Terms discussion' },
            { name: 'Due Diligence', description: 'Inspection period' },
            { name: 'Closed', description: 'Deal complete' },
          ],
          documentTypes: [
            { name: 'loi', label: 'Letter of Intent' },
            { name: 'lease', label: 'Commercial Lease' },
            { name: 'financial_statement', label: 'Financial Statement' },
          ],
        },
      },
    },
  },
  healthcare: {
    label: 'Healthcare',
    icon: '🏥',
    niches: {
      medical_practice: {
        label: 'Medical Practice',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Patient', pluralLabel: 'Patients' },
          ],
          contactTypes: [
            { name: 'patient', label: 'Patient', states: ['new', 'active', 'inactive'] },
            { name: 'referring_provider', label: 'Referring Provider', states: ['active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New Patient', description: 'Initial registration' },
            { name: 'Intake Complete', description: 'Forms submitted' },
            { name: 'Scheduled', description: 'Appointment booked' },
            { name: 'Active Care', description: 'Ongoing treatment' },
          ],
          forms: [
            { name: 'Patient Intake', category: 'intake', fields: [
              { key: 'dob', label: 'Date of Birth', type: 'date' },
              { key: 'insurance', label: 'Insurance Provider', type: 'text' },
              { key: 'reason_for_visit', label: 'Reason for Visit', type: 'textarea' },
              { key: 'medications', label: 'Current Medications', type: 'textarea' },
            ]},
          ],
          documentTypes: [
            { name: 'intake_form', label: 'Intake Form' },
            { name: 'consent', label: 'Consent Form' },
            { name: 'referral', label: 'Referral' },
          ],
          workflows: [
            { name: 'Appointment Reminder', description: 'Send reminder 24 hours before appointment', triggerType: 'scheduled' },
            { name: 'Follow Up Care', description: 'Schedule follow-up after visit', triggerType: 'status_change' },
          ],
        },
      },
      therapy: {
        label: 'Therapy / Mental Health',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['inquiry', 'intake', 'active', 'discharged'] },
          ],
          pipelineStages: [
            { name: 'Inquiry', description: 'Initial contact' },
            { name: 'Consultation', description: 'Initial session' },
            { name: 'Active Treatment', description: 'Ongoing therapy' },
            { name: 'Maintenance', description: 'Less frequent sessions' },
            { name: 'Discharged', description: 'Treatment complete' },
          ],
          forms: [
            { name: 'Therapy Intake', category: 'intake', fields: [
              { key: 'presenting_issue', label: 'What brings you to therapy?', type: 'textarea' },
              { key: 'previous_therapy', label: 'Previous therapy experience?', type: 'textarea' },
              { key: 'goals', label: 'Treatment goals', type: 'textarea' },
            ]},
          ],
          documentTypes: [
            { name: 'consent', label: 'Informed Consent' },
            { name: 'intake_assessment', label: 'Intake Assessment' },
            { name: 'treatment_plan', label: 'Treatment Plan' },
          ],
        },
      },
      dental: {
        label: 'Dental Practice',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Patient', pluralLabel: 'Patients' },
          ],
          contactTypes: [
            { name: 'patient', label: 'Patient', states: ['new', 'active', 'recall_due', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New Patient', description: 'First appointment' },
            { name: 'Treatment Plan', description: 'Plan presented' },
            { name: 'In Treatment', description: 'Procedures scheduled' },
            { name: 'Complete', description: 'Treatment finished' },
            { name: 'Recall', description: 'Due for checkup' },
          ],
          forms: [
            { name: 'Dental History', category: 'intake', fields: [
              { key: 'last_visit', label: 'Last Dental Visit', type: 'date' },
              { key: 'concerns', label: 'Current Concerns', type: 'textarea' },
              { key: 'insurance', label: 'Dental Insurance', type: 'text' },
            ]},
          ],
          workflows: [
            { name: 'Recall Reminder', description: '6-month checkup reminder', triggerType: 'scheduled' },
          ],
        },
      },
    },
  },
  fitness_wellness: {
    label: 'Fitness & Wellness',
    icon: '💪',
    niches: {
      personal_training: {
        label: 'Personal Training',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['lead', 'trial', 'active', 'paused', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Lead', description: 'Initial inquiry' },
            { name: 'Consultation', description: 'Fitness assessment' },
            { name: 'Trial', description: 'Trial session' },
            { name: 'Active', description: 'Training program' },
          ],
          forms: [
            { name: 'Fitness Assessment', category: 'intake', fields: [
              { key: 'goals', label: 'Fitness Goals', type: 'multiselect', options: ['Weight Loss', 'Muscle Gain', 'Endurance', 'Flexibility', 'Sports Performance'] },
              { key: 'experience', label: 'Fitness Experience', type: 'select', options: ['Beginner', 'Intermediate', 'Advanced'] },
              { key: 'injuries', label: 'Current Injuries/Limitations', type: 'textarea' },
              { key: 'availability', label: 'Preferred Training Times', type: 'text' },
            ]},
          ],
          customModules: [
            { name: 'programs', singularLabel: 'Program', pluralLabel: 'Programs', description: 'Training programs' },
          ],
        },
      },
      gym: {
        label: 'Gym / Fitness Studio',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Member', pluralLabel: 'Members' },
          ],
          contactTypes: [
            { name: 'member', label: 'Member', states: ['prospect', 'trial', 'active', 'frozen', 'cancelled'] },
          ],
          pipelineStages: [
            { name: 'Tour', description: 'Facility tour' },
            { name: 'Trial', description: 'Trial membership' },
            { name: 'Joined', description: 'Signed up' },
            { name: 'Active', description: 'Current member' },
          ],
          forms: [
            { name: 'Membership Application', category: 'intake', fields: [
              { key: 'membership_type', label: 'Membership Type', type: 'select', options: ['Basic', 'Premium', 'Family', 'Student'] },
              { key: 'goals', label: 'Fitness Goals', type: 'textarea' },
              { key: 'referral', label: 'How did you hear about us?', type: 'text' },
            ]},
          ],
          workflows: [
            { name: 'Welcome Series', description: 'New member onboarding emails', triggerType: 'record_created' },
            { name: 'At-Risk Member', description: 'Reach out to inactive members', triggerType: 'scheduled' },
          ],
        },
      },
      spa: {
        label: 'Spa / Massage',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['new', 'active', 'vip', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Inquiry', description: 'Service inquiry' },
            { name: 'Booked', description: 'Appointment scheduled' },
            { name: 'Completed', description: 'Service completed' },
            { name: 'Follow Up', description: 'Rebooking outreach' },
          ],
          forms: [
            { name: 'Spa Intake', category: 'intake', fields: [
              { key: 'services', label: 'Services Interested In', type: 'multiselect', options: ['Massage', 'Facial', 'Body Treatment', 'Nails', 'Waxing'] },
              { key: 'allergies', label: 'Allergies/Sensitivities', type: 'textarea' },
              { key: 'pressure', label: 'Pressure Preference', type: 'select', options: ['Light', 'Medium', 'Firm', 'Deep'] },
            ]},
          ],
          workflows: [
            { name: 'Rebooking Reminder', description: 'Suggest rebooking after 30 days', triggerType: 'scheduled' },
          ],
        },
      },
    },
  },
  automotive: {
    label: 'Automotive',
    icon: '🚗',
    niches: {
      auto_repair: {
        label: 'Auto Repair Shop',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Customer', pluralLabel: 'Customers' },
            { moduleId: 'assets', singularLabel: 'Vehicle', pluralLabel: 'Vehicles' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['new', 'active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Inquiry', description: 'Service request' },
            { name: 'Inspection', description: 'Vehicle inspection' },
            { name: 'Estimate Sent', description: 'Quote provided' },
            { name: 'Approved', description: 'Work approved' },
            { name: 'In Progress', description: 'Repair underway' },
            { name: 'Complete', description: 'Ready for pickup' },
          ],
          forms: [
            { name: 'Service Request', category: 'intake', fields: [
              { key: 'vehicle', label: 'Vehicle (Year, Make, Model)', type: 'text' },
              { key: 'mileage', label: 'Current Mileage', type: 'number' },
              { key: 'issue', label: 'Describe the Issue', type: 'textarea' },
              { key: 'service_type', label: 'Service Type', type: 'select', options: ['Repair', 'Maintenance', 'Diagnostic', 'Tire Service'] },
            ]},
          ],
          documentTypes: [
            { name: 'estimate', label: 'Repair Estimate' },
            { name: 'invoice', label: 'Invoice' },
            { name: 'inspection_report', label: 'Inspection Report' },
          ],
          workflows: [
            { name: 'Service Reminder', description: 'Oil change/maintenance reminder', triggerType: 'scheduled' },
          ],
        },
      },
      detailing: {
        label: 'Auto Detailing',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Customer', pluralLabel: 'Customers' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['lead', 'booked', 'active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Quote Request', description: 'Service inquiry' },
            { name: 'Booked', description: 'Appointment scheduled' },
            { name: 'In Progress', description: 'Detailing in progress' },
            { name: 'Complete', description: 'Ready for pickup' },
          ],
          forms: [
            { name: 'Detailing Quote', category: 'intake', fields: [
              { key: 'vehicle_type', label: 'Vehicle Type', type: 'select', options: ['Sedan', 'SUV', 'Truck', 'Van', 'Motorcycle'] },
              { key: 'package', label: 'Service Package', type: 'select', options: ['Basic Wash', 'Interior Detail', 'Exterior Detail', 'Full Detail', 'Ceramic Coating'] },
              { key: 'add_ons', label: 'Add-ons', type: 'multiselect', options: ['Engine Clean', 'Headlight Restoration', 'Odor Removal', 'Pet Hair Removal'] },
            ]},
          ],
        },
      },
    },
  },
  beauty: {
    label: 'Beauty & Salon',
    icon: '💇',
    niches: {
      hair_salon: {
        label: 'Hair Salon',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['new', 'active', 'vip', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New Client', description: 'First visit' },
            { name: 'Consultation', description: 'Style consultation' },
            { name: 'Booked', description: 'Appointment scheduled' },
            { name: 'Regular', description: 'Recurring client' },
          ],
          forms: [
            { name: 'New Client Form', category: 'intake', fields: [
              { key: 'services', label: 'Services Interested In', type: 'multiselect', options: ['Haircut', 'Color', 'Highlights', 'Balayage', 'Blowout', 'Treatment'] },
              { key: 'allergies', label: 'Any Allergies?', type: 'textarea' },
              { key: 'stylist_preference', label: 'Stylist Preference', type: 'text' },
            ]},
          ],
          workflows: [
            { name: 'Appointment Reminder', description: 'Send reminder 24 hours before', triggerType: 'scheduled' },
            { name: 'Rebooking', description: 'Suggest rebooking after 6 weeks', triggerType: 'scheduled' },
          ],
        },
      },
      nail_salon: {
        label: 'Nail Salon',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['new', 'active', 'vip', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'Walk-in', description: 'Walk-in client' },
            { name: 'Booked', description: 'Appointment scheduled' },
            { name: 'Regular', description: 'Recurring client' },
          ],
          forms: [
            { name: 'Nail Service Form', category: 'intake', fields: [
              { key: 'services', label: 'Services', type: 'multiselect', options: ['Manicure', 'Pedicure', 'Gel', 'Acrylic', 'Dip', 'Nail Art'] },
              { key: 'sensitivities', label: 'Any Sensitivities?', type: 'textarea' },
            ]},
          ],
        },
      },
      barbershop: {
        label: 'Barbershop',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Client', pluralLabel: 'Clients' },
          ],
          contactTypes: [
            { name: 'client', label: 'Client', states: ['new', 'regular', 'vip', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New', description: 'First visit' },
            { name: 'Regular', description: 'Returning client' },
            { name: 'VIP', description: 'Loyal customer' },
          ],
          forms: [
            { name: 'Client Preferences', category: 'intake', fields: [
              { key: 'services', label: 'Services', type: 'multiselect', options: ['Haircut', 'Beard Trim', 'Hot Towel Shave', 'Line Up', 'Kids Cut'] },
              { key: 'barber_preference', label: 'Preferred Barber', type: 'text' },
            ]},
          ],
        },
      },
    },
  },
  other: {
    label: 'Other',
    icon: '📦',
    niches: {
      custom: {
        label: 'Custom Setup',
        config: {
          modules: [
            { moduleId: 'contacts', singularLabel: 'Contact', pluralLabel: 'Contacts' },
          ],
          contactTypes: [
            { name: 'customer', label: 'Customer', states: ['lead', 'active', 'inactive'] },
          ],
          pipelineStages: [
            { name: 'New', description: 'New lead' },
            { name: 'Contacted', description: 'Initial contact' },
            { name: 'Qualified', description: 'Qualified opportunity' },
            { name: 'Proposal', description: 'Proposal sent' },
            { name: 'Won', description: 'Deal closed' },
          ],
        },
      },
    },
  },
};

type Step = 'industry' | 'niche' | 'chat' | 'configuring';

// Configuration animation component with modules loading one at a time
interface ConfigModule {
  id: string;
  name: string;
  icon: React.ReactNode;
  color: string;
}

const CONFIG_MODULES: ConfigModule[] = [
  { id: 'contacts', name: 'Contacts', icon: <Users className="w-5 h-5" />, color: 'bg-blue-500' },
  { id: 'pipeline', name: 'Pipeline', icon: <Kanban className="w-5 h-5" />, color: 'bg-purple-500' },
  { id: 'forms', name: 'Forms', icon: <FileText className="w-5 h-5" />, color: 'bg-green-500' },
  { id: 'workflows', name: 'Workflows', icon: <GitBranch className="w-5 h-5" />, color: 'bg-orange-500' },
  { id: 'settings', name: 'Settings', icon: <Gear className="w-5 h-5" />, color: 'bg-gray-500' },
];

// All available modules for the chat configuration animation
const ALL_MODULES = [
  { id: 'crm', name: 'CRM', icon: AddressBook },
  { id: 'contacts', name: 'Contacts', icon: Users },
  { id: 'pipeline', name: 'Pipeline', icon: Kanban },
  { id: 'tasks', name: 'Tasks', icon: CheckSquare },
  { id: 'calendar', name: 'Calendar', icon: Calendar },
  { id: 'messages', name: 'Messages', icon: ChatCircle },
  { id: 'email', name: 'Email', icon: Envelope },
  { id: 'forms', name: 'Forms', icon: FileText },
  { id: 'files', name: 'Files', icon: Folder },
  { id: 'invoices', name: 'Invoices', icon: Receipt },
  { id: 'financials', name: 'Financials', icon: CurrencyDollar },
  { id: 'reports', name: 'Reports', icon: ChartBar },
  { id: 'workflows', name: 'Workflows', icon: Lightning },
  { id: 'portal', name: 'Portal', icon: Globe },
];

// Animated configuration visualization for the chat
function ChatConfigAnimation({ isAnalyzing, isCompleted = false }: { isAnalyzing: boolean; isCompleted?: boolean }) {
  const [activeModules, setActiveModules] = useState<string[]>([]);
  const [connections, setConnections] = useState<[string, string][]>([]);
  const [pulsingModule, setPulsingModule] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Randomly activate modules when analyzing
  useEffect(() => {
    // If completed, show all modules as active
    if (isCompleted) {
      setActiveModules(ALL_MODULES.map(m => m.id));
      // Set some nice default connections for completed state
      setConnections([
        ['crm', 'contacts'],
        ['contacts', 'email'],
        ['tasks', 'workflows'],
        ['calendar', 'tasks'],
        ['invoices', 'financials'],
        ['forms', 'portal'],
      ]);
      setPulsingModule(null);
      return;
    }

    if (!isAnalyzing) {
      setActiveModules([]);
      setConnections([]);
      setPulsingModule(null);
      return;
    }

    // Start with a few modules
    const initialModules = ['crm', 'contacts', 'tasks'];
    setActiveModules(initialModules);

    let interval: NodeJS.Timeout;
    let pulseInterval: NodeJS.Timeout;

    const activateMore = () => {
      setActiveModules(prev => {
        if (prev.length >= ALL_MODULES.length) return prev;
        const remaining = ALL_MODULES.filter(m => !prev.includes(m.id));
        if (remaining.length === 0) return prev;
        const next = remaining[Math.floor(Math.random() * remaining.length)];
        return [...prev, next.id];
      });
    };

    const addConnection = () => {
      setActiveModules(current => {
        if (current.length < 2) return current;
        const from = current[Math.floor(Math.random() * current.length)];
        const to = current[Math.floor(Math.random() * current.length)];
        if (from !== to) {
          setConnections(prev => {
            const exists = prev.some(([a, b]) => (a === from && b === to) || (a === to && b === from));
            if (!exists && prev.length < 8) {
              return [...prev, [from, to]];
            }
            return prev;
          });
        }
        return current;
      });
    };

    const pulse = () => {
      setActiveModules(current => {
        if (current.length === 0) return current;
        const id = current[Math.floor(Math.random() * current.length)];
        setPulsingModule(id);
        setTimeout(() => setPulsingModule(null), 300);
        return current;
      });
    };

    // Activate modules progressively
    interval = setInterval(() => {
      activateMore();
      if (Math.random() > 0.5) addConnection();
    }, 400);

    pulseInterval = setInterval(pulse, 600);

    return () => {
      clearInterval(interval);
      clearInterval(pulseInterval);
    };
  }, [isAnalyzing, isCompleted]);

  // Draw connection lines
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || connections.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Get module positions
    const getPos = (id: string) => {
      const el = container.querySelector(`[data-module="${id}"]`);
      if (!el) return null;
      const elRect = el.getBoundingClientRect();
      return {
        x: elRect.left - rect.left + elRect.width / 2,
        y: elRect.top - rect.top + elRect.height / 2,
      };
    };

    // Draw connections
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);

    connections.forEach(([from, to]) => {
      const fromPos = getPos(from);
      const toPos = getPos(to);
      if (fromPos && toPos) {
        ctx.beginPath();
        ctx.moveTo(fromPos.x, fromPos.y);
        // Curved line
        const midX = (fromPos.x + toPos.x) / 2;
        const midY = (fromPos.y + toPos.y) / 2 - 15;
        ctx.quadraticCurveTo(midX, midY, toPos.x, toPos.y);
        ctx.stroke();
      }
    });
  }, [connections, activeModules]);

  if (!isAnalyzing && !isCompleted && activeModules.length === 0) return null;

  return (
    <div className="mb-6">
      <div ref={containerRef} className="relative bg-muted/50 rounded-2xl border border-border p-6 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 0 }}
        />

        {/* Scanning line effect */}
        {isAnalyzing && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 1 }}>
            <div
              className="absolute w-full h-0.5 bg-gradient-to-r from-transparent via-foreground/40 to-transparent"
              style={{
                animation: 'scan 2s ease-in-out infinite',
                top: '50%',
              }}
            />
          </div>
        )}

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-4">
            <Gear className={`w-4 h-4 text-muted-foreground ${isAnalyzing ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              {isAnalyzing ? 'Analyzing your business...' : 'Configuration Preview'}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {ALL_MODULES.map((module) => {
              const Icon = module.icon;
              const isActive = activeModules.includes(module.id);
              const isPulsing = pulsingModule === module.id;

              return (
                <div
                  key={module.id}
                  data-module={module.id}
                  className={`
                    flex flex-col items-center p-2 rounded-lg transition-all duration-300
                    ${isActive ? 'opacity-100' : 'opacity-20'}
                    ${isPulsing ? 'scale-110' : 'scale-100'}
                  `}
                >
                  <div className={`
                    w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300
                    ${isActive ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground'}
                    ${isPulsing ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background' : ''}
                  `}>
                    <Icon className="w-4 h-4" weight={isActive ? 'fill' : 'regular'} />
                  </div>
                  <span className={`text-[10px] mt-1 font-medium transition-colors ${isActive ? 'text-foreground' : 'text-muted-foreground/50'}`}>
                    {module.name}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Status indicators */}
          {(isAnalyzing || isCompleted) && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${isCompleted ? 'bg-green-400' : 'bg-green-400 animate-pulse'}`} />
                  <span>{activeModules.length} modules {isCompleted ? 'configured' : 'detected'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${isCompleted ? 'bg-blue-400' : 'bg-blue-400 animate-pulse'}`} />
                  <span>{connections.length} connections {isCompleted ? 'established' : 'mapped'}</span>
                </div>
                {isCompleted && (
                  <div className="flex items-center gap-1.5 ml-auto">
                    <CheckCircle className="w-3.5 h-3.5 text-green-400" weight="fill" />
                    <span className="text-green-400 font-medium">Configuration ready</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes scan {
          0%, 100% { transform: translateY(-100px); opacity: 0; }
          50% { transform: translateY(100px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

function ConfiguringAnimation({ selectedIndustry, selectedNiche }: { selectedIndustry: string | null; selectedNiche: string | null }) {
  const [activeModules, setActiveModules] = useState<string[]>([]);
  const [connectedModules, setConnectedModules] = useState<string[]>([]);
  const [phase, setPhase] = useState<'loading' | 'connecting' | 'complete'>('loading');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Get niche label for display
  const nicheLabel = selectedIndustry && selectedNiche
    ? INDUSTRIES[selectedIndustry]?.niches[selectedNiche]?.label || 'your business'
    : 'your business';

  // Draw connection lines between modules
  const drawConnections = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Get module positions
    const moduleElements = container.querySelectorAll('[data-module-id]');
    const positions: { id: string; x: number; y: number }[] = [];

    moduleElements.forEach((el) => {
      const moduleRect = el.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      positions.push({
        id: el.getAttribute('data-module-id') || '',
        x: moduleRect.left - containerRect.left + moduleRect.width / 2,
        y: moduleRect.top - containerRect.top + moduleRect.height / 2,
      });
    });

    // Draw connections between consecutive connected modules
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);

    for (let i = 0; i < connectedModules.length - 1; i++) {
      const fromModule = positions.find(p => p.id === connectedModules[i]);
      const toModule = positions.find(p => p.id === connectedModules[i + 1]);

      if (fromModule && toModule) {
        ctx.beginPath();
        ctx.moveTo(fromModule.x, fromModule.y);

        // Draw curved line
        const midX = (fromModule.x + toModule.x) / 2;
        const midY = (fromModule.y + toModule.y) / 2 - 20;
        ctx.quadraticCurveTo(midX, midY, toModule.x, toModule.y);
        ctx.stroke();
      }
    }
  }, [connectedModules]);

  // Animate modules loading one by one
  useEffect(() => {
    const loadModules = async () => {
      for (let i = 0; i < CONFIG_MODULES.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 300));
        setActiveModules(prev => [...prev, CONFIG_MODULES[i].id]);
      }

      // Start connecting phase
      await new Promise(resolve => setTimeout(resolve, 400));
      setPhase('connecting');

      for (let i = 0; i < CONFIG_MODULES.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 250));
        setConnectedModules(prev => [...prev, CONFIG_MODULES[i].id]);
      }

      // Complete
      await new Promise(resolve => setTimeout(resolve, 300));
      setPhase('complete');
    };

    loadModules();
  }, []);

  // Redraw connections when modules connect
  useEffect(() => {
    if (phase === 'connecting' || phase === 'complete') {
      drawConnections();
    }
  }, [connectedModules, phase, drawConnections]);

  const progress = phase === 'complete'
    ? 100
    : phase === 'connecting'
      ? 50 + (connectedModules.length / CONFIG_MODULES.length) * 50
      : (activeModules.length / CONFIG_MODULES.length) * 50;

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-xl font-bold text-foreground mb-2">
            Configuring for {nicheLabel}
          </h2>
          <p className="text-muted-foreground text-sm">
            {phase === 'loading' && 'Loading modules...'}
            {phase === 'connecting' && 'Connecting components...'}
            {phase === 'complete' && 'Configuration complete!'}
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-8">
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-foreground rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between mt-2 text-xs text-muted-foreground">
            <span>Loading</span>
            <span>Connecting</span>
            <span>Complete</span>
          </div>
        </div>

        {/* Modules visualization */}
        <div ref={containerRef} className="relative bg-muted/50 rounded-2xl border border-border p-8">
          <canvas
            ref={canvasRef}
            className="absolute inset-0 pointer-events-none"
            style={{ zIndex: 1 }}
          />

          <div className="relative z-10 grid grid-cols-5 gap-4">
            {CONFIG_MODULES.map((module) => {
              const isActive = activeModules.includes(module.id);
              const isConnected = connectedModules.includes(module.id);

              return (
                <div
                  key={module.id}
                  data-module-id={module.id}
                  className={`flex flex-col items-center transition-all duration-500 ${
                    isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 ${
                    isConnected
                      ? 'bg-foreground text-background shadow-lg'
                      : isActive
                        ? 'bg-muted text-muted-foreground'
                        : 'bg-muted/50 text-muted-foreground/50'
                  }`}>
                    {isConnected ? (
                      <CheckCircle className="w-5 h-5" weight="fill" />
                    ) : isActive && phase === 'loading' ? (
                      <CircleNotch className="w-5 h-5 animate-spin" />
                    ) : (
                      module.icon
                    )}
                  </div>
                  <span className={`text-xs mt-2 font-medium transition-colors duration-300 ${
                    isConnected ? 'text-foreground' : 'text-muted-foreground'
                  }`}>
                    {module.name}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Status messages */}
          <div className="mt-6 pt-4 border-t border-border">
            <div className="space-y-2">
              {activeModules.map((moduleId, index) => {
                const module = CONFIG_MODULES.find(m => m.id === moduleId);
                const isConnected = connectedModules.includes(moduleId);
                return (
                  <div
                    key={moduleId}
                    className="flex items-center gap-2 text-sm animate-fade-in"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    {isConnected ? (
                      <Check className="w-4 h-4 text-green-400" />
                    ) : (
                      <CircleNotch className="w-4 h-4 text-muted-foreground animate-spin" />
                    )}
                    <span className={isConnected ? 'text-foreground/80' : 'text-muted-foreground'}>
                      {isConnected ? `${module?.name} configured` : `Setting up ${module?.name}...`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateX(-8px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}

export default function SetupChat() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { industry?: string; description?: string } | null;
  const preselectedIndustry = locationState?.industry;
  const prefilledDescription = locationState?.description;

  // Determine initial step based on what was passed
  const getInitialStep = (): Step => {
    if (prefilledDescription) return 'chat';
    if (preselectedIndustry && INDUSTRIES[preselectedIndustry]) return 'niche';
    return 'industry';
  };

  const [step, setStep] = useState<Step>(getInitialStep());
  const [selectedIndustry, setSelectedIndustry] = useState<string | null>(preselectedIndustry && INDUSTRIES[preselectedIndustry] ? preselectedIndustry : null);
  const [selectedNiche, setSelectedNiche] = useState<string | null>(null);
  const initRef = useRef(false); // Guard against React StrictMode double-mounting

  // Chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [industryDescription, setIndustryDescription] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Configuration state
  const [config, setConfig] = useState<DemoConfiguration>({
    businessName: '',
    businessDescription: '',
    industry: '',
    niche: '',
    modules: [],
    contactTypes: [],
    lifecycleStatuses: [],
    pipelineStages: [],
    forms: [],
    documentTypes: [],
    workflows: [],
    customModules: [],
    teamRoles: [],
    createdAt: new Date().toISOString(),
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize chat with prefilled description from landing page
  useEffect(() => {
    // Guard against React StrictMode double-mounting
    if (initRef.current) return;

    if (prefilledDescription && step === 'chat') {
      initRef.current = true;

      // Show welcome message and user's description
      const welcomeMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Hi! Tell me about your business and I'll configure the perfect setup for you.",
      };
      const userMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'user',
        content: prefilledDescription,
      };
      setMessages([welcomeMessage, userMessage]);

      // Trigger the AI response
      handleDescriptionChat(prefilledDescription);
    }
  }, [prefilledDescription, step]);

  // Handle chat when user describes their business (from landing page input)
  const handleDescriptionChat = async (description: string) => {
    setIsLoading(true);
    try {
      const apiBase = import.meta.env.VITE_API_URL || '/api/v1';
      const response = await fetch(`${apiBase}/ai/demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'user', content: description }
          ],
          systemPrompt: `You are a setup assistant for Suitenote, an all-in-one business management platform. The user has described their business.

SUITENOTE'S BUILT-IN MODULES (only reference these):
- CRM: Contacts, leads, deals, pipeline management
- Tasks: Task management with assignments and due dates
- Calendar: Scheduling and appointments
- Message Channels: Internal team communication (like Slack, but built into Suitenote)
- Email Campaigns: Email marketing and sequences
- Forms: Custom forms for intake, surveys, applications
- Files: Document storage and organization
- E-Sign: Electronic signatures for contracts
- Invoices: Billing and payments
- Reports: Analytics and reporting
- Financials: Revenue and expense tracking
- Custom Modules: Create any custom data structure

IMPORTANT:
- NEVER suggest external tools or platforms (no Slack, Teams, HubSpot, Mailchimp, etc.)
- ONLY recommend Suitenote's built-in features listed above
- Focus on how Suitenote can be configured for their specific needs

Based on their description, acknowledge their business type and ask 1-2 brief clarifying questions to understand what features they need most. Keep your response concise and friendly.`,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        // Handle various response structures from the AI endpoint
        let content = data.message || data.data?.content || data.content || data.text || data.data?.text;

        // If content is still not found, check if data itself is the content string
        if (!content && typeof data === 'string') {
          content = data;
        }

        // Clean up any markdown artifacts like ** at the start
        if (content) {
          content = content.replace(/^\*\*\s*text:\s*/i, '').trim();
        }

        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: content || "Thanks for sharing! I'd love to configure Suitenote for your needs. Which of these would be most important: CRM and pipeline management, scheduling and calendar, invoicing, or document management?",
          showGetStarted: true,
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Thanks for sharing! I'd like to configure your Suitenote workspace. Which features matter most to you: managing contacts and deals, task management, scheduling, invoicing, or document handling?",
          showGetStarted: true,
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Thanks for sharing! Let me help configure Suitenote for you. What's most important: tracking contacts and sales, managing tasks and projects, scheduling, or handling documents and invoices?",
        showGetStarted: true,
      };
      setMessages(prev => [...prev, assistantMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle free-text description submission (similar to landing page)
  const handleDescriptionSubmit = (description: string) => {
    // Show welcome message and user's description
    const welcomeMessage: Message = {
      id: Date.now().toString(),
      role: 'assistant',
      content: "Hi! Tell me about your business and I'll configure the perfect setup for you.",
    };
    const userMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'user',
      content: description,
    };
    setMessages([welcomeMessage, userMessage]);
    setStep('chat');

    // Set a default configuration with the business description
    // This will be saved to localStorage when user continues to setup
    const defaultConfig: DemoConfiguration = {
      businessName: '',
      businessDescription: description,
      industry: 'other',
      niche: 'custom',
      modules: [
        { moduleId: 'crm', singularLabel: 'CRM', pluralLabel: 'CRM' },
        { moduleId: 'contacts', singularLabel: 'Contact', pluralLabel: 'Contacts' },
        { moduleId: 'tasks', singularLabel: 'Task', pluralLabel: 'Tasks' },
        { moduleId: 'calendar', singularLabel: 'Event', pluralLabel: 'Calendar' },
        { moduleId: 'files', singularLabel: 'File', pluralLabel: 'Files' },
        { moduleId: 'invoices', singularLabel: 'Invoice', pluralLabel: 'Invoices' },
        { moduleId: 'workflows', singularLabel: 'Workflow', pluralLabel: 'Workflows' },
      ],
      contactTypes: [
        { name: 'customer', label: 'Customer', states: ['lead', 'active', 'inactive'] },
      ],
      lifecycleStatuses: [],
      pipelineStages: [
        { name: 'New', description: 'New lead' },
        { name: 'Contacted', description: 'Initial contact made' },
        { name: 'Qualified', description: 'Lead qualified' },
        { name: 'Proposal', description: 'Proposal sent' },
        { name: 'Won', description: 'Deal closed' },
      ],
      forms: [],
      documentTypes: [],
      workflows: [],
      customModules: [],
      teamRoles: [],
      createdAt: new Date().toISOString(),
    };
    setConfig(defaultConfig);

    // Trigger the AI response
    handleDescriptionChat(description);
  };

  const handleIndustrySelect = (industryKey: string) => {
    setSelectedIndustry(industryKey);
    setStep('niche');
  };

  const handleNicheSelect = (nicheKey: string) => {
    if (!selectedIndustry) return;

    const industry = INDUSTRIES[selectedIndustry];
    const niche = industry.niches[nicheKey];

    setSelectedNiche(nicheKey);
    setStep('configuring');

    // Build the full configuration
    const fullConfig: DemoConfiguration = {
      businessName: '',
      businessDescription: `${niche.label} business`,
      industry: selectedIndustry,
      niche: nicheKey,
      modules: niche.config.modules || [],
      contactTypes: niche.config.contactTypes || [],
      lifecycleStatuses: niche.config.lifecycleStatuses || [],
      pipelineStages: niche.config.pipelineStages || [],
      forms: niche.config.forms || [],
      documentTypes: niche.config.documentTypes || [],
      workflows: niche.config.workflows || [],
      customModules: niche.config.customModules || [],
      teamRoles: [],
      createdAt: new Date().toISOString(),
    };

    setConfig(fullConfig);

    // Simulate configuration with visual feedback
    setTimeout(() => {
      // Build actions list for display
      const actions: ConfigAction[] = [];

      fullConfig.modules.forEach(m => {
        actions.push({
          type: 'configure_module',
          description: `Renamed module to "${m.pluralLabel}"`,
          status: 'completed',
          details: m,
        });
      });

      fullConfig.contactTypes.forEach(ct => {
        actions.push({
          type: 'create_contact_type',
          description: `Created "${ct.label}" contact type`,
          status: 'completed',
          details: ct,
        });
      });

      fullConfig.pipelineStages.forEach(ps => {
        actions.push({
          type: 'create_pipeline_stage',
          description: `Added "${ps.name}" pipeline stage`,
          status: 'completed',
          details: ps,
        });
      });

      fullConfig.forms.forEach(f => {
        actions.push({
          type: 'create_form',
          description: `Created "${f.name}" form`,
          status: 'completed',
          details: f,
        });
      });

      fullConfig.workflows.forEach(w => {
        actions.push({
          type: 'create_workflow',
          description: `Created "${w.name}" workflow`,
          status: 'completed',
          details: w,
        });
      });

      fullConfig.customModules.forEach(cm => {
        actions.push({
          type: 'create_custom_module',
          description: `Created "${cm.pluralLabel}" module`,
          status: 'completed',
          details: cm,
        });
      });

      const welcomeMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `I've configured your ${niche.label} workspace with everything you need to get started. Here's what I set up:`,
        actions,
        showGetStarted: true,
      };

      setMessages([welcomeMessage]);
      setStep('chat');
    }, 1500);
  };

  const handleBackToIndustry = () => {
    setSelectedIndustry(null);
    setSelectedNiche(null);
    setStep('industry');
  };

  const handleContinueToSetup = () => {
    // Save config to localStorage
    localStorage.setItem(DEMO_CONFIG_KEY, JSON.stringify(config));
    navigate('/setup');
  };

  const handleSendMessage = async (messageText: string) => {
    if (!messageText.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: messageText.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const apiBase = import.meta.env.VITE_API_URL || '/api/v1';
      const nicheLabel = selectedNiche ? INDUSTRIES[selectedIndustry!]?.niches[selectedNiche]?.label : '';
      const systemPrompt = `You are helping configure Suitenote for a ${nicheLabel} business. Suitenote is an all-in-one business management platform.

SUITENOTE'S BUILT-IN MODULES (only reference these):
- CRM: Contacts, leads, deals, pipeline management with custom stages
- Tasks: Task management with assignments, due dates, and workflows
- Calendar: Scheduling, appointments, and event management
- Message Channels: Internal team communication channels
- Email Campaigns: Email marketing, sequences, and templates
- Forms: Custom forms for intake, surveys, applications
- Files: Document storage and organization
- E-Sign: Electronic signatures for contracts and agreements
- Invoices: Billing, payments, and quotes
- Reports: Analytics and custom reporting
- Financials: Revenue and expense tracking
- Custom Modules: Create custom data structures for anything else

IMPORTANT RULES:
- NEVER suggest external tools or platforms (no Slack, Teams, HubSpot, Mailchimp, Salesforce, etc.)
- ONLY recommend Suitenote's built-in features
- Suggest specific configurations like custom pipeline stages, form fields, or workflow automations

The user wants to customize their configuration. Suggest specific Suitenote features and settings based on their request. Keep responses brief and actionable.`;

      const response = await fetch(`${apiBase}/ai/demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content,
          })),
          systemPrompt,
        }),
      });

      if (!response.ok) throw new Error('Failed to get AI response');

      const data = await response.json();
      // Handle various response structures from the AI endpoint
      let assistantContent = data.message || data.data?.content || data.content || data.text || data.data?.text || 'I can help you customize your configuration. What would you like to change?';

      // Clean up any markdown artifacts and JSON blocks
      assistantContent = assistantContent
        .replace(/^\*\*\s*text:\s*/i, '')
        .replace(/```json[\s\S]*?```/g, '')
        .trim();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: assistantContent,
        showGetStarted: true,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I can help you customize your Suitenote configuration. Would you like to adjust your pipeline stages, add custom fields, set up workflow automations, or configure forms?',
        showGetStarted: true,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(input);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none dark:opacity-100 opacity-30"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(128,128,128,0.15) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Header - Glassmorphism */}
      <header className="relative z-50 bg-background/60 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-6 w-auto max-w-[120px] object-contain dark:brightness-0 dark:invert" />
          </Link>
          <Link to="/login" className="text-[10px] font-bold tracking-widest text-muted-foreground hover:text-foreground transition-colors">
            SIGN IN
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative z-10">
        {/* Step 1: Industry Selection */}
        {step === 'industry' && (
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
            <div className="max-w-2xl w-full">
              <div className="text-center mb-10">
                <div className="flex items-center justify-center mb-6">
                  <img src="/logo.png" alt="Suitenote" className="h-8 w-auto max-w-[160px] object-contain dark:brightness-0 dark:invert" />
                </div>
                <h1 className="text-2xl font-bold text-foreground mb-2">
                  What industry are you in?
                </h1>
                <p className="text-muted-foreground">
                  We'll configure your workspace with the right tools for your business
                </p>
              </div>

              {/* Free-text description input */}
              <div className="mb-8">
                <form onSubmit={(e) => {
                  e.preventDefault();
                  if (industryDescription.trim()) {
                    handleDescriptionSubmit(industryDescription.trim());
                  }
                }}>
                  <div className="relative">
                    <input
                      type="text"
                      value={industryDescription}
                      onChange={(e) => setIndustryDescription(e.target.value)}
                      placeholder="Describe your business..."
                      className="w-full bg-muted/50 border border-border rounded-2xl py-4 px-6 text-base focus:outline-none focus:border-primary transition placeholder:text-muted-foreground"
                    />
                    <button
                      type="submit"
                      disabled={!industryDescription.trim()}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl transition ${
                        industryDescription.trim()
                          ? 'bg-foreground text-background hover:opacity-90'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <PaperPlaneTilt className="w-4 h-4" />
                    </button>
                  </div>
                </form>
                <p className="text-center text-xs text-muted-foreground mt-2">
                  or select an industry below
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {Object.entries(INDUSTRIES).map(([key, industry]) => (
                  <button
                    key={key}
                    onClick={() => handleIndustrySelect(key)}
                    className="flex items-center gap-3 p-4 rounded-xl border border-border bg-muted/50 hover:bg-muted hover:border-border/80 transition-all text-left"
                  >
                    <span className="text-2xl">{industry.icon}</span>
                    <span className="text-sm font-medium text-foreground">{industry.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Niche Selection */}
        {step === 'niche' && selectedIndustry && (
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
            <div className="max-w-2xl w-full">
              <button
                onClick={handleBackToIndustry}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors"
              >
                <CaretLeft className="w-4 h-4" />
                Back to industries
              </button>

              <div className="text-center mb-10">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <span className="text-3xl">{INDUSTRIES[selectedIndustry].icon}</span>
                  <h1 className="text-2xl font-bold text-foreground">
                    {INDUSTRIES[selectedIndustry].label}
                  </h1>
                </div>
                <p className="text-muted-foreground">
                  Select your specific business type
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {Object.entries(INDUSTRIES[selectedIndustry].niches).map(([key, niche]) => (
                  <button
                    key={key}
                    onClick={() => handleNicheSelect(key)}
                    className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/50 hover:bg-muted hover:border-border/80 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-5 h-5 text-muted-foreground" />
                      <span className="text-sm font-medium text-foreground">{niche.label}</span>
                    </div>
                    <CaretRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Configuring State - Sophisticated Animation */}
        {step === 'configuring' && (
          <ConfiguringAnimation
            selectedIndustry={selectedIndustry}
            selectedNiche={selectedNiche}
          />
        )}

        {/* Step 3: Chat / Customization */}
        {step === 'chat' && (
          <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-8">
              <div className="space-y-6">
                {messages.map((message) => (
                  <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {message.role === 'assistant' && (
                      <div className="flex-shrink-0 w-8 h-8 bg-foreground rounded-full flex items-center justify-center">
                        <span className="text-background text-xs font-bold">S</span>
                      </div>
                    )}

                    <div className={`max-w-[85%] ${message.role === 'user' ? 'order-first' : ''}`}>
                      <div
                        className={`px-4 py-3 rounded-2xl ${
                          message.role === 'user'
                            ? 'bg-foreground text-background'
                            : 'bg-muted/50 border border-border text-foreground'
                        }`}
                      >
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>

                        {/* Configuration Actions */}
                        {message.actions && message.actions.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-border">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                              Configuration Applied
                            </p>
                            <div className="space-y-1.5">
                              {message.actions.map((action, i) => (
                                <div key={i} className="flex items-center gap-2 text-sm">
                                  <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
                                  <span className="text-foreground/80">{action.description}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Configuration Preview and Action Buttons */}
                      {message.showGetStarted && message.role === 'assistant' && (
                        <>
                          {/* Show completed configuration animation */}
                          <div className="mt-4">
                            <ChatConfigAnimation isAnalyzing={false} isCompleted={true} />
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={handleContinueToSetup}
                              className="inline-flex items-center gap-2 px-5 py-2.5 bg-foreground text-background text-sm font-medium rounded-xl hover:opacity-90 transition-all"
                            >
                              Continue to Setup
                              <CaretRight className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => inputRef.current?.focus()}
                              className="inline-flex items-center gap-2 px-5 py-2.5 bg-muted/50 border border-border text-foreground text-sm font-medium rounded-xl hover:bg-muted transition-all"
                            >
                              Customize More
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}

                {/* Animated Configuration Visualization while loading */}
                {isLoading && (
                  <div className="space-y-4">
                    {/* Configuration Animation */}
                    <ChatConfigAnimation isAnalyzing={isLoading} />

                    {/* Loading message */}
                    <div className="flex gap-3 justify-start">
                      <div className="flex-shrink-0 w-8 h-8 bg-foreground rounded-full flex items-center justify-center">
                        <span className="text-background text-xs font-bold">S</span>
                      </div>
                      <div className="bg-muted/50 border border-border rounded-2xl px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 bg-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-1.5 h-1.5 bg-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-1.5 h-1.5 bg-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                          </div>
                          <span className="text-muted-foreground text-sm">Configuring your workspace...</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input Area */}
            <div className="border-t border-border bg-background/60 backdrop-blur-md p-4">
              <form onSubmit={handleSubmit} className="max-w-2xl mx-auto">
                <div className="relative bg-muted/50 border border-border rounded-2xl focus-within:border-primary transition-all">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask to customize your configuration..."
                    rows={1}
                    disabled={isLoading}
                    className="w-full px-4 py-3 pr-12 bg-transparent resize-none focus:outline-none text-foreground placeholder-muted-foreground text-sm rounded-2xl"
                    style={{ minHeight: '48px', maxHeight: '120px' }}
                    onInput={(e) => {
                      const target = e.target as HTMLTextAreaElement;
                      target.style.height = 'auto';
                      target.style.height = Math.min(target.scrollHeight, 120) + 'px';
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-xl transition-all ${
                      input.trim() && !isLoading
                        ? 'bg-foreground text-background hover:opacity-90'
                        : 'bg-muted text-muted-foreground cursor-not-allowed'
                    }`}
                  >
                    <PaperPlaneTilt className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
