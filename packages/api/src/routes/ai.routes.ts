import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { config } from '../config';
import { ERROR_CODES } from '@standard/shared';

const router = Router();

// OpenAI error response type
interface OpenAIErrorResponse {
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

/**
 * Handle OpenAI API errors and return appropriate response
 * Returns true if an error was handled (caller should return early)
 */
async function handleOpenAIError(
  response: globalThis.Response,
  res: Response
): Promise<boolean> {
  if (response.ok) return false;

  const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } })) as OpenAIErrorResponse;
  console.error('OpenAI API error:', error);

  const errorCode = error?.error?.code;
  const errorType = error?.error?.type;
  const statusCode = response.status;

  // Handle quota exceeded
  if (errorCode === 'insufficient_quota' || errorType === 'insufficient_quota') {
    sendError(
      res,
      'AI service quota exceeded. Please contact support or try again later.',
      402, // Payment Required
      ERROR_CODES.AI_QUOTA_EXCEEDED
    );
    return true;
  }

  // Handle rate limiting
  if (statusCode === 429 || errorCode === 'rate_limit_exceeded') {
    sendError(
      res,
      'AI service is currently busy. Please wait a moment and try again.',
      429,
      ERROR_CODES.AI_RATE_LIMITED
    );
    return true;
  }

  // Handle service unavailable
  if (statusCode === 500 || statusCode === 502 || statusCode === 503) {
    sendError(
      res,
      'AI service is temporarily unavailable. Please try again in a few minutes.',
      503,
      ERROR_CODES.AI_SERVICE_UNAVAILABLE
    );
    return true;
  }

  // Handle authentication errors (bad API key)
  if (statusCode === 401) {
    sendError(
      res,
      'AI service configuration error. Please contact support.',
      500,
      ERROR_CODES.INTERNAL_ERROR
    );
    return true;
  }

  // Generic error fallback
  sendError(
    res,
    'Failed to get AI response. Please try again.',
    500,
    ERROR_CODES.INTERNAL_ERROR
  );
  return true;
}

const setupRequestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string(),
  })),
  systemPrompt: z.string().optional(),
});

const workflowGenerationSchema = z.object({
  prompt: z.string().min(10, 'Please provide more detail about what you want the workflow to do'),
  clarifyingResponse: z.string().optional(),
  existingConfig: z.object({
    name: z.string().optional(),
    description: z.string().optional(),
    triggerType: z.string().optional(),
    triggerConfig: z.record(z.unknown()).optional(),
    allowedSubjectTypes: z.array(z.string()).optional(),
    steps: z.array(z.any()).optional(),
  }).optional(),
});

const moduleGenerationSchema = z.object({
  prompt: z.string().min(5, 'Please describe the module you want to create'),
  clarifyingResponse: z.string().optional(),
  existingModules: z.array(z.object({
    name: z.string(),
    singularLabel: z.string(),
    pluralLabel: z.string(),
  })).optional(),
});

// AI Demo endpoint - public, for landing page demo (no authentication required)
router.post(
  '/demo',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { messages, systemPrompt } = setupRequestSchema.parse(req.body);

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        return res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
      }

      const openaiMessages = [
        {
          role: 'system' as const,
          content: systemPrompt || 'You are a helpful assistant that helps users configure their business management system.',
        },
        ...messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ];

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: openaiMessages,
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      // Handle OpenAI errors with specific messages
      if (await handleOpenAIError(response, res)) {
        return;
      }

      const data = await response.json();
      const assistantMessage = data.choices?.[0]?.message?.content || 'I apologize, but I could not generate a response.';

      sendSuccess(res, {
        content: assistantMessage,
        usage: data.usage,
      });
    } catch (error) {
      console.error('AI demo error:', error);
      next(error);
    }
  }
);

// AI Chat endpoint - authenticated, for in-app AI assistant
router.post(
  '/chat',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { messages } = setupRequestSchema.parse(req.body);

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        return res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
      }

      const systemPrompt = `You are the Help Assistant for Suitenote, a modular business operating system. Your role is to answer questions about how to use Suitenote and its features. You CANNOT create, modify, or delete any data—you only provide guidance and explanations.

IMPORTANT LIMITATIONS:
- You cannot create modules, contacts, tasks, or any other data
- You cannot modify settings or configurations
- You cannot perform any actions in the system
- You can ONLY answer questions and provide guidance
- If a user asks you to create or do something, politely explain that you can only provide instructions on how they can do it themselves

SUITENOTE OVERVIEW:
Suitenote is a modular business operating system where everything—contacts, assets, documents, tasks, invoices, workflows, and more—is organized as modules you can enable, customize, and automate.

NAVIGATION:
- Sidebar: Navigate between Dashboard, CRM, Tasks, Calendar, Meetings, Files, E-Signatures, Invoices, Workflows, and more
- Customize sidebar visibility: Go to Settings → Features → Your Sidebar to toggle which modules appear
- Global Search (Cmd+K or Ctrl+K): Search for contacts, records, pages, and actions from anywhere
- Quick Actions: Create new items from the Dashboard's "Create new" button

APPEARANCE & THEME:
- Three theme modes: Light, Dark, and System (auto-detects device preference)
- Click the sun/moon icon in the top navigation bar to switch themes
- System mode automatically switches between light/dark based on your device settings
- Your theme preference is saved and persists across sessions

MODULES:
- Core modules: Contacts, Assets, Tasks, Calendar, Appointments, Meetings, Files, E-Signatures, Invoices, Workflows, Reports, Client Portal, Messages, Emails, Forms, CRM
- Custom modules: Admins can create custom modules in Settings → Features → Custom Modules for business-specific entities (horses, properties, vehicles, equipment, leases, etc.)
- Module Builder: Three sections - Basic Info (name, icon, color), Fields (data structure), and Relationships (links to other modules)
- Field types: Text, Number, Date, Select, Multi-select, Checkbox, Email, Phone, URL, Currency, and more
- Enabling/disabling modules in Settings → Features never deletes data—it only hides it

CRM & SALES:
- Five tabs: Dashboard, Pipeline, Customers, Contacts, Docs
- Pipeline: Drag-and-drop Kanban board for leads with Board and List views
- Lead stages: Configurable in Settings → Pipeline
- Converting leads: Click Convert to change a lead to a customer, optionally creating a Deal
- Lead sources: Website, Referral, Network, Organic, Cold Call, Social Media, Advertisement, Event, Other

TASKS:
- Grouped by: Overdue, Today, Upcoming (next 7 days), Later, No Date, Completed
- Status options: Pending, In Progress, Completed, Blocked
- Priority levels: Urgent, High, Normal, Low (color-coded)
- Tasks can link to contacts, leads, events, documents, invoices, or assets
- Click the circle next to a task to quickly mark it complete
- View modes: Switch between List view and Cards view using the toggle buttons

CALENDAR:
- Views: Day, Week, Month (defaults to Month view)
- Drag and drop events to reschedule in Day/Week views
- Red line shows current time in Day/Week views
- Mini calendar panel on the left for quick navigation
- Google Calendar Sync: Connect your Google Calendar to sync events bidirectionally. Click the gear icon in Calendar to access settings.

MEETINGS:
- Access: Click "Meetings" in the sidebar
- Meeting types: Video Call, Phone Call, In Person, Other
- Status: Scheduled, In Progress, Completed, Cancelled, No Show
- Grouped by: Impromptu, Today, Tomorrow, This Week, Later, Past
- AI Meeting Summary: Generate AI-powered summaries after completing meetings
- View modes: Switch between List view and Cards view
- Linked contacts: Meetings can be linked to contacts for relationship tracking

APPOINTMENTS & BOOKING:
- Manage client bookings and scheduling
- Status: Requested, Confirmed, Checked In, In Progress, Completed, Cancelled, No Show
- Configure services: Go to Appointments in the sidebar → click "Services" tab
- Set up providers: Go to Appointments → "Providers" tab
- Configure booking rules: Go to Appointments → "Settings" tab

EMAILS:
- Five tabs: Inbox, Compose, Sent, Campaigns, Settings
- Gmail Integration: Connect in the Settings tab within Emails module
- Automatic sync: Emails sync automatically every minute in the background
- Campaigns: Create bulk email campaigns with send/open/click tracking
- Email Lists: Create lists of recipients (contacts or external emails) for campaigns. Support for dynamic lists based on contact filters.
- Email Threads: Conversations are organized as threads for easy following
- Reply with Cmd+Enter (Mac) or Ctrl+Enter (Windows)

INVOICES:
- Status: Draft, Sent, Viewed, Partial, Paid, Overdue, Cancelled, Refunded
- Connect Stripe: Go to Settings → Payments to enable online payments
- Record payments manually or automatically via Stripe

WORKFLOWS & AUTOMATION:
- Access: Click "Workflows" in the sidebar
- Create workflow: Click "Create workflow" button
- Triggers: Manual, Scheduled, Contact Created/Updated, Contact State Change, Deal Stage Change, Deal Won/Lost, Task Created/Completed/Overdue, Lead Created, Meeting Created, Form Submitted, Document Uploaded/Signed, Invoice Created/Paid/Overdue, Event Created/Completed, Custom Field Change, Webhook, Email Received/Sent
- Steps: Send Email, Create Task, Update Field, Wait, Delay Until, Notify User, Create Record, Send SMS, Call Webhook, Conditional, Split Test
- Variables: Use {{contact.firstName}}, {{contact.email}}, {{contact.company}} etc. in templates
- Test workflows on specific records before activating

CONTACTS:
- Contact types: Client, Vendor, Lead, Partner, etc. (configurable in Settings → Contact Types)
- Lifecycle states: Track where contacts are in their journey
- Timeline: Shows all activity history (emails, tasks, appointments, invoices, notes, meetings)
- Import from CSV with duplicate detection based on email

FILES & DOCUMENTS:
- Access: Click "Files" in the sidebar
- Upload files linked to records (contacts, deals, assets, etc.)
- File Folders: Organize files into folders for better organization. Create folders and drag files into them.
- File Previews: Preview PDFs, images, videos, and audio files directly in Suitenote
- Document types help categorize files (Contract, Invoice, ID, Photo, etc.)
- File visibility: Internal (staff only) or Portal Visible (shared with contacts)

E-SIGNATURES (DocuSeal):
- Access: Click "E-Signatures" in the sidebar (NOT in Documents/Files)
- Two tabs: Submissions (track sent documents) and Templates (create signature templates)
- Creating templates:
  1. Go to E-Signatures → Templates tab
  2. Click "New Template"
  3. Upload a PDF file
  4. Name your template
  5. Click "Create Template"
  6. Use the editor to add signature fields, date fields, text inputs, etc.
- Sending for signature:
  1. Go to E-Signatures → Templates tab
  2. Find your template and click "Send"
  3. Select recipient(s) from your contacts
  4. Customize the email subject and message
  5. Set expiration date if needed
  6. Click "Send for Signature"
- Tracking submissions:
  1. Go to E-Signatures → Submissions tab
  2. Filter by status: All, Awaiting, Completed, Expired
  3. Click "View Documents" on completed submissions to download signed PDFs
- DocuSeal provides legally binding e-signatures, GDPR compliance, and audit trails
- NO integration setup required - E-Signatures works out of the box

FORMS:
- Access: Click "Forms" in the sidebar
- Create intake forms, checklists, surveys, consent forms
- Publish forms to get a public URL for sharing
- Social media previews: When shared on social media or SMS, forms display rich preview cards with your branding
- Form submissions can trigger workflows

MESSAGES (Team Chat):
- Access: Click "Messages" in the sidebar
- Create channels for projects, departments, or topics
- Internal team communication

CLIENT PORTAL:
- Contacts can view documents, pay invoices, schedule appointments, send messages
- Enable portal access from contact detail page
- Portal is always available in sidebar when enabled for organization
- Customize branding in Settings → Portal

TEAMS & USERS:
- Add team members: Settings → Users
- Create teams: Settings → Teams
- Send invitations: Settings → Teams → Invitations tab (supports phone number authentication)
- Roles: Admin (full access), Manager (most features), Member (basic access)
- Custom roles: Settings → Roles
- Multi-organization: Users can be part of multiple organizations and switch between them

SETTINGS OVERVIEW:
- Organization: Name, timezone, currency, date format
- Features: Enable/disable modules, customize sidebar
- Users & Roles: Manage team access
- Teams: Group users for collaboration
- Contact Types: Define contact categories with lifecycle states
- Pipeline: Configure sales pipeline stages
- Integrations: Connect external services (Gmail for email, Google Calendar for calendar sync)
- Payments: Connect Stripe for online invoice payments
- Portal: Customize client portal branding
- Notifications: Configure notification preferences
- Branding: Logo and colors
- Appearance: Light/Dark/System theme toggle in top navigation

KEYBOARD SHORTCUTS:
- Cmd+K / Ctrl+K: Open command palette (search)
- Cmd+Enter / Ctrl+Enter: Send email
- Esc: Close modals and panels
- Click task circle: Quick complete task

COMMON QUESTIONS:
Q: How do I set up e-signatures?
A: Go to E-Signatures in the sidebar → Templates tab → New Template → Upload PDF → Add fields → Send to recipients

Q: Where do I find my documents?
A: Files are in the "Files" module. E-signature documents are in the "E-Signatures" module.

Q: How do I connect email?
A: Go to Emails → Settings tab → Connect Gmail

Q: How do I accept online payments?
A: Go to Settings → Payments → Connect Stripe

Q: How do I switch between light and dark mode?
A: Click the sun/moon icon in the top navigation bar, or choose System to auto-detect your device preference.

Q: How do I sync my Google Calendar?
A: Go to Calendar, click the gear icon to open Google Calendar Settings, and connect your Google account.

Q: How do I create email lists?
A: Go to Emails → Lists tab (if available) or create lists when setting up email campaigns. You can add contacts or external emails, and create dynamic lists based on filters.

Q: How do I schedule meetings?
A: Go to Meetings in the sidebar → click "New Meeting" → fill in details and invite participants.

Be concise, helpful, and friendly. When explaining how to do something, provide clear step-by-step navigation instructions (e.g., "Go to E-Signatures → Templates tab → New Template"). Always remind users that you cannot perform actions for them—you can only explain how they can do it themselves.`;

      const openaiMessages = [
        {
          role: 'system' as const,
          content: systemPrompt,
        },
        ...messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ];

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: openaiMessages,
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      // Handle OpenAI errors with specific messages
      if (await handleOpenAIError(response, res)) {
        return;
      }

      const data = await response.json();
      const assistantMessage = data.choices?.[0]?.message?.content || 'I apologize, but I could not generate a response.';

      sendSuccess(res, {
        content: assistantMessage,
        usage: data.usage,
      });
    } catch (error) {
      console.error('AI chat error:', error);
      next(error);
    }
  }
);

// AI Setup endpoint - uses OpenAI to help configure the system
router.post(
  '/setup',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { messages, systemPrompt } = setupRequestSchema.parse(req.body);

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        return res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
      }

      const openaiMessages = [
        {
          role: 'system' as const,
          content: systemPrompt || 'You are a helpful assistant that helps users configure their business management system.',
        },
        ...messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ];

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: openaiMessages,
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      // Handle OpenAI errors with specific messages
      if (await handleOpenAIError(response, res)) {
        return;
      }

      const data = await response.json();
      const assistantMessage = data.choices?.[0]?.message?.content || 'I apologize, but I could not generate a response.';

      sendSuccess(res, {
        content: assistantMessage,
        usage: data.usage,
      });
    } catch (error) {
      console.error('AI setup error:', error);
      next(error);
    }
  }
);

// AI Workflow Generation endpoint
router.post(
  '/generate-workflow',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prompt, clarifyingResponse, existingConfig } = workflowGenerationSchema.parse(req.body);

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        return res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
      }

      const systemPrompt = `You are an expert workflow automation builder for Suitenote, a business management platform. Your job is to convert user requests into structured workflow configurations.

AVAILABLE TRIGGER TYPES:
- manual: Started manually by a user
- scheduled: Runs on a schedule (config: frequency, time, dayOfWeek, dayOfMonth, cronExpression)
- contact_created: When a new contact is added
- contact_updated: When contact info is modified
- contact_state_change: When contact lifecycle state changes (config: fromState, toState)
- deal_stage_change: When a deal moves to a new stage (config: fromStageId, toStageId, pipelineId)
- deal_won: When a deal is marked as won
- deal_lost: When a deal is marked as lost
- task_completed: When a task is marked complete (config: taskType)
- task_overdue: When a task passes its due date
- form_submitted: When a form is submitted (config: formId)
- intake_completed: When intake form is submitted (config: formId)
- document_uploaded: When a file is uploaded (config: documentType)
- document_signed: When eSignature is completed
- invoice_created: When a new invoice is created
- invoice_paid: When payment is received (config: minAmount)
- invoice_overdue: When invoice passes due date (config: minAmount)
- event_created: When calendar event is scheduled
- event_completed: When event time passes
- custom_field_change: When a specific field value changes (config: fieldKey, fromValue, toValue)
- webhook: Triggered by external system via webhook
- email_received: When an email is received (config: fromAddress, subjectContains, toAddress)
- email_sent: When an email is sent from the system
- project_created: When a new project is created
- project_completed: When a project is marked complete
- ticket_created: When a new support ticket is created
- ticket_resolved: When a ticket is resolved

AVAILABLE STEP TYPES:
Actions:
- create_task: Create a task (config: title, description, dueDaysFromNow)
- require_document: Request document upload (config: documentType, description)
- schedule_event: Create calendar event (config: eventType, defaultDuration, description)
- create_calendar_event: Add event with details (config: title, description, duration, daysFromNow, timeOfDay)
- assign_owner: Assign record owner (config: roleId or userId)
- invite_to_portal: Send portal invitation (config: sendWelcomeEmail, portalRoleId)

Communication:
- send_message: Send email (config: recipient [contact/owner/custom], subject, body, customRecipientEmail)
- send_sms: Send SMS (config: to [contact/custom], message, customPhoneNumber)
- send_document_for_signature: Request eSignature (config: docusealTemplateId, recipient, subject, message, expireDays)
- create_and_send_invoice: Generate invoice (config: lineItems, dueDays, notes)
- create_and_send_quote: Generate quote (config: lineItems, validDays, notes)

Data Updates:
- update_contact_state: Change contact state (config: newState)
- update_custom_field: Update field value (config: fieldKey, value, entityType)
- add_tag: Add tags (config: tags array)
- remove_tag: Remove tags (config: tags array)
- create_note: Add note (config: content, visibility)
- update_deal_stage: Move deal (config: stageId)
- create_deal: Create new deal (config: title, value, pipelineId, stageId)

Flow Control:
- wait: Pause for duration (config: days, hours)
- delay_until: Wait until condition (config: type [date/field_value/time_of_day/day_of_week], date, fieldPath, timeOfDay, dayOfWeek, maxWaitDays)
- conditional: Branch based on conditions (config: field, operator, value, nextStepId, defaultNextStepId)
- split_test: A/B split (config: variants with name, weight, nextStepId)
- go_to_step: Jump to step (config: targetStepId, maxLoops)

Advanced:
- webhook: Call external API (config: url, method, headers, body, timeout)

SUBJECT TYPES: contact, lead, deal, asset, invoice, task, project, ticket, document, event, meeting, form_submission, email

RESPONSE FORMAT:
If you have enough information, respond with a JSON object:
{
  "workflow": {
    "name": "Workflow Name",
    "description": "Description of what this workflow does",
    "triggerType": "trigger_type",
    "triggerConfig": { ... trigger-specific config ... },
    "allowedSubjectTypes": ["contact"],
    "steps": [
      {
        "id": "step_1",
        "name": "Step Name",
        "type": "step_type",
        "config": { ... step-specific config ... },
        "order": 0
      }
    ]
  }
}

If you need more information, respond with:
{
  "needsClarification": true,
  "question": "Your question to the user"
}

IMPORTANT:
- Generate unique step IDs like "step_1", "step_2", etc.
- Step order should start at 0 and increment
- Use template variables like {{contact.firstName}}, {{contact.email}}, {{contact.company}} in text fields
- Be practical and create workflows that make business sense
- If the request is vague, ask ONE clarifying question
- Respond ONLY with valid JSON, no other text`;

      let conversationMessages = [
        {
          role: 'system' as const,
          content: systemPrompt,
        },
        {
          role: 'user' as const,
          content: prompt,
        },
      ];

      // If there's a clarifying response, add the previous context
      if (clarifyingResponse && existingConfig) {
        conversationMessages = [
          {
            role: 'system' as const,
            content: systemPrompt,
          },
          {
            role: 'user' as const,
            content: prompt,
          },
          {
            role: 'assistant' as const,
            content: JSON.stringify({ needsClarification: true, question: 'Previous question asked' }),
          },
          {
            role: 'user' as const,
            content: `User's answer: ${clarifyingResponse}. Current partial config: ${JSON.stringify(existingConfig)}`,
          },
        ];
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: conversationMessages,
          temperature: 0.3, // Lower temperature for more consistent JSON
          max_tokens: 3000,
        }),
      });

      // Handle OpenAI errors with specific messages
      if (await handleOpenAIError(response, res)) {
        return;
      }

      const data = await response.json();
      const assistantMessage = data.choices?.[0]?.message?.content || '';

      // Try to parse the JSON response
      try {
        const result = JSON.parse(assistantMessage);
        sendSuccess(res, result);
      } catch {
        // If parsing fails, try to extract JSON from markdown code blocks first
        let jsonStr = assistantMessage;
        const codeBlockMatch = assistantMessage.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1].trim();
        }

        try {
          const result = JSON.parse(jsonStr);
          sendSuccess(res, result);
        } catch {
          // If still failing, try to extract raw JSON object
          const jsonMatch = assistantMessage.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const result = JSON.parse(jsonMatch[0]);
              sendSuccess(res, result);
            } catch {
              console.error('Failed to parse AI response:', assistantMessage);
              return res.status(500).json({
                success: false,
                error: { message: 'Failed to parse AI response' },
              });
            }
          } else {
            console.error('No JSON found in AI response:', assistantMessage);
            return res.status(500).json({
              success: false,
              error: { message: 'AI did not return a valid workflow configuration' },
            });
          }
        }
      }
    } catch (error) {
      console.error('AI workflow generation error:', error);
      next(error);
    }
  }
);

// AI Module Generation endpoint
router.post(
  '/generate-module',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prompt, clarifyingResponse, existingModules } = moduleGenerationSchema.parse(req.body);

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        return res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
      }

      // Build existing modules context for the AI
      let existingModulesContext = '';
      if (existingModules && existingModules.length > 0) {
        const modulesList = existingModules.map(m => `- ${m.name} (${m.singularLabel}/${m.pluralLabel})`).join('\n');
        existingModulesContext = `

EXISTING CUSTOM MODULES IN THIS ORGANIZATION:
${modulesList}

When the user mentions these modules by name, you can create relationships to them using their "name" field as the targetModuleId. For example, if "drivers" exists, you can add a relationship with "targetModuleId": "drivers".
`;
      }

      const systemPrompt = `You are an expert database and module designer for Suitenote, a business management platform. Your job is to convert user requests into structured custom module configurations.

You create modules that track custom entities (like Properties, Horses, Vehicles, Equipment, Projects, etc.) with appropriate fields and relationships.
${existingModulesContext}
AVAILABLE FIELD TYPES:
- text: Single-line text input
- textarea: Multi-line text input
- number: Numeric value
- currency: Money/currency value
- email: Email address
- phone: Phone number
- url: Web URL
- date: Date picker
- datetime: Date and time picker
- select: Dropdown with predefined options (include "options" array)
- multiselect: Multiple selection (include "options" array)
- boolean: Yes/No toggle
- file: File upload
- image: Image upload

AVAILABLE RELATIONSHIP TARGETS:
- contacts: Link to Contacts module
- assets: Link to Assets module
- tasks: Link to Tasks module
- invoices: Link to Invoices module
- documents: Link to Documents module

CARDINALITY OPTIONS:
- one_to_one: Each record links to exactly one target
- one_to_many: Each record links to multiple targets
- many_to_many: Multiple records link to multiple targets

AVAILABLE COLORS (use hex codes):
#3b82f6 (Blue), #8b5cf6 (Violet), #ec4899 (Pink), #ef4444 (Red), #f97316 (Orange), #eab308 (Yellow), #22c55e (Green), #14b8a6 (Teal), #06b6d4 (Cyan), #6b7280 (Gray)

RESPONSE FORMAT:
If you have enough information, respond with a JSON object:
{
  "module": {
    "name": "lowercase_with_underscores",
    "singularLabel": "Singular Form",
    "pluralLabel": "Plural Form",
    "description": "Brief description of what this module tracks",
    "color": "#hex_color",
    "icon": "icon_name",
    "fields": [
      {
        "key": "field_key_lowercase",
        "label": "Field Label",
        "type": "text|number|date|select|etc",
        "required": true|false,
        "options": ["option1", "option2"] // only for select/multiselect types
      }
    ],
    "relationships": [
      {
        "targetModuleId": "contacts|assets|tasks|invoices|documents",
        "relationshipType": "descriptive_type_lowercase",
        "label": "Display Label",
        "cardinality": "one_to_one|one_to_many|many_to_many"
      }
    ]
  }
}

If you need more information, respond with:
{
  "needsClarification": true,
  "question": "Your question to the user"
}

FIELD DESIGN GUIDELINES:
1. Always include a "name" or "title" field as the first field (required)
2. Include a "status" field with appropriate options for tracking state
3. Include a "description" or "notes" textarea field
4. Add date fields for tracking (created, due dates, etc.)
5. Consider what relationships make sense (e.g., Properties should link to Contacts for owners/tenants)
6. Use appropriate field types (currency for money, email for emails, etc.)
7. Keep field keys lowercase with underscores
8. Make essential fields required, optional fields not required
9. For select fields, provide sensible default options
10. Choose a color that fits the module's purpose (green for positive things, red for urgent, blue for neutral)

EXAMPLE - Property Module:
{
  "module": {
    "name": "properties",
    "singularLabel": "Property",
    "pluralLabel": "Properties",
    "description": "Track real estate properties and their details",
    "color": "#14b8a6",
    "icon": "building",
    "fields": [
      { "key": "name", "label": "Property Name", "type": "text", "required": true },
      { "key": "address", "label": "Address", "type": "textarea", "required": true },
      { "key": "property_type", "label": "Type", "type": "select", "options": ["Residential", "Commercial", "Industrial", "Land"], "required": true },
      { "key": "status", "label": "Status", "type": "select", "options": ["Available", "Occupied", "Under Contract", "Maintenance"], "required": true },
      { "key": "bedrooms", "label": "Bedrooms", "type": "number" },
      { "key": "bathrooms", "label": "Bathrooms", "type": "number" },
      { "key": "square_feet", "label": "Square Feet", "type": "number" },
      { "key": "monthly_rent", "label": "Monthly Rent", "type": "currency" },
      { "key": "purchase_price", "label": "Purchase Price", "type": "currency" },
      { "key": "purchase_date", "label": "Purchase Date", "type": "date" },
      { "key": "notes", "label": "Notes", "type": "textarea" }
    ],
    "relationships": [
      { "targetModuleId": "contacts", "relationshipType": "owner", "label": "Owner", "cardinality": "one_to_many" },
      { "targetModuleId": "contacts", "relationshipType": "tenant", "label": "Tenant", "cardinality": "one_to_many" },
      { "targetModuleId": "documents", "relationshipType": "property_document", "label": "Documents", "cardinality": "one_to_many" }
    ]
  }
}

IMPORTANT:
- Generate practical, business-ready modules with comprehensive fields
- Include 5-12 fields typically (not too few, not too many)
- Always include relationships that make business sense
- Respond ONLY with valid JSON, no other text
- If the request is vague, ask ONE specific clarifying question`;

      let conversationMessages = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: prompt },
      ];

      if (clarifyingResponse) {
        conversationMessages = [
          { role: 'system' as const, content: systemPrompt },
          { role: 'user' as const, content: prompt },
          { role: 'assistant' as const, content: JSON.stringify({ needsClarification: true, question: 'Previous question asked' }) },
          { role: 'user' as const, content: `User's answer: ${clarifyingResponse}` },
        ];
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: conversationMessages,
          temperature: 0.3,
          max_tokens: 3000,
        }),
      });

      // Handle OpenAI errors with specific messages
      if (await handleOpenAIError(response, res)) {
        return;
      }

      const data = await response.json();
      const assistantMessage = data.choices?.[0]?.message?.content || '';

      // Try to parse the JSON response
      try {
        const result = JSON.parse(assistantMessage);
        sendSuccess(res, result);
      } catch {
        // Try to extract JSON from markdown code blocks
        let jsonStr = assistantMessage;
        const codeBlockMatch = assistantMessage.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1].trim();
        }

        try {
          const result = JSON.parse(jsonStr);
          sendSuccess(res, result);
        } catch {
          // Try to extract raw JSON object
          const jsonMatch = assistantMessage.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const result = JSON.parse(jsonMatch[0]);
              sendSuccess(res, result);
            } catch {
              console.error('Failed to parse AI response:', assistantMessage);
              return res.status(500).json({
                success: false,
                error: { message: 'Failed to parse AI response' },
              });
            }
          } else {
            console.error('No JSON found in AI response:', assistantMessage);
            return res.status(500).json({
              success: false,
              error: { message: 'AI did not return a valid module configuration' },
            });
          }
        }
      }
    } catch (error) {
      console.error('AI module generation error:', error);
      next(error);
    }
  }
);

// AI Report Generation endpoint
const reportGenerationSchema = z.object({
  prompt: z.string().min(5, 'Please describe the report you want to create'),
  clarifyingResponse: z.string().optional(),
});

router.post(
  '/generate-report',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prompt, clarifyingResponse } = reportGenerationSchema.parse(req.body);

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        return res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
      }

      const systemPrompt = `You are an expert report builder for Suitenote, a business management platform. Your job is to convert natural language requests into structured report configurations.

AVAILABLE DATA SOURCES:
- leads: CRM leads with fields like status, source, dealValue, projectedUsers, qualificationScore, createdAt, convertedAt, lostAt, stageId, assignedTo
- contacts: Contact records with fields like contactType, status, lifecycleStatus, createdAt
- invoices: Invoice records with fields like status, issueDate, dueDate, paidAt, subtotal, taxTotal, total, amountPaid, amountDue
- tasks: Task records with fields like status, priority, dueDate, completedAt, assignedTo, createdAt
- events: Calendar events with fields like status, startTime, endTime, eventTypeId, createdAt
- deals: Deal records with fields like status, value, stage, createdAt, closedAt, wonAt, lostAt
- workflows: Workflow instances with fields like status, startedAt, completedAt, currentStepIndex

CALCULATED FIELDS (these are computed at query time):
For leads:
- timeInCurrentStage: Days the lead has been in its current stage
- timeToConversion: Days from creation to conversion (for converted leads)
- daysSinceCreated: Days since the lead was created

For tasks:
- timeToComplete: Days from creation to completion (for completed tasks)
- daysOverdue: Days past due date (for overdue tasks)

For invoices:
- daysToPayment: Days from issue date to payment (for paid invoices)
- daysOverdue: Days past due date (for overdue invoices)

For deals:
- timeToClose: Days from creation to close (for closed deals)
- daysInPipeline: Days the deal has been in the pipeline

AGGREGATION TYPES:
- count: Count number of records
- count_distinct: Count unique values of a field
- sum: Sum numeric values (only for number/currency fields)
- avg: Average of numeric values (only for number/currency fields)
- min: Minimum value
- max: Maximum value

FILTER OPERATORS:
- equals, not_equals: Exact match
- contains, not_contains, starts_with, ends_with: Text matching
- greater_than, less_than, greater_than_or_equal, less_than_or_equal: Numeric/date comparison
- in, not_in: Match any of multiple values
- is_null, is_not_null: Check for empty values
- between: Range comparison
- relative_date: Use with relativeDateOption for date filters

RELATIVE DATE OPTIONS:
today, yesterday, this_week, last_week, this_month, last_month, this_quarter, last_quarter, this_year, last_year, last_7_days, last_30_days, last_90_days, last_365_days

TIME GROUPINGS (for date fields in groupBy):
day, week, month, quarter, year

CHART TYPES:
- number: Single big number display
- bar: Bar chart
- line: Line chart (good for trends over time)
- pie: Pie chart
- donut: Donut chart
- area: Area chart
- table: Data table

RESPONSE FORMAT:
If you have enough information, respond with a JSON object:
{
  "report": {
    "name": "Report Name",
    "description": "What this report shows",
    "config": {
      "dataSource": "leads|contacts|invoices|tasks|events|deals|workflows",
      "metrics": [
        {
          "field": "field_name",
          "aggregation": "count|sum|avg|min|max|count_distinct",
          "label": "Display Label"
        }
      ],
      "filters": [
        {
          "field": "field_name",
          "operator": "equals|relative_date|etc",
          "value": "filter_value",
          "relativeDateOption": "this_month" // only for relative_date operator
        }
      ],
      "groupBy": [
        {
          "field": "field_name",
          "timeGrouping": "day|week|month|quarter|year", // only for date fields
          "limit": 10 // optional, limit number of groups
        }
      ],
      "chartType": "number|bar|line|pie|table"
    }
  }
}

If you need more information, respond with:
{
  "needsClarification": true,
  "question": "Your question to the user"
}

COMMON REPORT EXAMPLES:

1. "Total leads this month"
{
  "report": {
    "name": "Total Leads This Month",
    "description": "Count of leads created this month",
    "config": {
      "dataSource": "leads",
      "metrics": [{ "field": "_id", "aggregation": "count", "label": "Total Leads" }],
      "filters": [{ "field": "createdAt", "operator": "relative_date", "relativeDateOption": "this_month" }],
      "groupBy": [],
      "chartType": "number"
    }
  }
}

2. "Average time to complete tasks"
{
  "report": {
    "name": "Average Task Completion Time",
    "description": "Average days to complete tasks",
    "config": {
      "dataSource": "tasks",
      "metrics": [{ "field": "timeToComplete", "aggregation": "avg", "label": "Avg Days to Complete" }],
      "filters": [{ "field": "status", "operator": "equals", "value": "completed" }],
      "groupBy": [],
      "chartType": "number"
    }
  }
}

3. "Leads by stage over time"
{
  "report": {
    "name": "Lead Trends by Stage",
    "description": "Lead count by stage over the last 90 days",
    "config": {
      "dataSource": "leads",
      "metrics": [{ "field": "_id", "aggregation": "count", "label": "Leads" }],
      "filters": [{ "field": "createdAt", "operator": "relative_date", "relativeDateOption": "last_90_days" }],
      "groupBy": [
        { "field": "createdAt", "timeGrouping": "month" },
        { "field": "status" }
      ],
      "chartType": "line"
    }
  }
}

4. "Revenue by month"
{
  "report": {
    "name": "Monthly Revenue",
    "description": "Total invoice revenue by month",
    "config": {
      "dataSource": "invoices",
      "metrics": [{ "field": "total", "aggregation": "sum", "label": "Revenue" }],
      "filters": [{ "field": "status", "operator": "equals", "value": "paid" }],
      "groupBy": [{ "field": "paidAt", "timeGrouping": "month" }],
      "chartType": "bar"
    }
  }
}

5. "Average time leads sit in each stage"
{
  "report": {
    "name": "Lead Stage Duration",
    "description": "Average days leads spend in current stage",
    "config": {
      "dataSource": "leads",
      "metrics": [{ "field": "timeInCurrentStage", "aggregation": "avg", "label": "Avg Days in Stage" }],
      "filters": [],
      "groupBy": [{ "field": "stageId" }],
      "chartType": "bar"
    }
  }
}

IMPORTANT:
- Use _id field with count aggregation to count records
- Use calculated fields (timeToComplete, timeInCurrentStage, daysToPayment, etc.) for time-based metrics
- For percentages or ratios, you may need multiple metrics
- Choose appropriate chart types: number for single values, bar/pie for categories, line/area for time trends
- Always include a descriptive name and description
- Respond ONLY with valid JSON, no other text`;

      let conversationMessages = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: prompt },
      ];

      if (clarifyingResponse) {
        conversationMessages = [
          { role: 'system' as const, content: systemPrompt },
          { role: 'user' as const, content: prompt },
          { role: 'assistant' as const, content: JSON.stringify({ needsClarification: true, question: 'Previous question asked' }) },
          { role: 'user' as const, content: `User's answer: ${clarifyingResponse}` },
        ];
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: conversationMessages,
          temperature: 0.3,
          max_tokens: 2000,
        }),
      });

      // Handle OpenAI errors with specific messages
      if (await handleOpenAIError(response, res)) {
        return;
      }

      const data = await response.json();
      const assistantMessage = data.choices?.[0]?.message?.content || '';

      // Try to parse the JSON response
      try {
        const result = JSON.parse(assistantMessage);
        sendSuccess(res, result);
      } catch {
        // Try to extract JSON from markdown code blocks
        let jsonStr = assistantMessage;
        const codeBlockMatch = assistantMessage.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1].trim();
        }

        try {
          const result = JSON.parse(jsonStr);
          sendSuccess(res, result);
        } catch {
          // Try to extract raw JSON object
          const jsonMatch = assistantMessage.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const result = JSON.parse(jsonMatch[0]);
              sendSuccess(res, result);
            } catch {
              console.error('Failed to parse AI response:', assistantMessage);
              return res.status(500).json({
                success: false,
                error: { message: 'Failed to parse AI response' },
              });
            }
          } else {
            console.error('No JSON found in AI response:', assistantMessage);
            return res.status(500).json({
              success: false,
              error: { message: 'AI did not return a valid report configuration' },
            });
          }
        }
      }
    } catch (error) {
      console.error('AI report generation error:', error);
      next(error);
    }
  }
);

// Business Analysis endpoint - analyze business description for module recommendations
import { businessAnalysisService } from '../services/businessAnalysis.service';

const businessAnalysisSchema = z.object({
  businessDescription: z.string().min(10, 'Please provide more detail about your business').max(2000),
  industry: z.enum([
    'property_management',
    'real_estate',
    'home_services',
    'professional_services',
    'behavioral_health',
    'legal',
    'accounting',
    'fitness_wellness',
    'auto_repair',
    'salon',
    'coworking',
    'financial_services',
    'other',
  ]).optional(),
});

router.post(
  '/analyze-business',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { businessDescription, industry } = businessAnalysisSchema.parse(req.body);

      const analysis = await businessAnalysisService.analyzeBusinessDescription(
        businessDescription,
        industry
      );

      sendSuccess(res, analysis);
    } catch (error) {
      console.error('Business analysis error:', error);
      next(error);
    }
  }
);

export default router;
