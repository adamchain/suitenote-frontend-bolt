# UI Refactor Plan - Phase 2: Consistency Audit

## Overview
This document tracks UI consistency issues across all main pages and their resolution.

---

## Shared Components Available
- `PageSectionPage`, `PageHeader`, `PageSectionSideBar`, `PageHeaderTabs`, `PageHeaderTab`, `PageHeaderAction`
- `FilterBar` (Search, Select, ViewToggle, Spacer)
- `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`
- `ActivityItem`, `ActivityList`, `ActivityGroup`, `ActivityEmpty`
- `RecordCard`, `RecordCardGrid`, `RecordCardAction`
- `Badge`, `StatusBadge`, `PriorityBadge`
- `EmptyState`, `NoResultsState`, `NoDataState`
- `Button`, `IconButton`
- `DataTable`

---

## Issues Found & Fixes

### 1. TaskDetailPage ✅ COMPLETED
**Issues:**
- [x] Activity, Notes, Files sections all display at the same time (should be tabbed)
- [x] Tabs don't actually switch content - TabsContent was empty
- [x] Fixed: Content now properly separated into TabsContent components

---

### 2. CalendarPage ✅ COMPLETED
**Issues:**
- [x] Height containment issues - calendar overflows
- [x] Fixed: Added `overflow-hidden` to PageSectionPage

---

### 3. FormsListPage ✅ COMPLETED
**Issues:**
- [x] White border on cards (`border-[#dbdbdb]`) → Changed to `border-[#1f1f23]`
- [x] Empty state has white border → Fixed
- [x] Custom search → Migrated to FilterBar

---

### 4. EmailsPage ✅ COMPLETED
**Issues:**
- [x] White borders on all cards → Changed to dark borders
- [x] Custom search inputs → Migrated to FilterBar
- [x] Custom selects → Migrated to FilterBar.Select
- [x] Light-colored icons → Changed to dark theme variants

---

### 5. InvoicesListPage ✅ COMPLETED
**Issues:**
- [x] White border on table → Changed to `border-[#1f1f23]`
- [x] Custom search → Migrated to FilterBar
- [x] Light theme table header (`bg-[#fafafa]`) → Changed to `bg-[#0a0a0a]`

---

### 6. WorkflowsListPage ✅ COMPLETED
**Issues:**
- [x] White borders on cards and empty states → Fixed
- [x] Custom search → Migrated to FilterBar
- [x] Light theme table header → Changed to dark theme
- [x] Light hover colors → Changed to dark theme variants

---

### 7. ContactsListPage ✅ COMPLETED
**Issues:**
- [x] Already uses FilterBar (migrated in Phase 1)
- [x] White border on table → Fixed
- [x] Light theme table header (`bg-[#fafafa]`) → Changed to `bg-[#0a0a0a]`

---

### 8. CRMPage ✅ COMPLETED
**Issues:**
- [x] Mixed light/dark styles in list view table → Fixed to dark theme
- [x] Light borders → Changed to dark borders
- [x] Light hover states → Changed to dark theme variants

---

## Border Color Reference
- **Light border (WRONG for dark theme):** `border-[#dbdbdb]`
- **Dark border (CORRECT):** `border-[#1f1f23]`
- **Dark border hover:** `border-[#3f3f46]`
- **Dark background:** `bg-[#0f0f11]` or `bg-black`
- **Card background:** `bg-[#0f0f11]`
- **Table header dark:** `bg-[#0a0a0a]` with `border-[#1f1f23]`
- **Hover row:** `hover:bg-[#18181b]`
- **Spinner dark theme:** `border-t-white` (not `border-t-[#0078d4]`)

---

## Phase 3: Modal Dark Theme Audit

### Base Components Updated ✅
- **Modal.tsx** - Dark backdrop, dark background (`bg-[#0f0f11]`), dark borders, white text
- **ConfirmDialog.tsx** - Dark variant colors (bg-red-500/10, bg-yellow-500/10, bg-blue-500/10)
- **Form/Input.tsx** - Dark input styling (`bg-[#0a0a0a]`, `border-[#1f1f23]`, `text-white`)
- **Form/Select.tsx** - Dark select styling
- **Form/TextArea.tsx** - Dark textarea styling
- **Form/DatePicker.tsx** - Dark datepicker calendar popup
- **Form/Checkbox.tsx** - Dark checkbox/switch styling

### Major Modals Updated ✅
- **ComposeEmailModal** - Reply info boxes, contact dropdown, template selector
- **CreateCampaignModal** - Step progress, filter rows, audience preview
- **ContactImportModal** - Upload dropzone, mapping table, preview section
- **CreateEventModal** - Participant search dropdown, checkboxes
- **CreateInvoiceModal** - Line items, subtotal display
- **RecordPaymentModal** - Invoice info box
- **EventDetailModal** - Event details display
- **UploadDocumentModal** - File dropzone

### Remaining Modals (Lower Priority)
Some modals still have inline light styles that can be fixed as needed:
- WorkflowTemplateModal
- CreateCustomModuleModal
- ContactTypeModal
- SendTemplateModal
- SendForSignatureModal
- TemplateManagerModal
- TemplateEditorModal
- CreateRecordModal

---

## Summary

All 8 pages have been audited and fixed for:
1. **Consistent dark theme** - No more white borders or light backgrounds
2. **FilterBar usage** - All pages with search/filters now use the shared FilterBar component
3. **Functional tabs** - TaskDetailPage tabs now properly switch between Activity, Notes, and Files
4. **Height containment** - CalendarPage no longer overflows
5. **Hover states** - Consistent dark theme hover colors throughout
6. **Modal dark theme** - Base modal and form components updated, major modals fixed
