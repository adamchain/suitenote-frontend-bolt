# UI Refactor Plan — Shared Components & CSS Reduction

**Goal:** Use shared layout and UI components everywhere so we can delete as much custom CSS and inline styling as possible. Focus on functionality first; one design language.

---

## Implementation status (last updated)

**Design System layer (`src/ui/`) — Grok-style:**
- **Theme:** `src/ui/theme/theme.css` defines `--sn-*` tokens (bg-main, bg-panel, bg-card, accent, radii, spacing, shadows). Imported once in `main.tsx`.
- **12 core components** (modules consume these; no inline styles in modules):
  - **Layout:** `AppShell`, `ModulePage` (`src/ui/layout/`)
  - **Components:** `Card`, `Button`, `Table`, `Dropdown`, `Badge`, `Avatar`, `EmptyState` (`src/ui/components/`)
  - **Form:** `Input`, `FieldGroup` (`src/ui/form/`)
  - **Feedback:** `Modal` (`src/ui/feedback/`)
- **CSS:** `src/styles/layout/` (shell.css, page.css), `src/styles/components/` (card, button, table, dropdown, badge, avatar, empty-state), `src/styles/form/` (input, field-group), `src/styles/feedback/` (modal.css).
- **Usage:** `import { Card, Button, ModulePage } from '@/ui';` — migrate modules to use these and remove inline CSS.

**Done:**
- **ModulePage** now supports `backLink` for forms/detail back navigation.
- **Phase 1 — Migrated to ModulePage:** FormSubmissionsPage, TimeOffListPage, GoalsListPage, DepartmentsListPage, EmployeesListPage, HRDashboardPage (stats in subtitle), RecruitingDashboardPage, PipelinePage, PerformanceDashboardPage, OrgChartPage, CalculatorPage, ActivityPage, RecordsPage, HelpPage, MigratePage, TasksPage, WorkflowsPage, Appointments ServicesPage, ProvidersPage, BookingSettingsPage. All use shared FilterBar in toolbar where applicable and ContentListPanel for list/table content.
- **Phase 2 — Hex → tokens:** ModulePage, PageHeader, PageHeaderTab, PageHeaderAction, ContentListPanel, FilterBar use theme tokens (`border-border`, `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `bg-primary/10`) instead of `#E8F1FF`, `#F5F9FF`, `#202244`, `#545454`, `#0961F5`. `index.css` `.content-panel`, `.content-panel-row`, `.content-panel-heading`, `.content-panel-meta` now use `hsl(var(--card))`, `hsl(var(--border))`, `hsl(var(--foreground))`, `hsl(var(--muted-foreground))`.
- **CSS:** Consolidated content-panel styles in `index.css` (single theme-aware block; removed duplicate dark overrides). `.card` and `.card-title` / `.card-description` now use `hsl(var(--border))`, `hsl(var(--card))`, `hsl(var(--foreground))`, `hsl(var(--muted-foreground))`.
- **Page styles aligned to shared modals:** List and detail pages now use the same design tokens as Modal/ContentListPanel (e.g. `border-border`, `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `bg-muted`, `bg-primary/10`). Updated: ProjectsListPage, CalendarPage, ContactsListPage, TasksListPage, MeetingsListPage, LeadDetailPage, InvoicesListPage, FinancialsPage, DashboardPage (stat cards → card style), TaskDetailPage. ContentCardTitle/ContentCardMeta use Tailwind tokens directly.
- **Shared header/toolbar bar (fortune-toolbar style):** Every page uses the same bar style as the spreadsheets page: `flex items-center justify-between px-3 py-1.5 border-b border-border bg-card shrink-0`. **PageSectionHeaderBar** (and exported **PAGE_BAR_CLASS**) is the single source of truth. **PageHeader** uses it for the main header bar; **ModulePage** uses **PageSectionHeaderBar** for the toolbar row (tabs + FilterBar). SpreadsheetEditorPage, DocEditorPage, and TasksListPage custom toolbar rows use **PageSectionHeaderBar**. Toolbar rows site-wide now look identical.

**Remaining (optional):**
- Migrate remaining detail/settings pages (ProfilePage, CreateDepartmentPage, CreateEmployeePage, EditEmployeePage, EmployeeDetailPage, TimeOffCalendarPage, InvoiceDetailPage, MeetingDetailPage, etc.) to ModulePage where it fits.
- FinancialsPage: replace repeated `bg-card rounded-xl border border-border` with ContentListPanel or Card.
- Phase 3–5: Remove unused global classes from `index.css` (e.g. `.card-spotify*`, `.card-emerald`, etc.) after confirming no usages; consolidate modal/sidebar styles into components.

---

## 1. Shared components (use these)

| Component | Location | Use for |
|-----------|----------|---------|
| **ModulePage** | `components/modules/_shared/ModulePage.tsx` | All list/detail module pages: header + optional tabs + toolbar row + content area. Prefer over raw `PageSectionPage` + `PageHeader` for any module list. |
| **PageSectionPage** | `components/page-sections/PageSectionPage.tsx` | Root full-height wrapper only when you need a custom layout (e.g. settings, wizards). For module lists → use **ModulePage** instead. |
| **PageHeader** | `components/page-sections/PageHeader.tsx` | Title, subtitle, actions, tabs, toolbar. Use via **ModulePage** (which includes it) or standalone on non-module pages. Uses **PAGE_BAR_CLASS** (same bar style as spreadsheets). |
| **PageSectionHeaderBar** | `components/page-sections/PageSectionHeaderBar.tsx` | Shared header/toolbar bar: `flex items-center justify-between px-3 py-1.5 border-b border-border bg-card shrink-0`. Use for any toolbar row so every page looks like spreadsheets (fortune-toolbar). **PAGE_BAR_CLASS** exported for raw use. |
| **PageHeaderTabs / Tab / Action** | same | Tabs and action buttons in header. |
| **FilterBar** | `components/ui/FilterBar.tsx` | Search, selects, view toggle (grid/list), spacer. Pass as `ModulePage` `toolbar` prop. |
| **ContentListPanel** | `components/ui/ContentListPanel.tsx` | Single white/card panel for list or grid container (border, radius, shadow). Use for any list/table/card grid. |
| **ContentCard** | same | Single card in grid view; use **ContentCardTitle** / **ContentCardMeta** for text. |
| **RightDrawer** | `components/ui/RightDrawer.tsx` | Detail slide-over. Use **DrawerSection** / **DrawerField** inside. Domain drawers (TaskDrawer, ContactDrawer, etc.) already use it. |
| **Modal** | `components/ui/Modal.tsx` | All dialogs (create, edit, confirm). Use **ModalHeader**, **ModalTitle**, **ModalBody**, **ModalFooter** where applicable. |
| **ConfirmDialog** | `components/ui/ConfirmDialog.tsx` | Delete / destructive confirmations. |
| **EmptyState** | `components/ui/EmptyState.tsx` | No data / no results. |
| **Button** | `components/ui/Button.tsx` | Primary actions (variants: primary, outline, ghost). |
| **Card** | `components/ui/Card.tsx` | Generic card when not a list item (e.g. dashboard tiles). Prefer **ContentListPanel** / **ContentCard** for list content. |
| **DataTable** | `components/ui/DataTable.tsx` | Table with sorting/loading when list is table-shaped. Can sit inside **ContentListPanel**. |
| **SubToolbar** | `components/ui/SubToolbar.tsx` | Optional second toolbar row; use sparingly. |

**Do not:** Build custom page chrome (header + toolbar + content wrapper), custom filter rows, or custom card/panel wrappers. Use the above so we can remove duplicate CSS.

---

## 2. Page-by-page refactor checklist

### 2.1 Module list pages (21 modules — Features list)

| Page | Layout | Toolbar | List/Cards | Drawer/Modal | Action |
|------|--------|---------|------------|--------------|--------|
| **Contacts** | ✅ ModulePage | ✅ FilterBar | ✅ ContentListPanel | ✅ ContactDrawer, modals | Done. |
| **CRM** | ✅ ModulePage | — | Custom kanban/tabs | Modal, LeadDetail | Keep; consider ContentListPanel for lead list tables if any. |
| **Emails** | ✅ ModulePage | — | Custom thread list | ✅ EmailDrawer, Modal | Ensure all modals use shared Modal. |
| **Messages** | ✅ ModulePage | — | Custom | Modal | Use shared Modal for CreateChannelModal, NewDMModal, InviteMembersModal. |
| **Forms** | ✅ ModulePage | — | — | — | Done. |
| **Portal** | Different (client-facing) | — | — | — | Skip for this pass. |
| **Signatures** | ✅ ModulePage | — | — | — | Done. |
| **Appointments** | ✅ ModulePage | — | Custom | Modal, ConfirmDialog | Done. |
| **Calendar** | ✅ ModulePage | — | Custom | EventDrawer | Done. |
| **Meetings** | ✅ ModulePage | — | — | MeetingDrawer | Done. |
| **Tasks** | ✅ ModulePage | ✅ FilterBar | ✅ ContentListPanel | TaskDrawer, modals | Done. |
| **Projects** | ✅ ModulePage | — | ✅ ContentListPanel | ProjectDrawer | Done. |
| **Tickets** | ✅ ModulePage | — | ✅ ContentListPanel | TicketDrawer, Modal | TicketSettingsModal → ensure uses shared Modal. |
| **Workflows** | ✅ ModulePage | — | — | — | Done. |
| **Assets** | ✅ ModulePage | — | Custom tabs/dashboards | — | Tab content can use ContentListPanel for asset list sections. |
| **Files** | ✅ ModulePage | ✅ FilterBar | Custom browser | FileDrawer, modals | Done. |
| **Tools** | — | — | — | — | Calculator etc.: use ModulePage or PageSectionPage + PageHeader. |
| **Dashboard** | — | — | — | — | Keep custom; use Card / ContentCard for tiles where it fits. |
| **Invoices** | ✅ ModulePage | ✅ FilterBar | ✅ ContentListPanel | InvoiceDrawer, Modal | Done. |
| **Financials** | ✅ ModulePage | — | Custom cards/tables | — | Replace repeated `bg-card rounded-xl border border-border` with ContentListPanel or Card. |
| **Reports** | ✅ ModulePage | — | — | — | Done. |
| **Documents** | ✅ ModulePage | ✅ FilterBar | ✅ ContentListPanel | UploadDocumentModal | Done. |
| **Spreadsheets** | ✅ ModulePage | ✅ FilterBar | ✅ ContentListPanel | Modal | Done. |
| **Custom modules** | ✅ ModulePage | — | DataTable in panel | Modal, ConfirmDialog | Wrap DataTable in ContentListPanel if not already. |

### 2.2 Pages migrated to ModulePage (done)

| Page | Status |
|------|--------|
| FormSubmissionsPage | ✅ ModulePage, FilterBar, ContentListPanel, RightDrawer |
| TimeOffListPage | ✅ ModulePage, FilterBar, ContentListPanel |
| GoalsListPage | ✅ ModulePage, FilterBar, ContentListPanel |
| DepartmentsListPage | ✅ ModulePage, FilterBar |
| EmployeesListPage | ✅ ModulePage, FilterBar, ContentListPanel |
| HRDashboardPage | ✅ ModulePage (stats in subtitle) |
| RecruitingDashboardPage | ✅ ModulePage |
| PipelinePage | ✅ ModulePage |
| PerformanceDashboardPage | ✅ ModulePage |
| OrgChartPage | ✅ ModulePage |
| CalculatorPage | ✅ ModulePage |
| ActivityPage | ✅ ModulePage, FilterBar |
| RecordsPage | ✅ ModulePage |
| HelpPage | ✅ ModulePage |
| MigratePage | ✅ ModulePage |
| TasksPage | ✅ ModulePage |
| WorkflowsPage | ✅ ModulePage |
| Appointments – ServicesPage | ✅ ModulePage, tabs, backLink |
| Appointments – ProvidersPage | ✅ ModulePage, backLink |
| Appointments – BookingSettingsPage | ✅ ModulePage, backLink |

### 2.3 Pages still on PageSectionPage (optional next)

| Page | Refactor |
|------|----------|
| **ModulesSettingsPage** | Option: Use ModulePage for consistent chrome. |
| **TimeOffCalendarPage** | Option: ModulePage if layout fits. |
| **CreateDepartmentPage**, **EditEmployeePage**, **CreateEmployeePage**, **EmployeeDetailPage** | Keep or use ModulePage. |
| **ProfilePage** | Keep; use shared form components. |
| **InvoiceDetailPage**, **MeetingDetailPage**, **CustomRecordDetailPage** | Keep detail layout; use Modal/ConfirmDialog. |

### 2.4 Settings pages

- Prefer one pattern: either **ModulePage** (title + tabs in header + content) or **PageSectionPage** + **PageHeader** consistently.
- Replace custom cards/panels with **Card** or **ContentListPanel**.
- All dialogs → **Modal** or **ConfirmDialog**.
- **ContactTypesSettingsPage**, **PortalSettingsPage**, **PipelineStagesSettingsPage**, **RolesSettingsPage**, **TeamSettingsPage**, **BillingSettingsPage**, **BrandingSettingsPage**, **IntegrationsSettingsPage**, **NotificationsSettingsPage**, **OrganizationSettingsPage**, **PaymentsSettingsPage**, **UsersSettingsPage**, **AIAssistantPage**, **ComingSoonSettingsPage**: audit each for custom panels and modals; standardize on shared components.

### 2.5 Other (onboarding, portal, auth, marketing)

- **Onboarding steps**: Keep step layout; use **Button**, **Card**, **Modal** where applicable; avoid new one-off panel classes.
- **Portal pages**: Different product surface; minimal change unless you want to reuse **Modal** / **ConfirmDialog**.
- **Auth (Login, AcceptInvite, AdminLogin)**: Keep layout; use shared **Button**, **Input**, **Modal**.
- **Landing, Pricing, About, Terms, Privacy**: Use shared **Button** / **Card** where it fits; no need to force ModulePage.

---

## 3. CSS removal plan

### 3.1 Replace hardcoded hex with design tokens

Pages still use `#E8F1FF`, `#F5F9FF`, `#202244`, `#545454`, `#0961F5` in `className`. Replace with Tailwind theme or CSS variables:

- `#E8F1FF` (border/divide) → `border-border` or `divide-border` (ensure `--border` is set).
- `#F5F9FF` (light blue bg) → e.g. `bg-muted/30` or a new token `--panel-toolbar-bg` if you want to keep the tint.
- `#202244` (heading text) → `text-foreground`.
- `#545454` (meta text) → `text-muted-foreground`.
- `#0961F5` (primary blue) → `primary` or `text-primary`.

**Files to update:** TasksListPage, CalendarPage, ContactsListPage, ProjectsListPage, CRMPage, MeetingsListPage, LeadDetailPage, and any other that still use these hex values in `className`.

### 3.2 index.css — classes to remove or replace

Once pages use shared components, many global classes become redundant. Prefer **deleting** or **folding into components** so the same styles live in one place.

| Section | Classes | Action |
|---------|---------|--------|
| **Card** | `.card`, `.card-header`, `.card-title`, `.card-description`, `.card-content`, `.card-footer` | Keep only if **Card.tsx** uses them; otherwise use Tailwind in Card and delete. |
| **Content panel** | `.content-panel`, `.content-panel-row`, `.content-panel-heading`, `.content-panel-meta` | Keep: used by **ContentListPanel** / **ContentCard** and list rows. Option: move into component scoped CSS or keep as minimal utilities. |
| **Card variants** | `.card-hover`, `.card-interactive`, `.card-spotify`, `.card-spotify-title`, `.card-spotify-image`, `.card-emerald`, … (all `.card-*` colors) | Remove if unused. If used, replace with Tailwind or a single `.card-variant-*` that uses CSS variables. |
| **Headers** | `.page-title`, `.section-title`, `.page-header-bar`, `.teams-header-bar`, `.header`, `.header-icon-button`, `.header-nav-btn`, `.header-search` | Remove if all pages use **PageHeader** / **ModulePage**. Otherwise keep only what’s still referenced. |
| **Tables** | `.table`, `.table-header`, `.table-row`, `.table-head`, `.table-cell`, `.table-caption` | Remove if **DataTable** and list tables use Tailwind or ContentListPanel; else keep minimal set. |
| **Badges** | `.badge`, `.badge-default`, `.badge-primary`, … | Prefer **Badge** component; remove duplicate classes or keep one source (e.g. Badge.tsx). |
| **Glass / stat** | `.glass-card`, `.glass-card-hover`, `.stat-card-dark`, `.stat-card-icon`, `.stat-card-icon-*` | Remove if dashboards use **Card** or **ContentListPanel**; or keep one small set and use in a shared **StatCard** component. |
| **Sidebar** | `.sidebar`, `.sidebar-header`, `.sidebar-content`, `.sidebar-menu-button`, `.teams-nav-item`, `.sidebar-item`, `.teams-channel-item` | Keep only what the actual **Sidebar** component uses; delete the rest. |
| **Tabs** | `.tab-list`, `.tab-trigger` | Prefer **Tabs** (e.g. Radix) or **PageHeaderTabs**; remove if unused. |
| **Dropdowns** | `.dropdown-menu`, `.dropdown-item`, `.dropdown-item-danger`, `.dropdown-separator`, `.dropdown-label` | Keep only if **Dropdown** component uses them; else use component styles. |
| **Modals** | `.modal-overlay`, `.modal-content`, `.modal-header`, `.modal-title`, `.modal-description`, `.modal-body`, `.modal-footer`, `.modal-close` | Prefer **Modal.tsx** to own all modal styles; remove global modal classes if Modal doesn’t use them. |
| **Activity** | `.activity-item` | Replace with list row in **ContentListPanel** or a small shared **ActivityItem** component. |
| **Action bar** | `.action-bar`, `.action-bar-item` | Replace with **FilterBar** or toolbar in **ModulePage**; remove. |
| **Search** | `.search-input` | **FilterBar.Search** owns search styling; remove. |
| **Links** | `.link` | Use Tailwind `text-primary hover:underline` or keep one utility. |
| **App/quick cards** | `.app-card`, `.quick-card` | Replace with **ContentCard** or **Card**; remove. |
| **Stat cards** | `.stat-card`, `.stat-card-danger` | Replace with **Card** + Tailwind; remove. |
| **Topbar** | `.topbar`, `.topbar-icon-btn`, `.topbar-btn-primary`, `.topbar-btn-ghost` | Keep only if **TopBar** / layout uses them; else remove. |
| **Page layout** | `.page-content`, `.page-toolbar` | **ModulePage** provides layout; remove. |
| **Semantic (sn-*)** | `.sn-panel`, `.sn-panel-hover`, `.sn-row`, `.sn-toolbar`, `.sn-section-title` | Replace usages with **ContentListPanel** / **FilterBar** / shared components; then remove. |
| **Filter chip** | `.filter-chip` | Use **FilterBar** or a small **Chip** component; remove. |
| **View toggle** | `.view-toggle`, `.view-toggle-btn` | **FilterBar.ViewToggle** owns this; remove. |
| **Grok / minimalist** | `.card-minimalist*`, `.panel-gray`, `.section-header-minimalist`, `.list-item-minimalist`, `.table-header-minimalist`, `.label-minimalist`, `.metric-card-minimalist`, `.action-btn-minimalist*`, `.badge-minimalist*`, `.content-area-gray` | Audit usage; replace with shared components + Tailwind; remove. |
| **Doc editor** | `.page-canvas`, `.doc-toolbar`, etc. | Keep only in doc-editor scope; don’t use in list/dashboard pages. |

### 3.3 Inline Tailwind to reduce

- Repeated strings like `bg-card rounded-xl border border-border p-4` → use **ContentListPanel** or **Card** (with a `className` for padding).
- Repeated `flex items-center gap-2` for toolbar rows → **FilterBar** or **ModulePage** toolbar.
- Long `className` for buttons → **Button** with `variant` / `size`.

### 3.4 Suggested order for CSS cleanup

1. **Phase 1 – Use shared layout everywhere**  
   Migrate remaining list/detail pages to **ModulePage**, **ContentListPanel**, **FilterBar**, **Modal**, **ConfirmDialog**. No new CSS yet; just swap components.

2. **Phase 2 – Replace hex with tokens**  
   Grep for `#E8F1FF`, `#F5F9FF`, `#202244`, `#545454`, `#0961F5` and replace with theme/tailwind tokens.

3. **Phase 3 – Remove unused global classes**  
   After Phase 1, grep for each `.page-header-bar`, `.table-header`, `.card-spotify`, etc. If unused, delete from `index.css`.

4. **Phase 4 – Consolidate card/panel styles**  
   Keep **ContentListPanel** / **ContentCard** and **Card** as the only panel/card patterns; delete `.card-hover`, `.card-interactive`, `.glass-card`, `.stat-card*`, `.app-card`, `.quick-card`, `.sn-panel`, `.card-minimalist*`, `.metric-card-minimalist`, etc., once usages are replaced.

5. **Phase 5 – Sidebar / topbar / modals**  
   Ensure **Sidebar**, **TopBar**, and **Modal** components own their styles; remove any duplicate global modal/sidebar/topbar classes.

---

## 4. Summary

- **Layout:** Prefer **ModulePage** for all module list/detail pages; **PageSectionPage** + **PageHeader** only for non-module flows (settings, onboarding, auth).
- **Toolbar/filters:** **FilterBar** in **ModulePage** `toolbar`; no custom filter rows.
- **Lists/tables/cards:** **ContentListPanel** + **ContentCard** (or **DataTable** inside **ContentListPanel**); no custom panel/card wrappers.
- **Overlays:** **Modal**, **ConfirmDialog**, **RightDrawer** (and domain drawers that use it).
- **CSS:** Replace hex with tokens; remove global classes that duplicate shared components; keep a minimal set for **ContentListPanel** (e.g. `.content-panel-row`, `.content-panel-heading`, `.content-panel-meta`) until those can be moved into the component or Tailwind.

Doing this in the order above will let you delete the most CSS while keeping one consistent, maintainable UI layer.
