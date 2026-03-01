/**
 * Field definitions for all importable entity types
 * Each field has:
 * - label: Display name
 * - required: Whether the field is required
 * - type: Data type for transformation
 * - aliases: Common column header names that map to this field
 */

export interface FieldDefinition {
  label: string;
  required?: boolean;
  type?: 'text' | 'email' | 'phone' | 'date' | 'currency' | 'number' | 'boolean' | 'lookup' | 'user_lookup' | 'contact_lookup' | 'percentage' | 'url';
  aliases: string[];
  description?: string;
}

export type EntityFieldDefinitions = Record<string, FieldDefinition>;

// Contact field definitions
export const contactFieldDefinitions: EntityFieldDefinitions = {
  fullName: {
    label: 'Full Name',
    aliases: ['name', 'fullname', 'full name', 'contact name', 'customer name', 'client name', 'contactname', 'customername'],
    description: 'Will be split into first and last name'
  },
  firstName: {
    label: 'First Name',
    aliases: ['first name', 'firstname', 'first', 'fname', 'given name', 'givenname'],
  },
  lastName: {
    label: 'Last Name',
    aliases: ['last name', 'lastname', 'last', 'lname', 'surname', 'family name', 'familyname'],
  },
  email: {
    label: 'Email',
    type: 'email',
    aliases: ['email', 'email address', 'emailaddress', 'e-mail', 'e mail', 'email1', 'primary email'],
  },
  phone: {
    label: 'Phone',
    type: 'phone',
    aliases: ['phone', 'phone number', 'phonenumber', 'telephone', 'tel', 'mobile', 'cell', 'phone1', 'primary phone'],
  },
  company: {
    label: 'Company',
    aliases: ['company', 'organization', 'org', 'business', 'employer', 'company name', 'account', 'account name'],
  },
  title: {
    label: 'Job Title',
    aliases: ['title', 'job title', 'jobtitle', 'position', 'role'],
  },
  street1: {
    label: 'Street Address',
    aliases: ['address', 'street', 'street address', 'street1', 'address1', 'address line 1'],
  },
  street2: {
    label: 'Street Address 2',
    aliases: ['street2', 'address2', 'address line 2', 'apt', 'suite', 'unit'],
  },
  city: {
    label: 'City',
    aliases: ['city', 'town'],
  },
  state: {
    label: 'State/Province',
    aliases: ['state', 'province', 'region', 'state/province'],
  },
  postalCode: {
    label: 'Postal Code',
    aliases: ['zip', 'zipcode', 'zip code', 'postal', 'postal code', 'postalcode'],
  },
  country: {
    label: 'Country',
    aliases: ['country', 'nation'],
  },
  notes: {
    label: 'Notes',
    aliases: ['notes', 'description', 'comments', 'memo'],
  },
  website: {
    label: 'Website',
    type: 'url',
    aliases: ['website', 'url', 'web', 'homepage', 'site'],
  },
  birthday: {
    label: 'Birthday',
    type: 'date',
    aliases: ['birthday', 'birth date', 'birthdate', 'dob', 'date of birth'],
  },
};

// Lead field definitions
export const leadFieldDefinitions: EntityFieldDefinitions = {
  ...contactFieldDefinitions,
  source: {
    label: 'Lead Source',
    aliases: ['source', 'lead source', 'leadsource', 'origin', 'channel', 'how found', 'referral source'],
  },
  status: {
    label: 'Lead Status',
    type: 'lookup',
    aliases: ['status', 'lead status', 'leadstatus', 'stage', 'lead stage'],
  },
  estimatedValue: {
    label: 'Estimated Value',
    type: 'currency',
    aliases: ['value', 'estimated value', 'potential value', 'deal value', 'opportunity value'],
  },
  industry: {
    label: 'Industry',
    aliases: ['industry', 'sector', 'vertical', 'business type'],
  },
  assignedTo: {
    label: 'Assigned To',
    type: 'user_lookup',
    aliases: ['assigned to', 'assignedto', 'owner', 'rep', 'salesperson', 'sales rep'],
  },
};

// Deal field definitions
export const dealFieldDefinitions: EntityFieldDefinitions = {
  name: {
    label: 'Deal Name',
    required: true,
    aliases: ['name', 'deal name', 'dealname', 'title', 'opportunity', 'opportunity name', 'deal'],
  },
  value: {
    label: 'Value',
    type: 'currency',
    aliases: ['value', 'amount', 'deal value', 'dealvalue', 'price', 'revenue', 'total', 'deal amount'],
  },
  stage: {
    label: 'Stage',
    type: 'lookup',
    aliases: ['stage', 'status', 'pipeline stage', 'deal stage', 'dealstage', 'sales stage'],
  },
  closeDate: {
    label: 'Close Date',
    type: 'date',
    aliases: ['close date', 'closedate', 'expected close', 'closing date', 'close', 'expected close date'],
  },
  contactEmail: {
    label: 'Contact Email',
    type: 'contact_lookup',
    aliases: ['contact email', 'email', 'customer email', 'client email', 'account email'],
  },
  contactName: {
    label: 'Contact Name',
    type: 'contact_lookup',
    aliases: ['contact', 'contact name', 'customer', 'client', 'account', 'account name'],
  },
  probability: {
    label: 'Probability',
    type: 'percentage',
    aliases: ['probability', 'win probability', 'likelihood', 'chance', 'win rate'],
  },
  source: {
    label: 'Source',
    aliases: ['source', 'lead source', 'origin', 'channel'],
  },
  description: {
    label: 'Description',
    aliases: ['description', 'notes', 'details', 'summary', 'deal notes'],
  },
  assignedTo: {
    label: 'Assigned To',
    type: 'user_lookup',
    aliases: ['assigned to', 'assignedto', 'owner', 'rep', 'salesperson', 'sales rep', 'deal owner'],
  },
};

// Task field definitions
export const taskFieldDefinitions: EntityFieldDefinitions = {
  title: {
    label: 'Title',
    required: true,
    aliases: ['title', 'name', 'subject', 'task', 'task name', 'taskname', 'summary', 'item'],
  },
  description: {
    label: 'Description',
    aliases: ['description', 'notes', 'details', 'body', 'content', 'task description'],
  },
  dueDate: {
    label: 'Due Date',
    type: 'date',
    aliases: ['due date', 'duedate', 'due', 'deadline', 'target date', 'target'],
  },
  status: {
    label: 'Status',
    type: 'lookup',
    aliases: ['status', 'state', 'task status', 'taskstatus', 'completion', 'progress'],
  },
  priority: {
    label: 'Priority',
    type: 'lookup',
    aliases: ['priority', 'importance', 'urgency', 'task priority'],
  },
  assignedTo: {
    label: 'Assigned To',
    type: 'user_lookup',
    aliases: ['assigned to', 'assignedto', 'assignee', 'owner', 'responsible', 'assigned'],
  },
  contactEmail: {
    label: 'Related Contact',
    type: 'contact_lookup',
    aliases: ['contact', 'contact email', 'related to', 'customer', 'client'],
  },
  category: {
    label: 'Category',
    aliases: ['category', 'type', 'task type', 'tasktype', 'section', 'column', 'group'],
  },
  estimatedHours: {
    label: 'Estimated Hours',
    type: 'number',
    aliases: ['estimated hours', 'estimate', 'hours', 'duration', 'time estimate'],
  },
  startDate: {
    label: 'Start Date',
    type: 'date',
    aliases: ['start date', 'startdate', 'start', 'begin date'],
  },
};

// Invoice field definitions
export const invoiceFieldDefinitions: EntityFieldDefinitions = {
  contactEmail: {
    label: 'Customer Email',
    required: true,
    type: 'contact_lookup',
    aliases: ['email', 'customer email', 'client email', 'contact email', 'bill to email'],
  },
  contactName: {
    label: 'Customer Name',
    type: 'contact_lookup',
    aliases: ['customer', 'customer name', 'client', 'client name', 'contact', 'bill to'],
  },
  amount: {
    label: 'Amount',
    required: true,
    type: 'currency',
    aliases: ['amount', 'total', 'invoice amount', 'invoice total', 'grand total', 'balance due'],
  },
  invoiceNumber: {
    label: 'Invoice Number',
    aliases: ['invoice number', 'invoicenumber', 'invoice #', 'invoice no', 'number', 'ref', 'reference'],
  },
  issueDate: {
    label: 'Issue Date',
    type: 'date',
    aliases: ['date', 'issue date', 'issuedate', 'invoice date', 'created', 'created date'],
  },
  dueDate: {
    label: 'Due Date',
    type: 'date',
    aliases: ['due date', 'duedate', 'due', 'payment due', 'pay by'],
  },
  status: {
    label: 'Status',
    type: 'lookup',
    aliases: ['status', 'state', 'payment status', 'invoice status'],
  },
  itemDescription: {
    label: 'Item Description',
    aliases: ['description', 'item', 'service', 'product', 'line item', 'item description'],
  },
  itemQuantity: {
    label: 'Quantity',
    type: 'number',
    aliases: ['quantity', 'qty', 'units', 'count'],
  },
  itemPrice: {
    label: 'Unit Price',
    type: 'currency',
    aliases: ['price', 'unit price', 'rate', 'unit cost', 'item price'],
  },
  notes: {
    label: 'Notes',
    aliases: ['notes', 'memo', 'message', 'comments', 'invoice notes'],
  },
  taxAmount: {
    label: 'Tax',
    type: 'currency',
    aliases: ['tax', 'tax amount', 'vat', 'gst', 'sales tax'],
  },
};

// Service field definitions
export const serviceFieldDefinitions: EntityFieldDefinitions = {
  name: {
    label: 'Service Name',
    required: true,
    aliases: ['name', 'service name', 'servicename', 'title', 'product', 'item', 'service', 'offering'],
  },
  description: {
    label: 'Description',
    aliases: ['description', 'details', 'summary', 'notes', 'service description'],
  },
  price: {
    label: 'Price',
    type: 'currency',
    aliases: ['price', 'rate', 'cost', 'amount', 'fee', 'service price'],
  },
  duration: {
    label: 'Duration (minutes)',
    type: 'number',
    aliases: ['duration', 'time', 'length', 'mins', 'minutes', 'service duration'],
  },
  category: {
    label: 'Category',
    aliases: ['category', 'type', 'group', 'department', 'service type', 'service category'],
  },
  sku: {
    label: 'SKU/Code',
    aliases: ['sku', 'code', 'item code', 'product id', 'productid', 'service code'],
  },
  taxable: {
    label: 'Taxable',
    type: 'boolean',
    aliases: ['taxable', 'tax', 'is taxable', 'istaxable'],
  },
  active: {
    label: 'Active',
    type: 'boolean',
    aliases: ['active', 'enabled', 'available', 'is active', 'isactive'],
  },
};

// Asset field definitions
export const assetFieldDefinitions: EntityFieldDefinitions = {
  name: {
    label: 'Asset Name',
    required: true,
    aliases: ['name', 'asset name', 'assetname', 'title', 'property', 'equipment', 'unit'],
  },
  type: {
    label: 'Asset Type',
    aliases: ['type', 'asset type', 'assettype', 'category', 'kind'],
  },
  status: {
    label: 'Status',
    type: 'lookup',
    aliases: ['status', 'state', 'condition', 'asset status'],
  },
  serialNumber: {
    label: 'Serial Number',
    aliases: ['serial', 'serial number', 'serialnumber', 'serial #', 'sn'],
  },
  model: {
    label: 'Model',
    aliases: ['model', 'model number', 'modelnumber', 'model #'],
  },
  manufacturer: {
    label: 'Manufacturer',
    aliases: ['manufacturer', 'brand', 'make', 'vendor'],
  },
  purchaseDate: {
    label: 'Purchase Date',
    type: 'date',
    aliases: ['purchase date', 'purchasedate', 'acquired', 'acquisition date', 'bought'],
  },
  purchasePrice: {
    label: 'Purchase Price',
    type: 'currency',
    aliases: ['purchase price', 'purchaseprice', 'cost', 'price', 'acquisition cost'],
  },
  location: {
    label: 'Location',
    aliases: ['location', 'site', 'address', 'place', 'where'],
  },
  contactEmail: {
    label: 'Assigned Contact',
    type: 'contact_lookup',
    aliases: ['contact', 'contact email', 'owner', 'assigned to', 'tenant', 'customer'],
  },
  notes: {
    label: 'Notes',
    aliases: ['notes', 'description', 'comments', 'details'],
  },
};

// Meeting field definitions
export const meetingFieldDefinitions: EntityFieldDefinitions = {
  title: {
    label: 'Title',
    required: true,
    aliases: ['title', 'name', 'subject', 'meeting', 'meeting name', 'event', 'event name'],
  },
  description: {
    label: 'Description',
    aliases: ['description', 'notes', 'details', 'agenda', 'body'],
  },
  startDate: {
    label: 'Start Date/Time',
    type: 'date',
    aliases: ['start', 'start date', 'startdate', 'start time', 'date', 'when', 'begins'],
  },
  endDate: {
    label: 'End Date/Time',
    type: 'date',
    aliases: ['end', 'end date', 'enddate', 'end time', 'ends', 'finish'],
  },
  duration: {
    label: 'Duration (minutes)',
    type: 'number',
    aliases: ['duration', 'length', 'time', 'minutes'],
  },
  location: {
    label: 'Location',
    aliases: ['location', 'place', 'where', 'venue', 'room', 'address'],
  },
  attendees: {
    label: 'Attendees',
    aliases: ['attendees', 'participants', 'invitees', 'guests', 'who'],
  },
  contactEmail: {
    label: 'Related Contact',
    type: 'contact_lookup',
    aliases: ['contact', 'contact email', 'customer', 'client', 'related to'],
  },
  organizer: {
    label: 'Organizer',
    type: 'user_lookup',
    aliases: ['organizer', 'host', 'owner', 'created by', 'scheduled by'],
  },
};

// Employee field definitions
export const employeeFieldDefinitions: EntityFieldDefinitions = {
  fullName: {
    label: 'Full Name',
    aliases: ['name', 'full name', 'fullname', 'employee name', 'staff name'],
  },
  firstName: {
    label: 'First Name',
    aliases: ['first name', 'firstname', 'first', 'fname', 'given name'],
  },
  lastName: {
    label: 'Last Name',
    aliases: ['last name', 'lastname', 'last', 'lname', 'surname', 'family name'],
  },
  email: {
    label: 'Email',
    required: true,
    type: 'email',
    aliases: ['email', 'work email', 'email address', 'employee email'],
  },
  phone: {
    label: 'Phone',
    type: 'phone',
    aliases: ['phone', 'work phone', 'telephone', 'mobile', 'cell'],
  },
  department: {
    label: 'Department',
    aliases: ['department', 'dept', 'team', 'division', 'group'],
  },
  title: {
    label: 'Job Title',
    aliases: ['title', 'job title', 'jobtitle', 'position', 'role'],
  },
  manager: {
    label: 'Manager',
    type: 'user_lookup',
    aliases: ['manager', 'supervisor', 'reports to', 'reportsto', 'boss'],
  },
  startDate: {
    label: 'Start Date',
    type: 'date',
    aliases: ['start date', 'startdate', 'hire date', 'hiredate', 'joined'],
  },
  employeeId: {
    label: 'Employee ID',
    aliases: ['employee id', 'employeeid', 'emp id', 'empid', 'id', 'badge', 'badge number'],
  },
  salary: {
    label: 'Salary',
    type: 'currency',
    aliases: ['salary', 'pay', 'wage', 'compensation', 'annual salary'],
  },
  status: {
    label: 'Status',
    type: 'lookup',
    aliases: ['status', 'employment status', 'active', 'employee status'],
  },
};

// Map entity types to their field definitions
export const entityFieldDefinitions: Record<string, EntityFieldDefinitions> = {
  contacts: contactFieldDefinitions,
  leads: leadFieldDefinitions,
  deals: dealFieldDefinitions,
  tasks: taskFieldDefinitions,
  invoices: invoiceFieldDefinitions,
  services: serviceFieldDefinitions,
  assets: assetFieldDefinitions,
  meetings: meetingFieldDefinitions,
  employees: employeeFieldDefinitions,
};

// Get field definitions for an entity type
export function getFieldDefinitions(entityType: string): EntityFieldDefinitions {
  return entityFieldDefinitions[entityType] || {};
}

// Get required fields for an entity type
export function getRequiredFields(entityType: string): string[] {
  const definitions = getFieldDefinitions(entityType);
  return Object.entries(definitions)
    .filter(([_, def]) => def.required)
    .map(([key]) => key);
}

// Get all field names for an entity type
export function getFieldNames(entityType: string): string[] {
  return Object.keys(getFieldDefinitions(entityType));
}
