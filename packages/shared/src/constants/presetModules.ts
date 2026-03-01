// ============================================================
// PRESET MODULE LIBRARY
// Everything that represents business data is a Module.
// CRM, Assets, Deals, etc. are pre-installed modules (presets).
//
// RULE — Documents: Documents are a module but never own relationships.
// They are always attached to another record (Contact, Asset, Invoice, etc.).
// ============================================================

import type { CoreModuleId, CustomFieldDefinition, CustomRelationshipConfig } from '../types';

export type PresetModuleCategory =
  | 'people_orgs'
  | 'sales_revenue'
  | 'assets_operations'
  | 'documents_compliance'
  | 'work_management'
  | 'structure_location';

/** Preset module: template that can be installed/enabled. coreModuleId means it maps to an existing app route. */
export interface ModulePreset {
  id: string;
  name: string; // internal slug, e.g. "contacts"
  singularLabel: string;
  pluralLabel: string;
  description: string;
  category: PresetModuleCategory;
  /** If set, this preset is backed by a core module (contacts, assets, etc.) and uses existing routes. */
  coreModuleId?: CoreModuleId;
  /** Icon name (lucide or path). */
  icon?: string;
  color?: string;
  sortOrder: number;
  /** Default fields for this module template */
  fields?: CustomFieldDefinition[];
  /** Default relationships for this module template */
  relationships?: CustomRelationshipConfig[];
}

export const PRESET_MODULE_CATEGORIES: Record<PresetModuleCategory, { label: string; order: number }> = {
  people_orgs: { label: 'People & Orgs', order: 0 },
  sales_revenue: { label: 'Sales & Revenue', order: 1 },
  assets_operations: { label: 'Assets & Operations', order: 2 },
  documents_compliance: { label: 'Documents & Compliance', order: 3 },
  work_management: { label: 'Work Management', order: 4 },
  structure_location: { label: 'Structure & Location', order: 5 },
};

/** Large preset module library — ship these as templates. All are modules; none are special in the engine. */
export const PRESET_MODULES: ModulePreset[] = [
  // People & Orgs
  { id: 'contacts', name: 'contacts', singularLabel: 'Contact', pluralLabel: 'Contacts', description: 'People and relationships', category: 'people_orgs', coreModuleId: 'contacts', icon: 'users', color: '#6366f1', sortOrder: 10 },
  {
    id: 'companies',
    name: 'companies',
    singularLabel: 'Company',
    pluralLabel: 'Companies',
    description: 'Business entities',
    category: 'people_orgs',
    icon: 'building',
    color: '#8b5cf6',
    sortOrder: 20,
    fields: [
      { key: 'name', label: 'Company Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'industry', label: 'Industry', type: 'text', required: false, sortOrder: 1 },
      { key: 'website', label: 'Website', type: 'url', required: false, sortOrder: 2 },
      { key: 'phone', label: 'Phone', type: 'phone', required: false, sortOrder: 3 },
      { key: 'email', label: 'Email', type: 'email', required: false, sortOrder: 4 },
      { key: 'address', label: 'Address', type: 'textarea', required: false, sortOrder: 5 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'employs', label: 'Employees', cardinality: 'one_to_many' },
    ],
  },
  {
    id: 'vendors',
    name: 'vendors',
    singularLabel: 'Vendor',
    pluralLabel: 'Vendors',
    description: 'Suppliers and partners',
    category: 'people_orgs',
    icon: 'truck',
    color: '#64748b',
    sortOrder: 30,
    fields: [
      { key: 'name', label: 'Vendor Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'contact_name', label: 'Contact Name', type: 'text', required: false, sortOrder: 1 },
      { key: 'email', label: 'Email', type: 'email', required: false, sortOrder: 2 },
      { key: 'phone', label: 'Phone', type: 'phone', required: false, sortOrder: 3 },
      { key: 'category', label: 'Category', type: 'select', required: false, sortOrder: 4, options: [
        { value: 'supplier', label: 'Supplier' },
        { value: 'contractor', label: 'Contractor' },
        { value: 'consultant', label: 'Consultant' },
        { value: 'other', label: 'Other' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
        { value: 'pending', label: 'Pending' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
  },
  // Sales & Revenue
  {
    id: 'leads',
    name: 'leads',
    singularLabel: 'Lead',
    pluralLabel: 'Leads',
    description: 'Pre-conversion opportunities',
    category: 'sales_revenue',
    icon: 'target',
    color: '#f59e0b',
    sortOrder: 40,
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'email', label: 'Email', type: 'email', required: false, sortOrder: 1 },
      { key: 'phone', label: 'Phone', type: 'phone', required: false, sortOrder: 2 },
      { key: 'company', label: 'Company', type: 'text', required: false, sortOrder: 3 },
      { key: 'source', label: 'Source', type: 'select', required: false, sortOrder: 4, options: [
        { value: 'website', label: 'Website' },
        { value: 'referral', label: 'Referral' },
        { value: 'social', label: 'Social Media' },
        { value: 'advertising', label: 'Advertising' },
        { value: 'other', label: 'Other' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'new', label: 'New' },
        { value: 'contacted', label: 'Contacted' },
        { value: 'qualified', label: 'Qualified' },
        { value: 'converted', label: 'Converted' },
        { value: 'lost', label: 'Lost' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
  },
  {
    id: 'deals',
    name: 'deals',
    singularLabel: 'Deal',
    pluralLabel: 'Deals',
    description: 'Pipeline opportunities',
    category: 'sales_revenue',
    icon: 'trending-up',
    color: '#10b981',
    sortOrder: 50,
    fields: [
      { key: 'title', label: 'Deal Title', type: 'text', required: true, sortOrder: 0 },
      { key: 'value', label: 'Value', type: 'currency', required: false, sortOrder: 1 },
      { key: 'stage', label: 'Stage', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'prospect', label: 'Prospect' },
        { value: 'qualified', label: 'Qualified' },
        { value: 'proposal', label: 'Proposal' },
        { value: 'negotiation', label: 'Negotiation' },
        { value: 'closed_won', label: 'Closed Won' },
        { value: 'closed_lost', label: 'Closed Lost' },
      ]},
      { key: 'probability', label: 'Probability (%)', type: 'number', required: false, sortOrder: 3, min: 0, max: 100 },
      { key: 'expected_close', label: 'Expected Close Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 5 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'related_to', label: 'Related Contacts', cardinality: 'many_to_many' },
    ],
  },
  {
    id: 'quotes',
    name: 'quotes',
    singularLabel: 'Quote',
    pluralLabel: 'Quotes',
    description: 'Proposals and estimates',
    category: 'sales_revenue',
    icon: 'file-text',
    color: '#06b6d4',
    sortOrder: 60,
    fields: [
      { key: 'quote_number', label: 'Quote Number', type: 'text', required: true, sortOrder: 0 },
      { key: 'title', label: 'Title', type: 'text', required: false, sortOrder: 1 },
      { key: 'amount', label: 'Amount', type: 'currency', required: false, sortOrder: 2 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'draft', label: 'Draft' },
        { value: 'sent', label: 'Sent' },
        { value: 'accepted', label: 'Accepted' },
        { value: 'declined', label: 'Declined' },
        { value: 'expired', label: 'Expired' },
      ]},
      { key: 'valid_until', label: 'Valid Until', type: 'date', required: false, sortOrder: 4 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 5 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'for', label: 'Client', cardinality: 'many_to_many' },
    ],
  },
  {
    id: 'agreements',
    name: 'agreements',
    singularLabel: 'Agreement',
    pluralLabel: 'Agreements',
    description: 'Signed contracts',
    category: 'sales_revenue',
    icon: 'file-signature',
    color: '#0ea5e9',
    sortOrder: 70,
    fields: [
      { key: 'title', label: 'Agreement Title', type: 'text', required: true, sortOrder: 0 },
      { key: 'type', label: 'Type', type: 'select', required: false, sortOrder: 1, options: [
        { value: 'contract', label: 'Contract' },
        { value: 'nda', label: 'NDA' },
        { value: 'sla', label: 'SLA' },
        { value: 'other', label: 'Other' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'draft', label: 'Draft' },
        { value: 'pending', label: 'Pending Signature' },
        { value: 'active', label: 'Active' },
        { value: 'expired', label: 'Expired' },
        { value: 'terminated', label: 'Terminated' },
      ]},
      { key: 'start_date', label: 'Start Date', type: 'date', required: false, sortOrder: 3 },
      { key: 'end_date', label: 'End Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'value', label: 'Value', type: 'currency', required: false, sortOrder: 5 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'with', label: 'Parties', cardinality: 'many_to_many' },
    ],
  },
  { id: 'invoices', name: 'invoices', singularLabel: 'Invoice', pluralLabel: 'Invoices', description: 'Billing and financial obligations', category: 'sales_revenue', coreModuleId: 'invoices', icon: 'dollar-sign', color: '#22c55e', sortOrder: 80 },
  {
    id: 'payments',
    name: 'payments',
    singularLabel: 'Payment',
    pluralLabel: 'Payments',
    description: 'Transaction records',
    category: 'sales_revenue',
    icon: 'credit-card',
    color: '#84cc16',
    sortOrder: 90,
    fields: [
      { key: 'amount', label: 'Amount', type: 'currency', required: true, sortOrder: 0 },
      { key: 'date', label: 'Payment Date', type: 'date', required: true, sortOrder: 1 },
      { key: 'method', label: 'Payment Method', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'card', label: 'Credit Card' },
        { value: 'bank', label: 'Bank Transfer' },
        { value: 'cash', label: 'Cash' },
        { value: 'check', label: 'Check' },
        { value: 'other', label: 'Other' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'pending', label: 'Pending' },
        { value: 'completed', label: 'Completed' },
        { value: 'failed', label: 'Failed' },
        { value: 'refunded', label: 'Refunded' },
      ]},
      { key: 'reference', label: 'Reference', type: 'text', required: false, sortOrder: 4 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 5 },
    ],
  },
  {
    id: 'subscriptions',
    name: 'subscriptions',
    singularLabel: 'Subscription',
    pluralLabel: 'Subscriptions',
    description: 'Recurring revenue',
    category: 'sales_revenue',
    icon: 'repeat',
    color: '#a855f7',
    sortOrder: 100,
    fields: [
      { key: 'name', label: 'Subscription Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'amount', label: 'Amount', type: 'currency', required: false, sortOrder: 1 },
      { key: 'billing_cycle', label: 'Billing Cycle', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'monthly', label: 'Monthly' },
        { value: 'quarterly', label: 'Quarterly' },
        { value: 'yearly', label: 'Yearly' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'active', label: 'Active' },
        { value: 'paused', label: 'Paused' },
        { value: 'cancelled', label: 'Cancelled' },
      ]},
      { key: 'start_date', label: 'Start Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'next_billing', label: 'Next Billing Date', type: 'date', required: false, sortOrder: 5 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'subscriber', label: 'Subscriber', cardinality: 'many_to_many' },
    ],
  },
  // Assets & Operations
  { id: 'assets', name: 'assets', singularLabel: 'Asset', pluralLabel: 'Assets', description: 'Track properties, equipment, and inventory', category: 'assets_operations', coreModuleId: 'assets', icon: 'package', color: '#ec4899', sortOrder: 110 },
  {
    id: 'inventory',
    name: 'inventory',
    singularLabel: 'Inventory Item',
    pluralLabel: 'Inventory',
    description: 'Countable stock',
    category: 'assets_operations',
    icon: 'boxes',
    color: '#f97316',
    sortOrder: 120,
    fields: [
      { key: 'name', label: 'Item Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'sku', label: 'SKU', type: 'text', required: false, sortOrder: 1 },
      { key: 'quantity', label: 'Quantity', type: 'number', required: false, sortOrder: 2 },
      { key: 'unit', label: 'Unit', type: 'text', required: false, sortOrder: 3 },
      { key: 'cost', label: 'Cost per Unit', type: 'currency', required: false, sortOrder: 4 },
      { key: 'reorder_level', label: 'Reorder Level', type: 'number', required: false, sortOrder: 5 },
      { key: 'location', label: 'Location', type: 'text', required: false, sortOrder: 6 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 7 },
    ],
  },
  {
    id: 'equipment',
    name: 'equipment',
    singularLabel: 'Equipment',
    pluralLabel: 'Equipment',
    description: 'Machines and tools',
    category: 'assets_operations',
    icon: 'wrench',
    color: '#78716c',
    sortOrder: 130,
    fields: [
      { key: 'name', label: 'Equipment Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'serial_number', label: 'Serial Number', type: 'text', required: false, sortOrder: 1 },
      { key: 'model', label: 'Model', type: 'text', required: false, sortOrder: 2 },
      { key: 'manufacturer', label: 'Manufacturer', type: 'text', required: false, sortOrder: 3 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 4, options: [
        { value: 'available', label: 'Available' },
        { value: 'in_use', label: 'In Use' },
        { value: 'maintenance', label: 'Maintenance' },
        { value: 'retired', label: 'Retired' },
      ]},
      { key: 'purchase_date', label: 'Purchase Date', type: 'date', required: false, sortOrder: 5 },
      { key: 'purchase_price', label: 'Purchase Price', type: 'currency', required: false, sortOrder: 6 },
      { key: 'last_maintenance', label: 'Last Maintenance', type: 'date', required: false, sortOrder: 7 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 8 },
    ],
  },
  {
    id: 'properties',
    name: 'properties',
    singularLabel: 'Property',
    pluralLabel: 'Properties',
    description: 'Real estate and locations',
    category: 'assets_operations',
    icon: 'home',
    color: '#0d9488',
    sortOrder: 140,
    fields: [
      { key: 'name', label: 'Property Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'address', label: 'Address', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'type', label: 'Property Type', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'residential', label: 'Residential' },
        { value: 'commercial', label: 'Commercial' },
        { value: 'industrial', label: 'Industrial' },
        { value: 'land', label: 'Land' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'available', label: 'Available' },
        { value: 'occupied', label: 'Occupied' },
        { value: 'maintenance', label: 'Under Maintenance' },
      ]},
      { key: 'size', label: 'Size (sq ft)', type: 'number', required: false, sortOrder: 4 },
      { key: 'bedrooms', label: 'Bedrooms', type: 'number', required: false, sortOrder: 5 },
      { key: 'bathrooms', label: 'Bathrooms', type: 'number', required: false, sortOrder: 6 },
      { key: 'rent', label: 'Rent/Month', type: 'currency', required: false, sortOrder: 7 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 8 },
    ],
  },
  {
    id: 'units',
    name: 'units',
    singularLabel: 'Unit',
    pluralLabel: 'Units',
    description: 'Sub-units of a property',
    category: 'assets_operations',
    icon: 'layout',
    color: '#14b8a6',
    sortOrder: 150,
    fields: [
      { key: 'unit_number', label: 'Unit Number', type: 'text', required: true, sortOrder: 0 },
      { key: 'floor', label: 'Floor', type: 'text', required: false, sortOrder: 1 },
      { key: 'size', label: 'Size (sq ft)', type: 'number', required: false, sortOrder: 2 },
      { key: 'bedrooms', label: 'Bedrooms', type: 'number', required: false, sortOrder: 3 },
      { key: 'bathrooms', label: 'Bathrooms', type: 'number', required: false, sortOrder: 4 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'vacant', label: 'Vacant' },
        { value: 'occupied', label: 'Occupied' },
        { value: 'maintenance', label: 'Under Maintenance' },
      ]},
      { key: 'rent', label: 'Rent/Month', type: 'currency', required: false, sortOrder: 6 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 7 },
    ],
  },
  {
    id: 'leases',
    name: 'leases',
    singularLabel: 'Lease',
    pluralLabel: 'Leases',
    description: 'Lease agreements',
    category: 'assets_operations',
    icon: 'file-check',
    color: '#0891b2',
    sortOrder: 160,
    fields: [
      { key: 'lease_number', label: 'Lease Number', type: 'text', required: false, sortOrder: 0 },
      { key: 'start_date', label: 'Start Date', type: 'date', required: true, sortOrder: 1 },
      { key: 'end_date', label: 'End Date', type: 'date', required: true, sortOrder: 2 },
      { key: 'rent', label: 'Monthly Rent', type: 'currency', required: false, sortOrder: 3 },
      { key: 'deposit', label: 'Security Deposit', type: 'currency', required: false, sortOrder: 4 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'draft', label: 'Draft' },
        { value: 'active', label: 'Active' },
        { value: 'expired', label: 'Expired' },
        { value: 'terminated', label: 'Terminated' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'tenant', label: 'Tenant', cardinality: 'many_to_many' },
    ],
  },
  {
    id: 'work_orders',
    name: 'work_orders',
    singularLabel: 'Work Order',
    pluralLabel: 'Work Orders',
    description: 'Maintenance and service orders',
    category: 'assets_operations',
    icon: 'clipboard-list',
    color: '#dc2626',
    sortOrder: 170,
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, sortOrder: 0 },
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'priority', label: 'Priority', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
        { value: 'urgent', label: 'Urgent' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'open', label: 'Open' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'completed', label: 'Completed' },
        { value: 'cancelled', label: 'Cancelled' },
      ]},
      { key: 'due_date', label: 'Due Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'cost', label: 'Cost', type: 'currency', required: false, sortOrder: 5 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
  },
  {
    id: 'service_requests',
    name: 'service_requests',
    singularLabel: 'Service Request',
    pluralLabel: 'Service Requests',
    description: 'Customer requests',
    category: 'assets_operations',
    icon: 'headphones',
    color: '#ea580c',
    sortOrder: 180,
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, sortOrder: 0 },
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'category', label: 'Category', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'maintenance', label: 'Maintenance' },
        { value: 'support', label: 'Support' },
        { value: 'billing', label: 'Billing' },
        { value: 'other', label: 'Other' },
      ]},
      { key: 'priority', label: 'Priority', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
      ]},
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 4, options: [
        { value: 'new', label: 'New' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'resolved', label: 'Resolved' },
        { value: 'closed', label: 'Closed' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 5 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'requester', label: 'Requester', cardinality: 'many_to_many' },
    ],
  },
  // Documents & Compliance
  { id: 'files', name: 'files', singularLabel: 'File', pluralLabel: 'Files', description: 'Files and generated documents', category: 'documents_compliance', coreModuleId: 'files', icon: 'folder-open', color: '#2563eb', sortOrder: 190 },
  {
    id: 'certificates',
    name: 'certificates',
    singularLabel: 'Certificate',
    pluralLabel: 'Certificates',
    description: 'Certifications and credentials',
    category: 'documents_compliance',
    icon: 'award',
    color: '#7c3aed',
    sortOrder: 200,
    fields: [
      { key: 'name', label: 'Certificate Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'issuer', label: 'Issuing Organization', type: 'text', required: false, sortOrder: 1 },
      { key: 'certificate_number', label: 'Certificate Number', type: 'text', required: false, sortOrder: 2 },
      { key: 'issue_date', label: 'Issue Date', type: 'date', required: false, sortOrder: 3 },
      { key: 'expiry_date', label: 'Expiry Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'valid', label: 'Valid' },
        { value: 'expired', label: 'Expired' },
        { value: 'revoked', label: 'Revoked' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
  },
  {
    id: 'policies',
    name: 'policies',
    singularLabel: 'Policy',
    pluralLabel: 'Policies',
    description: 'Policies and compliance',
    category: 'documents_compliance',
    icon: 'shield',
    color: '#475569',
    sortOrder: 210,
    fields: [
      { key: 'title', label: 'Policy Title', type: 'text', required: true, sortOrder: 0 },
      { key: 'category', label: 'Category', type: 'select', required: false, sortOrder: 1, options: [
        { value: 'hr', label: 'HR' },
        { value: 'safety', label: 'Safety' },
        { value: 'compliance', label: 'Compliance' },
        { value: 'operations', label: 'Operations' },
        { value: 'other', label: 'Other' },
      ]},
      { key: 'version', label: 'Version', type: 'text', required: false, sortOrder: 2 },
      { key: 'effective_date', label: 'Effective Date', type: 'date', required: false, sortOrder: 3 },
      { key: 'review_date', label: 'Next Review Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'draft', label: 'Draft' },
        { value: 'active', label: 'Active' },
        { value: 'archived', label: 'Archived' },
      ]},
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 6 },
    ],
  },
  // Work Management
  { id: 'tasks', name: 'tasks', singularLabel: 'Task', pluralLabel: 'Tasks', description: 'To-dos and follow-ups', category: 'work_management', coreModuleId: 'tasks', icon: 'check-square', color: '#6366f1', sortOrder: 220 },
  { id: 'meetings', name: 'meetings', singularLabel: 'Meeting', pluralLabel: 'Meetings', description: 'Schedule and track meetings', category: 'work_management', coreModuleId: 'meetings', icon: 'video-camera', color: '#0ea5e9', sortOrder: 225 },
  {
    id: 'projects',
    name: 'projects',
    singularLabel: 'Project',
    pluralLabel: 'Projects',
    description: 'Project tracking',
    category: 'work_management',
    icon: 'folder-kanban',
    color: '#8b5cf6',
    sortOrder: 230,
    fields: [
      { key: 'name', label: 'Project Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 2, options: [
        { value: 'planning', label: 'Planning' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'on_hold', label: 'On Hold' },
        { value: 'completed', label: 'Completed' },
        { value: 'cancelled', label: 'Cancelled' },
      ]},
      { key: 'priority', label: 'Priority', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
      ]},
      { key: 'start_date', label: 'Start Date', type: 'date', required: false, sortOrder: 4 },
      { key: 'due_date', label: 'Due Date', type: 'date', required: false, sortOrder: 5 },
      { key: 'budget', label: 'Budget', type: 'currency', required: false, sortOrder: 6 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 7 },
    ],
    relationships: [
      { targetModuleId: 'contacts', relationshipType: 'team_member', label: 'Team Members', cardinality: 'many_to_many' },
      { targetModuleId: 'tasks', relationshipType: 'has_task', label: 'Tasks', cardinality: 'one_to_many' },
    ],
  },
  {
    id: 'milestones',
    name: 'milestones',
    singularLabel: 'Milestone',
    pluralLabel: 'Milestones',
    description: 'Project milestones',
    category: 'work_management',
    icon: 'flag',
    color: '#d946ef',
    sortOrder: 240,
    fields: [
      { key: 'name', label: 'Milestone Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'due_date', label: 'Due Date', type: 'date', required: false, sortOrder: 2 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'pending', label: 'Pending' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'completed', label: 'Completed' },
        { value: 'missed', label: 'Missed' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 4 },
    ],
  },
  {
    id: 'checklists',
    name: 'checklists',
    singularLabel: 'Checklist',
    pluralLabel: 'Checklists',
    description: 'Checklist templates',
    category: 'work_management',
    icon: 'list-checks',
    color: '#65a30d',
    sortOrder: 250,
    fields: [
      { key: 'name', label: 'Checklist Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'category', label: 'Category', type: 'text', required: false, sortOrder: 2 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 3, options: [
        { value: 'active', label: 'Active' },
        { value: 'archived', label: 'Archived' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 4 },
    ],
  },
  // Structure & Location
  {
    id: 'locations',
    name: 'locations',
    singularLabel: 'Location',
    pluralLabel: 'Locations',
    description: 'Physical places',
    category: 'structure_location',
    icon: 'map-pin',
    color: '#0d9488',
    sortOrder: 260,
    fields: [
      { key: 'name', label: 'Location Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'address', label: 'Address', type: 'textarea', required: false, sortOrder: 1 },
      { key: 'city', label: 'City', type: 'text', required: false, sortOrder: 2 },
      { key: 'state', label: 'State/Province', type: 'text', required: false, sortOrder: 3 },
      { key: 'postal_code', label: 'Postal Code', type: 'text', required: false, sortOrder: 4 },
      { key: 'country', label: 'Country', type: 'text', required: false, sortOrder: 5 },
      { key: 'phone', label: 'Phone', type: 'phone', required: false, sortOrder: 6 },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 7 },
    ],
  },
  {
    id: 'branches',
    name: 'branches',
    singularLabel: 'Branch',
    pluralLabel: 'Branches',
    description: 'Branch offices',
    category: 'structure_location',
    icon: 'git-branch',
    color: '#64748b',
    sortOrder: 270,
    fields: [
      { key: 'name', label: 'Branch Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'code', label: 'Branch Code', type: 'text', required: false, sortOrder: 1 },
      { key: 'address', label: 'Address', type: 'textarea', required: false, sortOrder: 2 },
      { key: 'phone', label: 'Phone', type: 'phone', required: false, sortOrder: 3 },
      { key: 'email', label: 'Email', type: 'email', required: false, sortOrder: 4 },
      { key: 'manager', label: 'Manager', type: 'text', required: false, sortOrder: 5 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 6, options: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 7 },
    ],
  },
  {
    id: 'departments',
    name: 'departments',
    singularLabel: 'Department',
    pluralLabel: 'Departments',
    description: 'Internal departments',
    category: 'structure_location',
    icon: 'sitemap',
    color: '#475569',
    sortOrder: 280,
    fields: [
      { key: 'name', label: 'Department Name', type: 'text', required: true, sortOrder: 0 },
      { key: 'code', label: 'Department Code', type: 'text', required: false, sortOrder: 1 },
      { key: 'description', label: 'Description', type: 'textarea', required: false, sortOrder: 2 },
      { key: 'head', label: 'Department Head', type: 'text', required: false, sortOrder: 3 },
      { key: 'budget', label: 'Budget', type: 'currency', required: false, sortOrder: 4 },
      { key: 'status', label: 'Status', type: 'select', required: false, sortOrder: 5, options: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
      ]},
      { key: 'notes', label: 'Notes', type: 'textarea', required: false, sortOrder: 6 },
    ],
  },
];

/** Presets that map to core modules (have existing routes and backend). */
export const CORE_PRESET_IDS: string[] = PRESET_MODULES.filter((p) => p.coreModuleId).map((p) => p.id);

/** Get preset by id. */
export function getPresetById(id: string): ModulePreset | undefined {
  return PRESET_MODULES.find((p) => p.id === id || p.name === id);
}

/** Get presets by category, sorted. */
export function getPresetsByCategory(category: PresetModuleCategory): ModulePreset[] {
  return PRESET_MODULES.filter((p) => p.category === category).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** All categories in display order. */
export function getPresetCategoriesOrdered(): PresetModuleCategory[] {
  return (Object.entries(PRESET_MODULE_CATEGORIES) as [PresetModuleCategory, { label: string; order: number }][])
    .sort((a, b) => a[1].order - b[1].order)
    .map(([id]) => id);
}
