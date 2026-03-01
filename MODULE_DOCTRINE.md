# Module architecture doctrine

**We are not building a CRM. We are building a modular business operating system. CRM is a preset, not a product.**

---

## Core principle

Everything that represents business data is a **Module**. Contacts, Assets, Deals, Invoices, etc. are **pre-installed modules (presets)**, not separate systems. The platform is a **Module Engine**.

- **Modules** = nouns (data)
- **Actions** = verbs (things you do)
- **Automations** = rules (when X, do Y)

---

## Rules (do not violate)

### 1. Sidebar “Modules” = enabled data modules only

- **Do not show disabled presets in the sidebar.**
- Sidebar “Modules” section = enabled data modules (from module config + custom modules).
- Preset Library (in settings) = potential modules.
- Records = cross-module view.

### 2. Calendar is not a module

- Calendar is a **view over records** (Tasks, Events, Appointments).
- It is not a data store. Do not treat it as a module.

### 3. Documents never own relationships

- Documents are a module, but they **never own relationships**.
- They are always **attached to another record** (Contact, Asset, Invoice, etc.).

### 4. Record click = detail only

- **Clicking a record in Records must always take you to a record detail view.**
- If a module does not yet have a detail page, the record row is **non-clickable** with tooltip: *"Detail view coming soon."*
- Do not link to a list page when the user clicked a specific record.

### 5. Module enable / disable

- **Disabling a module never deletes data.**
- Disabled modules disappear from the sidebar.
- Disabled modules remain visible in Records (read-only).
- When a user visits a disabled module’s URL (e.g. /custom/foo), show a read-only view: data loads, no create/edit/delete.

---

## What is not a module

- Users, Roles/Permissions, Views, Dashboards, Reports, Automations (as config), Integrations, Notifications.

**Litmus test:** “If this disappeared tomorrow, would the business lose historical truth?”  
Yes → Module. No → Not a module.

---

## For new devs

- No module is “special”; no hard-coded CRM logic; no industry forks.
- Presets are templates/config, not privileged code paths.
- Every industry is a **configuration**, not a fork.

---

## Record detail (system primitive)

There are **no module-specific detail pages**. There is **one** record detail experience, parameterized by module schema and configuration. Every record must have a stable, predictable detail view. See **[RECORD_DETAIL_INVARIANT.md](./RECORD_DETAIL_INVARIANT.md)** for the full spec (canonical sections, rules, rollout).
