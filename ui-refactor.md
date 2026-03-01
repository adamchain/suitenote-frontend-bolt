# Suitenote UI Refactor Plan

## The Problem

You don't have a UI problem. You have a **system design consistency problem**.

Two issues:
1. **Main/List pages** use inconsistent layouts and components
2. **Detail pages** are completely separate implementations per module

---

# Part 1: Main Page Standardization

## Current State Audit

| Page | Wrapper | Header | Content | Issues |
|------|---------|--------|---------|--------|
| **DashboardPage** | ❌ Custom divs | PageHeader | Custom 2-col | Not using PageSectionPage |
| **CRMPage** | ✅ PageSectionPage | PageHeader+tabs | Tabbed content | Good |
| **ContactsListPage** | ✅ PageSectionPage | PageHeader+tabs | DataTable | Good |
| **TasksListPage** | ✅ PageSectionPage | PageHeader+tabs | List/Kanban | Good |
| **CalendarPage** | ✅ PageSectionPage | PageHeader+tabs | Calendar+sidebar | Uses PageSectionSideBar ✅ |
| **MessagesPage** | ✅ PageSectionPage | PageHeader+tabs | 2-col chat | ❌ Custom sidebar divs |
| **FilesListPage** | ✅ PageSectionPage | PageHeader+tabs | Grid/List | Good |
| **InvoicesListPage** | ✅ PageSectionPage | PageHeader+tabs | DataTable | Good |
| **WorkflowsListPage** | ✅ PageSectionPage | PageHeader+tabs | Grid/Table | Good |
| **FormsListPage** | ✅ PageSectionPage | PageHeader+tabs | Card grid | Good |
| **ActivityPage** | ✅ PageSectionPage | PageHeader+tabs | Grouped list | Good |

## Required Fixes

### Critical (breaks consistency)
1. **DashboardPage** → Refactor to use `PageSectionPage` wrapper
2. **MessagesPage** → Use `PageSectionSideBar` instead of custom divs

### Standardization Rules

Every main page MUST follow this structure:

```tsx
<PageSectionPage>
  <PageHeader
    title="Page Name"
    actions={<PageHeaderAction />}
    tabs={<PageHeaderTabs>...</PageHeaderTabs>}
  />
  <div className="flex-1 min-h-0 overflow-y-auto bg-black p-8">
    {/* Optional: Filters */}
    <div className="flex items-center gap-3 mb-4">
      <SearchInput />
      <FilterDropdowns />
    </div>
    {/* Content: DataTable | KanbanBoard | CardGrid | Calendar */}
  </div>
</PageSectionPage>
```

For pages with sidebars:
```tsx
<PageSectionPage>
  <PageHeader />
  <div className="flex flex-1 min-h-0">
    <PageSectionSideBar>...</PageSectionSideBar>
    <div className="flex-1 overflow-y-auto p-8">...</div>
  </div>
</PageSectionPage>
```

## Mandatory Shared Components

| Component | Purpose | Used By |
|-----------|---------|---------|
| `PageSectionPage` | Root wrapper | ALL pages |
| `PageHeader` | Title + actions + tabs | ALL pages |
| `PageHeaderTabs` | Tab navigation | ALL pages with tabs |
| `PageHeaderAction` | Header buttons | ALL pages with actions |
| `PageSectionSideBar` | Sidebar panels | Calendar, Messages, Dashboard |
| `DataTable` | Table lists | Contacts, Invoices, Tasks |
| `KanbanBoard` | Kanban views | CRM, Tasks |
| `EmptyState` | Empty content | ALL pages |

---

## Inner Component Audit

### Current Usage (Shared vs Custom)

| Component | Shared Exists? | Pages Using Shared | Pages Using Custom |
|-----------|---------------|-------------------|-------------------|
| **Cards** | ✅ Card.tsx | 1 (Dashboard) | 7 pages use custom divs |
| **Lists** | ✅ DataTable.tsx | 2 (Contacts, Files) | 6 pages use custom tables |
| **Empty States** | ✅ EmptyState.tsx | 1 (Contacts) | 7 pages use custom |
| **Badges** | ✅ Badge.tsx | 2 (CRM, Contacts) | 4 pages use custom spans |
| **Buttons** | ✅ Button.tsx | 6 pages | 2 pages use custom |
| **Modals** | ✅ Modal.tsx | 6 pages | ✅ Good adoption |
| **Filters** | ❌ None | 0 | 8 pages all custom |

### Worst Offenders

1. **CRMPage** - Almost entirely custom (cards, kanban, tables, filters)
2. **TasksListPage** - Custom TaskItem, BoardCard, sections, filters
3. **FilesListPage** - Custom grid cards, status badges, filters

### Critical Gaps

1. **No shared Filter component** - Every page builds filters from scratch
2. **No shared StatusBadge** - Each module has its own (InvoiceStatusBadge, TaskStatusBadge, etc.)
3. **Card component exists but ignored** - Pages use custom divs instead
4. **DataTable underutilized** - Only 2/8 pages use it
5. **EmptyState rarely used** - 7/8 pages have custom empty states

---

## New Shared Components Needed

### 1. FilterBar Component
```tsx
<FilterBar>
  <FilterBar.Search placeholder="Search..." />
  <FilterBar.Select options={statusOptions} />
  <FilterBar.DateRange />
  <FilterBar.ViewToggle views={['list', 'grid', 'board']} />
</FilterBar>
```

### 2. StatusBadge Component (consolidate all status badges)
```tsx
<StatusBadge
  status="active"
  variant="contact" // or "invoice", "task", "workflow"
/>
```

### 3. RecordCard Component (for grid views)
```tsx
<RecordCard
  title="John Smith"
  subtitle="john@example.com"
  status={<StatusBadge status="active" />}
  actions={<Dropdown>...</Dropdown>}
/>
```

### 4. ActivityItem Component (for timelines)
```tsx
<ActivityItem
  icon={<Email />}
  title="Email sent"
  timestamp={date}
  actor="Jane Doe"
/>
```

---

# Part 2: Detail Page Unification

## The Core Problem

You actually already built 80% of the solution… accidentally.

Look at your folders:

```
components/
  calendar/
  contacts/
  documents/
  files/
  invoices/
  tasks/
  workflows/
  ui/
  layouts/
  page-sections/
pages/
  crm/
  contacts/
  calendar/
  tasks/
  messages/
  invoices/
  forms/
  files/
  workflows/
```

You created **separate UI paradigms per feature**.

Each module currently invents its own page behavior.

Example:

* CRM = Kanban + Detail view
* Contacts = Table + Detail
* Tasks = Panel layout
* Calendar = grid view
* Files = document browser
* Invoices = accounting page
* Messages = chat app

So to the user, Suitenote feels like:

> logging into 11 different apps inside one sidebar

This is the #1 reason enterprise software feels bloated.

---

# The core mistake (this is the big one)

You designed pages around **tools**.

You must design pages around **records**.

This single architectural change will simplify the entire UI.

Right now your mental model:

| Module    | What it is |
| --------- | ---------- |
| CRM       | Deals      |
| Contacts  | People     |
| Tasks     | Tasks      |
| Calendar  | Events     |
| Invoices  | Bills      |
| Files     | Documents  |
| Messages  | Chat       |
| Workflows | Automation |

But a business does NOT think like that.

A business thinks:

> “I have a customer. Everything related to that customer lives together.”

So the real model is:

### Everything is a record relationship graph.

```
Contact
  ↳ deals
  ↳ emails
  ↳ invoices
  ↳ files
  ↳ notes
  ↳ tasks
  ↳ activity
  ↳ messages
  ↳ forms
```

Your backend actually already supports this (your schemas prove it).
Your UI does not.

---

# What the UI should become

Instead of:

```
CRM
Contacts
Invoices
Files
Messages
Forms
Emails
Activity
Calendar
Tasks
```

You should move to a **3-layer interface**:

## Layer 1 — Objects

Primary business entities:

* Contacts
* Companies (you’ll need this)
* Deals
* Projects (later)
* Assets (industry specific)

## Layer 2 — Operations

Actions across objects:

* Calendar
* Tasks
* Messages
* Emails
* Workflows
* Forms

## Layer 3 — Financials

* Invoices
* Payments
* Reports

This is how Salesforce, HubSpot, and ServiceTitan actually think internally.

---

# The biggest simplification you can make

Right now you built 12 pages.

You only need **4 page types**.

---

## 1) List Page (universal)

Used for:

* Contacts
* Deals
* Invoices
* Forms
* Files
* Workflows

Same layout every time.

Structure:

```
PageHeader
Toolbar (filters, search, create)
DataTable OR Kanban
```

You already have `DataTable.tsx`.
You need to enforce: **every module uses it.**

---

## 2) Record Page (MOST IMPORTANT PAGE — your missing piece)

You currently split:

* ContactDetailPage
* LeadDetailPage
* TaskDetailPage
* InvoiceDetailPage

This is your main UI inconsistency.

Instead create ONE:

# `RecordPage.tsx`

Every object opens the SAME layout.

Layout:

```
------------------------------------------------
Record Header
(Name, status, actions)

Left: Activity timeline
Right: Tabs

Tabs:
Overview
Tasks
Files
Invoices
Emails
Messages
Notes
Forms
History
------------------------------------------------
```

Now:
Opening a contact = same UI as opening a deal = same UI as opening an asset.

This is the single biggest improvement you can make.

---

## 3) Workspace Page

Only 3 should exist:

* Calendar
* Messages
* Dashboard

These are “operational dashboards”, not records.

---

## 4) Settings Page

You already do this well.

---

# Shared Components you must enforce

You already have good primitives in `/components/ui`.

But modules bypass them and build custom layouts.

You need to enforce these as mandatory:

### Mandatory system components

Create a **design contract**:

Every page MUST use:

```
MainLayout
PageSectionPage
PageHeader
PageSectionToolbar
PageSectionMain
EmptyState
Modal
DataTable
RecordTabs
ActivityTimeline
```

Right now many pages render custom containers and grids.

That’s why the app feels inconsistent.

---

# Specific improvements by module

## CRM

Keep Kanban — but opening a deal must go to **RecordPage**, not LeadDetailPage.

## Contacts

Merge:

```
ContactDetailPage
ContactTimeline
ContactNotes
```

into RecordPage tabs.

Contacts should become the *center of the entire product.*

---

## Tasks

Tasks should NOT be a primary navigation item.

Tasks are:

> attached work

So:

* Global “My Tasks” page stays
* But clicking a task opens its parent record

---

## Calendar

Calendar becomes a **viewer of records**:
An event is just a record activity.

---

## Messages

Messages should be attached to contacts and deals.

Right now it behaves like Slack.
Businesses don’t want Slack inside CRM.

They want:

> conversation attached to the customer.

---

## Invoices

Invoices should not feel like accounting software.

Opening an invoice should open:
RecordPage (invoice object)

and show:

* linked contact
* payment history
* files
* communications

---

## Forms

Forms are not a page.

Forms are a **record creator**.

So:
Forms → create Contact or Deal → open RecordPage.

---

## Files

Files should not be a separate experience.

They should exist in:
RecordPage → Files tab.

The “Files” page becomes just a library browser.

---

## Workflows

Workflows are not a user workspace.

They are:

> automations that run on records.

So workflow history belongs inside RecordPage → Activity.

---

# Sidebar simplification (very important)

Right now you have too many items.

Target:

```
Dashboard
Contacts
Deals
Calendar
Tasks
Messages
Financials
Automations
Reports
```

Move:
Files, Forms, Emails, Activity
→ inside records

This alone will make Suitenote feel 3× more professional.

---

# The real product identity shift

Right now Suitenote is:

> “many tools in one app”

It needs to become:

> “one system that understands your business relationships”

That is literally the difference between:

* Monday.com
* vs
* Salesforce

You are accidentally 1 architectural decision away from Salesforce-like UX.

---

# The one thing you should build next

Before anything else:

### Build `RecordPage.tsx`

Once you have this:
everything else simplifies automatically.

------
Good — this is the **turning point of your whole platform**.

Once you implement this correctly, Suitenote stops feeling like a bundle of apps and immediately feels like a real business OS (this is literally the architectural idea behind Salesforce, HubSpot, ServiceTitan, etc.).

Right now your pages are:

> page-per-feature

We are switching you to:

> page-per-record

Everything else will plug into that.

---

# The Core Idea (very important)

A business does **NOT** operate in tools.

It operates around **a relationship**.

Example in real life:

You don’t think:

* “open invoices app”
* “open tasks app”
* “open messages app”

You think:

> “Open John Smith. What’s going on with him?”

The Record Page is literally:

## The digital version of a customer file folder on a desk.

Everything related to that person/company/deal lives in one place.

---

# What the Record Page replaces

You currently have separate detail pages:

* ContactDetailPage
* LeadDetailPage
* TaskDetailPage
* InvoiceDetailPage
* ActivityPage
* FileViewer
* EmailThread
* MessageThread

Those should **all die**.

They all become tabs inside one unified component.

---

# What you are going to build

Create:

```
/components/records/RecordPage.tsx
```

This will be the most important component in your entire app.

---

# High level layout

```
MainLayout
  PageHeader
  RecordHeader
  RecordBody
      Left Column: Activity Timeline
      Right Column: Tab Workspace
```

Visual:

```
---------------------------------------------------------
| Contact Name | Status | Owner | Actions (call/email) |
---------------------------------------------------------
| Activity     | Overview / Tasks / Files / Invoices... |
| Timeline     |                                         |
|              |                                         |
|              |                                         |
---------------------------------------------------------
```

This layout **never changes** — only the data does.

---

# Routing (very important)

You should NOT have:

```
/contacts/123
/deals/123
/invoices/123
```

Instead:

```
/record/contact/123
/record/deal/123
/record/invoice/123
```

This is key because now the UI is reusable.

---

# Record Types

Your RecordPage must support multiple object types:

```
contact
company
deal
invoice
project
asset (future industry support)
```

---

# The Component Hierarchy

Create these:

```
components/
  records/
    RecordPage.tsx
    RecordHeader.tsx
    RecordTabs.tsx
    RecordOverview.tsx
    RecordActivityTimeline.tsx
    RecordRightPanel.tsx
    RecordContext.tsx
```

This gives you a **record framework**, not a page.

---

# 1) Record Context (MOST IMPORTANT)

This is the brain.

`RecordContext.tsx`

This loads the record and makes it available to ALL tabs so you never fetch separately again.

Example:

```tsx
const RecordContext = createContext(null);

export const RecordProvider = ({ type, id, children }) => {
  const [record, setRecord] = useState(null);

  useEffect(() => {
    fetch(`/api/records/${type}/${id}`)
      .then(r => r.json())
      .then(setRecord);
  }, [type, id]);

  return (
    <RecordContext.Provider value={record}>
      {children}
    </RecordContext.Provider>
  );
};

export const useRecord = () => useContext(RecordContext);
```

Now every tab can do:

```
const record = useRecord();
```

No prop drilling. No duplicate queries. Huge performance improvement.

---

# 2) RecordPage.tsx

```tsx
export default function RecordPage() {
  const { type, id } = useParams();

  return (
    <RecordProvider type={type} id={id}>
      <MainLayout>
        <RecordHeader />
        <div className="record-body">
          <RecordActivityTimeline />
          <RecordTabs />
        </div>
      </MainLayout>
    </RecordProvider>
  );
}
```

---

# 3) Record Header

This is your “customer card”.

It shows:

* Name
* Status
* Owner
* Tags
* Quick actions

Example actions:

* Call
* Email
* Create task
* Add note
* Upload file
* Create invoice

This becomes the operational hub of your software.

---

# 4) Activity Timeline (the most powerful feature)

Left column.

This replaces:

* activity page
* notes page
* message history
* email history
* audit logs

Everything is a single chronological stream:

```
Jan 5 — Invoice Sent
Jan 4 — Task Completed
Jan 3 — Email Received
Jan 2 — File Uploaded
Jan 2 — Note Added
Jan 1 — Contact Created
```

This alone makes your product feel enterprise.

---

# 5) Tabs (Right side)

These are not separate apps anymore. They are **views of the record**.

## Required Tabs

### Overview

The “summary card”

Shows:

* basic info
* open deals
* upcoming tasks
* unpaid invoices

---

### Tasks

Tasks linked to this record.

No global task confusion anymore.

---

### Files

Uploads tied to the record.

Your standalone Files page becomes optional.

---

### Emails

Email threads connected to this contact/deal.

---

### Messages

SMS/chat history.

Now messaging makes sense.

---

### Invoices

Billing associated with this record.

---

### Forms

Submitted forms associated with this record.

---

### History

System audit trail.

---

# Why this simplifies your entire UI

Because now:

You no longer design:

* CRM UI
* Invoice UI
* Task UI
* Message UI

You design:

> one record UI + different record views

Every new feature you add automatically fits.

You can later add:

* phone calls
* AI summaries
* service tickets
* projects
  without redesigning anything.

---

# Sidebar Changes You Should Make

After RecordPage exists, change navigation to:

```
Dashboard
Contacts
Deals
Calendar
Tasks
Messages
Financials
Automations
Reports
```

Remove:
Files, Forms, Emails, Activity

They now live inside records.

Your app will instantly feel cleaner.

---

# What will happen after you implement this

You’ll notice:

• onboarding becomes obvious
• users understand where things live
• you eliminate 60% of page complexity
• mobile UI becomes possible
• workflows finally make sense

And most importantly:

Suitenote stops feeling like a "Notion clone"
and starts feeling like

> a real operational system for a business.

---

# Implementation Action Plan

## Phase 0: Create Missing Shared Components (Do First)

### Step 0.1: FilterBar Component
```
components/ui/FilterBar.tsx
```
- [ ] FilterBar wrapper with flex layout
- [ ] FilterBar.Search - standardized search input
- [ ] FilterBar.Select - dropdown filter
- [ ] FilterBar.ViewToggle - list/grid/board toggle
- [ ] FilterBar.DateRange - date range picker

### Step 0.2: StatusBadge Component
```
components/ui/StatusBadge.tsx
```
- [ ] Consolidate: InvoiceStatusBadge, TaskStatusBadge, ContactStatusBadge, WorkflowStatusBadge
- [ ] Single component with `variant` prop for different color schemes
- [ ] Delete individual status badge files after migration

### Step 0.3: RecordCard Component
```
components/ui/RecordCard.tsx
```
- [ ] Standard card for grid views (files, forms, workflows, contacts)
- [ ] Props: title, subtitle, status, actions, thumbnail
- [ ] Replace custom card divs in CRM, Files, Forms pages

### Step 0.4: ActivityItem Component
```
components/ui/ActivityItem.tsx
```
- [ ] Standard timeline item for activity feeds
- [ ] Props: icon, title, description, timestamp, actor
- [ ] Use in Dashboard, ActivityPage, RecordPage timeline

---

## Phase 1: Main Page Consistency

### Step 1.1: Fix DashboardPage
- [ ] Wrap with `PageSectionPage`
- [ ] Use `PageHeader` with proper tabs
- [ ] Use `PageSectionSideBar` for the sidebar panel
- [ ] Use `Card` component for stat cards
- [ ] Use `ActivityItem` for activity list

### Step 1.2: Fix MessagesPage
- [ ] Replace custom `<aside>` with `PageSectionSideBar`
- [ ] Standardize padding/spacing to match other pages

### Step 1.3: Migrate Pages to Shared Components
- [ ] CRMPage → use Card, DataTable, FilterBar, StatusBadge
- [ ] TasksListPage → use FilterBar, StatusBadge
- [ ] FilesListPage → use RecordCard, FilterBar, StatusBadge
- [ ] InvoicesListPage → use DataTable, FilterBar, StatusBadge
- [ ] ActivityPage → use ActivityItem, FilterBar
- [ ] FormsListPage → use RecordCard, FilterBar

---

## Phase 2: RecordPage Architecture

### Step 2.1: Create Record Components
```
components/records/
  RecordPage.tsx        # Main wrapper
  RecordContext.tsx     # Shared state provider
  RecordHeader.tsx      # Name, status, actions
  RecordTabs.tsx        # Tab navigation
  RecordOverview.tsx    # Summary tab
  RecordTimeline.tsx    # Activity timeline (left panel)
```

### Step 2.2: Create Record Tabs
- [ ] Overview tab (summary cards)
- [ ] Tasks tab (linked tasks)
- [ ] Files tab (attached documents)
- [ ] Invoices tab (billing history)
- [ ] Emails tab (email threads)
- [ ] Messages tab (SMS/chat)
- [ ] Notes tab (manual notes)
- [ ] History tab (audit log)

### Step 2.3: Migrate Existing Detail Pages
1. [ ] ContactDetailPage → RecordPage
2. [ ] LeadDetailPage → RecordPage
3. [ ] InvoiceDetailPage → RecordPage
4. [ ] TaskDetailPage → RecordPage (or keep as modal?)
5. [ ] WorkflowInstanceDetailPage → RecordPage

---

## Phase 3: Sidebar Simplification

### Current Sidebar (13+ items)
```
General, Activity, CRM, Tasks, Calendar, Messages,
Emails, Files, Forms, Contacts, Workflows, Financials,
Invoices, Assets, [Custom Modules]
```

### Target Sidebar (9 items)
```
Dashboard
Contacts
Deals
Calendar
Tasks
Messages
Financials
Automations
Reports
```

### Items to Remove/Relocate
- **Activity** → Dashboard widget + RecordPage timeline
- **Emails** → RecordPage tab + Messages integration
- **Files** → RecordPage tab + optional standalone
- **Forms** → Settings or RecordPage tab
- **CRM** → Rename to "Deals" or merge with Contacts

---

## Component Hierarchy Summary

```
App
├── MainLayout
│   ├── Sidebar (simplified)
│   └── Content
│       ├── ListPage (standard structure)
│       │   ├── PageSectionPage
│       │   ├── PageHeader + Tabs
│       │   ├── FilterBar
│       │   └── DataTable | KanbanBoard | CardGrid
│       │
│       └── RecordPage (unified detail view)
│           ├── RecordProvider (context)
│           ├── RecordHeader
│           └── RecordBody
│               ├── RecordTimeline (left)
│               └── RecordTabs (right)
│                   ├── Overview
│                   ├── Tasks
│                   ├── Files
│                   ├── Invoices
│                   ├── Emails
│                   ├── Messages
│                   ├── Notes
│                   └── History
```

---

## Priority Order

### Day 1: Foundation
1. **Phase 0.1** - Create FilterBar component (1 hour)
2. **Phase 0.2** - Create StatusBadge component (1 hour)
3. **Phase 0.3** - Create RecordCard component (1 hour)
4. **Phase 0.4** - Create ActivityItem component (30 min)

### Day 2: Page Fixes
5. **Phase 1.1** - Fix DashboardPage with new components (2 hours)
6. **Phase 1.2** - Fix MessagesPage sidebar (1 hour)
7. **Phase 1.3** - Migrate CRMPage to shared components (2 hours)

### Day 3: RecordPage
8. **Phase 2.1** - Create RecordPage skeleton (2 hours)
9. **Phase 2.2** - Build Overview + Timeline tabs (2 hours)
10. **Phase 2.3** - Migrate ContactDetailPage (2 hours)

### Day 4: Cleanup
11. **Phase 1.3 continued** - Migrate remaining pages (3 hours)
12. **Phase 3** - Simplify sidebar (1 hour)
13. Delete old custom components

**Total estimate: 3-4 days of focused work**

### Quick Wins (do anytime)
- Replace custom empty states with `EmptyState` component
- Replace custom badges with `Badge` component
- Replace custom buttons with `Button` component

### The Rule Going Forward
> **Every new page/feature MUST use shared components. No exceptions.**
>
> Before creating any custom div, check if a shared component exists.
