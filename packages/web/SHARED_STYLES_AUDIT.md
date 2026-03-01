# Main App Pages — Elements/Components Not Using Shared Styles

Audit of `packages/web/src/pages` for elements that bypass shared UI components or design tokens (Card, Button, EmptyState, FilterBar, SearchInput, Form inputs, Badge, PageSectionPage, CSS variables).

**Fixed (recent refactor):** #1 Page layout (PageSectionPage + PageHeader on TasksPage, WorkflowsPage, RecordsPage, CalculatorPage, HelpPage, ProfilePage); #2 Empty states (EmptyState on CRMPage, ContactsListPage, InvoicesListPage, FormsListPage, TasksListPage, FilesListPage); #4 Search/Filters (FilterBar on CRMPage, SearchInput on MessagesPage, FilterBar.ViewToggle on TasksListPage); #5 Form inputs (Input/Select/Button in TasksListPage quick-add); #6 Buttons (TasksListPage Clear/pills, DashboardPage Remind). EmptyState updated to use design tokens (bg-muted, text-foreground, text-muted-foreground). RecordsPage and CalculatorPage use Card and design tokens; CalculatorPage Save dialog uses Modal + Input.

---

## 1. Page layout — not using `PageSectionPage`

These pages do not use the standard `PageSectionPage` wrapper (and often no shared header):

| Page | Notes |
|------|--------|
| **TasksPage.tsx** | Placeholder only: custom `div` + `h1`/`p` with `text-gray-900`, `text-gray-600` (light theme) |
| **WorkflowsPage.tsx** | Same placeholder pattern as TasksPage |
| **RecordsPage.tsx** | Custom layout; list in `rounded-lg border border-secondary-200 bg-white`; empty state and list rows are custom (no PageSectionPage, no shared list/card) |
| **CalculatorPage.tsx** | Custom layout: `flex gap-6 h-[calc(100vh-8rem)]`, sidebar `bg-white rounded-lg border border-gray-300`, light-theme classes (`text-gray-900`, `border-gray-200`, etc.) |
| **HelpPage.tsx** | Uses Tabs + SearchInput but no PageSectionPage; content area is custom |
| **ProfilePage.tsx** | Uses Card/Button/Input/Tabs but no PageSectionPage wrapper |
| **LandingPage.tsx** | Marketing page; custom buttons, cards, sections (intentionally different) |
| **SetupChat.tsx** | Custom full-page layout and styling |
| **SetupWizard.tsx** | Custom wizard layout; custom inputs (see below) |
| **WaitlistPage / WaitlistPendingPage / WaitlistThankYouPage** | Custom layouts and inline styles |
| **Auth (LoginPage, AcceptInvitePage)** | Auth layout; custom input classes (see below) |
| **Portal pages** | PortalLayout; some use Card/Button but many use non–design-system classes (e.g. `bg-primary-600`, `bg-secondary-200`, custom toggles) |

---

## 2. Empty states — custom instead of `EmptyState` / `NoResultsState` / `NoDataState`

| Page | Current implementation |
|------|-------------------------|
| **CRMPage.tsx** | Custom: `<p className="text-base font-medium text-white">No contacts found</p>` |
| **ContactsListPage.tsx** | Custom: `<p className="text-base font-medium text-white">No contacts found</p>` (DataTable may have emptyMessage; list empty is custom) |
| **InvoicesListPage.tsx** | Custom text: "No invoices found" (not EmptyState component) |
| **FormsListPage.tsx** | Custom: `<p className="text-base font-medium text-white">No forms found</p>` |
| **TasksListPage.tsx** | Custom: "No tasks", "No tasks yet", `<p className="text-base font-medium text-white">No tasks yet</p>` |
| **FilesListPage.tsx** | Custom: `<p className="text-base font-medium text-white">No files yet</p>` (plus DataTable emptyMessage elsewhere) |
| **ActivityPage.tsx** | Uses shared `ActivityEmpty` ✓ |
| **DashboardPage.tsx** | Uses shared `ActivityEmpty` ✓ |
| **FormSubmissionsPage.tsx** | Uses `EmptyState` ✓ |
| **TasksTwoPanelLayout** | Uses `DefaultEmptyState` from TwoPanelLayout ✓ |
| **ReportsPage.tsx** | Custom: 'No data available' in chart areas |
| **FinancialsPage.tsx** | Custom: "No data available" |
| **AssetsListPage.tsx** | Custom: "No data available" |
| **RecordsPage.tsx** | Custom empty state with links (no EmptyState component) |
| **HelpPage.tsx** | Custom: `<p className="text-secondary-500 text-sm py-8">No results match your search..."` |
| **PortalInvoicesPage.tsx** | Custom: `<h3>No invoices found</h3>` |
| **LeadDetailPage.tsx** | Custom: "No tasks for this lead yet." |
| **ContactDetailPage.tsx** | Custom: "No tasks for this contact yet." |
| **TaskDetailPage.tsx** | Custom: "No files attached" |

---

## 3. Cards — custom divs instead of `Card`

| Page | Where |
|------|--------|
| **CRMPage.tsx** | Kanban columns, lead cards, pipeline sections — custom divs with border/bg |
| **TasksListPage.tsx** | Board columns and task cards — custom divs |
| **FilesListPage.tsx** | Grid view: custom `div` with `p-3 bg-[#0f0f11] rounded-lg hover:bg-[#1f1f23]` |
| **MessagesPage.tsx** | Conversation list items, panels — custom divs |
| **EmailsPage.tsx** | Row: `rounded-lg border border-[#1f1f23] hover:border-[#3f3f46] hover:bg-[#18181b]` (card-like row) |
| **TaskDetailPage.tsx** | Sections: `p-4 border-b border-white/10 bg-black`, icon boxes `h-8 w-8 rounded-lg bg-*-500/20` (could use IconBox) |
| **ActivityPage.tsx** | Filter chip: custom `rounded-xl border border-[#1f1f23]` (not Card) |
| **CreateCampaignModal.tsx** | Inputs in modal: custom `border border-[#1f1f23] rounded-lg bg-[#0a0a0a]` / `bg-[#0f0f11]` (should use Form Input) |
| **ComposeEmailModal.tsx** | Same: custom input classes instead of Form Input |
| **BrandingSettingsPage.tsx** | Preview area: `rounded-lg border border-[#1f1f23] bg-[#0f0f11]`, dashed box `border-2 border-dashed border-[#1f1f23]` |
| **AIAssistantPage.tsx** | Icon box: `h-8 w-8 rounded-lg bg-gradient-to-br from-purple-500 to-primary-500`; list item `rounded-lg border border-[#1f1f23] bg-black hover:border-blue-300 hover:bg-blue-50` (mixed light/dark) |
| **CustomModulePage.tsx** | Alert: `rounded-2xl border border-amber-200 bg-amber-50` (could be shared alert/card variant) |
| **AssetsListPage.tsx** | Many custom card-like divs: `p-2 rounded-lg bg-primary-100`, `bg-green-100`, `bg-purple-100`, `bg-amber-100`, `p-2 rounded-lg bg-[#0f0f11]`, etc.; one Card uses `border-yellow-200 bg-yellow-50` |
| **InvoiceDetailPage.tsx** | Link row: `p-2 rounded-lg hover:bg-[#0f0f11]` (could be ListItem or Card) |
| **PortalSettingsPage.tsx** | Custom toggles and buttons (see below) |
| **TeamSettingsPage.tsx** | List rows: `p-3 rounded-lg bg-muted/50 hover:bg-muted`; custom toggle divs |
| **ModulesSettingsPage.tsx** | Custom module color boxes and toggles |
| **NotificationsSettingsPage.tsx** | Custom toggle (long `className` for switch) |
| **RecordsPage.tsx** | List container: `rounded-lg border border-secondary-200 bg-white`; list rows custom |

---

## 4. Search / filters — custom instead of `FilterBar` or `SearchInput`

| Page | Current implementation |
|------|-------------------------|
| **CRMPage.tsx** | Raw `<input type="text" placeholder="Search contacts...">` with custom styling (no FilterBar, no SearchInput) |
| **ContactsListPage.tsx** | Uses FilterBar ✓ |
| **WorkflowsListPage.tsx** | Uses FilterBar ✓ |
| **InvoicesListPage.tsx** | Uses FilterBar ✓ |
| **EmailsPage.tsx** | Uses FilterBar ✓ |
| **FormsListPage.tsx** | Uses FilterBar ✓ |
| **ActivityPage.tsx** | Uses FilterBar ✓ |
| **FilesListPage.tsx** | Uses FilterBar ✓ |
| **MessagesPage.tsx** | Custom search input: `border border-[#1f1f23] bg-[#0f0f11] rounded-lg` (not SearchInput/FilterBar) |
| **ComposeEmailModal.tsx** | Custom "Search contacts..." input (not SearchInput) |
| **PortalSettingsPage.tsx** | Custom "Search contacts by name or email..." input |
| **TasksListPage.tsx** | Custom filter UI: raw `<input type="radio">`, `<input type="text">`, `<select>` for quick-add; "Clear" and view toggle as raw `<button>` (not FilterBar or Form components) |

---

## 5. Form inputs — raw `<input>` / `<textarea>` / `<select>` or custom classes instead of Form components

| Page | Element |
|------|--------|
| **TasksListPage.tsx** | Quick-add: raw `<input type="text">`, `<select>`, `<input type="date">` with `border border-[#1f1f23] bg-[#18181b] rounded-lg`; filter radios: `<input type="radio" className="h-4 w-4 text-white border-zinc-600..."` |
| **TaskDetailPage.tsx** | Hidden `<input type="file">` (acceptable); icon buttons use custom classes instead of IconButton |
| **FormBuilderPage.tsx** | Preview: `<input type="checkbox">`, `<input type="radio">` with `className="rounded"` (could use Form Checkbox/Radio if available) |
| **PortalSettingsPage.tsx** | `<input type="hidden">` (ok); many custom-styled inputs/toggles |
| **CreateCampaignModal.tsx** | Multiple inputs with `border border-[#1f1f23] rounded-lg text-sm text-white bg-[#0a0a0a]` or `bg-[#0f0f11]` (should use Input/Select from Form) |
| **ComposeEmailModal.tsx** | Same pattern: custom input classes |
| **LoginPage.tsx** | Custom: `rounded-xl border border-white/20 bg-transparent` (auth-specific but could still use Input for consistency) |
| **SetupWizard.tsx** | Multiple inputs: `rounded-xl border border-white/20 bg-white/5` (not Form Input) |
| **WaitlistPage.tsx** | Custom input styling |
| **MessagesPage.tsx** | Search and compose: custom input/textarea classes |
| **AIAssistantPage.tsx** | Textarea: inline `style={{ minHeight: '48px', maxHeight: '120px' }}` (could use Form TextArea + shared styles) |
| **SetupChat.tsx** | Same textarea pattern + custom inputs |
| **AISetupPage.tsx** | Textarea with inline min/max height |

---

## 6. Buttons — raw `<button>` or custom classes instead of `Button` / `IconButton`

| Page | Where |
|------|--------|
| **DashboardPage.tsx** | `<button className="text-xs text-orange-400 hover:underline">` and similar for "Remind" |
| **CRMPage.tsx** | Icon buttons: `className="w-6 h-6 flex items-center justify-center hover:bg-[#1f1f23] rounded..."`; text button `className="text-white hover:underline font-medium"`; `className="p-1 hover:bg-[#1f1f23] rounded"` |
| **EmailsPage.tsx** | `<button className="p-2 hover:bg-[#1f1f23] rounded text-gray-400 hover:text-white">` |
| **FormsListPage.tsx** | `<button className="p-1.5 rounded hover:bg-[#1f1f23] text-gray-400 hover:text-zinc-400">` |
| **CalendarPage.tsx** | `<button className="p-2 hover:bg-[#1f1f23] rounded-lg..." aria-label="Settings">` |
| **TaskDetailPage.tsx** | Icon-style buttons with custom rounded/border/hover classes |
| **MessagesPage.tsx** | Multiple: `p-2 hover:bg-[#1f1f23] rounded-lg`, `text-blue-400 hover:text-blue-300`, `p-1.5 hover:bg-[#1f1f23] rounded` |
| **TasksListPage.tsx** | Clear filters: `<button className="text-sm text-white hover:underline">`; filter chips: `<button><X /></button>`; view toggle: `<button className={cn('px-2 py-1 rounded-md...')}>`; submit: `<button type="submit" className="inline-flex ... bg-white text-black ...">` (should be Button) |
| **LandingPage.tsx** | Multiple `<button className="border border-white/20 ...">` (intentional marketing style) |
| **PortalSettingsPage.tsx** | Buttons with `bg-primary-600`, `border-secondary-200`, etc. (light-theme tokens, not shared Button) |
| **NotificationsSettingsPage.tsx** | Custom primary button class string |
| **HelpPage.tsx** | "No results" text only (no button issue) |

---

## 7. Badges / status — custom or module-specific instead of shared `Badge` / `StatusBadge`

| Page | Current implementation |
|------|-------------------------|
| **EmailsPage.tsx** | Local `getStatusBadge(message.status)` and `getCampaignStatusBadge(campaign.status)` (custom markup, not shared StatusBadge) |
| **EmailsPage.tsx** (campaigns) | Same custom badge helpers |
| **CampaignDetailModal.tsx** | `getStatusBadge`, `getRecipientStatusBadge` (custom) |
| **FilesListPage.tsx** | Local `SignatureStatusBadge` and `SubmissionStatusBadge` (custom components, not shared Badge/StatusBadge) |
| **InvoicesListPage.tsx** | Uses shared `InvoiceStatusBadge` from components/invoices ✓ |
| **InvoiceDetailPage.tsx** | Same ✓ |
| **TaskDetailPage.tsx** | Uses shared `TaskStatusBadge`, `TaskPriorityBadge` from components/tasks ✓ |
| **WorkflowsListPage.tsx** | Uses shared `WorkflowStatusBadge` ✓ |
| **WorkflowInstanceDetailPage.tsx** | Same ✓ |
| **CRMPage.tsx** | Uses shared `Badge` ✓ (but empty states and cards are custom) |

---

## 8. Inline styles and hardcoded colors

Used for dynamic values (e.g. progress, theme colors) but could often be replaced by CSS variables or shared components that accept a color prop:

| Page | Usage |
|------|--------|
| **DashboardPage.tsx** | `style={{ backgroundColor: color }}` for bar (could be Token or prop on shared component) |
| **CRMPage.tsx** | `style={{ width: \`${percentage}%\` }}`, `style={{ width: \`${lead.qualificationScore}%\` }}` (progress bars) |
| **ContactsListPage.tsx** | `style={{ width: \`${job.progress || 0}%\` }}` (progress) |
| **WorkflowsListPage.tsx** | `style={{ width: \`${percentage}%\` }}` (progress) |
| **CalendarPage.tsx** | `style={{ height: HOUR_HEIGHT }}`, `style={{ top }}`, `style={{ top, height }}` (layout; acceptable) |
| **MessagesPage.tsx** | `style={{ height: 'auto' }}` |
| **LandingPage.tsx** | Inline style objects (marketing) |
| **WaitlistPage.tsx** | Inline style objects |
| **WaitlistPendingPage.tsx** / **WaitlistThankYouPage.tsx** | Inline style objects |
| **SetupWizard.tsx** | Progress bar width, zIndex, animationDuration, gradient/background styles |
| **TeamSettingsPage.tsx** | `style={{ backgroundColor: \`${team.color}20\` }}`, `style={{ color: team.color }}` (theme colors) |
| **ModulesSettingsPage.tsx** | Same: `backgroundColor: \`${module.color}20\``, `color: module.color`, `color: preset.color` |
| **BrandingSettingsPage.tsx** | `style={{ backgroundColor: primaryColor }}` (preview) |
| **AIAssistantPage.tsx** | `style={{ minHeight: '48px', maxHeight: '120px' }}` (textarea) |
| **CustomModulePage.tsx** | `style={{ backgroundColor: \`${currentModule.color}20\` }}`, `style={{ color: currentModule.color }}` |
| **AssetsListPage.tsx** | `style={{ backgroundColor: config.color }}`, `style={{ backgroundColor: entry.color }}`, progress widths |
| **FinancialsPage.tsx** | `style={{ width: \`${pct}%\` }}`, `style={{ height: \`${...}%\` }}` (bars) |
| **SetupChat.tsx** | Multiple: zIndex, progress, animationDelay, min/max height, gradient |
| **RecordsPage.tsx** | `style={{ backgroundColor: r.moduleColor }}`, `style={{ color: r.moduleColor }}` (module color) |
| **WorkflowInstanceDetailPage.tsx** | `style={{ width: \`${progressPercentage}%\` }}` (progress) |
| **AISetupPage.tsx** | Textarea min/max height |

---

## 9. Toggles / switches — custom markup instead of shared component

| Page | Where |
|------|--------|
| **TeamSettingsPage.tsx** | Long custom toggle: `peer-focus:ring-4 ... peer-checked:after:translate-x-full ... after:bg-black ...` (repeated) |
| **PortalSettingsPage.tsx** | Multiple custom toggles with `bg-secondary-200`, `peer-focus:ring-primary-300`, `peer-checked:bg-primary-600` |
| **NotificationsSettingsPage.tsx** | Same pattern: custom switch div |
| **PortalLoginPage.tsx** | Uses `@/components/ui/input` and `@/components/ui/label` (path casing inconsistent with rest of app) |

---

## 10. Summary by priority

- **High (layout + core components)**  
  - RecordsPage, CalculatorPage, TasksPage, WorkflowsPage: add PageSectionPage (or redirect to list/detail).  
  - CRMPage, TasksListPage, MessagesPage: use FilterBar/SearchInput and shared EmptyState/Card where applicable.  
  - Replace custom empty states on ContactsListPage, InvoicesListPage, FormsListPage, TasksListPage, FilesListPage with EmptyState/NoResultsState.

- **Medium (forms and inputs)**  
  - CreateCampaignModal, ComposeEmailModal, MessagesPage, TasksListPage: use Form Input/Select/TextArea and SearchInput where appropriate.  
  - SetupWizard, LoginPage, Waitlist: consider Form components for consistency.

- **Low (visual consistency)**  
  - Replace raw buttons with Button/IconButton on CRMPage, EmailsPage, FormsListPage, CalendarPage, MessagesPage, TasksListPage.  
  - Consolidate status badges (Emails, Files, Campaign modals) with shared Badge/StatusBadge where possible.  
  - Portal and Settings: align toggles and secondary buttons with shared components and design tokens (e.g. avoid raw `bg-primary-600` / `bg-secondary-200` where a shared component exists).

- **Intentional / low priority**  
  - LandingPage, SetupChat, auth and waitlist flows: custom or marketing styling can stay as-is unless you want full design-system alignment.  
  - Inline styles for dynamic values (progress bars, module/team colors) are acceptable; consider small shared components (e.g. ProgressBar, ColorDot) that accept a color prop and use CSS variables where possible.
