# Client Portal Implementation Tracker

This document tracks the implementation status of the client portal feature, comparing the settings UI (`/settings/portal`) with actual backend functionality.

---

## Settings Page Tabs Overview

### 1. General Tab

| UI Element | Backend Status | Notes |
|-----------|----------------|-------|
| Enable Portal toggle | ✅ Wired | `portalConfig.enabled` stored & used |
| Portal URL display | ✅ Wired | Computed from subdomain/customDomain |
| Subdomain input | ✅ Wired | `portalConfig.subdomain` saved |
| Custom Domain | ⚠️ Partial | Schema exists, but **no DNS/SSL verification** |

### 2. Features Tab

| UI Element | Backend Status | Notes |
|-----------|----------------|-------|
| Documents toggle | ✅ Wired | `portalConfig.features.documents` - **Now enforced in portal UI** |
| Schedule toggle | ✅ Wired | `portalConfig.features.schedule` - **Now enforced in portal UI** |
| Messages toggle | ✅ Wired | `portalConfig.features.messages` - **Now enforced in portal UI** |
| Invoices toggle | ✅ Wired | `portalConfig.features.invoices` - **Now enforced in portal UI** |
| Assets toggle | ✅ Wired | `portalConfig.features.assets` - **Now enforced in portal UI** |
| Forms toggle | ⚠️ Schema only | `portalConfig.features.forms` - **no portal forms page/API** |

### 3. Branding Tab

| UI Element | Backend Status | Notes |
|-----------|----------------|-------|
| Welcome Title | ✅ Wired | `portalConfig.branding.welcomeTitle` |
| Welcome Message | ✅ Wired | `portalConfig.branding.welcomeMessage` |
| Logo Position | ✅ Wired | `portalConfig.branding.logoPosition` |
| Show Powered By | ✅ Wired | `portalConfig.branding.showPoweredBy` |
| Custom CSS | ⚠️ Schema only | Not in UI, not applied in portal |
| Logo Upload | ❌ Missing | No upload UI, uses org branding |
| Primary Color | ❌ Missing | Not in settings UI (org branding only) |

### 4. Notifications Tab

| UI Element | Backend Status | Notes |
|-----------|----------------|-------|
| Welcome Email | ✅ Wired | Sends on user create |
| Access Code Email | ✅ Wired | Sends on resend |
| New Document | ✅ Wired | **Now triggers portal notification email** |
| New Invoice | ✅ Wired | **Now triggers portal notification email** |
| Event Reminder | ⚠️ Schema only | Toggle saves, needs scheduled job |
| New Message | ✅ Wired | **Now triggers portal notification email** |

### 5. Security Tab

| UI Element | Backend Status | Notes |
|-----------|----------------|-------|
| Session Timeout | ✅ Wired | **Now enforced in JWT token generation** |
| Allow Self Registration | ✅ Wired | **New `/portal/auth/register` endpoint** |
| Auto-create on Contact | ✅ Wired | **Now hooks into contact creation** |

### 6. Portal Users Tab

| UI Element | Backend Status | Notes |
|-----------|----------------|-------|
| User list | ✅ Wired | Lists ExternalUsers |
| Invite Contact modal | ✅ Wired | Creates ExternalUser, sends email |
| Activate/Deactivate | ✅ Wired | Status update works |
| Resend Access Code | ✅ Wired | Generates new code, sends email |
| Delete User | ✅ Wired | Removes ExternalUser |
| Portal Role selection | ✅ Wired | **Portal roles now managed in Settings > Roles** |

---

## Implementation Tasks

### ✅ Completed

- [x] **1. Enforce feature toggles in portal pages**
  - Features are now passed to frontend on login
  - `PortalLayout` filters navigation based on both features AND capabilities
  - Files modified: `portal.service.ts`, `portal.routes.ts`, `portalAuthStore.ts`, `PortalLayout.tsx`

- [x] **2. Portal notifications triggered**
  - New document notifications sent when portal-visible docs uploaded
  - New invoice notifications sent when invoice is sent to client
  - New message notifications sent when messages are sent to contacts
  - Files modified: `document.service.ts`, `financial.service.ts`, `communication.service.ts`, `portal.service.ts`

- [x] **3. Self-registration endpoint**
  - New `POST /portal/auth/register` endpoint
  - Creates Contact + ExternalUser if `allowSelfRegistration` is enabled
  - Sends welcome email with access code
  - Files modified: `portal.routes.ts`, `portal.service.ts`

- [x] **4. Auto-create portal user on contact create**
  - Hooks into `ContactService.create()`
  - Checks `portalConfig.autoCreateOnContactCreate` setting
  - Creates ExternalUser automatically for contacts with email
  - Files modified: `contact.service.ts`

- [x] **5. Session timeout enforcement**
  - `sessionTimeoutMinutes` from portal config is used for JWT expiry
  - Access token limited to 1 hour max, refresh token uses full timeout
  - Files modified: `portal.service.ts`

- [x] **6. Portal role management UI**
  - Added "Portal Roles" tab to Settings > Roles page
  - Portal roles have limited capability set (view_documents, view_schedule, etc.)
  - Create/edit/delete portal roles separately from internal roles
  - Files modified: `RolesSettingsPage.tsx`, `settings.api.ts`

### 🟡 Medium Priority (Enhanced Functionality)

- [ ] **7. Forms feature**
  - `features.forms` toggle exists but no `PortalFormsPage` or `/portal/forms` API
  - Build entire forms submission flow for portal users
  - Files: New `PortalFormsPage.tsx`, new API routes

- [ ] **8. Custom CSS application**
  - `branding.customCss` field exists but not applied anywhere
  - Inject custom CSS in `PortalLayout`
  - Files: `packages/web/src/components/layouts/PortalLayout.tsx`

- [ ] **9. Branding (Logo/Colors) in portal settings**
  - Portal uses org branding, but no dedicated upload/color picker in portal settings
  - Add logo upload + color picker to branding tab
  - Files: `packages/web/src/pages/settings/PortalSettingsPage.tsx`

- [ ] **10. Event reminder scheduled job**
  - Toggle saves but no cron job to send reminders
  - Need scheduled task to check upcoming events and send notifications
  - Files: New job handler in `packages/api/src/jobs/`

### 🟢 Nice to Have

- [ ] **11. Custom domain verification**
  - Can enter custom domain but no DNS verification or SSL provisioning
  - Add DNS TXT record verification + routing setup
  - Files: New verification service, `portalConfig.service.ts`

- [ ] **12. Portal analytics/activity log**
  - Stats show user counts but no detailed activity log
  - Add recent logins, document views, etc.
  - Files: `packages/api/src/services/portalConfig.service.ts`, new UI component

- [ ] **13. Message reply from portal**
  - Portal users can view messages but no reply UI
  - Add reply functionality to `PortalMessagesPage`
  - Files: `packages/web/src/pages/portal/PortalMessagesPage.tsx`, portal API

---

## Priority Order for Implementation

| Priority | Item | Effort | Status |
|----------|------|--------|--------|
| 1 | Enforce feature toggles in portal pages | Small | ✅ Complete |
| 2 | Auto-create portal user on contact create | Small | ✅ Complete |
| 3 | Session timeout enforcement | Small | ✅ Complete |
| 4 | Self-registration endpoint | Medium | ✅ Complete |
| 5 | Notification triggers (document, invoice, message) | Medium | ✅ Complete |
| 6 | Portal role management UI | Medium | ✅ Complete |
| 7 | Event reminder scheduled job | Medium | ⬜ Not Started |
| 8 | Forms feature | Large | ⬜ Not Started |

---

## Architecture Reference

### Key Files

**Frontend (packages/web/src):**
- `pages/settings/PortalSettingsPage.tsx` - Admin portal settings
- `pages/settings/RolesSettingsPage.tsx` - Role management (internal + portal roles)
- `pages/portal/*.tsx` - Client-facing portal pages
- `services/portalConfig.api.ts` - Admin API hooks
- `services/portal.api.ts` - Portal user API hooks
- `stores/portalAuthStore.ts` - Portal auth state (includes features)
- `components/layouts/PortalLayout.tsx` - Portal layout wrapper (feature filtering)

**Backend (packages/api/src):**
- `routes/portalConfig.routes.ts` - Admin endpoints
- `routes/portal.routes.ts` - Portal user endpoints (includes self-registration)
- `services/portalConfig.service.ts` - Admin business logic
- `services/portal.service.ts` - Portal user business logic (notifications, self-reg)
- `services/contact.service.ts` - Contact creation (auto-creates portal user)
- `services/document.service.ts` - Document creation (portal notification)
- `services/financial.service.ts` - Invoice sending (portal notification)
- `services/communication.service.ts` - Message sending (portal notification)
- `models/schemas/portalConfig.schema.ts` - Config schema
- `models/schemas/externalUser.schema.ts` - Portal user schema

### Database Models

- **PortalConfig** - Organization-level portal settings
- **ExternalUser** - Portal user accounts (linked to Contact)
- **Role** - Roles with `isPortalRole` flag for portal-specific roles
- **Contact** - Customer records that can have portal access

---

## Portal User Flow

1. **Admin invites contact** → Creates ExternalUser, sends welcome email with access code
2. **OR Auto-creation** → Contact created with email → ExternalUser auto-created (if enabled)
3. **OR Self-registration** → User registers at `/portal/auth/register` → Creates Contact + ExternalUser
4. **User logs in** → Email + 4-digit access code → Gets JWT with session timeout from config
5. **Portal navigation** → Shows only features enabled in portal config AND user has capability for
6. **Notifications** → User gets emails when new documents/invoices/messages are created for them

---

## Notes

- Portal users authenticate via 4-digit access codes (not passwords)
- Access codes expire after 24 hours by default
- Portal users are linked to Contacts via `contactId`
- Multi-organization support: one email can have portal access to multiple orgs
- Capabilities are checked fresh on each request (not cached in JWT)
- Features (what's enabled for the portal) AND capabilities (what the user's role allows) both filter navigation

---

*Last updated: 2024*
