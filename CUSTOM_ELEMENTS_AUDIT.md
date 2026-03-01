# Custom Elements Audit - Pages Without Shared Components

## Overview
This document catalogs all non-shared, custom-styled elements found across main pages. Each element is a candidate for conversion to a shared component or reusable style.

---

## Dashboard Page (`DashboardPage.tsx`)

### 1. **Pipeline Stage Card** ⚠️ HIGH PRIORITY
- **Location**: Lines 146-162
- **Purpose**: Displays pipeline stage with name, lead count, and total value
- **Current Implementation**: Inline custom component with hardcoded styles
- **Tailwind Classes**: `flex items-center gap-3 p-3 rounded-xl bg-[#0f0f11] border border-[#1f1f23] hover:border-[#3f3f46]`
- **Unique Features**:
  - Left colored bar (1px × 10 height)
  - Lead count display
  - Currency formatting
  - Hover state with border color change
- **Reusability**: HIGH - Used in multiple dashboards/reports
- **Recommendation**: Create `<PipelineStageCard />` component in `components/ui/`

### 2. **Alert Item Cards** (Pending Signatures/Tasks)
- **Location**: Lines 177-210
- **Purpose**: Show alert items with icons, content, and actions
- **Variants**:
  - Warning/Alert variant: `bg-orange-500/10 border border-orange-500/20` (orange highlight)
  - Default variant: `bg-[#0f0f11] border border-[#1f1f23]`
- **Current Implementation**: Inline JSX with repeated patterns
- **Tailwind Classes Used**:
  - Container: `flex items-center gap-3 p-3 rounded-xl`
  - Icon container: `h-5 w-5 flex-shrink-0`
  - Text section: `flex-1 min-w-0` (prevents overflow)
  - Action button: `text-xs hover:underline flex-shrink-0`
- **Reusability**: HIGH - Alert pattern repeated throughout app
- **Recommendation**: Create `<AlertListItem />` component with variants

### 3. **Quick Action Buttons** (Add Contact, Create Task, etc.)
- **Location**: Lines 258-293
- **Purpose**: Grid of action buttons with icon containers
- **Current Implementation**: Inline custom buttons in grid layout
- **Tailwind Classes**:
  - Container: `flex flex-col items-center gap-2 p-4 rounded-xl hover:bg-white/5`
  - Icon box: `w-10 h-10 rounded-xl flex items-center justify-center`
  - Icon box variants: `bg-blue-500/10 border border-blue-500/20` (color per action)
  - Text: `text-xs font-medium text-white`
- **Variants**: Blue, Orange, Green, Cyan (icon backgrounds)
- **Reusability**: HIGH - Dashboard, settings, multiple pages
- **Recommendation**: Create `<QuickActionButton />` component with color variants

### 4. **Activity Section Header** (Collapsible sections)
- **Location**: Lines 101-137
- **Purpose**: Collapsible section headers in activity sidebar
- **Current Implementation**: Inline button with state management
- **Tailwind Classes**:
  - Button: `flex items-center gap-2 py-2 w-full hover:bg-white/5 transition-colors text-left`
  - Icon: `w-4 h-4 text-zinc-500 flex-shrink-0`
  - Label: `text-sm font-medium text-white`
  - Count badge: `text-xs text-zinc-500 ml-auto tabular-nums`
- **Reusability**: HIGH - Activity grouping, collapsible lists
- **Recommendation**: Create `<CollapsibleSectionHeader />` component

---

## Activity Page (`ActivityPage.tsx`)

### 5. **Activity Item Container**
- **Location**: Lines 140-200+
- **Purpose**: Individual activity record display
- **Current Implementation**: Inline JSX with date grouping logic
- **Tailwind Classes**:
  - Date header: `text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2`
  - Container: `bg-black rounded-lg shadow-sm border border-[#dbdbdb] overflow-hidden divide-y divide-[#1f1f23]`
- **Reusability**: HIGH - Uses `<ActivityItem />` component already (good!)
- **Note**: Some custom wrappers could be consolidated

### 6. **Entity Type Badges** (from entityConfig)
- **Location**: Lines 20-34
- **Purpose**: Color-coded icons for different entity types
- **Current Implementation**: Config object with hardcoded colors
- **Colors Used**:
  - Task: `#f59e0b` (amber)
  - Contact: `#0078d4` (blue)
  - Lead: `#8b5cf6` (purple)
  - Invoice: `#22c55e` (green)
  - Document: `#64748b` (slate)
  - Event: `#0ea5e9` (cyan)
  - Workflow: `#ec4899` (pink)
  - Asset: `#14b8a6` (teal)
  - Form: `#8b5cf6` (purple)
  - User: `#0078d4` (blue)
- **Reusability**: HIGH - Entity coloring used app-wide
- **Recommendation**: Move to shared color constants, create `<EntityBadge />` component

---

## Financials Page (`FinancialsPage.tsx`)

### 7. **Stat Cards** (Revenue Overview, Totals)
- **Location**: Tab content areas
- **Purpose**: Display financial metrics
- **Current Implementation**: Likely inline with custom styling
- **Common Pattern**: Title, value, change indicator (↑/↓), optional chart
- **Reusability**: HIGH - Used in dashboard, financials, reports
- **Recommendation**: Create unified `<StatCard />` component with variants

### 8. **Tab Navigation** (PageHeaderTabs/PageHeaderTab)
- **Location**: Lines ~130
- **Purpose**: Tab selection with icons
- **Current Implementation**: Using shared `PageHeaderTab` component (good!)
- **Note**: Already shared - no action needed

### 9. **Refresh Button Pattern**
- **Location**: Line 122-128
- **Current Implementation**: Icon button with custom styling
- **Tailwind Classes**: `p-2 text-zinc-500 hover:text-white hover:bg-[#1f1f23] rounded-lg transition-colors`
- **Reusability**: HIGH - Appears in many toolbars
- **Recommendation**: Create `<RefreshButton />` or `<IconButton />` variant (may already exist)

---

## Records Page (`RecordsPage.tsx`)

### 10. **Unified Record Table Row**
- **Location**: Entire page component
- **Purpose**: Display mixed-type records in unified view
- **Current Implementation**: Single table with multiple record types
- **Data Structure**: `UnifiedRecord` interface
- **Reusability**: HIGH - Could be abstracted to `<RecordsTable />` component
- **Recommendation**: Create `<RecordsTable />` and `<RecordRow />` components

---

## Landing Page (`LandingPage.tsx`)

### 11. **Module Card Grid** (Included Modules section)
- **Location**: Lines ~492
- **Purpose**: Display 2x2 grid of included modules with icons
- **Current Implementation**: Inline grid with custom styling
- **Tailwind Classes**: `grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4`
- **Reusability**: MEDIUM - Specific to landing page but pattern reusable
- **Recommendation**: Create `<ModuleGrid />` component

### 12. **Section Header Label**
- **Location**: Line ~491
- **Purpose**: Category/section label text
- **Current Implementation**: Inline div with custom styling
- **Tailwind Classes**: `text-[10px] font-bold tracking-widest text-gray-500 mb-4`
- **Reusability**: MEDIUM - Used for section categorization
- **Recommendation**: Create `<SectionLabel />` component

---

## Common Custom Patterns Across Pages

### Pattern A: **Colored Icon Containers**
```tsx
<div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
  <IconComponent className="h-5 w-5 text-blue-400" />
</div>
```
- **Found In**: Dashboard quick actions, settings, alerts
- **Variants**: Blue, Orange, Green, Cyan, Purple, Red (bg + text color pairs)
- **Recommendation**: Create `<IconBox />` component with color variants

### Pattern B: **List Item with Icon, Content, Action**
```tsx
<div className="flex items-center gap-3 p-3 rounded-xl bg-[#0f0f11] border border-[#1f1f23]">
  <Icon className="h-5 w-5 flex-shrink-0" />
  <div className="flex-1 min-w-0">
    <p className="text-sm font-medium text-white">{title}</p>
    <p className="text-xs text-zinc-500">{subtitle}</p>
  </div>
  <Action />
</div>
```
- **Found In**: Dashboard alerts, activity items, pending tasks
- **Reusability**: VERY HIGH - Core pattern used everywhere
- **Recommendation**: Create `<ListItem />` component with variants

### Pattern C: **Stat Display** (Label + Value)
```tsx
<div>
  <p className="text-xs font-semibold text-gray-500 uppercase">{label}</p>
  <p className="text-xl font-normal text-gray-900 mt-0.5">{value}</p>
</div>
```
- **Found In**: Invoice summaries, financial overview, metrics
- **Reusability**: HIGH
- **Recommendation**: Create `<StatDisplay />` component

### Pattern D: **Collapsible Section with Count**
```tsx
<button className="flex items-center gap-2 py-2 w-full hover:bg-white/5">
  {expanded ? <CaretDown /> : <CaretRight />}
  <span className="text-sm font-medium">{label}</span>
  <span className="text-xs text-zinc-500 ml-auto">{count}</span>
</button>
```
- **Found In**: Activity grouping, filterable sections, sidebars
- **Reusability**: HIGH
- **Recommendation**: Create `<CollapsibleHeader />` component

---

## Shared Components Already Exists

✅ **Already Using Shared Components (No Action Needed)**:
- `<Card>`, `<CardHeader>`, `<CardTitle>`, `<CardContent>` - UI/Card.tsx
- `<ActivityItem>`, `<ActivityList>`, `<ActivityEmpty>` - UI/ActivityItem.tsx
- `<PageHeader>`, `<PageSectionPage>` - page-sections/
- `<PageHeaderTabs>`, `<PageHeaderTab>` - page-sections/
- `<Badge>` - UI/Badge.tsx
- `<Button>` - UI/Button.tsx
- `<Modal>` - UI/Modal.tsx
- `<EmptyState>` - UI/EmptyState.tsx
- `<LoadingSpinner>` - UI/LoadingSpinner.tsx

---

## Priority Action Items

### 🔴 CRITICAL (Use Across Many Pages)
1. **Icon Box Component** - Colored icon containers (Pattern A)
2. **List Item Component** - Icon + content + action pattern (Pattern B)
3. **Stat Display Component** - Label + value display (Pattern C)
4. **Collapsible Header Component** - Expandable sections (Pattern D)

### 🟡 HIGH (Used in Multiple Features)
1. **Pipeline Stage Card** - Sales/CRM specific
2. **Alert List Item** - Alerts/notifications
3. **Quick Action Button** - Dashboard, settings
4. **Stat Card** - Financials, dashboard, reports
5. **Records Table** - Unified records view

### 🟢 MEDIUM (Specific Features)
1. **Module Grid** - Landing page, module selection
2. **Entity Badge** - Activity, records, unified displays
3. **Refresh Button** - Toolbar actions

---

## Color Constants Used

Common hex colors used in custom elements:
- `#0078d4` - Primary Blue (Microsoft)
- `#0f0f11` - Dark Card Background
- `#1f1f23` - Dark Border
- `#3f3f46` - Hover Border
- `#f59e0b` - Amber/Orange
- `#22c55e` - Green
- `#ec4899` - Pink
- `#8b5cf6` - Purple
- `#14b8a6` - Teal
- `#0ea5e9` - Cyan
- `#64748b` - Slate

**Recommendation**: Create `colors.ts` constant file for consistent color palette

---

## Summary Statistics

| Category | Count | Priority |
|----------|-------|----------|
| Custom Inline Components | 7 | HIGH |
| Pattern-Based Duplicates | 4+ | CRITICAL |
| Fully Shared Already | 9+ | ✅ |
| Color Variants | 8+ | MEDIUM |
| Total Consolidation Candidates | 15-20 | - |

---

## Next Steps

1. **Phase 1**: Create 4 critical pattern components (Icon Box, List Item, Stat Display, Collapsible Header)
2. **Phase 2**: Audit and convert pages to use new components
3. **Phase 3**: Create domain-specific components (PipelineCard, QuickActionButton, etc.)
4. **Phase 4**: Consolidate color constants and create color utility system
5. **Phase 5**: Document component library with usage examples

