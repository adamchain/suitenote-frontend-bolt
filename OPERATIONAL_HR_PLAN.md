# Operational HR / Team Operations System — Implementation Plan Outline

**Do not implement yet.** This document is a plan only.

---

## 1. Strategic premise and scope

### 1.1 What we are building
- **"Operational HR"** — day-to-day tools for 5–25 employee businesses: onboarding, accountability, schedules, documentation, activity tracking.
- **Not building:** full HRIS, payroll, benefits enrollment, tax filing, healthcare. Integrate with payroll later.

### 1.2 Core architectural decision
- **Employee = Internal Contact**  
  Model: `employee = contact with role=staff (or equivalent) + internal permissions`.
- **HR as RecordPage extensions**  
  No new top-level app paradigm. HR features = additional record type(s) + more tabs and flows inside the existing RecordPage / record-detail pattern (contacts, deals, invoices, etc.).

### 1.3 What we already have (leverage)
- Records (contacts, deals, invoices) and record-detail UI
- Tasks (assignable, due dates, status, notes)
- Files / documents (upload, types, visibility)
- Workflows (templates, instances, steps)
- Forms (submissions, custom fields)
- Activity / timeline (audit-style events)
- Calendar / scheduling (events)
- Internal users, roles, capabilities

---

## 2. Phase 0: Foundation — Employee as record type

**Goal:** One new primary object and permission model so all HR features can attach to it.

### 2.1 Data model
- **Option A — Employee as Contact subtype**  
  - Add `contactType` (or role) that includes `employee` / `staff`.  
  - Add employee-specific attributes (see 3.1) on contact schema or in a linked `employeeProfile` document.  
  - Reuse existing contact APIs and RecordPage; add employee-only fields and tabs when `contactType === 'employee'`.
- **Option B — Separate Employee entity**  
  - New `Employee` model/schema, linked to User and optionally to Contact (e.g. for client-facing roles).  
  - New record type in RecordPage; detail page = “Employee RecordPage” with HR tabs.

**Recommendation:** Choose one and document in this plan (e.g. “We will use Option A” or “Option B”) so Phase 1+ are consistent.

### 2.2 Permissions and visibility
- Define capabilities, e.g. `view_employees`, `manage_employees`, `view_employee_documents`, `manage_schedules`.
- Ensure “internal” employees are only visible to users with these capabilities (and optionally by manager/department).
- Map to existing role/capability system.

### 2.3 Navigation and entry point
- Where employees live: e.g. “Team” or “Employees” in sidebar (or under a “Company” section) pointing to a list of employee records.
- List and detail reuse RecordPage patterns: list filters, search, open record → tabs.

### 2.4 Deliverables (Phase 0)
- [ ] Decision: Employee as Contact subtype vs separate Employee entity.
- [ ] Schema and API for “employee” record (fields + permissions).
- [ ] Employee list page and Employee RecordPage shell (tabs placeholder).
- [ ] Role/capability updates and basic “who can see employees.”

---

## 3. Phase 1: Employee directory (internal CRM)

**Goal:** Replace spreadsheets; answer “who has the client?”, “who is on call?”, “who handles this?”

### 3.1 Employee record fields (directory)
- Role / title  
- Manager (FK to another employee/contact)  
- Department (or team)  
- Start date  
- Work location  
- Phone (may already exist on contact)  
- Emergency contact  
- Certifications / licenses (list or sub-documents; detail in Phase 9)  
- Employment status: active, leave, terminated  

### 3.2 UI
- Employee list: table or cards with filters (department, status, manager).  
- Employee RecordPage: **Profile** (or Overview) tab showing these fields; edit in place or via form.  
- Optional: org chart or “reporting to” view (later).

### 3.3 Deliverables (Phase 1)
- [ ] Schema/API for all directory fields.  
- [ ] Employee list page (filters, search).  
- [ ] Employee RecordPage — Profile tab.  
- [ ] Manager and department used in list filters and detail.

---

## 4. Phase 2: Employee activity timeline

**Goal:** Performance history and accountability without separate “performance management” software.

### 4.1 Concept
- Reuse existing **Activity Timeline** (or activity log) pattern.  
- When viewing an Employee record, timeline shows events **about or by** that employee.

### 4.2 Events to include
- Tasks completed (by or assigned to employee)  
- Notes added (about employee or by employee)  
- Files uploaded (to employee or by employee)  
- Deals updated (involving employee)  
- Customer messages (assigned to employee)  
- Workflow actions (by employee or affecting employee)  
- Later: attendance, PTO, shifts (Phases 5–6)

### 4.3 Implementation approach
- Ensure activity/audit service can filter by “subject” = employee (and optionally by “actor” = employee).  
- Add employee-scoped activity API or extend existing activity API with `employeeId` (or `contactId` when employee = contact).  
- Employee RecordPage: **Activity** (or **Timeline**) tab that renders this feed.

### 4.4 Deliverables (Phase 2)
- [ ] Activity model/API support for employee-scoped timeline.  
- [ ] Employee RecordPage — Activity/Timeline tab.  
- [ ] Event types above wired into timeline (where they already exist, just filter; where not, add event type).

---

## 5. Phase 3: Onboarding system

**Goal:** Replace Google Drive + email chaos with structured onboarding (tasks + documents + optional workflow).

### 5.1 Concept
- **“Employee Onboarding Template”** (or “Onboarding checklist”): configurable set of tasks + required documents.  
- When a new employee is created (or “Start onboarding” is clicked), system creates tasks and document placeholders from template.

### 5.2 Template contents (examples)
- **Tasks:** sign handbook, upload ID, complete training videos, certifications, set up email, shadow shifts, safety checklist.  
- **Documents:** W-9/W-4, direct deposit form, license photo, insurance.  
- Optional: one workflow instance “Onboarding” with steps that create tasks/documents.

### 5.3 Implementation approach
- **Onboarding template** entity: list of task templates (title, description, due offset, assignee rule) + list of required document types.  
- “Start onboarding” action: create tasks (using existing task API) and optionally “required files” placeholders (using existing file types).  
- Employee RecordPage: **Onboarding** tab showing progress (tasks completed, documents received).

### 5.4 Deliverables (Phase 3)
- [ ] Onboarding template schema and API (CRUD).  
- [ ] “Start onboarding” flow (create tasks + document requests from template).  
- [ ] Employee RecordPage — Onboarding tab (progress, links to tasks/files).  
- [ ] Settings or admin UI to define default onboarding template(s).

---

## 6. Phase 4: Employee document vault

**Goal:** Single place for contracts, licenses, certs, compliance docs — “compliance system” for small teams.

### 6.1 Concept
- **Employee Files** tab on Employee RecordPage.  
- Same file/document system as today, but with **employee-scoped** visibility and **document categories** (e.g. contracts, licenses, training, background checks, performance notes, writeups).

### 6.2 Implementation approach
- Reuse existing file/document model; add `linkedTo: { type: 'employee', id }` (or equivalent) and optional `category` or `fileType`.  
- Define file types or categories for HR (contract, license, certificate, W-4, etc.).  
- Employee RecordPage: **Files** (or **Documents**) tab: upload, list by category, permissions so only appropriate roles see sensitive docs.

### 6.3 Deliverables (Phase 4)
- [ ] File/Document API and schema support for employee-scoped and category.  
- [ ] Employee RecordPage — Files/Documents tab.  
- [ ] Optional: “Request document” from onboarding or manager (link to Phase 3).

---

## 7. Phase 5: Time off / PTO tracking

**Goal:** PTO balance, requests, approval, calendar blocking — no payroll integration yet.

### 7.1 Features
- PTO balance (and optionally sick, unpaid leave) per employee.  
- Employee requests PTO → manager approves/rejects.  
- On approval: create calendar block (reuse existing calendar) so scheduling (Phase 6) respects time off.

### 7.2 Data model
- **PTO balance** (e.g. annual allowance, carried over, used).  
- **Time off request** (employee, dates, type, status: pending/approved/rejected, approver).  
- **Time off event** (approved request → calendar event or “block” so shift assignment can check conflicts).

### 7.3 Implementation approach
- New entities: PTO balance (or part of employee profile), TimeOffRequest, optional TimeOffBlock.  
- Approval: workflow or simple status update; capability `approve_time_off` or similar.  
- Calendar: either create real events (“Out of office”) or a separate “time off” layer that shift UI (Phase 6) consults.

### 7.4 Deliverables (Phase 5)
- [ ] PTO balance and time-off-request schema/API.  
- [ ] Request flow (submit, approve/reject, notifications).  
- [ ] Employee RecordPage — Time off tab (balance, history, request button).  
- [ ] Calendar integration (block or event) for approved time off.

---

## 8. Phase 6: Scheduling / shift management

**Goal:** Assign shifts, see coverage, swaps/coverage requests — replace tools like When I Work for target industries.

### 8.1 Concepts
- **Shifts** (or “shift slots”): time range, location/role, assignable to employee.  
- **Calendar view:** owner/manager assigns employees to shifts; drag-and-drop; see gaps.  
- **Employee view:** see my schedule; request swap; request coverage.

### 8.2 Implementation approach
- Extend **Calendar** (or add “Shifts” layer): events or shift entities with `type: 'shift'`, assignee, location, etc.  
- Shifts are either calendar events with a “shift” type or a separate Shift model linked to calendar for display.  
- Permissions: `manage_schedule`, `view_schedule`, `request_shift_swap`.  
- Employee RecordPage: **Schedule** tab (or link to “My schedule” filtered by employee).

### 8.3 Deliverables (Phase 6)
- [ ] Shift model and API (create, update, assign, list by date range).  
- [ ] Calendar UI: shift view, assign employee, drag to reassign, gap detection.  
- [ ] Employee schedule view and “request swap” / “request coverage” flows (optional MVP: view only).

---

## 9. Phase 7: Manager-assigned tasks (operational management)

**Goal:** “Assigned by manager” tasks tied to employee (and optionally property/client) for training, follow-ups, checklists.

### 9.1 Concept
- Already have tasks; ensure tasks can be **assigned to** an employee and **created by** a manager.  
- Optional: task templates “for new employees” or “for role X.”  
- Link task to employee + optional deal/contact/property for context.

### 9.2 Implementation approach
- Existing task model likely has assignee; add or clarify “created by” and “assigned by” (may already be implicit).  
- Employee RecordPage: **Tasks** tab (tasks assigned to this employee).  
- Optional: “Assign task” from Employee record (pre-fill assignee).

### 9.3 Deliverables (Phase 7)
- [ ] Task API supports filtering by assignee (employee); created-by if needed.  
- [ ] Employee RecordPage — Tasks tab.  
- [ ] Optional: “Assign task” from employee detail.

---

## 10. Phase 8: Announcements / internal messaging

**Goal:** Company-wide or role-based announcements with read receipts; replace light Slack usage.

### 10.1 Features
- Owner/admin posts **announcement** (title, body, optional audience: all vs role/department).  
- Employees see announcements (in-app or digest); **acknowledge** (read receipt).  
- Optional: schedule publish, expiry.

### 10.2 Implementation approach
- New entity: Announcement (org-scoped, audience, body, publishedAt, optional expiresAt).  
- Acknowledgment: AnnouncementRead or similar (user, announcement, readAt).  
- UI: “Announcements” area (dashboard widget, dedicated page, or both); list + detail; “Mark as read” / acknowledge.

### 10.3 Deliverables (Phase 8)
- [ ] Announcement schema and API.  
- [ ] Announcements list/detail and acknowledge flow.  
- [ ] Audience targeting (all vs role/department) and permissions.

---

## 11. Phase 9: Training and certification tracking

**Goal:** Track certifications/licenses and expiry; auto-notify employee + manager (workflow).

### 11.1 Concept
- On Employee record: **Certifications / Licenses** (name, issuer, expiry date, optional file).  
- Workflow or scheduled job: “Certification X expires in 30 days” → notify employee and manager (and optionally create task).

### 11.2 Implementation approach
- Employee profile: list of certifications (name, expiry, document link).  
- Optional: reuse “Employee Files” with category “certification” and an expiry date field.  
- Workflow template or cron: query expiring certs; send notification and optionally create “Renew certification” task.

### 11.3 Deliverables (Phase 9)
- [ ] Certification/license sub-model or file type with expiry.  
- [ ] Employee RecordPage — Certifications tab (list, add, edit, expiry).  
- [ ] Expiry workflow or job + notifications (and optional task).

---

## 12. Phase 10: Simple performance notes

**Goal:** Timestamped manager notes (compliment, incident, warning, coaching) for HR documentation.

### 12.1 Concept
- **Performance note** (or “HR note”): manager adds a note about an employee; type (e.g. compliment, incident, warning, coaching); private/sensitive; timestamp.  
- Shown in Employee RecordPage (e.g. **Notes** or **Performance** tab), with access control.

### 12.2 Implementation approach
- New entity: EmployeeNote (or PerformanceNote): employee, author, type, content, createdAt.  
- Permissions: only managers/HR can create; only appropriate roles can view.  
- Employee RecordPage: Notes tab (list, add, filter by type).

### 12.3 Deliverables (Phase 10)
- [ ] Employee note schema and API.  
- [ ] Employee RecordPage — Notes/Performance tab.  
- [ ] Note types and permissions.

---

## 13. Cross-cutting and order of work

### 13.1 Suggested implementation order
1. **Phase 0** — Foundation (Employee record type + permissions).  
2. **Phase 1** — Employee directory (list + Profile tab).  
3. **Phase 2** — Activity timeline (reuse existing; employee-scoped).  
4. **Phase 4** — Document vault (employee files tab) — unblocks onboarding docs.  
5. **Phase 3** — Onboarding (templates + tasks + doc requests).  
6. **Phase 7** — Manager-assigned tasks (Tasks tab).  
7. **Phase 10** — Performance notes (lightweight and high value).  
8. **Phase 9** — Certifications + expiry workflow.  
9. **Phase 5** — PTO tracking.  
10. **Phase 6** — Scheduling/shifts.  
11. **Phase 8** — Announcements.

(Order can change based on priority; e.g. scheduling before PTO if target industry is shift-heavy.)

### 13.2 Shared UI patterns
- Every new “HR” feature that is employee-centric = **tab or section on Employee RecordPage**.  
- Reuse: PageSectionPage, PageHeader, FilterBar, Card, Button, Modal, Form components, design tokens (dark mode).  
- List pages: same table/card patterns as Contacts, Deals, Invoices.

### 13.3 API and schema principles
- REST or existing API style; consistent with contacts/tasks/files.  
- Org-scoped data; role/capability checks on every HR endpoint.  
- Audit log: important HR actions (document access, note added, PTO approved, etc.) for compliance.

### 13.4 What we are not building (recap)
- Payroll runs, tax filing, benefits enrollment, healthcare management.  
- Deep performance review cycles or 360 feedback.  
- Full org-chart / succession planning.  
Plan for future **integrations** (e.g. payroll export or sync) without building payroll itself.

---

## 14. Pricing and positioning (for product/marketing)

- Positioning shift: from “CRM” to **“Business Operations Platform”** (or “Team Operations”).  
- Value: replaces scheduling tools, HR trackers, onboarding tools, training tracking.  
- Pricing: consider tier that includes “Team/HR” features (e.g. $99–$199) with clear caps (e.g. number of employees or PTO/scheduling features).  
- Document in product roadmap; not part of technical implementation plan.

---

## 15. Next steps (when ready to implement)

1. **Stakeholder alignment** on Phase 0 choice (Employee = Contact vs separate Employee).  
2. **Create tickets** from Phase 0 deliverables, then Phase 1, etc.  
3. **Define OpenAPI/schema** for new entities (Employee if separate, OnboardingTemplate, TimeOffRequest, Shift, Announcement, EmployeeNote, Certification).  
4. **Implement Phase 0**; then iterate through phases with small, shippable increments.  
5. **Revisit this plan** after Phase 2 or 3 to adjust order and scope based on feedback and target industries.
