# Plan: Footer Dock Navigation (macOS Dock Style)

## Overview

Allow users to pin navigation items to a footer dock (macOS Dock style) in addition to or instead of the sidebar. Users can configure which modules appear in the sidebar, dock, or both.

## Current State

### Existing Architecture
- **Sidebar**: Full navigation with drag-and-drop, sections, collapsible groups
- **Footer**: Quick utility buttons only (settings, customize, etc.)
- **Mobile**: Hamburger menu + FAB for quick actions
- **Storage**: `sidebarConfig` in user model with `moduleVisibility`, `navOrder`, `customSections`, `collapsedSections`

### Key Files
- `/packages/web/src/components/layouts/MainLayout.tsx` - Main layout with sidebar
- `/packages/api/src/models/schemas/user.schema.ts` - User sidebar config
- `/packages/web/src/services/settings.api.ts` - Frontend API hooks
- `/packages/shared/src/types/index.ts` - Shared types

---

## Implementation Plan

### Phase 1: Schema & API Updates

#### 1.1 Update User Schema
**File**: `/packages/api/src/models/schemas/user.schema.ts`

Add new fields to `sidebarConfig`:
```typescript
sidebarConfig: {
  // Existing fields
  moduleVisibility: Map<string, boolean>,
  navOrder: Map<string, string[]>,
  customSections: [...],
  collapsedSections: Map<string, boolean>,

  // NEW: Dock configuration
  dockEnabled: boolean,              // Show/hide dock
  dockItems: string[],               // Module IDs in dock (ordered)
  dockPosition: 'bottom' | 'left',   // Dock position (future: left for vertical)
  dockSize: 'small' | 'medium' | 'large',  // Icon size
  dockAutoHide: boolean,             // Auto-hide when not hovered

  // NEW: Item placement preference
  itemPlacement: Map<string, 'sidebar' | 'dock' | 'both' | 'hidden'>
}
```

#### 1.2 Update Shared Types
**File**: `/packages/shared/src/types/index.ts`

```typescript
export type DockPosition = 'bottom' | 'left';
export type DockSize = 'small' | 'medium' | 'large';
export type ItemPlacement = 'sidebar' | 'dock' | 'both' | 'hidden';

export interface DockConfig {
  enabled: boolean;
  items: string[];
  position: DockPosition;
  size: DockSize;
  autoHide: boolean;
}

export interface SidebarConfig {
  // ... existing
  dock: DockConfig;
  itemPlacement: Record<string, ItemPlacement>;
}
```

#### 1.3 Update API Service
**File**: `/packages/api/src/services/user.service.ts`

- Update `getSidebarConfig()` to return dock config with defaults
- Update `updateSidebarConfig()` to handle dock fields
- Add migration for existing users (default: dock disabled)

---

### Phase 2: Dock Component

#### 2.1 Create Dock Component
**File**: `/packages/web/src/components/layouts/FooterDock.tsx`

```typescript
interface FooterDockProps {
  items: DockItem[];
  size: DockSize;
  autoHide: boolean;
  onItemClick: (item: DockItem) => void;
}
```

**Features**:
- macOS Dock-style design with:
  - Rounded glass/blur background
  - Icon magnification on hover (CSS scale transform)
  - Subtle reflection effect
  - Smooth animations
- Fixed position at bottom center of viewport
- Responsive sizing based on `size` prop
- Badge support for unread counts
- Active state indicator (dot below icon)
- Tooltip on hover showing item name

**Visual Design** (macOS Dock inspired):
```
┌─────────────────────────────────────────────────┐
│  [  📧  ]  [  📅  ]  [  💬  ]  [  📊  ]  [  ⚙️  ]  │
│     •                    •                       │  ← active indicators
└─────────────────────────────────────────────────┘
        ↑ glass effect background with blur
```

**CSS Classes**:
```css
/* Dock container */
.dock {
  backdrop-filter: blur(20px);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 16px;
  padding: 8px 12px;
  gap: 4px;
}

/* Icon magnification on hover */
.dock-item:hover {
  transform: scale(1.3) translateY(-8px);
}

/* Neighbor magnification effect */
.dock-item.neighbor {
  transform: scale(1.15) translateY(-4px);
}
```

#### 2.2 Dock Item Component
**File**: `/packages/web/src/components/layouts/DockItem.tsx`

```typescript
interface DockItemProps {
  icon: Icon;
  label: string;
  href: string;
  isActive: boolean;
  badge?: number;
  color?: string;
  size: DockSize;
}
```

**Size mappings**:
- `small`: 36px icons, 48px touch target
- `medium`: 44px icons, 56px touch target
- `large`: 52px icons, 64px touch target

---

### Phase 3: Layout Integration

#### 3.1 Update MainLayout
**File**: `/packages/web/src/components/layouts/MainLayout.tsx`

**Changes**:
1. Import and render `FooterDock` component
2. Filter nav items based on `itemPlacement` preference
3. Pass dock-specific items to dock component
4. Adjust main content area padding when dock is visible
5. Handle dock auto-hide state

```typescript
// In MainLayout component
const { dockConfig, itemPlacement } = sidebarConfigData || {};

const sidebarItems = navItems.filter(item =>
  itemPlacement?.[item.id] === 'sidebar' ||
  itemPlacement?.[item.id] === 'both' ||
  !itemPlacement?.[item.id] // default to sidebar
);

const dockItems = navItems.filter(item =>
  itemPlacement?.[item.id] === 'dock' ||
  itemPlacement?.[item.id] === 'both'
);

return (
  <SidebarProvider>
    <AppSidebar items={sidebarItems} />
    <SidebarInset>
      {/* ... content */}
    </SidebarInset>
    {dockConfig?.enabled && (
      <FooterDock
        items={dockItems}
        size={dockConfig.size}
        autoHide={dockConfig.autoHide}
      />
    )}
  </SidebarProvider>
);
```

#### 3.2 Content Area Adjustments

When dock is visible:
- Add `pb-20` (80px) padding to main content area
- Dock should float above content (fixed positioning)
- Mobile: Dock replaces or supplements bottom nav

---

### Phase 4: Customization UI

#### 4.1 Dock Settings Section
**Location**: Settings page or inline in sidebar edit mode

**Options**:
- Toggle: "Enable footer dock"
- Size selector: Small / Medium / Large
- Toggle: "Auto-hide dock"
- Item management (drag items between sidebar ↔ dock)

#### 4.2 Edit Mode Enhancements
**File**: `/packages/web/src/components/layouts/MainLayout.tsx`

In sidebar edit mode, add:
- Visual drop zone at bottom for "Add to Dock"
- Drag items from sidebar sections to dock
- Drag items from dock back to sidebar
- "Both" option via context menu or modifier key

**Visual during edit mode**:
```
┌─────────────────────────────────────────────────┐
│         Drag items here to add to dock          │
│  ┌─────────────────────────────────────────┐    │
│  │  [  📧  ]  [  📅  ]  [  +  ]            │    │
│  └─────────────────────────────────────────┘    │
└─────────────────────────────────────────────────┘
```

#### 4.3 Context Menu for Items
Add right-click/long-press menu:
- "Show in Sidebar"
- "Show in Dock"
- "Show in Both"
- "Hide"

---

### Phase 5: Mobile Considerations

#### 5.1 Mobile Dock Behavior
- Replace or work alongside `MobileQuickActionFab`
- Smaller icons for touch targets
- Consider thumb-zone placement
- Swipe up to reveal if auto-hide enabled

#### 5.2 Responsive Design
```typescript
// Dock visibility by breakpoint
const showDock = useMediaQuery('(min-width: 768px)') && dockConfig?.enabled;
// OR show on mobile as bottom nav replacement
const showMobileDock = isMobile && dockConfig?.enabled;
```

---

### Phase 6: Persistence & Sync

#### 6.1 Update Save Logic
Extend existing sidebar save mechanism:
```typescript
const saveSidebarConfig = useCallback(() => {
  updateSidebarConfig.mutate({
    navOrder: customNavOrder,
    collapsedSections: collapsedSections,
    customSections: apiFormatSections,
    // NEW
    dock: {
      enabled: dockEnabled,
      items: dockItems,
      size: dockSize,
      autoHide: dockAutoHide,
    },
    itemPlacement: itemPlacement,
  });
}, [/* deps */]);
```

#### 6.2 Default Configuration
For new users or reset:
```typescript
const DEFAULT_DOCK_CONFIG = {
  enabled: false,
  items: [],
  position: 'bottom',
  size: 'medium',
  autoHide: false,
};
```

---

## File Changes Summary

### New Files
1. `/packages/web/src/components/layouts/FooterDock.tsx` - Main dock component
2. `/packages/web/src/components/layouts/DockItem.tsx` - Individual dock item
3. `/packages/web/src/components/layouts/DockCustomizer.tsx` - Edit mode UI (optional)

### Modified Files
1. `/packages/shared/src/types/index.ts` - Add dock types
2. `/packages/api/src/models/schemas/user.schema.ts` - Add dock fields
3. `/packages/api/src/services/user.service.ts` - Handle dock in get/update
4. `/packages/web/src/services/settings.api.ts` - Update SidebarConfig interface
5. `/packages/web/src/components/layouts/MainLayout.tsx` - Integrate dock
6. `/packages/web/src/components/layouts/index.ts` - Export dock components

---

## Implementation Order

1. **Backend first**: Schema + API (allows frontend to develop against it)
2. **Dock component**: Static version with hardcoded items
3. **Layout integration**: Wire up dock to layout
4. **Persistence**: Connect to sidebar config API
5. **Customization UI**: Edit mode + settings
6. **Polish**: Animations, mobile, edge cases

---

## Visual Reference

### Desktop with Dock Enabled
```
┌──────────────────────────────────────────────────────────────┐
│ ┌────────┐                                                   │
│ │Sidebar │  ┌─────────────────────────────────────────────┐  │
│ │        │  │                                             │  │
│ │ CRM    │  │              Main Content                   │  │
│ │ Tasks  │  │                                             │  │
│ │ Files  │  │                                             │  │
│ │ ...    │  │                                             │  │
│ │        │  │                                             │  │
│ └────────┘  └─────────────────────────────────────────────┘  │
│                                                              │
│         ┌─────────────────────────────────────────┐          │
│         │ [📧] [📅] [💬] [📊]  ← Dock (centered)  │          │
│         └─────────────────────────────────────────┘          │
└──────────────────────────────────────────────────────────────┘
```

### Mobile with Dock
```
┌──────────────────────┐
│ ☰  Logo      🔍 👤   │
├──────────────────────┤
│                      │
│    Main Content      │
│                      │
│                      │
│                      │
├──────────────────────┤
│ [📧] [📅] [💬] [📊]  │ ← Dock as bottom nav
└──────────────────────┘
```

---

## Questions to Resolve

1. Should dock items support the same badges/avatars as sidebar?
   - **Recommendation**: Yes, show badges on dock icons

2. Can users have items in ONLY dock (not sidebar)?
   - **Recommendation**: Yes, via `itemPlacement: 'dock'`

3. Should dock work on mobile or only desktop?
   - **Recommendation**: Both, with option to use as bottom nav replacement

4. Maximum items in dock?
   - **Recommendation**: 8 items max for usability

5. Should dock support custom modules?
   - **Recommendation**: Yes, same as sidebar
