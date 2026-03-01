import type { IndustryType } from '@standard/shared';

/**
 * Business Analysis Service
 *
 * Uses AI to analyze business descriptions and recommend configurations.
 * This powers intelligent onboarding and org setup.
 */

export interface ModuleRecommendation {
  moduleKey: string;
  enabled: boolean;
  priority: 'essential' | 'recommended' | 'optional';
  reason: string;
}

export interface BusinessAnalysisResult {
  // Detected or suggested industry
  suggestedIndustry: IndustryType;
  industryConfidence: number; // 0-1

  // Business understanding
  businessSummary: string;
  primaryServices: string[];
  targetCustomers: string;

  // Module recommendations
  modules: ModuleRecommendation[];

  // Terminology suggestions
  terminology: {
    contactLabel: { singular: string; plural: string };
    dealLabel: { singular: string; plural: string };
    assetLabel?: { singular: string; plural: string };
  };

  // Suggested pipeline stages
  pipelineStages: Array<{
    name: string;
    description: string;
  }>;

  // Suggested contact lifecycle
  lifecycleStages: Array<{
    value: string;
    label: string;
  }>;

  // Suggested event types for calendar
  eventTypes: Array<{
    name: string;
    duration: number;
    color: string;
  }>;

  // Document types for files
  documentTypes: Array<{
    name: string;
    label: string;
  }>;
}

const ANALYSIS_SYSTEM_PROMPT = `You are a business analysis AI that helps configure business management software based on a company's description.

Your task is to analyze a business description and output structured JSON that will configure their workspace.

AVAILABLE INDUSTRIES (choose the closest match):
- property_management: Property managers, landlords, HOAs
- real_estate: Real estate agents, brokers, developers
- home_services: HVAC, plumbing, electrical, cleaning, landscaping
- professional_services: Consultants, agencies, marketing firms
- behavioral_health: Therapists, counselors, mental health practices
- legal: Law firms, attorneys, legal services
- accounting: CPAs, bookkeepers, tax preparers
- fitness_wellness: Gyms, personal trainers, yoga studios, spas
- auto_repair: Auto shops, mechanics, body shops
- salon: Hair salons, barbershops, nail salons, med spas
- coworking: Coworking spaces, shared offices
- financial_services: Financial advisors, wealth management, insurance
- other: General businesses that don't fit above

AVAILABLE MODULES (recommend based on business needs):
- contacts: Core contact/customer management (almost always essential)
- crm: Sales pipeline, lead tracking, deals (for sales-focused businesses)
- tasks: Task management, to-dos, assignments
- calendar: Scheduling, events, appointments
- files: Document storage, file management
- workflows: Automation, triggers, sequences (for businesses wanting automation)
- portal: Client-facing portal for documents, communication
- invoices: Billing and invoicing (for service businesses that bill clients)
- appointments: Online booking, scheduling (for appointment-based businesses)
- email: Email integration and campaigns

TERMINOLOGY GUIDANCE:
- Property management: "Tenant/Tenants" for contacts, "Unit/Units" or "Property/Properties" for assets
- Real estate: "Client/Clients" for contacts, "Listing/Listings" or "Property/Properties" for assets
- Medical/therapy: "Patient/Patients" for contacts
- Legal: "Client/Clients" for contacts, "Case/Cases" or "Matter/Matters" for deals
- Fitness: "Member/Members" for contacts
- Salon: "Client/Clients" for contacts
- Financial: "Client/Clients" for contacts, "Account/Accounts" or "Portfolio/Portfolios" for assets

OUTPUT FORMAT:
Return ONLY valid JSON matching this structure:
{
  "suggestedIndustry": "industry_key",
  "industryConfidence": 0.9,
  "businessSummary": "Brief description of what this business does",
  "primaryServices": ["Service 1", "Service 2"],
  "targetCustomers": "Who their customers are",
  "modules": [
    {"moduleKey": "contacts", "enabled": true, "priority": "essential", "reason": "Why needed"},
    ...
  ],
  "terminology": {
    "contactLabel": {"singular": "Client", "plural": "Clients"},
    "dealLabel": {"singular": "Deal", "plural": "Deals"},
    "assetLabel": {"singular": "Property", "plural": "Properties"}
  },
  "pipelineStages": [
    {"name": "lead", "description": "Initial contact"},
    {"name": "qualified", "description": "Needs verified"},
    ...
  ],
  "lifecycleStages": [
    {"value": "prospect", "label": "Prospect"},
    {"value": "active", "label": "Active Customer"},
    ...
  ],
  "eventTypes": [
    {"name": "Meeting", "duration": 60, "color": "#3B82F6"},
    ...
  ],
  "documentTypes": [
    {"name": "contract", "label": "Contract"},
    {"name": "invoice", "label": "Invoice"},
    ...
  ]
}

Be thoughtful and specific. If the business description mentions specific workflows or processes, incorporate them into your recommendations.`;

class BusinessAnalysisService {
  /**
   * Analyze a business description and return configuration recommendations
   */
  async analyzeBusinessDescription(
    description: string,
    selectedIndustry?: IndustryType
  ): Promise<BusinessAnalysisResult> {
    const openaiApiKey = process.env.OPENAI_API_KEY;
    if (!openaiApiKey) {
      // Return sensible defaults if AI not available
      return this.getDefaultAnalysis(selectedIndustry || 'other');
    }

    const userPrompt = selectedIndustry && selectedIndustry !== 'other'
      ? `Business Description: ${description}\n\nThe user has indicated their industry is: ${selectedIndustry}. Use this to guide your analysis but also consider their description.`
      : `Business Description: ${description}`;

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: [
            { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.3, // Lower temperature for more consistent structure
          max_tokens: 2000,
          response_format: { type: 'json_object' },
        }),
      });

      if (!response.ok) {
        console.error('OpenAI API error:', await response.text());
        return this.getDefaultAnalysis(selectedIndustry || 'other');
      }

      const data = await response.json() as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;

      if (!content) {
        return this.getDefaultAnalysis(selectedIndustry || 'other');
      }

      const parsed = JSON.parse(content) as BusinessAnalysisResult;

      // Validate and fill in any missing fields
      return this.validateAndNormalize(parsed, selectedIndustry);
    } catch (error) {
      console.error('Business analysis error:', error);
      return this.getDefaultAnalysis(selectedIndustry || 'other');
    }
  }

  /**
   * Quick analysis with just industry (no description)
   */
  async analyzeByIndustry(industry: IndustryType): Promise<BusinessAnalysisResult> {
    // Use industry presets directly
    return this.getDefaultAnalysis(industry);
  }

  /**
   * Validate and normalize AI response
   */
  private validateAndNormalize(
    result: Partial<BusinessAnalysisResult>,
    selectedIndustry?: IndustryType
  ): BusinessAnalysisResult {
    const defaults = this.getDefaultAnalysis(selectedIndustry || result.suggestedIndustry || 'other');

    return {
      suggestedIndustry: result.suggestedIndustry || defaults.suggestedIndustry,
      industryConfidence: result.industryConfidence ?? 0.8,
      businessSummary: result.businessSummary || defaults.businessSummary,
      primaryServices: result.primaryServices || defaults.primaryServices,
      targetCustomers: result.targetCustomers || defaults.targetCustomers,
      modules: result.modules || defaults.modules,
      terminology: {
        contactLabel: result.terminology?.contactLabel || defaults.terminology.contactLabel,
        dealLabel: result.terminology?.dealLabel || defaults.terminology.dealLabel,
        assetLabel: result.terminology?.assetLabel,
      },
      pipelineStages: result.pipelineStages || defaults.pipelineStages,
      lifecycleStages: result.lifecycleStages || defaults.lifecycleStages,
      eventTypes: result.eventTypes || defaults.eventTypes,
      documentTypes: result.documentTypes || defaults.documentTypes,
    };
  }

  /**
   * Get default analysis based on industry
   */
  private getDefaultAnalysis(industry: IndustryType): BusinessAnalysisResult {
    const industryConfigs: Record<IndustryType, Partial<BusinessAnalysisResult>> = {
      property_management: {
        businessSummary: 'Property management company managing rental properties',
        primaryServices: ['Property management', 'Tenant relations', 'Maintenance coordination'],
        targetCustomers: 'Property owners and tenants',
        terminology: {
          contactLabel: { singular: 'Tenant', plural: 'Tenants' },
          dealLabel: { singular: 'Lease', plural: 'Leases' },
          assetLabel: { singular: 'Property', plural: 'Properties' },
        },
        pipelineStages: [
          { name: 'application', description: 'Application received' },
          { name: 'screening', description: 'Background check in progress' },
          { name: 'approved', description: 'Application approved' },
          { name: 'lease_sent', description: 'Lease sent for signing' },
          { name: 'move_in', description: 'Move-in scheduled' },
        ],
        lifecycleStages: [
          { value: 'prospect', label: 'Prospect' },
          { value: 'applicant', label: 'Applicant' },
          { value: 'active', label: 'Active Tenant' },
          { value: 'notice', label: 'Notice Given' },
          { value: 'former', label: 'Former Tenant' },
        ],
        eventTypes: [
          { name: 'Property Showing', duration: 30, color: '#3B82F6' },
          { name: 'Move-in Inspection', duration: 60, color: '#10B981' },
          { name: 'Maintenance Visit', duration: 120, color: '#F59E0B' },
        ],
        documentTypes: [
          { name: 'lease', label: 'Lease Agreement' },
          { name: 'application', label: 'Rental Application' },
          { name: 'inspection', label: 'Inspection Report' },
          { name: 'notice', label: 'Notice' },
        ],
      },
      real_estate: {
        businessSummary: 'Real estate brokerage helping clients buy and sell properties',
        primaryServices: ['Buyer representation', 'Seller representation', 'Property valuation'],
        targetCustomers: 'Home buyers and sellers',
        terminology: {
          contactLabel: { singular: 'Client', plural: 'Clients' },
          dealLabel: { singular: 'Transaction', plural: 'Transactions' },
          assetLabel: { singular: 'Listing', plural: 'Listings' },
        },
        pipelineStages: [
          { name: 'lead', description: 'New lead' },
          { name: 'consultation', description: 'Initial consultation' },
          { name: 'searching', description: 'Active search' },
          { name: 'offer', description: 'Offer submitted' },
          { name: 'under_contract', description: 'Under contract' },
          { name: 'closing', description: 'Closing process' },
        ],
        lifecycleStages: [
          { value: 'lead', label: 'Lead' },
          { value: 'active_buyer', label: 'Active Buyer' },
          { value: 'active_seller', label: 'Active Seller' },
          { value: 'under_contract', label: 'Under Contract' },
          { value: 'past_client', label: 'Past Client' },
        ],
        eventTypes: [
          { name: 'Showing', duration: 30, color: '#3B82F6' },
          { name: 'Open House', duration: 180, color: '#8B5CF6' },
          { name: 'Listing Presentation', duration: 60, color: '#10B981' },
          { name: 'Closing', duration: 120, color: '#F59E0B' },
        ],
        documentTypes: [
          { name: 'listing_agreement', label: 'Listing Agreement' },
          { name: 'purchase_agreement', label: 'Purchase Agreement' },
          { name: 'disclosure', label: 'Disclosure' },
          { name: 'inspection', label: 'Inspection Report' },
        ],
      },
      home_services: {
        businessSummary: 'Home services company providing maintenance and repair services',
        primaryServices: ['Repairs', 'Installations', 'Maintenance'],
        targetCustomers: 'Homeowners and property managers',
        terminology: {
          contactLabel: { singular: 'Customer', plural: 'Customers' },
          dealLabel: { singular: 'Job', plural: 'Jobs' },
          assetLabel: { singular: 'Property', plural: 'Properties' },
        },
        pipelineStages: [
          { name: 'estimate_requested', description: 'Estimate requested' },
          { name: 'estimate_sent', description: 'Estimate sent' },
          { name: 'approved', description: 'Job approved' },
          { name: 'scheduled', description: 'Work scheduled' },
          { name: 'in_progress', description: 'Work in progress' },
          { name: 'completed', description: 'Job completed' },
        ],
        lifecycleStages: [
          { value: 'lead', label: 'Lead' },
          { value: 'one_time', label: 'One-time Customer' },
          { value: 'recurring', label: 'Recurring Customer' },
          { value: 'inactive', label: 'Inactive' },
        ],
        eventTypes: [
          { name: 'Service Call', duration: 120, color: '#3B82F6' },
          { name: 'Estimate Visit', duration: 60, color: '#10B981' },
          { name: 'Follow-up', duration: 30, color: '#F59E0B' },
        ],
        documentTypes: [
          { name: 'estimate', label: 'Estimate' },
          { name: 'invoice', label: 'Invoice' },
          { name: 'work_order', label: 'Work Order' },
          { name: 'photo', label: 'Job Photo' },
        ],
      },
      professional_services: {
        businessSummary: 'Professional services firm providing expert consulting',
        primaryServices: ['Consulting', 'Strategy', 'Implementation'],
        targetCustomers: 'Businesses and organizations',
        terminology: {
          contactLabel: { singular: 'Client', plural: 'Clients' },
          dealLabel: { singular: 'Project', plural: 'Projects' },
        },
        pipelineStages: [
          { name: 'lead', description: 'Initial inquiry' },
          { name: 'discovery', description: 'Discovery call' },
          { name: 'proposal', description: 'Proposal sent' },
          { name: 'negotiation', description: 'Contract negotiation' },
          { name: 'signed', description: 'Contract signed' },
        ],
        lifecycleStages: [
          { value: 'prospect', label: 'Prospect' },
          { value: 'active_client', label: 'Active Client' },
          { value: 'completed', label: 'Project Completed' },
          { value: 'retainer', label: 'Retainer Client' },
        ],
        eventTypes: [
          { name: 'Discovery Call', duration: 30, color: '#3B82F6' },
          { name: 'Client Meeting', duration: 60, color: '#10B981' },
          { name: 'Workshop', duration: 180, color: '#8B5CF6' },
        ],
        documentTypes: [
          { name: 'proposal', label: 'Proposal' },
          { name: 'contract', label: 'Contract' },
          { name: 'deliverable', label: 'Deliverable' },
          { name: 'invoice', label: 'Invoice' },
        ],
      },
      behavioral_health: {
        businessSummary: 'Mental health practice providing therapy and counseling',
        primaryServices: ['Individual therapy', 'Group therapy', 'Assessments'],
        targetCustomers: 'Individuals seeking mental health support',
        terminology: {
          contactLabel: { singular: 'Patient', plural: 'Patients' },
          dealLabel: { singular: 'Case', plural: 'Cases' },
        },
        pipelineStages: [
          { name: 'inquiry', description: 'Initial inquiry' },
          { name: 'intake', description: 'Intake scheduled' },
          { name: 'assessment', description: 'Assessment complete' },
          { name: 'active_treatment', description: 'In treatment' },
        ],
        lifecycleStages: [
          { value: 'prospective', label: 'Prospective Patient' },
          { value: 'active', label: 'Active Patient' },
          { value: 'maintenance', label: 'Maintenance' },
          { value: 'discharged', label: 'Discharged' },
        ],
        eventTypes: [
          { name: 'Initial Consultation', duration: 60, color: '#3B82F6' },
          { name: 'Therapy Session', duration: 50, color: '#10B981' },
          { name: 'Group Session', duration: 90, color: '#8B5CF6' },
        ],
        documentTypes: [
          { name: 'intake_form', label: 'Intake Form' },
          { name: 'consent', label: 'Consent Form' },
          { name: 'treatment_plan', label: 'Treatment Plan' },
          { name: 'progress_note', label: 'Progress Note' },
        ],
      },
      legal: {
        businessSummary: 'Law firm providing legal services',
        primaryServices: ['Legal consultation', 'Representation', 'Document preparation'],
        targetCustomers: 'Individuals and businesses needing legal help',
        terminology: {
          contactLabel: { singular: 'Client', plural: 'Clients' },
          dealLabel: { singular: 'Matter', plural: 'Matters' },
        },
        pipelineStages: [
          { name: 'consultation', description: 'Initial consultation' },
          { name: 'engagement', description: 'Engagement letter sent' },
          { name: 'active', description: 'Active matter' },
          { name: 'settlement', description: 'In settlement/resolution' },
          { name: 'closed', description: 'Matter closed' },
        ],
        lifecycleStages: [
          { value: 'prospective', label: 'Prospective Client' },
          { value: 'active', label: 'Active Client' },
          { value: 'matter_closed', label: 'Matter Closed' },
          { value: 'referral_source', label: 'Referral Source' },
        ],
        eventTypes: [
          { name: 'Consultation', duration: 60, color: '#3B82F6' },
          { name: 'Court Date', duration: 240, color: '#EF4444' },
          { name: 'Client Meeting', duration: 60, color: '#10B981' },
          { name: 'Deposition', duration: 180, color: '#F59E0B' },
        ],
        documentTypes: [
          { name: 'engagement_letter', label: 'Engagement Letter' },
          { name: 'pleading', label: 'Pleading' },
          { name: 'contract', label: 'Contract' },
          { name: 'correspondence', label: 'Correspondence' },
        ],
      },
      accounting: {
        businessSummary: 'Accounting firm providing financial services',
        primaryServices: ['Tax preparation', 'Bookkeeping', 'Financial planning'],
        targetCustomers: 'Individuals and businesses',
        terminology: {
          contactLabel: { singular: 'Client', plural: 'Clients' },
          dealLabel: { singular: 'Engagement', plural: 'Engagements' },
        },
        pipelineStages: [
          { name: 'inquiry', description: 'Initial inquiry' },
          { name: 'proposal', description: 'Proposal sent' },
          { name: 'signed', description: 'Engagement signed' },
          { name: 'document_collection', description: 'Collecting documents' },
          { name: 'in_progress', description: 'Work in progress' },
          { name: 'review', description: 'Under review' },
          { name: 'completed', description: 'Completed' },
        ],
        lifecycleStages: [
          { value: 'prospect', label: 'Prospect' },
          { value: 'active', label: 'Active Client' },
          { value: 'tax_season', label: 'Tax Season Only' },
          { value: 'inactive', label: 'Inactive' },
        ],
        eventTypes: [
          { name: 'Consultation', duration: 60, color: '#3B82F6' },
          { name: 'Tax Review', duration: 90, color: '#10B981' },
          { name: 'Planning Meeting', duration: 60, color: '#8B5CF6' },
        ],
        documentTypes: [
          { name: 'tax_return', label: 'Tax Return' },
          { name: 'financial_statement', label: 'Financial Statement' },
          { name: 'engagement_letter', label: 'Engagement Letter' },
          { name: 'supporting_docs', label: 'Supporting Documents' },
        ],
      },
      fitness_wellness: {
        businessSummary: 'Fitness and wellness business',
        primaryServices: ['Personal training', 'Group classes', 'Wellness coaching'],
        targetCustomers: 'Individuals seeking fitness and wellness',
        terminology: {
          contactLabel: { singular: 'Member', plural: 'Members' },
          dealLabel: { singular: 'Membership', plural: 'Memberships' },
        },
        pipelineStages: [
          { name: 'inquiry', description: 'Inquiry/tour' },
          { name: 'trial', description: 'Trial membership' },
          { name: 'membership_offered', description: 'Membership offered' },
          { name: 'active', description: 'Active member' },
        ],
        lifecycleStages: [
          { value: 'prospect', label: 'Prospect' },
          { value: 'trial', label: 'Trial Member' },
          { value: 'active', label: 'Active Member' },
          { value: 'paused', label: 'Membership Paused' },
          { value: 'cancelled', label: 'Cancelled' },
        ],
        eventTypes: [
          { name: 'Personal Training', duration: 60, color: '#3B82F6' },
          { name: 'Group Class', duration: 45, color: '#10B981' },
          { name: 'Consultation', duration: 30, color: '#F59E0B' },
          { name: 'Assessment', duration: 60, color: '#8B5CF6' },
        ],
        documentTypes: [
          { name: 'waiver', label: 'Liability Waiver' },
          { name: 'membership_agreement', label: 'Membership Agreement' },
          { name: 'health_form', label: 'Health Questionnaire' },
        ],
      },
      auto_repair: {
        businessSummary: 'Auto repair shop',
        primaryServices: ['Repairs', 'Maintenance', 'Diagnostics'],
        targetCustomers: 'Vehicle owners',
        terminology: {
          contactLabel: { singular: 'Customer', plural: 'Customers' },
          dealLabel: { singular: 'Repair Order', plural: 'Repair Orders' },
          assetLabel: { singular: 'Vehicle', plural: 'Vehicles' },
        },
        pipelineStages: [
          { name: 'estimate_requested', description: 'Estimate requested' },
          { name: 'diagnosed', description: 'Diagnosed' },
          { name: 'estimate_approved', description: 'Estimate approved' },
          { name: 'in_progress', description: 'Repair in progress' },
          { name: 'quality_check', description: 'Quality check' },
          { name: 'ready', description: 'Ready for pickup' },
        ],
        lifecycleStages: [
          { value: 'first_time', label: 'First Time' },
          { value: 'returning', label: 'Returning Customer' },
          { value: 'fleet', label: 'Fleet Account' },
          { value: 'inactive', label: 'Inactive' },
        ],
        eventTypes: [
          { name: 'Drop-off', duration: 15, color: '#3B82F6' },
          { name: 'Pick-up', duration: 15, color: '#10B981' },
          { name: 'Inspection', duration: 60, color: '#F59E0B' },
        ],
        documentTypes: [
          { name: 'estimate', label: 'Estimate' },
          { name: 'invoice', label: 'Invoice' },
          { name: 'inspection_report', label: 'Inspection Report' },
        ],
      },
      salon: {
        businessSummary: 'Salon and spa services',
        primaryServices: ['Hair services', 'Beauty treatments', 'Spa services'],
        targetCustomers: 'Individuals seeking beauty and wellness services',
        terminology: {
          contactLabel: { singular: 'Client', plural: 'Clients' },
          dealLabel: { singular: 'Appointment', plural: 'Appointments' },
        },
        pipelineStages: [
          { name: 'inquiry', description: 'New inquiry' },
          { name: 'consultation', description: 'Consultation booked' },
          { name: 'regular', description: 'Regular client' },
        ],
        lifecycleStages: [
          { value: 'new', label: 'New Client' },
          { value: 'returning', label: 'Returning Client' },
          { value: 'vip', label: 'VIP Client' },
          { value: 'inactive', label: 'Inactive' },
        ],
        eventTypes: [
          { name: 'Haircut', duration: 45, color: '#3B82F6' },
          { name: 'Color Service', duration: 120, color: '#8B5CF6' },
          { name: 'Consultation', duration: 15, color: '#10B981' },
          { name: 'Spa Treatment', duration: 90, color: '#F59E0B' },
        ],
        documentTypes: [
          { name: 'intake_form', label: 'Client Intake' },
          { name: 'consent', label: 'Service Consent' },
        ],
      },
      coworking: {
        businessSummary: 'Coworking and shared office space',
        primaryServices: ['Desk rentals', 'Private offices', 'Meeting rooms'],
        targetCustomers: 'Remote workers, freelancers, and small teams',
        terminology: {
          contactLabel: { singular: 'Member', plural: 'Members' },
          dealLabel: { singular: 'Membership', plural: 'Memberships' },
          assetLabel: { singular: 'Space', plural: 'Spaces' },
        },
        pipelineStages: [
          { name: 'tour', description: 'Tour scheduled' },
          { name: 'trial', description: 'Day pass/trial' },
          { name: 'membership_offered', description: 'Membership offered' },
          { name: 'signed', description: 'Agreement signed' },
        ],
        lifecycleStages: [
          { value: 'prospect', label: 'Prospect' },
          { value: 'trial', label: 'Trial Member' },
          { value: 'active', label: 'Active Member' },
          { value: 'churned', label: 'Churned' },
        ],
        eventTypes: [
          { name: 'Tour', duration: 30, color: '#3B82F6' },
          { name: 'Meeting Room Booking', duration: 60, color: '#10B981' },
          { name: 'Community Event', duration: 120, color: '#8B5CF6' },
        ],
        documentTypes: [
          { name: 'membership_agreement', label: 'Membership Agreement' },
          { name: 'invoice', label: 'Invoice' },
        ],
      },
      financial_services: {
        businessSummary: 'Financial services and advisory',
        primaryServices: ['Financial planning', 'Investment management', 'Insurance'],
        targetCustomers: 'Individuals and families seeking financial guidance',
        terminology: {
          contactLabel: { singular: 'Client', plural: 'Clients' },
          dealLabel: { singular: 'Engagement', plural: 'Engagements' },
          assetLabel: { singular: 'Portfolio', plural: 'Portfolios' },
        },
        pipelineStages: [
          { name: 'prospect', description: 'Initial contact' },
          { name: 'discovery', description: 'Discovery meeting' },
          { name: 'proposal', description: 'Plan presented' },
          { name: 'implementation', description: 'Implementing plan' },
          { name: 'active', description: 'Ongoing management' },
        ],
        lifecycleStages: [
          { value: 'prospect', label: 'Prospect' },
          { value: 'onboarding', label: 'Onboarding' },
          { value: 'active', label: 'Active Client' },
          { value: 'review', label: 'Annual Review' },
        ],
        eventTypes: [
          { name: 'Discovery Meeting', duration: 60, color: '#3B82F6' },
          { name: 'Plan Review', duration: 60, color: '#10B981' },
          { name: 'Annual Review', duration: 90, color: '#8B5CF6' },
        ],
        documentTypes: [
          { name: 'financial_plan', label: 'Financial Plan' },
          { name: 'investment_policy', label: 'Investment Policy' },
          { name: 'account_application', label: 'Account Application' },
          { name: 'disclosure', label: 'Disclosure Document' },
        ],
      },
      other: {
        businessSummary: 'General business',
        primaryServices: ['Various services'],
        targetCustomers: 'Various customers',
        terminology: {
          contactLabel: { singular: 'Contact', plural: 'Contacts' },
          dealLabel: { singular: 'Deal', plural: 'Deals' },
        },
        pipelineStages: [
          { name: 'lead', description: 'New lead' },
          { name: 'qualified', description: 'Qualified' },
          { name: 'proposal', description: 'Proposal sent' },
          { name: 'negotiation', description: 'In negotiation' },
          { name: 'closed', description: 'Closed' },
        ],
        lifecycleStages: [
          { value: 'lead', label: 'Lead' },
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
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
      },
    };

    const config = industryConfigs[industry] || industryConfigs.other;

    // Determine which modules to enable based on industry
    const modules = this.getModulesForIndustry(industry);

    return {
      suggestedIndustry: industry,
      industryConfidence: 1.0,
      businessSummary: config.businessSummary!,
      primaryServices: config.primaryServices!,
      targetCustomers: config.targetCustomers!,
      modules,
      terminology: config.terminology!,
      pipelineStages: config.pipelineStages!,
      lifecycleStages: config.lifecycleStages!,
      eventTypes: config.eventTypes!,
      documentTypes: config.documentTypes!,
    };
  }

  /**
   * Get recommended modules for an industry
   */
  private getModulesForIndustry(industry: IndustryType): ModuleRecommendation[] {
    // All industries need contacts
    const baseModules: ModuleRecommendation[] = [
      { moduleKey: 'contacts', enabled: true, priority: 'essential', reason: 'Manage your customers and clients' },
      { moduleKey: 'tasks', enabled: true, priority: 'essential', reason: 'Track to-dos and assignments' },
      { moduleKey: 'calendar', enabled: true, priority: 'essential', reason: 'Schedule and track events' },
      { moduleKey: 'files', enabled: true, priority: 'recommended', reason: 'Store and organize documents' },
    ];

    // Industry-specific modules
    const industryModules: Record<IndustryType, ModuleRecommendation[]> = {
      property_management: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track lease applications and renewals' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Bill tenants and track payments' },
        { moduleKey: 'portal', enabled: true, priority: 'recommended', reason: 'Tenant portal for payments and requests' },
        { moduleKey: 'workflows', enabled: true, priority: 'recommended', reason: 'Automate lease renewals and reminders' },
      ],
      real_estate: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track buyers and sellers through transactions' },
        { moduleKey: 'appointments', enabled: true, priority: 'essential', reason: 'Schedule showings and meetings' },
        { moduleKey: 'portal', enabled: true, priority: 'recommended', reason: 'Share listings and documents with clients' },
        { moduleKey: 'workflows', enabled: true, priority: 'optional', reason: 'Automate follow-ups and reminders' },
      ],
      home_services: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track jobs from estimate to completion' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Invoice customers for services' },
        { moduleKey: 'appointments', enabled: true, priority: 'essential', reason: 'Schedule service calls' },
        { moduleKey: 'workflows', enabled: true, priority: 'recommended', reason: 'Automate job status updates' },
      ],
      professional_services: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track projects and engagements' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Bill clients for services' },
        { moduleKey: 'portal', enabled: true, priority: 'recommended', reason: 'Share deliverables with clients' },
        { moduleKey: 'workflows', enabled: true, priority: 'optional', reason: 'Automate project workflows' },
      ],
      behavioral_health: [
        { moduleKey: 'appointments', enabled: true, priority: 'essential', reason: 'Schedule therapy sessions' },
        { moduleKey: 'portal', enabled: true, priority: 'recommended', reason: 'Secure patient communication' },
        { moduleKey: 'crm', enabled: false, priority: 'optional', reason: 'Optional for tracking referral sources' },
        { moduleKey: 'workflows', enabled: true, priority: 'recommended', reason: 'Automate appointment reminders' },
      ],
      legal: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track matters and cases' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Bill clients for services' },
        { moduleKey: 'portal', enabled: true, priority: 'recommended', reason: 'Secure document sharing with clients' },
        { moduleKey: 'workflows', enabled: true, priority: 'optional', reason: 'Automate case workflows' },
      ],
      accounting: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track client engagements' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Bill clients for services' },
        { moduleKey: 'portal', enabled: true, priority: 'essential', reason: 'Secure document exchange' },
        { moduleKey: 'workflows', enabled: true, priority: 'recommended', reason: 'Automate tax season workflows' },
      ],
      fitness_wellness: [
        { moduleKey: 'appointments', enabled: true, priority: 'essential', reason: 'Schedule training sessions' },
        { moduleKey: 'crm', enabled: true, priority: 'recommended', reason: 'Track membership pipeline' },
        { moduleKey: 'invoices', enabled: true, priority: 'recommended', reason: 'Bill for services and memberships' },
        { moduleKey: 'portal', enabled: true, priority: 'optional', reason: 'Member portal for scheduling' },
      ],
      auto_repair: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track repair orders' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Invoice for repairs' },
        { moduleKey: 'appointments', enabled: true, priority: 'recommended', reason: 'Schedule drop-offs' },
        { moduleKey: 'workflows', enabled: true, priority: 'optional', reason: 'Automate status updates' },
      ],
      salon: [
        { moduleKey: 'appointments', enabled: true, priority: 'essential', reason: 'Book client appointments' },
        { moduleKey: 'crm', enabled: false, priority: 'optional', reason: 'Optional for tracking new clients' },
        { moduleKey: 'invoices', enabled: true, priority: 'recommended', reason: 'Bill clients for services' },
        { moduleKey: 'workflows', enabled: true, priority: 'recommended', reason: 'Automate appointment reminders' },
      ],
      coworking: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track member pipeline' },
        { moduleKey: 'invoices', enabled: true, priority: 'essential', reason: 'Bill for memberships' },
        { moduleKey: 'portal', enabled: true, priority: 'recommended', reason: 'Member portal for bookings' },
        { moduleKey: 'appointments', enabled: true, priority: 'recommended', reason: 'Book meeting rooms and tours' },
      ],
      financial_services: [
        { moduleKey: 'crm', enabled: true, priority: 'essential', reason: 'Track client relationships' },
        { moduleKey: 'portal', enabled: true, priority: 'essential', reason: 'Secure client portal' },
        { moduleKey: 'appointments', enabled: true, priority: 'recommended', reason: 'Schedule client meetings' },
        { moduleKey: 'workflows', enabled: true, priority: 'recommended', reason: 'Automate review reminders' },
      ],
      other: [
        { moduleKey: 'crm', enabled: true, priority: 'recommended', reason: 'Track deals and opportunities' },
        { moduleKey: 'invoices', enabled: true, priority: 'optional', reason: 'Bill customers if needed' },
        { moduleKey: 'workflows', enabled: false, priority: 'optional', reason: 'Automate processes when needed' },
        { moduleKey: 'portal', enabled: false, priority: 'optional', reason: 'Share information with clients' },
      ],
    };

    return [
      ...baseModules,
      ...(industryModules[industry] || industryModules.other),
    ];
  }
}

export const businessAnalysisService = new BusinessAnalysisService();
