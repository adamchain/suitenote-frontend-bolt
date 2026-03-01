# Platform Migration System - Complete Implementation Plan

A comprehensive system for helping users migrate away from platforms like Monday.com, Salesforce, HubSpot, Zoho, Pipedrive, and others into our platform.

---

## INTERNAL DEV NOTES: Strategic Context

> **This section is internal strategy documentation. Do not expose to users.**

### Why CSV Import > API Integrations (For Now)

This is the **"no-integration onboarding" strategy** — a proven approach used by Salesforce, HubSpot, ServiceTitan, Jobber, and Toast to acquire their first 100-500 customers.

**The Integration Trap (Why We're NOT Building OAuth Connections Yet)**

When founders think "integration," they imagine: Connect → Sync → Perfect import.

In reality, integrations cause:
- OAuth setup complexity
- Permission issues and revoked tokens
- Maintenance burden forever
- Version changes breaking things
- Support tickets for sync issues
- **You now own their operational uptime** — if their Monday.com token expires, *your app looks broken*

CSV uploads avoid all of this.

**The Real Insight**

Most small businesses do NOT actually live in software. They live in:
- Excel and Google Sheets
- Exported reports
- Emailed attachments

Even if they use Monday — they still export constantly. Asking for an export feels **normal** to them.

**Legal Advantage**

If you connect to platforms via API:
- You store tokens
- You handle customer PII through third-party pipes
- You risk violating platform terms accidentally

If the user uploads a file:
- They intentionally gave you the data
- You're clean

---

### What We're Actually Building

Not an importer. We're building:

> **A universal business dataset interpreter.**

We take arbitrary operational spreadsheets and reconstruct:
- Customers/contacts
- Properties/assets
- Tasks/jobs
- Workflow states
- Financials

**This is what users think AI onboarding is.**

Once this works, our switching cost drops to almost zero. That's the entire game.

---

### The "Aha Moment" We're Creating

**Screen 1: "Bring your existing business data"**

Buttons:
- Upload spreadsheet
- Upload Monday.com export
- Upload CRM export
- Start empty

**Screen 2: Automatic Detection**

We show:
```
We found:
• 183 Contacts
• 42 Properties
• 311 Tasks
• 14 Active Jobs
• 6 Staff members
```

User reaction: *"Wait… it understood my business."*

**Screen 3: Three Questions Only**

- What industry are you?
- Who are your staff?
- What do you call customers? (clients, tenants, patients, owners)

Then auto-generate modules, workflows, statuses, and pipeline.

**We just replaced a 3-week onboarding.**

---

### Schema Inference: The Magic

We don't ask: "Map field A to field B manually"

We **auto-detect** by analyzing column names:

| Column name     | We infer         |
|-----------------|------------------|
| customer name   | Contact          |
| phone           | Phone            |
| email           | Email            |
| address         | Property/Address |
| unit            | Asset            |
| assigned to     | Staff            |
| status          | Workflow stage   |
| due date        | Task             |
| invoice total   | Financial record |

This is called **schema inference onboarding** — rarely discussed publicly, but it's how horizontal platforms eat incumbents.

---

### The Key Business Insight

Right now Suitenote's hardest problem is not features.

It's: **Getting a business to switch their operating system.**

The biggest barrier is: *"I don't want to re-enter everything."*

Solve that — and our sales process changes overnight.

**Integrations help you *after* product-market fit.**
**Imports help you *get* product-market fit.**

APIs scale. Imports convert.

---

### Future: API Integrations (Post-PMF)

Once we have product-market fit and customer success stories, THEN we build:
- OAuth connections to source platforms
- Real-time sync (for customers who want both systems during transition)
- Zapier/Make integrations

But not now. Now we focus on the import magic.

---

## Table of Contents

1. [Overview](#overview)
2. [Phase 1: Export Instructions & Documentation](#phase-1-export-instructions--documentation)
3. [Phase 2: Universal Import System Architecture](#phase-2-universal-import-system-architecture)
4. [Phase 3: Entity-Specific Import Modules](#phase-3-entity-specific-import-modules)
5. [Phase 4: UI Components](#phase-4-ui-components)
6. [Phase 5: Data Transformation Engine](#phase-5-data-transformation-engine)
7. [Phase 6: Migration Wizard](#phase-6-migration-wizard)
8. [Technical Implementation Details](#technical-implementation-details)
9. [File Structure](#file-structure)

---

## Overview

### Goals
- Make it effortless for users to leave competing platforms
- Support imports from: Monday.com, Salesforce, HubSpot, Zoho, Pipedrive, Asana, Notion, QuickBooks, and generic CSV/Excel files
- Provide clear, step-by-step export instructions for each source platform
- Build a powerful, reusable import system modeled after the existing contacts import
- Show real-time progress, handle errors gracefully, and support large datasets

### Supported Entity Types for Import
Based on our existing data models:

| Priority | Entity | Source Platform Equivalents |
|----------|--------|----------------------------|
| P0 | Contacts | CRM contacts, customers, clients, accounts |
| P0 | Deals | Opportunities, sales, pipelines |
| P0 | Tasks | Tasks, to-dos, work items, cards |
| P0 | Leads | Leads, prospects |
| P1 | Invoices | Invoices, billing records |
| P1 | Meetings | Calendar events, meetings |
| P1 | Services | Products, services, offerings |
| P1 | Assets | Equipment, inventory |
| P2 | Employees | Team members, staff |
| P2 | Custom Modules | Custom objects, boards, tables |

---

## Phase 1: Export Instructions & Documentation

### 1.1 Export Guide Page Structure

Create a dedicated `/migrate` or `/import` section with platform-specific guides:

```
/migrate
├── /migrate/salesforce
├── /migrate/monday
├── /migrate/hubspot
├── /migrate/zoho
├── /migrate/pipedrive
├── /migrate/asana
├── /migrate/notion
├── /migrate/quickbooks
└── /migrate/csv (generic)
```

### 1.2 Platform Export Instructions

#### Salesforce Export Instructions
```markdown
## How to Export Your Data from Salesforce

### Contacts
1. Navigate to Setup → Data → Data Export
2. Select "Contacts" object
3. Choose fields: First Name, Last Name, Email, Phone, Account Name, etc.
4. Click "Export Now" or schedule export
5. Download the CSV file when ready

### Opportunities/Deals
1. Navigate to Setup → Data → Data Export
2. Select "Opportunities" object
3. Include fields: Name, Amount, Stage, Close Date, Account, Contact
4. Export and download

### Tasks
1. Go to Reports → New Report
2. Select "Tasks and Events" report type
3. Add columns: Subject, Due Date, Status, Priority, Related To
4. Export to Excel/CSV

**Alternative: Use Salesforce Data Loader**
1. Download Salesforce Data Loader
2. Login with your credentials
3. Select "Export"
4. Choose object type
5. Select fields and export
```

#### Monday.com Export Instructions
```markdown
## How to Export Your Data from Monday.com

### Boards (Tasks/Projects)
1. Open the board you want to export
2. Click the three-dot menu (⋮) in the top right
3. Select "More actions" → "Export board to Excel"
4. Choose columns to include
5. Download the .xlsx file

### Contacts/CRM Data
1. Go to your CRM board
2. Click menu → Export board to Excel
3. Map: "Name" → Contact Name, "Email" → Email, etc.

### Multiple Boards
1. Go to each board individually
2. Export each as Excel
3. Import them separately or combine files

**Pro Tip:** Monday.com exports include column headers that match
your board setup - note these for mapping during import.
```

#### HubSpot Export Instructions
```markdown
## How to Export Your Data from HubSpot

### Contacts
1. Go to Contacts → Contacts
2. Click "Actions" → "Export"
3. Select "All contacts" or use filters
4. Choose properties to include
5. Select CSV format
6. Export and download from notification

### Deals
1. Go to Sales → Deals
2. Click "Actions" → "Export"
3. Include: Deal name, Amount, Stage, Close date, Associated contact
4. Export as CSV

### Tasks
1. Go to Sales → Tasks
2. Click "Actions" → "Export view"
3. Select all task properties needed
4. Download CSV

### Companies/Accounts
1. Go to Contacts → Companies
2. Export with relevant properties
3. These can be linked to contacts during import
```

#### Zoho CRM Export Instructions
```markdown
## How to Export Your Data from Zoho CRM

### Contacts
1. Go to Contacts module
2. Click the wrench icon → "Export"
3. Select "All Records" or use filters
4. Choose CSV format
5. Select fields to export
6. Click "Export"

### Deals/Potentials
1. Go to Deals (or Potentials) module
2. Follow same export process
3. Include: Deal Name, Amount, Stage, Closing Date, Contact Name

### Tasks
1. Go to Tasks module
2. Export with: Subject, Due Date, Status, Priority, Related To

### Leads
1. Go to Leads module
2. Export all lead fields needed
3. Include: Name, Email, Phone, Company, Lead Status, Lead Source
```

#### Pipedrive Export Instructions
```markdown
## How to Export Your Data from Pipedrive

### People (Contacts)
1. Go to Contacts → People
2. Click "..." menu → "Export data"
3. Select fields to include
4. Choose CSV format
5. Download file

### Deals
1. Go to Deals
2. Click "..." → "Export data"
3. Include: Title, Value, Stage, Expected close date, Contact
4. Export as CSV

### Activities (Tasks/Meetings)
1. Go to Activities
2. Export with: Subject, Type, Due date, Duration, Done status

### Organizations (Companies)
1. Go to Contacts → Organizations
2. Export company data
3. Link to contacts during import
```

#### Asana Export Instructions
```markdown
## How to Export Your Data from Asana

### Projects/Tasks
1. Open the project
2. Click the dropdown arrow next to project name
3. Select "Export/Print" → "CSV"
4. All tasks with custom fields will be exported

### Multiple Projects
1. Export each project separately
2. Or use Asana API for bulk export

### Mapping Guide
- "Task Name" → Task title
- "Assignee" → Assigned user
- "Due Date" → Due date
- "Section/Column" → Status or category
- "Description" → Task notes
```

#### Notion Export Instructions
```markdown
## How to Export Your Data from Notion

### Databases/Tables
1. Open the database view
2. Click "..." menu in top right
3. Select "Export"
4. Choose "Markdown & CSV"
5. Select "Current view"
6. Download and extract ZIP

### Full Workspace
1. Go to Settings & Members
2. Click "Settings"
3. Scroll to "Export content"
4. Select export format
5. Wait for email with download link

### Mapping Notes
- Notion exports preserve column headers
- Multi-select fields become comma-separated
- Relations export as page names (may need manual linking)
```

#### QuickBooks Export Instructions
```markdown
## How to Export Your Data from QuickBooks

### Customers (Contacts)
1. Go to Sales → Customers
2. Click "Export" icon (or use report)
3. Run "Customer Contact List" report
4. Export to Excel

### Invoices
1. Go to Sales → Invoices
2. Use "Export" or run invoice report
3. Include: Invoice #, Date, Customer, Amount, Status
4. Export to Excel/CSV

### Products/Services
1. Go to Sales → Products and Services
2. Click "More" → "Export"
3. Download item list

### Using Reports for Export
1. Go to Reports
2. Run relevant report (Customer List, Invoice List, etc.)
3. Click "Export" → "Export to Excel"
```

### 1.3 Documentation Components

Create reusable documentation components:

```typescript
// packages/web/src/components/migrate/ExportInstructions.tsx
interface ExportInstructionsProps {
  platform: 'salesforce' | 'monday' | 'hubspot' | 'zoho' | 'pipedrive' | 'asana' | 'notion' | 'quickbooks';
  entityType: 'contacts' | 'deals' | 'tasks' | 'leads' | 'invoices' | 'all';
}

// packages/web/src/components/migrate/PlatformCard.tsx
// Shows platform logo, name, and supported import types

// packages/web/src/components/migrate/ExportStepList.tsx
// Numbered step-by-step instructions with screenshots
```

---

## Phase 2: Universal Import System Architecture

### 2.1 Extended ImportJob Schema

Update the existing ImportJob schema to support all entity types:

```typescript
// packages/api/src/models/schemas/importJob.schema.ts

const ImportJobSchema = new mongoose.Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },

  // Extended entity types
  type: {
    type: String,
    enum: [
      'contacts', 'leads', 'deals', 'tasks', 'meetings',
      'invoices', 'services', 'assets', 'employees',
      'custom_module'
    ],
    required: true
  },

  // For custom modules
  customModuleId: { type: Schema.Types.ObjectId, ref: 'CustomModule' },

  // Source platform for better mapping suggestions
  sourcePlatform: {
    type: String,
    enum: ['salesforce', 'monday', 'hubspot', 'zoho', 'pipedrive',
           'asana', 'notion', 'quickbooks', 'csv', 'excel', 'other']
  },

  // Status tracking
  status: {
    type: String,
    enum: ['pending', 'validating', 'processing', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },

  // Progress metrics
  totalRecords: { type: Number, default: 0 },
  processedRecords: { type: Number, default: 0 },
  successCount: { type: Number, default: 0 },
  failureCount: { type: Number, default: 0 },
  skippedCount: { type: Number, default: 0 },
  duplicateCount: { type: Number, default: 0 },

  // Validation results (pre-import)
  validationResults: {
    valid: { type: Number, default: 0 },
    invalid: { type: Number, default: 0 },
    warnings: { type: Number, default: 0 },
    issues: [{
      row: Number,
      field: String,
      issue: String,
      severity: { type: String, enum: ['error', 'warning', 'info'] }
    }]
  },

  // Field mapping configuration
  fieldMapping: {
    type: Map,
    of: {
      sourceField: String,
      targetField: String,
      transform: String, // 'none', 'date', 'currency', 'phone', 'split', 'merge', 'lookup'
      transformConfig: Schema.Types.Mixed
    }
  },

  // Import options
  options: {
    skipDuplicates: { type: Boolean, default: true },
    updateExisting: { type: Boolean, default: false },
    duplicateMatchFields: [String], // Fields used to detect duplicates
    defaultValues: Schema.Types.Mixed, // Default values for missing fields
    validateOnly: { type: Boolean, default: false }, // Dry run mode
    contactType: String,
    dealStage: String,
    taskStatus: String,
    assignToUser: { type: Schema.Types.ObjectId, ref: 'User' }
  },

  // Error tracking
  importErrors: [{
    row: Number,
    message: String,
    field: String,
    value: Schema.Types.Mixed
  }],

  // Raw data (excluded from JSON responses)
  data: [Schema.Types.Mixed],

  // Original file info
  originalFileName: String,
  fileSize: Number,

  // Timestamps
  startedAt: Date,
  completedAt: Date,

}, { timestamps: true });
```

### 2.2 Import Service Architecture

```typescript
// packages/api/src/services/import.service.ts

interface ImportService {
  // Create new import job
  createJob(params: CreateImportJobParams): Promise<ImportJob>;

  // Validate data before import (dry run)
  validateImport(jobId: string): Promise<ValidationResult>;

  // Start processing import
  processImport(jobId: string): Promise<void>;

  // Get job status
  getJobStatus(jobId: string): Promise<ImportJobStatus>;

  // Cancel running job
  cancelJob(jobId: string): Promise<void>;

  // Get suggested field mappings
  getSuggestedMappings(
    headers: string[],
    entityType: string,
    sourcePlatform?: string
  ): Promise<FieldMapping[]>;

  // Preview transformed data
  previewTransformedData(
    data: any[],
    mapping: FieldMapping[],
    limit?: number
  ): Promise<TransformedPreview>;
}
```

### 2.3 Entity-Specific Import Handlers

```typescript
// packages/api/src/jobs/handlers/imports/

// Base handler interface
interface ImportHandler {
  entityType: string;
  requiredFields: string[];
  optionalFields: string[];

  validate(record: any, context: ImportContext): ValidationResult;
  transform(record: any, mapping: FieldMapping[]): TransformedRecord;
  create(record: TransformedRecord, context: ImportContext): Promise<CreatedEntity>;
  findDuplicate(record: TransformedRecord, context: ImportContext): Promise<Entity | null>;
  update(existing: Entity, record: TransformedRecord, context: ImportContext): Promise<Entity>;
}

// Implementations
- contactImport.handler.ts (existing, refactored)
- dealImport.handler.ts
- taskImport.handler.ts
- leadImport.handler.ts
- invoiceImport.handler.ts
- meetingImport.handler.ts
- serviceImport.handler.ts
- assetImport.handler.ts
- employeeImport.handler.ts
- customModuleImport.handler.ts
```

---

## Phase 3: Entity-Specific Import Modules

### 3.1 Deals Import

```typescript
// Deal field mapping
const dealFieldDefinitions = {
  // Required
  name: { label: 'Deal Name', required: true, aliases: ['title', 'opportunity', 'deal', 'deal_name'] },

  // Recommended
  value: { label: 'Value', type: 'currency', aliases: ['amount', 'deal_value', 'price', 'revenue'] },
  stage: { label: 'Stage', type: 'lookup', aliases: ['status', 'pipeline_stage', 'deal_stage'] },
  closeDate: { label: 'Close Date', type: 'date', aliases: ['expected_close', 'close_date', 'closing_date'] },

  // Optional
  contactEmail: { label: 'Contact Email', type: 'lookup', aliases: ['email', 'customer_email'] },
  contactName: { label: 'Contact Name', type: 'lookup', aliases: ['customer', 'client', 'account'] },
  probability: { label: 'Probability', type: 'percentage', aliases: ['win_probability', 'likelihood'] },
  source: { label: 'Source', aliases: ['lead_source', 'origin', 'channel'] },
  description: { label: 'Description', aliases: ['notes', 'details', 'summary'] },
  assignedTo: { label: 'Assigned To', type: 'user_lookup', aliases: ['owner', 'rep', 'salesperson'] },
};

// Stage mapping from common platforms
const stageMappings = {
  salesforce: {
    'Prospecting': 'lead',
    'Qualification': 'qualified',
    'Needs Analysis': 'qualified',
    'Value Proposition': 'proposal',
    'Proposal/Price Quote': 'proposal',
    'Negotiation/Review': 'credit_review',
    'Closed Won': 'closed_won',
    'Closed Lost': 'closed_lost'
  },
  hubspot: {
    'Appointment Scheduled': 'lead',
    'Qualified to Buy': 'qualified',
    'Presentation Scheduled': 'proposal',
    'Decision Maker Bought-In': 'credit_review',
    'Contract Sent': 'documentation',
    'Closed Won': 'closed_won',
    'Closed Lost': 'closed_lost'
  },
  pipedrive: {
    'Lead In': 'lead',
    'Contact Made': 'qualified',
    'Proposal Made': 'proposal',
    'Negotiations Started': 'credit_review',
    'Won': 'closed_won',
    'Lost': 'closed_lost'
  }
};
```

### 3.2 Tasks Import

```typescript
const taskFieldDefinitions = {
  // Required
  title: { label: 'Title', required: true, aliases: ['name', 'subject', 'task', 'task_name', 'summary'] },

  // Recommended
  dueDate: { label: 'Due Date', type: 'date', aliases: ['due', 'deadline', 'due_date', 'target_date'] },
  status: { label: 'Status', type: 'lookup', aliases: ['state', 'task_status', 'completion'] },
  priority: { label: 'Priority', type: 'lookup', aliases: ['importance', 'urgency'] },

  // Optional
  description: { label: 'Description', aliases: ['notes', 'details', 'body', 'content'] },
  assignedTo: { label: 'Assigned To', type: 'user_lookup', aliases: ['assignee', 'owner', 'responsible'] },
  contactEmail: { label: 'Related Contact', type: 'contact_lookup' },
  category: { label: 'Category', aliases: ['type', 'task_type', 'section', 'column'] },
  estimatedHours: { label: 'Estimated Hours', type: 'number', aliases: ['estimate', 'hours', 'duration'] },
};

// Status mapping
const statusMappings = {
  monday: {
    'Working on it': 'in_progress',
    'Done': 'completed',
    'Stuck': 'blocked',
    '': 'pending'
  },
  asana: {
    'incomplete': 'pending',
    'complete': 'completed'
  },
  salesforce: {
    'Not Started': 'pending',
    'In Progress': 'in_progress',
    'Completed': 'completed',
    'Waiting on someone else': 'blocked',
    'Deferred': 'pending'
  }
};

// Priority mapping
const priorityMappings = {
  asana: {
    'low': 'low',
    'medium': 'normal',
    'high': 'high'
  },
  monday: {
    'Low': 'low',
    'Medium': 'normal',
    'High': 'high',
    'Critical': 'urgent'
  }
};
```

### 3.3 Leads Import

```typescript
const leadFieldDefinitions = {
  // Required (at least one)
  firstName: { label: 'First Name', aliases: ['first', 'fname', 'given_name'] },
  lastName: { label: 'Last Name', aliases: ['last', 'lname', 'surname', 'family_name'] },
  fullName: { label: 'Full Name', aliases: ['name', 'contact_name', 'lead_name'] },
  email: { label: 'Email', type: 'email', aliases: ['email_address', 'e_mail'] },
  phone: { label: 'Phone', type: 'phone', aliases: ['phone_number', 'mobile', 'telephone'] },

  // Recommended
  company: { label: 'Company', aliases: ['organization', 'account', 'business', 'employer'] },
  title: { label: 'Job Title', aliases: ['job_title', 'position', 'role'] },
  source: { label: 'Lead Source', aliases: ['origin', 'channel', 'how_found'] },
  status: { label: 'Lead Status', type: 'lookup', aliases: ['stage', 'lead_stage'] },

  // Optional
  website: { label: 'Website', type: 'url', aliases: ['url', 'web', 'homepage'] },
  industry: { label: 'Industry', aliases: ['sector', 'vertical'] },
  estimatedValue: { label: 'Estimated Value', type: 'currency', aliases: ['potential_value', 'deal_value'] },
  notes: { label: 'Notes', aliases: ['description', 'comments', 'details'] },
  assignedTo: { label: 'Assigned To', type: 'user_lookup', aliases: ['owner', 'rep'] },
};
```

### 3.4 Invoices Import

```typescript
const invoiceFieldDefinitions = {
  // Required
  contactEmail: { label: 'Customer Email', required: true, type: 'contact_lookup' },
  amount: { label: 'Amount', required: true, type: 'currency', aliases: ['total', 'invoice_amount'] },

  // Recommended
  invoiceNumber: { label: 'Invoice #', aliases: ['number', 'invoice_no', 'ref'] },
  issueDate: { label: 'Issue Date', type: 'date', aliases: ['date', 'invoice_date', 'created'] },
  dueDate: { label: 'Due Date', type: 'date', aliases: ['due', 'payment_due'] },
  status: { label: 'Status', type: 'lookup', aliases: ['state', 'payment_status'] },

  // Line items (if single line)
  itemDescription: { label: 'Description', aliases: ['item', 'service', 'product'] },
  itemQuantity: { label: 'Quantity', type: 'number', aliases: ['qty', 'units'] },
  itemPrice: { label: 'Unit Price', type: 'currency', aliases: ['price', 'rate'] },

  // Optional
  notes: { label: 'Notes', aliases: ['memo', 'message', 'comments'] },
  taxAmount: { label: 'Tax', type: 'currency', aliases: ['tax', 'vat', 'gst'] },
};
```

### 3.5 Services/Products Import

```typescript
const serviceFieldDefinitions = {
  // Required
  name: { label: 'Service Name', required: true, aliases: ['title', 'product', 'item', 'service'] },

  // Recommended
  price: { label: 'Price', type: 'currency', aliases: ['rate', 'cost', 'amount', 'fee'] },
  duration: { label: 'Duration (minutes)', type: 'number', aliases: ['time', 'length', 'mins'] },

  // Optional
  description: { label: 'Description', aliases: ['details', 'summary', 'notes'] },
  category: { label: 'Category', aliases: ['type', 'group', 'department'] },
  sku: { label: 'SKU/Code', aliases: ['code', 'item_code', 'product_id'] },
  taxable: { label: 'Taxable', type: 'boolean', aliases: ['tax', 'is_taxable'] },
  active: { label: 'Active', type: 'boolean', aliases: ['enabled', 'available'] },
};
```

---

## Phase 4: UI Components

### 4.1 Import Modal Architecture

```typescript
// packages/web/src/components/import/UniversalImportModal.tsx

interface UniversalImportModalProps {
  entityType: EntityType;
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: ImportResult) => void;
}

// Import wizard steps
enum ImportStep {
  SOURCE_SELECT = 'source',    // Select source platform
  FILE_UPLOAD = 'upload',      // Upload CSV/Excel file
  FIELD_MAPPING = 'mapping',   // Map fields with preview
  OPTIONS = 'options',         // Import options (duplicates, defaults)
  VALIDATION = 'validation',   // Show validation results
  PREVIEW = 'preview',         // Preview first N records
  IMPORTING = 'importing',     // Progress during import
  COMPLETE = 'complete'        // Success/failure summary
}
```

### 4.2 Step Components

#### Source Selection Step
```typescript
// packages/web/src/components/import/steps/SourceSelectStep.tsx

// Shows grid of platform logos
// Clicking a platform:
// 1. Shows export instructions in a slide-out panel
// 2. Enables the "I've exported my data" button
// 3. Proceeds to upload step with platform context

interface SourceSelectStepProps {
  entityType: EntityType;
  onSelect: (platform: SourcePlatform) => void;
  onSkip: () => void; // For generic CSV
}
```

#### Field Mapping Step
```typescript
// packages/web/src/components/import/steps/FieldMappingStep.tsx

interface FieldMappingStepProps {
  headers: string[];
  sampleData: any[]; // First 5 rows
  entityType: EntityType;
  sourcePlatform?: SourcePlatform;
  suggestedMappings: FieldMapping[];
  onMappingChange: (mappings: FieldMapping[]) => void;
}

// Features:
// - Auto-suggested mappings (highlighted in green)
// - Manual override dropdowns
// - Sample data preview for each column
// - Required field indicators
// - Transform options (date format, currency, phone normalization)
// - "Ignore this column" option
// - Validation warnings inline
```

#### Options Step
```typescript
// packages/web/src/components/import/steps/ImportOptionsStep.tsx

interface ImportOptionsStepProps {
  entityType: EntityType;
  onOptionsChange: (options: ImportOptions) => void;
}

// Options UI includes:
// - Duplicate handling (skip, update, create anyway)
// - Duplicate detection fields (checkboxes)
// - Default values for optional fields
// - Entity-specific options (contact type, deal stage, etc.)
// - Assign all to user (dropdown)
```

#### Validation Results Step
```typescript
// packages/web/src/components/import/steps/ValidationStep.tsx

interface ValidationStepProps {
  results: ValidationResults;
  onFix: (issues: ValidationIssue[]) => void;
  onProceed: () => void;
  onCancel: () => void;
}

// Shows:
// - Summary: X valid, Y with warnings, Z invalid
// - Error list with row numbers and messages
// - Option to download error report
// - Option to proceed with valid records only
// - Option to go back and fix mapping
```

#### Progress Step
```typescript
// packages/web/src/components/import/steps/ImportProgressStep.tsx

interface ImportProgressStepProps {
  jobId: string;
  onComplete: () => void;
  onCancel: () => void;
}

// Shows:
// - Animated progress bar
// - Records processed: X of Y
// - Success/failure/skipped counts (updating in real-time)
// - Elapsed time
// - Estimated time remaining
// - Recent errors (last 5)
// - Cancel button
```

#### Complete Step
```typescript
// packages/web/src/components/import/steps/ImportCompleteStep.tsx

interface ImportCompleteStepProps {
  result: ImportResult;
  entityType: EntityType;
  onViewRecords: () => void;
  onImportMore: () => void;
  onClose: () => void;
}

// Shows:
// - Success animation (confetti optional)
// - Summary stats in cards
// - Error download button (if any errors)
// - "View imported [entities]" button
// - "Import more" button
// - "Done" button
```

### 4.3 Import Progress Banner

```typescript
// packages/web/src/components/import/ImportProgressBanner.tsx

// Persistent banner shown on entity list pages when import is running
// Similar to existing contact import progress in ContactsListPage
// Features:
// - Collapsible
// - Shows progress bar
// - Shows counts
// - Shows errors
// - Links to full import status page
```

### 4.4 Import History Page

```typescript
// packages/web/src/pages/settings/ImportHistoryPage.tsx

// Shows all past imports with:
// - Date/time
// - Entity type
// - Source platform
// - Record counts
// - Status
// - Error download
// - Option to re-run with same mapping
```

---

## Phase 5: Data Transformation Engine

### 5.1 Transform Functions

```typescript
// packages/api/src/services/import/transforms/

// Date transforms
export function transformDate(value: string, format?: string): Date | null;
export function detectDateFormat(samples: string[]): string;

// Currency transforms
export function transformCurrency(value: string): number;
export function detectCurrencyFormat(samples: string[]): CurrencyFormat;

// Phone transforms
export function normalizePhone(value: string, countryCode?: string): string;

// Name transforms
export function parseFullName(value: string): { firstName: string; lastName: string };
export function parseName(value: string, format: 'first_last' | 'last_first' | 'last_comma_first'): NameParts;

// Email transforms
export function normalizeEmail(value: string): string;
export function validateEmail(value: string): boolean;

// Lookup transforms
export function lookupContact(email: string, orgId: string): Promise<Contact | null>;
export function lookupUser(name: string, orgId: string): Promise<User | null>;
export function mapStage(value: string, platform: string, entityType: string): string;
export function mapStatus(value: string, platform: string, entityType: string): string;
export function mapPriority(value: string, platform: string): string;

// Boolean transforms
export function parseBoolean(value: string): boolean;

// Multi-value transforms
export function splitMultiValue(value: string, delimiter?: string): string[];
export function mergeFields(values: string[], separator?: string): string;
```

### 5.2 Platform-Specific Transformers

```typescript
// packages/api/src/services/import/platforms/

// Each platform has specific transformations
interface PlatformTransformer {
  platform: SourcePlatform;

  // Get suggested mappings based on headers
  suggestMappings(headers: string[], entityType: EntityType): FieldMapping[];

  // Transform a record using platform-specific logic
  transformRecord(record: any, entityType: EntityType): TransformedRecord;

  // Handle platform-specific quirks
  normalizeHeaders(headers: string[]): string[];
}

// Implementations
- salesforceTransformer.ts
- mondayTransformer.ts
- hubspotTransformer.ts
- zohoTransformer.ts
- pipedriveTransformer.ts
- asanaTransformer.ts
- notionTransformer.ts
- quickbooksTransformer.ts
- genericCsvTransformer.ts
```

---

## Phase 6: Migration Wizard

### 6.1 Full Migration Experience

```typescript
// packages/web/src/pages/migrate/MigrationWizardPage.tsx

// A guided experience for users migrating their entire business:

enum MigrationPhase {
  WELCOME = 'welcome',           // Explain process
  SOURCE_SELECT = 'source',      // Select source platform
  EXPORT_GUIDE = 'export',       // Show export instructions
  DATA_TYPES = 'types',          // Select what to import
  UPLOAD_ALL = 'upload',         // Upload all files
  REVIEW_MAPPING = 'mapping',    // Review all mappings
  IMPORT_ALL = 'import',         // Import all data types
  VERIFY = 'verify',             // Verify imported data
  COMPLETE = 'complete'          // Celebrate completion
}
```

### 6.2 Migration Status Dashboard

```typescript
// packages/web/src/pages/migrate/MigrationStatusPage.tsx

// Shows overall migration progress:
// - Platform migrating from
// - Data types being imported
// - Progress for each type
// - Overall completion percentage
// - Issues requiring attention
// - "Continue Migration" button
```

---

## Technical Implementation Details

### API Endpoints

```typescript
// packages/api/src/routes/import.routes.ts

// Universal import endpoints
POST   /api/import                    // Create import job
GET    /api/import/:id                // Get job status
GET    /api/import                    // List all jobs
DELETE /api/import/:id                // Cancel job
POST   /api/import/:id/retry          // Retry failed job
GET    /api/import/:id/errors         // Download error report

// Mapping helpers
POST   /api/import/suggest-mapping    // Get suggested field mappings
POST   /api/import/preview-transform  // Preview transformed data
POST   /api/import/validate           // Validate data without importing

// Platform helpers
GET    /api/import/platforms          // List supported platforms
GET    /api/import/platforms/:platform/instructions  // Get export instructions
GET    /api/import/platforms/:platform/fields/:entityType  // Get expected fields
```

### Background Job Processing

```typescript
// packages/api/src/jobs/handlers/universalImport.ts

// Enhanced job processor that:
// 1. Loads appropriate handler for entity type
// 2. Processes in batches of 100
// 3. Updates progress atomically
// 4. Handles errors gracefully
// 5. Supports cancellation
// 6. Creates audit log entries
// 7. Sends completion notification

const BATCH_SIZE = 100;
const MAX_CONCURRENT_JOBS = 5;
const JOB_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
```

### File Parsing

```typescript
// packages/api/src/services/import/fileParser.ts

// Supports:
// - CSV (with auto-detection of delimiter)
// - Excel (.xlsx, .xls)
// - JSON
// - TSV

interface FileParser {
  parseFile(buffer: Buffer, filename: string): Promise<ParsedFile>;
  detectFormat(buffer: Buffer, filename: string): FileFormat;
  detectDelimiter(content: string): string;
  detectEncoding(buffer: Buffer): string;
}
```

---

## File Structure

```
packages/
├── api/src/
│   ├── models/schemas/
│   │   └── importJob.schema.ts          # Extended schema
│   ├── routes/
│   │   └── import.routes.ts             # Universal import routes
│   ├── services/
│   │   └── import/
│   │       ├── import.service.ts        # Main service
│   │       ├── fileParser.ts            # CSV/Excel parsing
│   │       ├── transforms/
│   │       │   ├── index.ts
│   │       │   ├── date.ts
│   │       │   ├── currency.ts
│   │       │   ├── phone.ts
│   │       │   ├── name.ts
│   │       │   └── lookup.ts
│   │       └── platforms/
│   │           ├── index.ts
│   │           ├── salesforce.ts
│   │           ├── monday.ts
│   │           ├── hubspot.ts
│   │           ├── zoho.ts
│   │           ├── pipedrive.ts
│   │           ├── asana.ts
│   │           ├── notion.ts
│   │           └── quickbooks.ts
│   └── jobs/handlers/
│       └── imports/
│           ├── universalImport.ts       # Main processor
│           ├── baseHandler.ts           # Base class
│           ├── contactImport.handler.ts # Refactored existing
│           ├── dealImport.handler.ts
│           ├── taskImport.handler.ts
│           ├── leadImport.handler.ts
│           ├── invoiceImport.handler.ts
│           ├── meetingImport.handler.ts
│           ├── serviceImport.handler.ts
│           ├── assetImport.handler.ts
│           └── employeeImport.handler.ts
│
└── web/src/
    ├── components/import/
    │   ├── UniversalImportModal.tsx     # Main modal
    │   ├── ImportProgressBanner.tsx     # Progress banner
    │   ├── steps/
    │   │   ├── SourceSelectStep.tsx
    │   │   ├── FileUploadStep.tsx
    │   │   ├── FieldMappingStep.tsx
    │   │   ├── ImportOptionsStep.tsx
    │   │   ├── ValidationStep.tsx
    │   │   ├── ImportProgressStep.tsx
    │   │   └── ImportCompleteStep.tsx
    │   └── common/
    │       ├── FieldMappingRow.tsx
    │       ├── SampleDataPreview.tsx
    │       ├── ValidationIssueList.tsx
    │       └── ImportStatsCard.tsx
    ├── components/migrate/
    │   ├── PlatformCard.tsx
    │   ├── ExportInstructions.tsx
    │   └── MigrationProgressCard.tsx
    ├── pages/migrate/
    │   ├── MigratePage.tsx              # Platform selection
    │   ├── MigrationWizardPage.tsx      # Full migration wizard
    │   └── MigrationStatusPage.tsx      # Migration dashboard
    ├── pages/settings/
    │   └── ImportHistoryPage.tsx        # Import history
    └── services/
        └── import.api.ts                # API hooks

docs/
└── migrate/
    ├── salesforce.md
    ├── monday.md
    ├── hubspot.md
    ├── zoho.md
    ├── pipedrive.md
    ├── asana.md
    ├── notion.md
    └── quickbooks.md
```

---

## Implementation Priority

### Phase 1 (Foundation)
1. Extend ImportJob schema
2. Create universal import service
3. Build base import handler
4. Implement file parser (CSV/Excel)
5. Create UniversalImportModal with basic steps

### Phase 2 (Core Entities)
1. Implement deal import handler
2. Implement task import handler
3. Implement lead import handler
4. Add field mapping UI with auto-suggestions
5. Add validation step

### Phase 3 (Platform Support)
1. Create Salesforce transformer
2. Create Monday.com transformer
3. Create HubSpot transformer
4. Build export instructions pages
5. Add source platform selection step

### Phase 4 (Additional Entities)
1. Implement invoice import handler
2. Implement service import handler
3. Implement meeting import handler
4. Implement asset import handler

### Phase 5 (Migration Wizard)
1. Build migration wizard flow
2. Create migration status dashboard
3. Add import history page
4. Build multi-file upload support

### Phase 6 (Polish)
1. Add remaining platform transformers
2. Improve error messages
3. Add import retry capability
4. Performance optimization for large files
5. Add progress notifications (email/in-app)

---

## Success Metrics

- **Completion Rate**: % of started imports that complete successfully
- **Mapping Accuracy**: % of fields auto-mapped correctly
- **Error Rate**: % of records that fail validation/import
- **Time to Import**: Average time from upload to completion
- **User Satisfaction**: Post-import survey scores
- **Migration Conversion**: % of users who complete full platform migration

---

## Notes

- The existing contacts import system provides an excellent foundation
- Reuse the polling/progress pattern from ContactsListPage
- Maintain backward compatibility with existing contact import API
- Consider adding Zapier/webhook triggers for import completion
- Plan for future: API-based imports (OAuth connect to source platforms)

---

## Appendix: Canonical Suitenote Data Model

> This is the internal schema that ALL imports must map to. Getting this right prevents support nightmares.

### Core Entities (What We Reconstruct From Any Import)

```
┌─────────────────────────────────────────────────────────────────┐
│                        ORGANIZATION                              │
│  (The customer's business - auto-created on signup)             │
└─────────────────────────────────────────────────────────────────┘
         │
         ├──► USERS (Staff/Team)
         │    - name, email, role
         │    - Maps from: "assigned to", "owner", "rep", "staff"
         │
         ├──► CONTACTS (Customers/Clients)
         │    - firstName, lastName, email, phone
         │    - contactType (configurable: client, tenant, patient, etc.)
         │    - status (lifecycle stage)
         │    - attributes (address, custom fields)
         │    - Maps from: "customer", "client", "contact", "account", "patient"
         │
         ├──► ASSETS (Properties/Equipment/Units)
         │    - name, type, status
         │    - linkedContact
         │    - attributes (address, serial #, etc.)
         │    - Maps from: "property", "unit", "equipment", "asset", "location"
         │
         ├──► TASKS (Work Items/To-Dos)
         │    - title, description, dueDate
         │    - status (pending, in_progress, completed, blocked)
         │    - priority (low, normal, high, urgent)
         │    - assignedTo (User)
         │    - linkedContact, linkedAsset
         │    - Maps from: "task", "to-do", "item", "card", "ticket"
         │
         ├──► DEALS (Opportunities/Sales)
         │    - name, value, stage, closeDate
         │    - linkedContact
         │    - assignedTo (User)
         │    - Maps from: "opportunity", "deal", "sale", "quote"
         │
         ├──► LEADS (Prospects)
         │    - name, email, phone, company
         │    - source, status
         │    - estimatedValue
         │    - Maps from: "lead", "prospect", "inquiry"
         │
         ├──► INVOICES (Financial Records)
         │    - invoiceNumber, amount, status
         │    - linkedContact
         │    - lineItems[]
         │    - Maps from: "invoice", "bill", "payment"
         │
         ├──► SERVICES (Products/Offerings)
         │    - name, price, duration
         │    - category
         │    - Maps from: "service", "product", "item", "offering"
         │
         └──► APPOINTMENTS (Scheduled Work)
              - date, time, duration
              - linkedContact, linkedAsset
              - services[]
              - assignedTo (User)
              - Maps from: "appointment", "booking", "job", "visit"
```

### Field Inference Rules (The Intelligence Layer)

When we see a column header, we apply these rules:

```typescript
const FIELD_INFERENCE_RULES = {
  // Contact detection
  contact: {
    triggers: ['customer', 'client', 'contact', 'tenant', 'patient', 'owner', 'account'],
    creates: 'Contact',
    confidence: 'high'
  },

  // Name fields
  name: {
    triggers: ['name', 'full name', 'customer name', 'client name'],
    mapsTo: 'fullName',
    transform: 'parseFullName' // Splits into firstName + lastName
  },

  firstName: {
    triggers: ['first name', 'first', 'fname', 'given name'],
    mapsTo: 'firstName'
  },

  lastName: {
    triggers: ['last name', 'last', 'lname', 'surname', 'family name'],
    mapsTo: 'lastName'
  },

  // Contact methods
  email: {
    triggers: ['email', 'e-mail', 'email address'],
    mapsTo: 'email',
    validate: 'isEmail'
  },

  phone: {
    triggers: ['phone', 'telephone', 'mobile', 'cell', 'phone number'],
    mapsTo: 'phone',
    transform: 'normalizePhone'
  },

  // Address fields
  address: {
    triggers: ['address', 'street', 'street address'],
    mapsTo: 'attributes.address.street1'
  },

  city: {
    triggers: ['city', 'town'],
    mapsTo: 'attributes.address.city'
  },

  state: {
    triggers: ['state', 'province', 'region'],
    mapsTo: 'attributes.address.state'
  },

  zip: {
    triggers: ['zip', 'zipcode', 'zip code', 'postal', 'postal code'],
    mapsTo: 'attributes.address.postalCode'
  },

  // Asset detection
  asset: {
    triggers: ['property', 'unit', 'equipment', 'asset', 'location', 'site'],
    creates: 'Asset',
    confidence: 'medium'
  },

  // Task detection
  taskTitle: {
    triggers: ['task', 'to-do', 'todo', 'item', 'subject', 'title'],
    mapsTo: 'title'
  },

  dueDate: {
    triggers: ['due', 'due date', 'deadline', 'target date'],
    mapsTo: 'dueDate',
    transform: 'parseDate'
  },

  status: {
    triggers: ['status', 'state', 'stage'],
    mapsTo: 'status',
    transform: 'mapStatus'
  },

  priority: {
    triggers: ['priority', 'importance', 'urgency'],
    mapsTo: 'priority',
    transform: 'mapPriority'
  },

  // Assignment
  assignedTo: {
    triggers: ['assigned to', 'assignee', 'owner', 'rep', 'responsible'],
    mapsTo: 'assignedTo',
    transform: 'lookupUser'
  },

  // Financial
  amount: {
    triggers: ['amount', 'total', 'value', 'price', 'revenue'],
    mapsTo: 'value',
    transform: 'parseCurrency'
  },

  // Dates
  date: {
    triggers: ['date', 'created', 'created at'],
    mapsTo: 'createdAt',
    transform: 'parseDate'
  },

  closeDate: {
    triggers: ['close date', 'closing date', 'expected close'],
    mapsTo: 'closeDate',
    transform: 'parseDate'
  }
};
```

### Entity Relationship Detection

When importing multiple files or a file with relationship columns:

```typescript
// Detect relationships by column content matching
const RELATIONSHIP_DETECTION = {
  // If a column contains email values that match existing contacts
  contactLookup: {
    detectBy: 'email',
    confidence: 'high',
    action: 'link to existing contact or create new'
  },

  // If a column contains names that match existing assets
  assetLookup: {
    detectBy: 'name',
    confidence: 'medium',
    action: 'link to existing asset or flag for review'
  },

  // If a column contains staff names that match users
  userLookup: {
    detectBy: 'name OR email',
    confidence: 'high',
    action: 'assign to user if found, otherwise flag'
  }
};
```

### Industry-Specific Vocabulary Mapping

```typescript
const INDUSTRY_VOCABULARY = {
  propertyManagement: {
    contact: ['tenant', 'owner', 'landlord', 'resident'],
    asset: ['property', 'unit', 'building', 'apartment'],
    task: ['work order', 'maintenance request', 'inspection'],
    deal: ['lease', 'rental agreement']
  },

  healthcare: {
    contact: ['patient', 'client'],
    asset: ['room', 'equipment'],
    task: ['appointment', 'visit', 'follow-up'],
    deal: ['treatment plan', 'procedure']
  },

  construction: {
    contact: ['client', 'customer', 'homeowner'],
    asset: ['job site', 'project', 'property'],
    task: ['task', 'punch list item', 'inspection'],
    deal: ['bid', 'estimate', 'contract']
  },

  salon: {
    contact: ['client', 'customer'],
    asset: ['chair', 'station'],
    task: ['appointment', 'booking'],
    deal: ['service', 'package']
  },

  generalServices: {
    contact: ['client', 'customer', 'account'],
    asset: ['location', 'site', 'equipment'],
    task: ['job', 'service call', 'ticket'],
    deal: ['quote', 'estimate', 'proposal']
  }
};
```

### Import Confidence Scoring

Each mapped field gets a confidence score:

```typescript
interface MappingConfidence {
  field: string;
  suggestedMapping: string;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
}

// Examples:
// HIGH: Column "Email" → email field (exact match)
// MEDIUM: Column "Customer Email Address" → email (partial match)
// LOW: Column "E-mail (Primary)" → email (contains keyword)

// UI shows confidence with colors:
// HIGH (green) = auto-mapped, no review needed
// MEDIUM (yellow) = auto-mapped, review recommended
// LOW (orange) = suggested, user must confirm
```

### The "Magic Detection" Summary Display

After file upload, show users what we detected:

```typescript
interface DetectionSummary {
  totalRows: number;
  detectedEntities: {
    contacts: number;
    assets: number;
    tasks: number;
    deals: number;
    invoices: number;
    unknown: number;
  };
  fieldMappings: {
    autoMapped: number;      // High confidence
    suggestedMapped: number; // Medium/Low confidence
    unmapped: number;        // No match found
  };
  issues: {
    duplicates: number;
    missingRequired: number;
    invalidFormat: number;
  };
}
```

This detection summary is what creates the "aha moment" — showing users their business data is understood before they do any manual work.
