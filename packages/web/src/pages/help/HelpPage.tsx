import { useState, useMemo } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { SearchInput } from '../../components/ui/SearchInput';
import { cn } from '../../lib/utils';
import { ModulePage } from '../../components/modules/_shared';
import { BookOpen, Calendar, CalendarCheck, ChartBar, CheckSquare, CurrencyDollar, Envelope, FileText, Gear, GitBranch, Globe, Lightning, Megaphone, Shield, Stack, Target, Users, VideoCamera, Sun } from '@phosphor-icons/react';

const HELP_SECTIONS = [
  {
    id: 'getting-started',
    label: 'Getting Started',
    icon: BookOpen,
    content: [
      { heading: 'Welcome to Suitenote', body: 'Suitenote is a modular business operating system designed to manage every aspect of your business. Everything you need—contacts, assets, documents, tasks, invoices, workflows, and more—is organized as modules you can enable, customize, and automate to match your unique workflow.' },
      { heading: 'Navigation', body: 'Use the sidebar to navigate between Dashboard, CRM, Tasks, Calendar, Files, E-Signatures, Invoices, Workflows, and more. The sidebar is fully customizable—go to Settings → Features → Your Sidebar to show or hide modules. The top bar contains global search, quick actions, and notifications.' },
      { heading: 'Dashboard', body: 'The Dashboard is your home base. It shows your most active modules with recent items, team activity, and quick links to common actions. Click "Create new" to quickly add tasks, leads, invoices, events, contacts, documents, workflows, or compose emails. The dashboard intelligently displays modules based on your usage patterns.' },
      { heading: 'Global Search (Cmd+K)', body: 'Press Cmd+K (Mac) or Ctrl+K (Windows) to open the command palette. Search for contacts, records, pages, and actions from anywhere in the app. Type to filter results and press Enter to navigate. This is the fastest way to find anything in Suitenote.' },
      { heading: 'Quick Actions', body: 'Create new contacts, tasks, leads, invoices, events, and records from the top bar or Dashboard without leaving your current page. Use the "Create new" button on the Dashboard to access all creation options in one place.' },
      { heading: 'Customizing Your Sidebar', body: 'Go to Settings → Features → Your Sidebar to choose which modules appear in your navigation. Core modules include Contacts, Assets, Tasks, Calendar, Appointments, Documents, Invoices, Workflows, Reports, and Portal. Toggle visibility without losing any data.' },
    ],
  },
  {
    id: 'modules',
    label: 'Modules & Features',
    icon: Stack,
    emphasis: true,
    content: [
      { heading: 'What are Modules?', body: 'Modules are the building blocks of Suitenote. Core modules include Contacts, Assets, Tasks, Calendar, Appointments, Documents, Invoices, Workflows, Reports, and Client Portal. Each module has its own records, fields, views, and behaviors. Admins can also create custom modules for business objects unique to their industry.' },
      { heading: 'Core Modules', body: 'Core modules are pre-built and ready to use: Contacts (people & CRM), Assets (track equipment/property), Tasks (to-dos & work management), Calendar (events & scheduling with Google Calendar sync), Appointments (online booking), Meetings (team meetings with AI summaries), Files (document storage with folders), E-Signatures (DocuSeal-powered signing), Invoices (billing & payments), Workflows (automation with event triggers), Reports (analytics), Forms (intake & surveys with social previews), Messages (team chat), Emails (Gmail integration with email lists), and Portal (client-facing access).' },
      { heading: 'Enabling and Disabling Modules', body: 'Go to Settings → Features. Admins see "Organization" tab to enable/disable modules for everyone. Regular users see "Your Sidebar" to customize which modules appear in their personal navigation. Disabling a module never deletes data—it simply hides it. Records remain intact and can be viewed in the Records section.' },
      { heading: 'Creating Custom Modules', body: 'Admins can create custom modules in Settings → Features → Custom Modules. Click "Create Module" to build modules for horses, properties, vehicles, equipment, leases, subscriptions, or any business object. The module builder has three sections: Basic Info (name, icon, color), Fields (data structure), and Relationships (links to other modules).' },
      { heading: 'Basic Info Tab', body: 'Define your module\'s identity: Singular Label (e.g., "Horse"), Plural Label (e.g., "Horses"), Internal Name (lowercase with underscores, e.g., "horse"). Add a description, choose an icon and color for the sidebar, and set the sidebar position to control where it appears in navigation.' },
      { heading: 'Fields Tab', body: 'Define the fields for each record. Field types include: Text (short and long), Number, Date, Select (dropdown), Multi-select, Checkbox, Email, Phone, URL, Currency, and more. Each field has a name, label, and optional validation (required, min/max values). Reorder fields to control how they appear on forms.' },
      { heading: 'Relationships Tab', body: 'Link your module to other modules. Choose cardinality: One to One (e.g., one lease per property), One to Many (e.g., one contact has many leases), or Many to Many (e.g., properties and amenities). Relationships enable cross-module views and workflow triggers.' },
      { heading: 'Template Library', body: 'The Templates tab in Settings → Features offers pre-built modules for common use cases: Certificates, Policies, Leases, Work Orders, Properties, Vehicles, Equipment, and more. Install a template, customize the fields, and enable when ready.' },
    ],
  },
  {
    id: 'crm',
    label: 'CRM & Sales',
    icon: Target,
    emphasis: true,
    content: [
      { heading: 'CRM Overview', body: 'The CRM module provides a complete sales management system with five tabs: Dashboard (metrics & pipeline overview), Pipeline (leads kanban board), Customers (converted contacts), Contacts (all contacts), and Docs (sales documents & templates).' },
      { heading: 'Dashboard Tab', body: 'See key metrics at a glance: Total Contacts, Active Leads, Conversion Rate, and Open Tasks. The Pipeline Overview shows lead counts by stage, and the Sales Funnel visualizes your conversion process from Total Leads → Active → Converted → Lost.' },
      { heading: 'Pipeline & Leads', body: 'The Pipeline tab shows a drag-and-drop Kanban board of your leads. Switch between Board and List views. Drag leads between stages to update their status. Each lead card shows name, company, email, source, and qualification score. Click the + button on any column to add a lead directly to that stage.' },
      { heading: 'Creating Leads', body: 'Click "Add Lead" to create a new lead. Select a pipeline stage and lead source (Website, Referral, Network, Organic, Cold Call, Social Media, Advertisement, Event, Other). Enter contact details or search existing contacts to import their information. Leads can be converted to customers or marked as lost with a reason.' },
      { heading: 'Converting Leads', body: 'When a lead is ready to become a customer, click the Convert action. Choose the contact type (e.g., Customer) and optionally create a Deal at the same time. Deals can have a name, type (Loan, Lease, Purchase, Service), and requested amount.' },
      { heading: 'Pipeline Stages', body: 'Configure your pipeline stages in Settings → Pipeline. Add, rename, reorder, or delete stages to match your sales process. Each stage can have a color for visual organization. Common stages: New Lead, Contacted, Qualified, Proposal Sent, Negotiation, Won.' },
      { heading: 'Customers Tab', body: 'View all converted customers with stats: Total Customers, Active, Inactive, and Prospects. Filter by status and search by name. Track customer lifecycle and engagement from a dedicated view.' },
      { heading: 'Sales Documents (Docs Tab)', body: 'The Docs tab in CRM is for managing sales-related documents like proposals and contracts. For e-signatures, use the dedicated E-Signatures module in the sidebar, which provides full template creation, sending, and tracking capabilities.' },
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks',
    icon: CheckSquare,
    emphasis: true,
    content: [
      { heading: 'Task Overview', body: 'Tasks track work to be done. They are automatically grouped by due date: Overdue (past due), Today, Upcoming (next 7 days), Later, No Date, and Completed. Expand or collapse each section to focus on what matters.' },
      { heading: 'Creating Tasks', body: 'Click "Create task" to add a new task. Enter a title, description, due date, priority (Urgent, High, Normal, Low), and assign to a team member. Tasks can be linked to contacts, leads, events, documents, invoices, or assets for context.' },
      { heading: 'Task Status', body: 'Tasks have four statuses: Pending (not started), In Progress (actively working), Completed (done), and Blocked (waiting on something). Update status from the task list or detail view. Click the circle next to a task to quickly mark it complete.' },
      { heading: 'Task Priority', body: 'Set priority to organize your workload: Urgent (critical, needs immediate attention), High (important), Normal (standard), Low (can wait). Priority badges are color-coded for quick scanning.' },
      { heading: 'Task Tags', body: 'Add tags to categorize tasks (e.g., "follow-up", "billing", "onboarding"). Tags help you filter and organize tasks across different projects and workflows.' },
      { heading: 'Linked Records', body: 'Tasks can be linked to other records: contacts, leads, events, documents, invoices, or assets. When viewing a task, click the linked record to jump directly to it. Linked records provide context for why a task exists.' },
      { heading: 'Filtering Tasks', body: 'Use the filter bar to narrow tasks by status (Pending, In Progress, Completed, Blocked) or priority (Urgent, High, Normal, Low). Combine filters to find exactly what you need.' },
      { heading: 'Task Actions', body: 'From a task row, you can: Start (move to In Progress), Complete (mark done), Edit (modify details), or View details (full task page). Access these from the dropdown menu or hover actions.' },
      { heading: 'View Modes', body: 'Switch between List view and Cards view using the toggle buttons. List view shows tasks in a compact format grouped by date. Cards view displays tasks as visual cards that are easier to scan quickly.' },
    ],
  },
  {
    id: 'calendar',
    label: 'Calendar',
    icon: Calendar,
    content: [
      { heading: 'Calendar Views', body: 'The calendar supports three views: Day (detailed hourly view), Week (7-day overview), and Month (full month grid). Switch views using the tabs at the top. Each view shows events with color-coded backgrounds and time labels.' },
      { heading: 'Creating Events', body: 'Click any time slot to create an event. Enter a title, start/end time, description, and participants. Events can be linked to contacts for tracking. Use the "Create event" button for a full creation form.' },
      { heading: 'Drag and Drop', body: 'In Day and Week views, drag events to reschedule them. Hover over an event, grab it, and drop it on a new time slot. The event duration is preserved. A confirmation toast appears when the move is successful.' },
      { heading: 'Current Time Indicator', body: 'In Day and Week views, a red line shows the current time. This helps you see what\'s happening now and what\'s coming up. The view automatically scrolls to show the current time on load.' },
      { heading: 'Mini Calendar', body: 'A collapsible mini calendar panel on the left shows the current month and up to 12 months ahead. Click any date to jump to it. Days with events show a small dot indicator. Use the calendar icon to toggle the panel.' },
      { heading: 'Event Colors', body: 'Events are automatically color-coded (blue, green, purple, red, yellow, pink, indigo, teal) based on their ID for visual variety. Cancelled events appear faded with a strikethrough.' },
      { heading: 'Navigation', body: 'Use the Previous/Next arrows to move between days, weeks, or months depending on your view. Click "Today" to jump back to the current date. The title bar shows the current date range.' },
      { heading: 'Event Details', body: 'Click any event to view its details in a modal. See the full title, time, description, participants, and linked contacts. Edit or delete events from this view.' },
      { heading: 'Google Calendar Sync', body: 'Connect your Google Calendar to sync events bidirectionally. Go to Calendar and click the gear icon to access Google Calendar Settings. Once connected, events sync automatically. You can import existing Google Calendar events and export Suitenote events to Google.' },
    ],
  },
  {
    id: 'appointments',
    label: 'Appointments & Booking',
    icon: CalendarCheck,
    emphasis: true,
    content: [
      { heading: 'Appointments Overview', body: 'The Appointments module handles client bookings and scheduling. View appointments in List or Calendar format. Filter by status: Today, Upcoming, Pending Approval, Confirmed, Completed, or Cancelled.' },
      { heading: 'Appointment Status', body: 'Appointments have seven statuses: Requested (awaiting approval), Confirmed (approved), Checked In (client arrived), In Progress (service underway), Completed (finished), Cancelled (called off), No Show (client didn\'t arrive). Each status has a distinct color.' },
      { heading: 'Creating Appointments', body: 'Click "New Appointment" to book a client. Select the contact, service(s), provider, and date/time. Appointments include an auto-generated appointment number and track the booking source.' },
      { heading: 'Managing Appointments', body: 'From any appointment card, access actions: Confirm (approve a request), Check In (mark arrival), Complete (finish the service), Cancel (with reason), or No Show (client didn\'t come). Actions update the status and can trigger notifications.' },
      { heading: 'Services', body: 'Go to Appointments → Services to manage your service catalog. Each service has a name, duration, price, and description. Services appear as options when booking appointments.' },
      { heading: 'Providers', body: 'Go to Appointments → Providers to manage staff who provide services. Providers have availability settings, assigned services, and can be linked to team users. Clients book with specific providers.' },
      { heading: 'Booking Settings', body: 'Configure online booking in Appointments → Settings. Set booking rules, buffer times between appointments, advance booking limits, and cancellation policies. Enable or disable public booking pages.' },
      { heading: 'Calendar Integration', body: 'The Calendar view shows appointments by week. Navigate between weeks with Previous/Next buttons. Click appointments to see details. Days with today\'s date are highlighted in blue.' },
    ],
  },
  {
    id: 'meetings',
    label: 'Meetings',
    icon: VideoCamera,
    emphasis: true,
    content: [
      { heading: 'Meetings Overview', body: 'The Meetings module helps you track and manage team meetings, client calls, and consultations. Access it from "Meetings" in the sidebar. Meetings are grouped by time: Impromptu, Today, Tomorrow, This Week, Later, and Past.' },
      { heading: 'Meeting Types', body: 'Meetings support different types: Video Call (remote meetings), Phone Call (telephone consultations), In Person (face-to-face meetings), and Other (general meetings). Each type has a distinct icon for easy identification.' },
      { heading: 'Creating Meetings', body: 'Click "New Meeting" to schedule a meeting. Enter a title, select the meeting type, set the date and time, add location or meeting link, and invite participants from your contacts. You can also create impromptu meetings without scheduling a specific time.' },
      { heading: 'Meeting Status', body: 'Meetings progress through statuses: Scheduled (planned), In Progress (currently happening), Completed (finished), Cancelled (called off), No Show (participants didn\'t attend). Update status from the meeting actions menu.' },
      { heading: 'AI Meeting Summary', body: 'After completing a meeting, you can generate an AI-powered summary. Click "Generate Summary" on a completed meeting to get an intelligent recap of the meeting discussion, action items, and key points discussed.' },
      { heading: 'View Modes', body: 'Switch between List view (detailed rows) and Cards view (visual cards) using the toggle in the top right. Cards view provides a more visual overview while List view shows more details at once.' },
      { heading: 'Linked Contacts', body: 'Meetings can be linked to contacts for context. When viewing a contact, you\'ll see all related meetings in their timeline. This helps track your relationship history.' },
    ],
  },
  {
    id: 'emails',
    label: 'Emails & Campaigns',
    icon: Envelope,
    content: [
      { heading: 'Email Overview', body: 'The Emails module provides full email management with five tabs: Inbox (threaded conversations), Compose (send emails), Sent (outgoing history), Campaigns (bulk email), and Settings (Gmail connection).' },
      { heading: 'Gmail Integration', body: 'Connect your Gmail account in Settings to send and receive emails. Once connected, emails are synced automatically. Your connected email appears in the header, and you can disconnect anytime.' },
      { heading: 'Inbox', body: 'The Inbox shows threaded conversations from your Gmail. Each thread displays the contact name (or sender), subject, snippet, message count, and timestamp. Click a thread to view the full conversation. Contacts are automatically linked when email addresses match.' },
      { heading: 'Replying to Emails', body: 'When viewing a conversation, type your reply in the text area at the bottom. Press Cmd+Enter (Mac) or Ctrl+Enter (Windows) to send. Replies are automatically threaded with the original conversation.' },
      { heading: 'Composing Emails', body: 'Click "Compose Email" to send a new email. Select a recipient (contact or external email), enter a subject, and write your message. Templates can be used for common emails.' },
      { heading: 'Sent Emails', body: 'The Sent tab shows all emails you\'ve sent via Gmail. Click any email to view the full content. Sent emails are linked to contacts when the recipient matches a contact\'s email address.' },
      { heading: 'Email Campaigns', body: 'Create bulk email campaigns in the Campaigns tab. Give your campaign a name, subject line, and email content. Select recipients from your contacts. Campaigns can be scheduled for later or sent immediately.' },
      { heading: 'Campaign Statistics', body: 'After sending a campaign, track Sent, Opened, and Clicked counts. Campaign status shows: Draft, Scheduled, Sending, Sent, Paused, or Cancelled. View recipient counts and scheduled times at a glance.' },
      { heading: 'Syncing Gmail', body: 'Click "Sync Gmail" to fetch new emails manually. The sync imports recent messages, creates contacts for new senders, and updates existing threads. Emails sync automatically every minute in the background.' },
      { heading: 'Email Lists', body: 'Create email lists to organize recipients for campaigns. Lists can include contacts or external email addresses. You can also create dynamic lists based on contact filters (contact type, status, tags) that automatically update as contacts change.' },
      { heading: 'Email Threads', body: 'Emails are organized as threaded conversations. The inbox shows conversation threads rather than individual messages, making it easy to follow back-and-forth communication. Click any thread to see the full conversation history.' },
    ],
  },
  {
    id: 'invoices',
    label: 'Invoices & Payments',
    icon: CurrencyDollar,
    content: [
      { heading: 'Invoice Overview', body: 'The Invoices module manages billing and payments. View invoices by status: All, Draft (not sent), Pending (sent, awaiting payment), Paid (fully paid), or Overdue (past due date).' },
      { heading: 'Creating Invoices', body: 'Click "Create Invoice" to start a new invoice. Select a contact, add line items with descriptions and amounts, set the due date. The total is calculated automatically. Save as draft or send immediately.' },
      { heading: 'Invoice Status', body: 'Invoices have several statuses: Draft (not sent), Sent (delivered to contact), Viewed (contact opened it), Partial (some payment received), Paid (fully paid), Overdue (past due), Cancelled (voided), Refunded (money returned).' },
      { heading: 'Sending Invoices', body: 'From a draft invoice, click "Send Invoice" to deliver it via email. The contact receives a link to view and pay online. Sent invoices show the delivery status.' },
      { heading: 'Recording Payments', body: 'For pending invoices, click "Record Payment" to log received payments. Enter the amount, date, and payment method. Partial payments are supported—the remaining balance updates automatically.' },
      { heading: 'Online Payments (Stripe)', body: 'Connect Stripe in Settings → Payments to accept credit card payments. Once connected, invoices include a "Pay Now" button that contacts can use to pay online. Payments are recorded automatically.' },
      { heading: 'Summary Cards', body: 'The invoice list shows summary cards with key metrics: Total Outstanding, Paid This Month, Overdue Amount, and Draft Value. These help you understand your billing at a glance.' },
      { heading: 'Voiding Invoices', body: 'To cancel an invoice, click "Void Invoice" from the actions menu. Voided invoices are marked as cancelled and excluded from totals. This cannot be undone—create a new invoice if needed.' },
    ],
  },
  {
    id: 'forms',
    label: 'Forms',
    icon: FileText,
    content: [
      { heading: 'Forms Overview', body: 'Build web forms for lead capture, client intake, surveys, checklists, and consent forms. Forms can be published publicly and embedded on your website. Submissions can trigger workflows.' },
      { heading: 'Form Categories', body: 'Forms are organized by category: Intake (client onboarding), Checklist (item verification), Survey (feedback collection), Consent (agreements), and Custom (anything else). Filter by category to find forms quickly.' },
      { heading: 'Creating Forms', body: 'Click "Create Form" to build a new form. Use the drag-and-drop form builder to add fields: Text, Number, Date, Select, Multi-select, Checkbox, Email, Phone, and more. Arrange fields in any order.' },
      { heading: 'Publishing Forms', body: 'Draft forms are only visible to admins. Click "Publish" to make a form publicly accessible. Published forms get a unique URL you can share or embed. Unpublish anytime to disable public access.' },
      { heading: 'Sharing Forms', body: 'Copy the public URL of a published form to share via email, embed on your website, or post on social media. Anyone with the link can fill out the form without logging in. When shared on social media or SMS, forms display rich preview cards with your organization branding and form title.' },
      { heading: 'Viewing Submissions', body: 'Click "View Submissions" on any form to see all responses. Submissions show the form data, timestamp, and any linked contacts. Export submissions for external analysis.' },
      { heading: 'Form Workflows', body: 'Connect form submissions to workflows. When a form is submitted, automatically create a contact, send a notification, add a task, or trigger any other workflow action.' },
      { heading: 'Form Versioning', body: 'Forms track version numbers. When you update a published form, the version increments. Submissions are linked to the version that was active when they were submitted.' },
    ],
  },
  {
    id: 'workflows',
    label: 'Workflows & Automation',
    icon: GitBranch,
    emphasis: true,
    content: [
      { heading: 'What are Workflows?', body: 'Workflows automate repetitive business processes. When something happens (trigger), the workflow executes a series of actions (steps). For example: when a lead is created, send a welcome email, create a follow-up task, and notify the sales team.' },
      { heading: 'Creating a Workflow', body: 'Go to Workflows → click "Create workflow". Give it a name and description. Select a trigger event, then add steps in sequence. Each step can use data from the trigger or previous steps via variables.' },
      { heading: 'Workflow Triggers', body: 'Triggers start workflows: Manual, Scheduled, Contact Created/Updated, Contact State Change, Deal Stage Change, Deal Won/Lost, Task Created/Completed/Overdue, Lead Created, Meeting Created, Form Submitted, Document Uploaded/Signed, Invoice Created/Paid/Overdue, Event Created/Completed, Custom Field Change, and Webhook. Add conditions to filter when the trigger fires.' },
      { heading: 'Workflow Steps', body: 'Steps are actions that execute in order: Send Email (using templates), Create Task, Update Field, Wait (delay), Notify User, Create Record, Send SMS, Call Webhook, and more. Each step can be conditional.' },
      { heading: 'Variables', body: 'Use variables like {{contact.firstName}}, {{contact.email}}, {{deal.value}}, {{task.title}} in email templates, task descriptions, and field updates. Variables are replaced with actual data when the workflow runs.' },
      { heading: 'Testing Workflows', body: 'Before activating, test workflows on specific records. The workflow instance view shows step-by-step execution, timing, and any errors. Fix issues before going live.' },
      { heading: 'Workflow Status', body: 'Workflows can be: Draft (not running), Active (processing triggers), or Paused (temporarily stopped). View workflow instances to see execution history and troubleshoot failures.' },
      { heading: 'Common Automation Examples', body: 'Welcome email when contact created, task reminder before due date, notify team when lead converts, send invoice reminder when overdue, create follow-up task after appointment, update status when form submitted.' },
    ],
  },
  {
    id: 'contacts',
    label: 'Contacts',
    icon: Users,
    content: [
      { heading: 'Contacts Overview', body: 'Contacts are people and organizations you do business with. Each contact has a type (Client, Vendor, Lead, Partner, etc.), status (lifecycle state), and custom attributes. Contacts link to tasks, invoices, documents, appointments, and workflows.' },
      { heading: 'Contact Types', body: 'Define different contact types in Settings → Contact Types. Each type can have unique fields and lifecycle states. For example, Clients might have "Active/Inactive" states while Leads have "New/Qualified/Lost" states.' },
      { heading: 'Lifecycle States', body: 'Track where contacts are in their journey. Configure states per contact type: Lead → Prospect → Customer → Churned. Workflows can automatically transition states based on actions.' },
      { heading: 'Contact Attributes', body: 'Standard fields: First Name, Last Name, Email, Phone, Company. Add custom fields per contact type for industry-specific data. Attributes are searchable and can be used in filters.' },
      { heading: 'Contact Timeline', body: 'Each contact has a timeline showing activity: emails sent, tasks completed, appointments scheduled, invoices paid, notes added. The timeline provides a complete history of your relationship.' },
      { heading: 'Contact Notes', body: 'Add notes to contacts to track interactions, meeting summaries, and important information. Notes are timestamped and attributed to the user who created them. Search notes from the contact detail page.' },
      { heading: 'Related Records', body: 'From a contact\'s detail page, see all linked records: tasks, invoices, documents, appointments, and custom module records. Click any record to view details.' },
      { heading: 'Importing Contacts', body: 'Import contacts from a CSV file. Map columns to fields, preview the import, then confirm. Duplicates are detected based on email address. Import large batches efficiently.' },
    ],
  },
  {
    id: 'files',
    label: 'Files & Documents',
    icon: FileText,
    content: [
      { heading: 'Files Overview', body: 'Store, organize, and share files. Access Files from the sidebar. Documents are always linked to a record (Contact, Deal, Asset, etc.). Upload PDFs, images, spreadsheets, and any file type your business needs.' },
      { heading: 'Uploading Files', body: 'Click Upload on the Files page or from any record detail view. Select files, assign a document type, and link to a record. Multiple files can be uploaded at once.' },
      { heading: 'Document Types', body: 'Create document types to categorize files: Contract, Invoice, ID, Photo, Report, Certificate, etc. Document types help organize files and can be required in workflows.' },
      { heading: 'File Visibility', body: 'Set files as Internal (staff only) or Portal Visible (shared with the linked contact via their portal). Control what clients can see and download.' },
      { heading: 'Version History', body: 'Upload new versions of documents while keeping the history. Access previous versions from the document detail view. Each version is timestamped with the upload date.' },
      { heading: 'File Folders', body: 'Organize files into folders for better organization. Create folders from the Files page, then drag files into folders or use the "Move to folder" action. Folders can be nested for hierarchical organization.' },
      { heading: 'File Previews', body: 'Preview files directly in Suitenote without downloading. Supported previews include PDFs, images (JPG, PNG, GIF), videos, and audio files. Click any file to open the preview modal.' },
    ],
  },
  {
    id: 'esignatures',
    label: 'E-Signatures',
    icon: FileText,
    emphasis: true,
    content: [
      { heading: 'E-Signatures Overview', body: 'E-Signatures is a separate module from Files—access it directly from "E-Signatures" in the sidebar. Powered by DocuSeal, it provides legally binding electronic signatures with GDPR compliance and complete audit trails.' },
      { heading: 'Two Main Sections', body: 'The E-Signatures module has two tabs: Submissions (track documents you\'ve sent for signature) and Templates (create and manage reusable signature templates).' },
      { heading: 'Creating Templates', body: 'Go to E-Signatures → Templates tab → click "New Template". Upload a PDF file, name your template, then click "Create Template". The visual editor lets you add signature fields, date fields, initials, text inputs, and checkboxes. Position fields where signers need to fill in.' },
      { heading: 'Sending for Signature', body: 'From the Templates tab, find your template and click "Send". Select recipient(s) from your contacts, customize the email subject and message, set an optional expiration date, then click "Send for Signature". Recipients receive an email with a link to sign.' },
      { heading: 'Tracking Submissions', body: 'Go to E-Signatures → Submissions tab to see all sent documents. Filter by status: All, Awaiting (sent but not signed), Completed (fully signed), or Expired. Click "View Documents" on completed submissions to download signed PDFs.' },
      { heading: 'Submission Status', body: 'Submissions have four statuses: Pending (being prepared), Awaiting (sent, waiting for signatures), Completed (all parties have signed), Expired (signing window passed). Sync status anytime with the refresh button.' },
      { heading: 'Multi-Signer Support', body: 'Templates can have multiple signing roles. When sending, assign each role to a different contact. Track each signer\'s status individually. Documents are complete when all parties have signed.' },
      { heading: 'Audit Trail', body: 'Every signature includes a complete audit log showing when the document was sent, opened, and signed. Access the audit log from the completed submission view for legal verification.' },
      { heading: 'No Setup Required', body: 'E-Signatures works out of the box—no integration setup or external account needed. DocuSeal is built in and ready to use immediately.' },
    ],
  },
  {
    id: 'portal',
    label: 'Client Portal',
    icon: Globe,
    content: [
      { heading: 'What is the Portal?', body: 'The client portal gives your contacts a secure, branded space to view documents, pay invoices, schedule appointments, send messages, and update their profile—all without logging into the main app.' },
      { heading: 'Enabling Portal Access', body: 'Enable portal access for a contact from their detail page. They receive login credentials or an access code. Each contact gets their own portal view showing only their records.' },
      { heading: 'Portal Dashboard', body: 'The portal dashboard shows the client\'s upcoming appointments, recent documents, pending invoices, and messages. Quick links help clients navigate to what they need.' },
      { heading: 'Portal Documents', body: 'Clients see documents marked as "Portal Visible" that are linked to their contact record. They can view and download files but cannot upload. Control visibility per document.' },
      { heading: 'Portal Invoices', body: 'Clients view and pay their invoices directly through the portal. If Stripe is connected, they can pay with credit card. Payment history and receipts are available.' },
      { heading: 'Portal Scheduling', body: 'If appointments are enabled, clients can view their appointments and request new bookings through the portal. Booking rules from Appointments settings apply.' },
      { heading: 'Portal Messages', body: 'Two-way messaging between you and the client. Messages appear in the client\'s portal and in your Messages module. Use for updates, questions, and communication.' },
      { heading: 'Portal Branding', body: 'Customize the portal in Settings → Portal. Add your logo, set primary colors, and configure the welcome message. The portal should feel like an extension of your brand.' },
    ],
  },
  {
    id: 'teams',
    label: 'Teams & Users',
    icon: Users,
    emphasis: true,
    content: [
      { heading: 'Managing Users', body: 'Add team members in Settings → Users. Each user has a role that determines permissions. Users can be assigned to teams, given specific capabilities, and configured with notification preferences.' },
      { heading: 'Creating Teams', body: 'Go to Settings → Teams to create teams. Teams group users for collaboration, task assignment, and shared access. Each team has a name, description, color, and optional team leader.' },
      { heading: 'Adding Team Members', body: 'Open a team and click "Add Member" to add existing users. Users can belong to multiple teams. Remove members by clicking the remove icon. Transfer team leadership as needed.' },
      { heading: 'Team Leaders', body: 'Designate a team leader by clicking the crown icon next to a member. Team leaders can manage the team, assign tasks, and are shown prominently in team views.' },
      { heading: 'Inviting New Users', body: 'Send email invitations from Settings → Teams → Invitations. Choose their role and optionally assign to a team. Invitees receive a link to create their account and join your organization.' },
      { heading: 'Invitation Status', body: 'Track invitations: Pending (not yet accepted), Accepted (user joined), Expired (link expired), Revoked (cancelled). Resend expired invitations or revoke pending ones as needed.' },
      { heading: 'Team Calendar', body: 'Enable shared calendars for teams. Set an admin calendar user whose schedule serves as the team calendar. Useful for staff scheduling and availability coordination.' },
      { heading: 'Portal Sharing', body: 'Allow teams to share client portal access. Configure which contacts each team can access. Useful for support teams or account managers who work with specific client segments.' },
    ],
  },
  {
    id: 'roles',
    label: 'Roles & Permissions',
    icon: Shield,
    content: [
      { heading: 'What are Roles?', body: 'Roles define what users can see and do. Each role has a set of capabilities (permissions) that grant access to features, modules, and actions. Assign one role per user.' },
      { heading: 'Built-in Roles', body: 'Suitenote includes built-in roles: Admin (full access to everything), Manager (most features, limited settings), and Member (basic access, cannot manage users). Built-in roles cannot be deleted.' },
      { heading: 'Custom Roles', body: 'Create custom roles in Settings → Roles. Name the role, add a description, and select capabilities. Custom roles let you match your team structure: Sales Rep, Support Agent, Accountant, etc.' },
      { heading: 'Capabilities', body: 'Capabilities are individual permissions: view_contacts, edit_contacts, delete_contacts, manage_users, view_reports, etc. Combine capabilities to create precise access levels.' },
      { heading: 'Module Access', body: 'Capabilities control module access: view_contacts, view_tasks, view_invoices, etc. If a user lacks a capability, the module may be hidden or read-only depending on the permission.' },
      { heading: 'Admin Capabilities', body: 'manage_organization grants full admin access: user management, billing, integrations, and all settings. Only assign to trusted users who need full control.' },
      { heading: 'Team-Based Access', body: 'Combine roles with teams for granular control. A user might be a Member on one team (limited access) but a Manager on another (full team access).' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Gear,
    content: [
      { heading: 'Organization Settings', body: 'Configure your organization in Settings → Organization: name, timezone, currency, date format, fiscal year start, and business hours. These settings affect all users.' },
      { heading: 'Features / Modules', body: 'Manage modules in Settings → Features. Admins enable/disable modules for the organization. All users customize their sidebar visibility. Create and manage custom modules here.' },
      { heading: 'Users & Roles', body: 'Manage users in Settings → Users: view active users, edit details, change roles, and deactivate accounts. Manage roles in Settings → Roles: create custom roles and assign capabilities.' },
      { heading: 'Teams', body: 'Settings → Teams: create teams, add members, set leaders, send invitations. Configure team calendars and portal sharing permissions.' },
      { heading: 'Contact Types', body: 'Settings → Contact Types: define contact types (Client, Vendor, Lead, etc.) with their own lifecycle states and fields. Each type can have unique workflows.' },
      { heading: 'Pipeline Stages', body: 'Settings → Pipeline: configure your sales pipeline stages. Add, reorder, rename, or delete stages. Each stage can have a color and trigger specific workflows.' },
      { heading: 'Integrations', body: 'Settings → Integrations: view available integrations. Gmail integration is configured in the Emails module (Emails → Settings tab). Stripe is configured in Settings → Payments. E-Signatures (DocuSeal) requires no setup—it works out of the box.' },
      { heading: 'Payments (Stripe)', body: 'Settings → Payments: connect your Stripe account for online invoice payments. Once connected, invoices include a "Pay Now" button for credit card payments.' },
      { heading: 'Notifications', body: 'Settings → Notifications: configure which events trigger email, SMS, or in-app notifications. Set preferences per event type.' },
      { heading: 'Branding', body: 'Settings → Branding: upload your logo, set brand colors, and configure the client portal appearance. Branding applies to emails, invoices, and the portal.' },
      { heading: 'AI Assistant', body: 'Settings → AI Assistant: enable AI features for smart suggestions, auto-categorization, and AI-powered search. Configure AI behavior and permissions.' },
      { heading: 'Appearance (Theme)', body: 'Click the theme toggle in the top bar or go to your user menu to switch between Light mode, Dark mode, or System (automatic). System mode automatically switches based on your device\'s light/dark preference.' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    icon: ChartBar,
    content: [
      { heading: 'Reports Overview', body: 'The Reports module provides analytics and dashboards for your business data. Track revenue, pipeline health, contact growth, task completion, and more.' },
      { heading: 'Built-in Reports', body: 'Standard reports include: Revenue Summary, Pipeline Report, Contact Growth, Task Completion Rate, Invoice Aging, Appointment Volume. Each report can be filtered by date range.' },
      { heading: 'Custom Reports', body: 'Build custom reports by selecting a module, fields to display, filters, and groupings. Save reports for quick access later.' },
      { heading: 'Date Range Filters', body: 'All reports support date filtering: Today, Yesterday, Last 7 Days, Last 30 Days, This Month, Last Month, Custom Range. Compare periods to spot trends.' },
      { heading: 'Export Data', body: 'Export report data to CSV for external analysis in Excel, Google Sheets, or other tools. Exports include all filtered data and selected fields.' },
      { heading: 'Dashboard Widgets', body: 'Key metrics appear on your Dashboard: Total Contacts, Active Leads, Conversion Rate, Open Tasks. These update in real-time as data changes.' },
    ],
  },
  {
    id: 'appearance',
    label: 'Appearance',
    icon: Sun,
    content: [
      { heading: 'Theme Modes', body: 'Suitenote supports three appearance modes: Light (bright background, dark text), Dark (dark background, light text), and System (automatically matches your device\'s theme setting). Switch modes from the theme toggle in the navigation bar.' },
      { heading: 'Switching Themes', body: 'Click the sun/moon icon in the top navigation bar to cycle through themes. Alternatively, click the icon to access the full theme selector showing all three options with visual previews.' },
      { heading: 'System Theme', body: 'When set to System, Suitenote automatically switches between light and dark mode based on your device\'s preferences. This means the app will match your operating system\'s appearance setting and change automatically at sunset/sunrise if your device supports it.' },
      { heading: 'Theme Persistence', body: 'Your theme preference is saved and persists across sessions. When you return to Suitenote, it remembers your last selected theme mode.' },
    ],
  },
  {
    id: 'shortcuts',
    label: 'Keyboard Shortcuts',
    icon: Lightning,
    content: [
      { heading: 'Global Shortcuts', body: 'Cmd+K / Ctrl+K: Open command palette (search). Esc: Close modals and panels. These work from anywhere in the app.' },
      { heading: 'Navigation', body: 'Use the command palette (Cmd+K) to quickly navigate to any page, contact, task, or record. Type to filter and press Enter to go.' },
      { heading: 'Email Shortcuts', body: 'Cmd+Enter / Ctrl+Enter: Send email or reply. Works in the compose form and reply textarea.' },
      { heading: 'Task Shortcuts', body: 'Click the circle next to any task to quickly mark it complete. No need to open the task details.' },
      { heading: 'Calendar Shortcuts', body: 'Click any empty slot to create an event at that time. Drag events to reschedule them.' },
      { heading: 'Tooltips', body: 'Hover over buttons and actions to see tooltips with additional shortcuts and information.' },
    ],
  },
];

function HelpSection({ section, searchTerm }: { section: typeof HELP_SECTIONS[0]; searchTerm: string }) {
  const Icon = section.icon;
  const filteredContent = useMemo(() => {
    if (!searchTerm.trim()) return section.content;
    const term = searchTerm.toLowerCase();
    return section.content.filter(
      (c) =>
        c.heading.toLowerCase().includes(term) ||
        c.body.toLowerCase().includes(term) ||
        section.label.toLowerCase().includes(term)
    );
  }, [section, searchTerm]);

  if (filteredContent.length === 0) return null;

  return (
    <div
      className={cn(
        'rounded-xl border border-border p-5 mb-4',
        section.emphasis ? 'bg-muted/50' : 'bg-card'
      )}
    >
      <div className="flex items-center gap-2 mb-4">
        <Icon className={cn('h-5 w-5', section.emphasis ? 'text-primary' : 'text-muted-foreground')} />
        <h3 className={cn('text-base font-semibold text-foreground')}>
          {section.label}
          {section.emphasis && (
            <span className="ml-2 text-xs font-normal text-primary bg-primary/20 px-2 py-0.5 rounded-full">
              Important
            </span>
          )}
        </h3>
      </div>
      <div className="space-y-4">
        {filteredContent.map((item, i) => (
          <div key={i}>
            <h4 className="text-sm font-semibold text-foreground mb-1">{item.heading}</h4>
            <p className="text-sm text-muted-foreground leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HelpPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const visibleSections = useMemo(() => {
    if (activeTab === 'all') return HELP_SECTIONS;
    return HELP_SECTIONS.filter((s) => s.id === activeTab);
  }, [activeTab]);

  return (
    <ModulePage title="Help & Documentation">
        <p className="text-muted-foreground mt-1 mb-6">
          Learn how to use Suitenote. Focus on <strong>Modules</strong> and <strong>Workflows</strong> to get the most out of the platform.
        </p>

        <div className="mb-6">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search help articles..."
            className="max-w-md"
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex-wrap gap-1 mb-6">
            <TabsTrigger value="all">All Topics</TabsTrigger>
            <TabsTrigger value="modules">
              Modules
              <span className="ml-1.5 text-primary">★</span>
            </TabsTrigger>
            <TabsTrigger value="workflows">
              Workflows
              <span className="ml-1.5 text-primary">★</span>
            </TabsTrigger>
            <TabsTrigger value="teams">
              Teams
              <span className="ml-1.5 text-primary">★</span>
            </TabsTrigger>
            <TabsTrigger value="getting-started">Getting Started</TabsTrigger>
            <TabsTrigger value="contacts">Contacts</TabsTrigger>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="meetings">
              Meetings
              <span className="ml-1.5 text-primary">★</span>
            </TabsTrigger>
            <TabsTrigger value="files">Files</TabsTrigger>
            <TabsTrigger value="esignatures">
              E-Signatures
              <span className="ml-1.5 text-primary">★</span>
            </TabsTrigger>
            <TabsTrigger value="portal">Portal</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="roles">Roles</TabsTrigger>
            <TabsTrigger value="other">Other</TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="mt-0 max-w-4xl">
            {visibleSections.map((section) => (
              <HelpSection key={section.id} section={section} searchTerm={searchTerm} />
            ))}
            {searchTerm.trim() &&
              visibleSections.every((s) => {
                const term = searchTerm.toLowerCase();
                return !s.content.some(
                  (c) =>
                    c.heading.toLowerCase().includes(term) ||
                    c.body.toLowerCase().includes(term) ||
                    s.label.toLowerCase().includes(term)
                );
              }) && (
                <p className="text-muted-foreground text-sm py-8">No results match your search. Try different keywords.</p>
              )}
          </TabsContent>
        </Tabs>
    </ModulePage>
  );
}
