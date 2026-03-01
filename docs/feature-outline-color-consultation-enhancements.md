# Enhanced Features for Color Consultation Business
## Feature Implementation Outline

**Source:** User feedback from Laurie Lundgren (Color Consultation Services)
**Date:** February 2026
**Status:** Planning

---

## Executive Summary

This document outlines enhanced features based on feedback from a color consultation business. After analyzing the existing codebase, many requested features **already exist** and just need UI exposure or minor enhancements. This document categorizes each request by implementation effort.

---

## FEATURE ANALYSIS LEGEND

| Status | Meaning | Effort |
|--------|---------|--------|
| ✅ EXISTS | Feature fully implemented, may need UI exposure | None/Minimal |
| 🔧 ENHANCE | Feature partially exists, needs improvement | Low-Medium |
| 🆕 NEW | Feature doesn't exist, needs to be built | Medium-High |

---

## 1. CALENDAR ENHANCEMENTS

### 1.1 Color-Coded Service Types
**Status:** ✅ EXISTS

**What Already Exists:**
- Service schema has `color` field (default: `#6366f1`)
- Color picker likely available in service settings

**What's Needed:**
- [ ] Verify calendar UI renders service colors on appointment blocks
- [ ] Add color legend to calendar view
- [ ] Ensure color displays in month/week/day views

**Effort:** UI verification only

---

### 1.2 Service Duration & Estimated vs Actual Time
**Status:** ✅ EXISTS

**What Already Exists:**
- Service schema: `duration` (5-360 minutes)
- Appointment schema: `scheduledStart`, `scheduledEnd`, `actualStart`, `actualEnd`
- Services array on appointment tracks per-service duration
- Billing is separate from duration (invoice system)

**What's Needed:**
- [ ] Verify UI allows editing actual end time on completion
- [ ] Ensure billing pulls from actual time, not estimated

**Effort:** UI verification only

---

### 1.3 Buffer Time Between Appointments
**Status:** ✅ EXISTS

**What Already Exists:**
- Service schema: `bufferBefore`, `bufferAfter` (minutes)
- Virtual property: `totalDuration` = bufferBefore + duration + bufferAfter
- BookingSettings: `defaultBufferBetweenAppointments` (default: 15 min)
- Availability calculation includes buffer time

**What's Needed:**
- [ ] Verify buffer time displays visually on calendar (grayed blocks)
- [ ] Add "next available slot" quick-view showing buffer-adjusted times
- [ ] Expose buffer settings in service UI if not already visible

**Effort:** Minor UI enhancements

---

### 1.4 Daily Revenue Totals View
**Status:** 🔧 ENHANCE

**What Already Exists:**
- Financial service with revenue calculations
- Reporting service with `revenueByMonth`
- Appointment tracks `total` amount

**What's Needed:**
- [ ] Add daily revenue aggregation query
- [ ] Display daily totals on calendar day cells
- [ ] Create "Daily Summary" panel/tab with:
  - Total hours worked
  - Total revenue
  - Breakdown by service type
  - Breakdown by team member

**Effort:** Medium - new UI component + query

---

### 1.5 Personal/Non-Work Events
**Status:** 🔧 ENHANCE

**What Already Exists:**
- Event schema for calendar events
- Google Calendar sync
- Events block availability

**What's Needed:**
- [ ] Add `eventType: 'work' | 'personal'` field to Event schema
- [ ] Add personal event color picker (default: yellow)
- [ ] Personal events block availability but excluded from revenue
- [ ] Option to hide personal events from team views
- [ ] Tag synced Google events as personal if from personal calendar

**Effort:** Low - schema addition + UI toggle

---

## 2. SCHEDULING & CLIENT COMMUNICATION

### 2.1 Lead Source Tracking
**Status:** ✅ EXISTS

**What Already Exists:**
- Lead schema: `source` (string field)
- Lead schema: `sourceDetails` (additional info)
- Reporting service: `leadsBySource` aggregation
- CRM pipeline with lead tracking

**What's Needed:**
- [ ] Add predefined source dropdown options:
  - Word of Mouth / Referral
  - Google Search
  - Social Media
  - Trade Show
  - Website Form
  - Other
- [ ] Ensure lead source is prompted on contact/lead creation
- [ ] Verify analytics dashboard shows source distribution

**Effort:** Minor - add dropdown options, verify UI

---

### 2.2 Website Form Integration & Auto-Reply
**Status:** 🔧 ENHANCE

**What Already Exists:**
- Form submission system with `form_submitted` workflow trigger
- Public forms with webhook support
- Message templates with variable resolution
- `send_message` workflow action (email/SMS)
- Workflow auto-execution every 30 seconds

**What's Needed:**
- [ ] Create pre-built workflow template: "Auto-Reply to Form Submission"
  - Trigger: `form_submitted`
  - Action: `send_message` with thank you template
- [ ] Create default auto-reply email template with variables:
  ```
  Subject: Thank you for contacting {{organizationName}}!

  Thank you for your message. We are excited to learn more about
  your project and explain how we can help!

  {{assignedUserName}} will be contacting you shortly.

  Current availability: We are currently booked out approximately {{weeksOut}} weeks.
  ```
- [ ] Add availability calculation variable: `{{weeksOut}}` based on calendar

**Effort:** Low - create workflow template + email template

---

### 2.3 Smart Follow-Up Task System
**Status:** ✅ EXISTS (via Workflows)

**What Already Exists:**
- Workflow trigger: `contact_created`
- Workflow action: `create_task`
- Workflow action: `wait` (delay execution)
- Task system with priority, status, contact linking
- Manual execution mode for sensitive actions

**What's Needed:**
- [ ] Create pre-built workflow template: "Follow-Up on New Lead"
  - Trigger: `contact_created` or `form_submitted`
  - Step 1: `create_task` - "Call {{firstName}}"
  - Step 2: `wait` - 3 days
  - Step 3: `create_task` - "Follow-up: {{firstName}} hasn't responded" (manual)
- [ ] Add one-click task actions in UI: "Mark Contacted", "Schedule Appointment"

**Effort:** Low - create workflow template

---

### 2.4 Automated Appointment Confirmation
**Status:** ✅ EXISTS

**What Already Exists:**
- Appointment confirmation emails sent on creation
- Reminder system: 24-hour and 2-hour reminders (runs every 15 min)
- Follow-up emails after completion (configurable delay)
- BookingSettings: `reminderTimes`, `reminderChannels` (email/SMS)
- Message templates with merge fields

**What's Needed:**
- [ ] Verify confirmation email template exists and is customizable
- [ ] Add .ics calendar attachment to confirmation emails
- [ ] Ensure SMS confirmation option is exposed in settings

**Effort:** Minor - verify existing, add .ics attachment

---

## 3. CONSULTATION WORKFLOW & DOCUMENTATION

### 3.1 Consultation Paperwork/Report Builder
**Status:** 🔧 ENHANCE

**What Already Exists:**
- Files/Documents module
- Form builder for data collection
- DocuSeal integration for e-signatures
- PDF generation capability (via DocuSeal)
- Quote/Invoice templates

**What's Needed:**
- [ ] Create "Consultation Report" template type
- [ ] Add template builder with sections:
  - Client information (auto-filled from contact)
  - Project scope
  - Color selections (custom fields)
  - Room-by-room recommendations
  - Notes/instructions
  - Time tracking (estimated vs actual)
- [ ] One-click "Email to Client" from completed report
- [ ] Mobile-friendly form for on-site completion
- [ ] Save as PDF option

**Effort:** Medium - new template type + builder UI

---

### 3.2 Payment Collection with Multiple Methods
**Status:** ✅ EXISTS (mostly)

**What Already Exists:**
- Payment methods: `card`, `bank_transfer`, `cash`, `check`, `other`
- Stripe integration for card payments
- Manual payment recording
- Payment receipts
- Link payment to invoice/appointment

**What's Needed:**
- [ ] Add "Venmo" as explicit payment method option (or use "other" with note)
- [ ] Add credit card fee pass-through option:
  - Setting: "Pass processing fee to client"
  - Display: "Pay $X + 3% fee = $Y" vs "Pay $X"
- [ ] Ensure payment auto-links to appointment on completion

**Effort:** Low - add Venmo option, fee pass-through toggle

---

### 3.3 Automated Review Request
**Status:** 🔧 ENHANCE

**What Already Exists:**
- Workflow trigger: `event_completed`
- Workflow action: `send_message`
- Workflow action: `wait` (for delayed sending)
- Follow-up email system (configurable hours after completion)
- Message templates

**What's Needed:**
- [ ] Create "Review Request" message template with platform links:
  ```
  Subject: How did we do? Leave us a review!

  Hi {{firstName}},

  Thank you for choosing {{organizationName}}! We hope you loved your consultation.

  If you have a moment, we'd be grateful if you'd share your experience:
  - Houzz: {{houzzReviewLink}}
  - Google: {{googleReviewLink}}

  Thank you!
  ```
- [ ] Add organization settings for review platform links
- [ ] Create pre-built workflow: "Request Review After Consultation"
  - Trigger: `event_completed` (appointment)
  - Step 1: `wait` - 1 day (configurable)
  - Step 2: `send_message` - Review request template
- [ ] Track review request status (sent/clicked via email tracking)
- [ ] Prevent duplicate sends (one per appointment)

**Effort:** Low-Medium - workflow template + org settings for links

---

## 4. ANALYTICS & DATA

### 4.1 Lead Source Analytics Dashboard
**Status:** ✅ EXISTS

**What Already Exists:**
- Reporting service: `getPipelineReport()` returns `leadsBySource`
- Conversion rate tracking
- Time period filtering
- ReportsPage.tsx exists

**What's Needed:**
- [ ] Verify `leadsBySource` chart displays in Reports UI
- [ ] Add revenue attribution by source (join leads → appointments → payments)
- [ ] Verify export functionality (CSV/PDF)

**Effort:** Minor - UI verification, possibly add revenue attribution

---

### 4.2 Client Geographic Map
**Status:** 🆕 NEW

**What Already Exists:**
- Contact schema: `address` (street, city, state, postalCode, country)

**What's Needed:**
- [ ] Add `coordinates: { lat, lng }` to Contact schema
- [ ] Integrate geocoding service (Google Maps Geocoding API)
- [ ] Geocode addresses on contact create/update
- [ ] Install mapping library (Leaflet recommended - free, or Mapbox)
- [ ] Create ClientMapPage component:
  - Interactive map with pins
  - Clustering for dense areas
  - Filters: date range, service type, consultant
  - Stats overlay: clients per region, revenue per region
  - Heat map toggle

**Effort:** High - new feature, API integration, new UI page

---

### 4.3 Team Revenue Split & Commission Tracking
**Status:** ✅ EXISTS

**What Already Exists:**
- CommissionRule schema with types:
  - `percentage` (% of revenue)
  - `flat_per_service` ($X per appointment)
  - `tiered` (graduated percentages)
  - `flat_rental` (chair rental)
- Rules can apply to: specific services, provider types, specific providers
- Effective dates and priority-based matching
- Payout tracking system

**What's Needed:**
- [ ] Verify commission dashboard exists and shows:
  - Individual earnings by period
  - Earnings by service type
  - Pending vs paid commissions
- [ ] Verify payout history is accessible
- [ ] Add export for bookkeeping (CSV)

**Effort:** Minor - UI verification

---

## 5. DOCUMENT & SIGNATURE INTEGRATION

### 5.1 PDF Editor Integration
**Status:** 🔧 ENHANCE

**What Already Exists:**
- Files module for document storage
- DocuSeal integration for e-signatures
- PDF generation for invoices/quotes

**What's Needed:**
- [ ] Add PDF viewing in-app (pdf.js or similar)
- [ ] Basic annotation tools (highlight, comment)
- [ ] Form field filling
- [ ] Save edited PDF back to Files
- [ ] Flow: Open PDF → Annotate → Save → Send for signature

**Effort:** Medium - new PDF viewer/editor component

---

## IMPLEMENTATION SUMMARY

### Already Working (Verify UI) - Effort: Minimal
1. ✅ Color-coded services (color field exists)
2. ✅ Duration tracking (estimated + actual)
3. ✅ Buffer time between appointments
4. ✅ Lead source tracking
5. ✅ Appointment confirmations & reminders
6. ✅ Payment methods (cash, check, card, other)
7. ✅ Commission tracking system
8. ✅ Lead source analytics

### Need Workflow Templates Created - Effort: Low
1. 🔧 Auto-reply to form submissions (workflow template)
2. 🔧 Follow-up task creation (workflow template)
3. 🔧 Automated review requests (workflow template + message template)

### Need UI/Feature Enhancements - Effort: Medium
1. 🔧 Daily revenue totals on calendar
2. 🔧 Personal/non-work events
3. 🔧 Consultation report builder
4. 🔧 Credit card fee pass-through option
5. 🔧 PDF viewer/editor

### Need New Development - Effort: High
1. 🆕 Client geographic map with pins

---

## REVISED IMPLEMENTATION PRIORITY

### Phase 1: Quick Wins (Verification & Templates)
**Goal:** Enable features that already exist but may not be visible/configured

1. **Verify existing features work in UI:**
   - Color-coded services display on calendar
   - Buffer time displays visually
   - Lead source analytics in Reports
   - Commission dashboard accessible
   - Confirmation emails sending

2. **Create workflow templates:**
   - "Auto-Reply to Website Form" workflow
   - "Follow-Up on New Lead" workflow
   - "Request Review After Consultation" workflow

3. **Create message templates:**
   - Form submission auto-reply
   - Review request email

### Phase 2: Minor Enhancements
1. Personal/non-work event type (schema + UI)
2. Venmo payment method option
3. Credit card fee pass-through toggle
4. .ics calendar attachment in confirmations
5. Review platform links in org settings

### Phase 3: Medium Features
1. Daily revenue totals view on calendar
2. Consultation report builder/template
3. PDF viewer with basic annotation

### Phase 4: New Feature Development
1. Client geographic map (geocoding + map UI)

---

## WORKFLOW TEMPLATES TO CREATE

### Template 1: Auto-Reply to Website Form
```yaml
Name: Auto-Reply to Website Inquiry
Trigger: form_submitted
Steps:
  1. send_message:
       channel: email
       template: "website-inquiry-auto-reply"
       execution: auto
```

### Template 2: Lead Follow-Up Sequence
```yaml
Name: New Lead Follow-Up
Trigger: contact_created (or form_submitted)
Steps:
  1. create_task:
       title: "Call {{contact.firstName}} {{contact.lastName}}"
       priority: high
       dueIn: 1 day
       execution: auto
  2. wait:
       duration: 3 days
  3. create_task:
       title: "Follow-up: {{contact.firstName}} hasn't responded"
       priority: normal
       execution: manual  # User decides whether to send reminder
```

### Template 3: Post-Consultation Review Request
```yaml
Name: Request Review After Consultation
Trigger: event_completed (appointment type)
Steps:
  1. wait:
       duration: 1 day  # Configurable: 1 day or 30 days
  2. send_message:
       channel: email
       template: "review-request"
       execution: auto
```

---

## MESSAGE TEMPLATES TO CREATE

### Template: Website Inquiry Auto-Reply
```
Subject: Thank you for contacting {{organization.name}}!

Hi {{contact.firstName}},

Thank you for reaching out! We are excited to learn more about your project
and explain how we can help.

{{assignedUser.firstName}} will be contacting you within the next 24-48 hours.

We are currently booking consultations approximately {{availability.weeksOut}} weeks out.

Looking forward to speaking with you!

Best,
{{organization.name}}
```

### Template: Review Request
```
Subject: How was your consultation with {{organization.name}}?

Hi {{contact.firstName}},

Thank you for choosing {{organization.name}} for your color consultation!
We hope you're thrilled with your new color palette.

If you have a moment, we'd be so grateful if you'd share your experience.
Your feedback helps other homeowners find us!

Leave a review:
• Houzz: {{organization.houzzReviewUrl}}
• Google: {{organization.googleReviewUrl}}

Thank you for your support!

Warm regards,
{{provider.firstName}}
{{organization.name}}
```

---

## TECHNICAL NOTES

### Schema Additions Needed
```typescript
// Event schema - add:
eventType: { type: String, enum: ['work', 'personal'], default: 'work' }

// Contact schema - add (for map feature):
coordinates: {
  lat: { type: Number },
  lng: { type: Number }
}

// Organization settings - add:
reviewPlatforms: {
  houzz: { type: String },
  google: { type: String },
  yelp: { type: String }
}
passCreditCardFeeToClient: { type: Boolean, default: false }
creditCardFeePercent: { type: Number, default: 3 }
```

### New Variables for Templates
```
{{availability.weeksOut}} - Calculate from calendar density
{{organization.houzzReviewUrl}} - From org settings
{{organization.googleReviewUrl}} - From org settings
```

---

## SUCCESS METRICS

- **Scheduling Efficiency:** 95% of inquiries get auto-response < 1 minute
- **Follow-Up Compliance:** 100% of leads have follow-up task created
- **Review Collection:** 100% of completed consultations get review request
- **Revenue Visibility:** Daily totals visible on calendar
- **Commission Accuracy:** Automatic calculation, zero manual errors
