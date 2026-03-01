import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';
import { useChatStore } from '../../stores/chatStore';
import { useCustomModules, useModuleConfigs, useBranding, useSidebarConfig, useUpdateSidebarConfig } from '../../services/settings.api';
import { useUnreadCounts } from '../../services/chat.api';
import { useDashboardMetrics } from '../../services/dashboard.api';
import { useEvents } from '../../services/scheduling.api';
import { useUnreadInboxCount } from '../../services/emails.api';
import { UserMenu, OrgSwitcher, AIChatPanel, NotepadPanel, SystemAlertBanner, UniversalSearch } from '../global';
import { FooterDock, type DockItem } from './FooterDock';
import { DEFAULT_TOPBAR_ITEMS } from './TopBar';
import { TrialBanner, TrialExpiredBlock } from '../subscription';
import type { Capability, CoreModuleId } from '@standard/shared';
import {
  Bell,
  CalendarCheck,
  ChatCircle,
  Users,
  Calendar,
  Plus,
  CaretDown,
  CaretRight,
  X,
  Gear,
  Robot,
  Note,
  Question,
  Stack,
  ChartLineUp,
  CheckSquare,
  Envelope,
  FolderOpen,
  FileText,
  FlowArrow,
  CurrencyDollar,
  Receipt,
  Package,
  PencilSimple,
  DotsSixVertical,
  Check,
  SquaresFour,
  ArrowsClockwise,
  Globe,
  Lightbulb,
  VideoCamera,
  Ticket,
  Kanban,
  MagnifyingGlass,
  type Icon,
} from '@phosphor-icons/react';
import { useUIStore } from '../../stores/uiStore';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragOverlay, useDroppable } from '@dnd-kit/core';
import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// shadcn/ui components
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/Button';

// Section IDs - Dynamic grouping
type NavSectionId = string;

interface NavItem {
  name: string;
  href: string;
  icon: Icon;
  requiredCapabilities?: Capability[];
  sortOrder: number;
  section: NavSectionId;
  color?: string;
  isCustom?: boolean;
  badge?: number; // Unread count badge
  senderAvatars?: Array<{ initials: string; odId: string }>; // Up to 3 sender avatars
  extraSendersCount?: number; // Count of additional senders beyond the displayed 3
  unreadChannels?: string[]; // List of channel names with unread messages
}

interface NavSection {
  id: NavSectionId;
  label: string;
  order: number;
  collapsible: boolean;
  isCustom?: boolean;
}

// Default section
const DEFAULT_SECTION: NavSection = { id: 'default', label: 'Default', order: 0, collapsible: true };


// Core module icon mapping using Phosphor icons
const coreModuleIcons: Record<CoreModuleId, Icon> = {
  dashboard: SquaresFour,
  emails: Envelope,
  crm: ChartLineUp,
  messages: ChatCircle,
  tools: Gear,
  forms: FileText,
  financials: CurrencyDollar,
  contacts: Users,
  assets: Package,
  tasks: CheckSquare,
  calendar: Calendar,
  files: FolderOpen,
  invoices: Receipt,
  workflows: FlowArrow,
  reports: ChartLineUp,
  portal: Globe,
  appointments: CalendarCheck,
  signatures: PencilSimple,
  meetings: VideoCamera,
  tickets: Ticket,
  projects: Kanban,
};

// Droppable section wrapper
function DroppableSection({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `droppable-${id}` });
  return (
    <div
      ref={setNodeRef}
      className={`space-y-0.5 min-h-[8px] rounded transition-colors duration-150 ${
        isOver ? 'bg-sidebar-accent' : ''
      }`}
    >
      {children}
    </div>
  );
}

// Sortable nav item component - Facebook style (18px font, icons with shadow)
function SortableNavItem({
  item,
  isActive,
  isEditing,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  isEditing: boolean;
  onNavigate: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.href });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
    zIndex: isDragging ? 50 : undefined,
    position: 'relative',
  };

  const IconComponent = item.icon;
  const iconStyle =
    item.isCustom && item.color && !isActive ? { color: item.color } : undefined;

  if (isEditing) {
    if (isDragging) {
      return (
        <div
          ref={setNodeRef}
          style={style}
          className="border-2 border-dashed border-sidebar-border rounded-md px-2 py-1.5"
        >
          <span className="invisible flex items-center gap-2">
            <DotsSixVertical className="h-4 w-4" weight="bold" />
            <span className="w-6 h-6 rounded-md" />
            <span className="text-sm font-medium">{item.name}</span>
          </span>
        </div>
      );
    }

    return (
      <SidebarMenuItem ref={setNodeRef} style={style}>
        <div className="flex items-center gap-2 w-full py-1.5 px-2 rounded-md hover:bg-sidebar-accent transition-colors">
          <button
            className="cursor-grab active:cursor-grabbing touch-none p-0.5 text-muted-foreground hover:text-sidebar-foreground flex-shrink-0"
            {...attributes}
            {...listeners}
          >
            <DotsSixVertical className="h-4 w-4" weight="bold" />
          </button>
          <IconComponent className="h-4 w-4 flex-shrink-0 text-foreground" style={iconStyle} />
          <span className="text-sm font-semibold truncate text-foreground">{item.name}</span>
        </div>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={item.name}>
        <Link to={item.href} onClick={onNavigate} className="relative flex items-center gap-2 w-full">
          <IconComponent className="h-4 w-4 flex-shrink-0 text-foreground" style={iconStyle} />
          <span className={cn("text-[13px] font-medium truncate text-foreground", isActive && "font-semibold")}>{item.name}</span>
          {item.badge !== undefined && item.badge > 0 && (
            <span className="ml-auto flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#E41E3F] text-[9px] font-bold text-white flex-shrink-0">
              {item.badge > 99 ? '99+' : item.badge}
            </span>
          )}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

// App Sidebar component
function AppSidebar() {
  const location = useLocation();
  const { hasAnyCapability, organization } = useAuthStore();
  const { unreadTotal: unreadMessages, setUnreadCounts, latestSenders, channelNames, unreadByChannel } = useChatStore();
  const { data: unreadData } = useUnreadCounts();

  // Fetch badge counts
  // Fetch dashboard metrics for open tasks count
  const { data: dashboardMetrics } = useDashboardMetrics();
  const { data: unreadEmailsData } = useUnreadInboxCount(); // Get unread emails

  // Get today's events for calendar badge
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const { data: todayEventsData } = useEvents({
    startDate: today.toISOString(),
    endDate: tomorrow.toISOString(),
  });

  // Calculate badge counts
  const pendingTasksCount = dashboardMetrics?.openTasks || 0;
  const todayEventsCount = todayEventsData?.events?.length || 0;
  const unreadEmailsCount = unreadEmailsData?.count || 0;
  const orgId = organization?._id;

  // Fetch sidebar config from API (synced across devices)
  const { data: sidebarConfigData } = useSidebarConfig();
  const updateSidebarConfig = useUpdateSidebarConfig();

  // Initialize state from API data or defaults
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [editMode, setEditMode] = useState(false);
  const [customNavOrder, setCustomNavOrder] = useState<Record<string, string[]>>({});
  const [customSections, setCustomSections] = useState<NavSection[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState('');
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);
  const [sidebarVisibility, setSidebarVisibility] = useState<Record<string, boolean>>({});
  const [itemPlacement, setItemPlacement] = useState<Record<string, 'sidebar' | 'dock' | 'both' | 'hidden'>>({});
  const [dockEnabled, setDockEnabled] = useState(false);
  const [dockItems, setDockItems] = useState<string[]>([]);
  const [dockSize, setDockSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [dockAutoHide, setDockAutoHide] = useState(false);
  const [topbarItems, setTopbarItems] = useState<string[]>(DEFAULT_TOPBAR_ITEMS.map(i => i.id));
  const { setOpenMobile, state: sidebarState } = useSidebar();
  const isSidebarCollapsed = sidebarState === 'collapsed';

  // Track if we've initialized from API to prevent saving on first load
  const hasInitializedRef = useRef(false);
  // Track what came from the API (not what we're trying to save) to detect real changes
  const apiDataRef = useRef<{
    navOrder?: string;
    collapsedSections?: string;
    customSections?: string;
    dock?: string;
    itemPlacement?: string;
    topbarItems?: string;
  }>({});
  // Track pending save to prevent duplicate calls
  const isSavingRef = useRef(false);
  const activeImportJob = useUIStore(state => state.activeImportJob);

  // Sync state from API data when it loads - only on initial load, not after saves
  useEffect(() => {
    if (sidebarConfigData && !hasInitializedRef.current) {
      setCollapsedSections(sidebarConfigData.collapsedSections || {});
      setCustomNavOrder(sidebarConfigData.navOrder || {});
      // Transform API's SidebarCustomSection to NavSection format
      const apiSections = sidebarConfigData.customSections || [];
      const navSections: NavSection[] = apiSections.map((section, index) => ({
        id: section.id,
        label: section.name,
        order: index + 1, // Start after DEFAULT_SECTION
        collapsible: true,
        isCustom: true,
      }));
      setCustomSections(navSections);
      setSidebarVisibility(sidebarConfigData.moduleVisibility || {});

      // Initialize item placement for dock filtering
      if (sidebarConfigData.itemPlacement) {
        setItemPlacement(sidebarConfigData.itemPlacement);
      }

      // Initialize dock config
      if (sidebarConfigData.dock) {
        setDockEnabled(sidebarConfigData.dock.enabled || false);
        setDockItems(sidebarConfigData.dock.items || []);
        setDockSize(sidebarConfigData.dock.size || 'medium');
        setDockAutoHide(sidebarConfigData.dock.autoHide || false);
      }

      if (sidebarConfigData.topbarItems && sidebarConfigData.topbarItems.length > 0) {
        setTopbarItems(sidebarConfigData.topbarItems);
      }

      // Store API data to compare against for detecting real changes
      apiDataRef.current = {
        navOrder: JSON.stringify(sidebarConfigData.navOrder || {}),
        collapsedSections: JSON.stringify(sidebarConfigData.collapsedSections || {}),
        customSections: JSON.stringify(apiSections),
        dock: JSON.stringify(sidebarConfigData.dock || { enabled: false, items: [], size: 'medium', autoHide: false }),
        itemPlacement: JSON.stringify(sidebarConfigData.itemPlacement || {}),
        topbarItems: JSON.stringify(sidebarConfigData.topbarItems || []),
      };
      hasInitializedRef.current = true;
    }
  }, [sidebarConfigData]);

  // Listen for sidebar visibility changes from ModulesSettingsPage (triggers refetch)
  useEffect(() => {
    const handleVisibilityChange = () => {
      // The mutation in ModulesSettingsPage should invalidate the query
      // but also update local state for immediate feedback
      if (sidebarConfigData) {
        setSidebarVisibility(sidebarConfigData.moduleVisibility || {});
      }
    };
    window.addEventListener('sidebar-visibility-changed', handleVisibilityChange);
    return () => window.removeEventListener('sidebar-visibility-changed', handleVisibilityChange);
  }, [sidebarConfigData]);

  // All sections (default + custom)
  const allSections = useMemo(() => {
    return [DEFAULT_SECTION, ...customSections];
  }, [customSections]);

  // Drag-and-drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  // Store current values in refs so saveSidebarConfig doesn't need them as deps
  const navOrderRef = useRef(customNavOrder);
  const collapsedSectionsRef = useRef(collapsedSections);
  const customSectionsRef = useRef(customSections);
  const dockEnabledRef = useRef(dockEnabled);
  const dockItemsRef = useRef(dockItems);
  const dockSizeRef = useRef(dockSize);
  const dockAutoHideRef = useRef(dockAutoHide);
  const itemPlacementRef = useRef(itemPlacement);
  const topbarItemsRef = useRef(topbarItems);

  // Keep refs in sync with state
  useEffect(() => { navOrderRef.current = customNavOrder; }, [customNavOrder]);
  useEffect(() => { collapsedSectionsRef.current = collapsedSections; }, [collapsedSections]);
  useEffect(() => { customSectionsRef.current = customSections; }, [customSections]);
  useEffect(() => { dockEnabledRef.current = dockEnabled; }, [dockEnabled]);
  useEffect(() => { dockItemsRef.current = dockItems; }, [dockItems]);
  useEffect(() => { dockSizeRef.current = dockSize; }, [dockSize]);
  useEffect(() => { dockAutoHideRef.current = dockAutoHide; }, [dockAutoHide]);
  useEffect(() => { itemPlacementRef.current = itemPlacement; }, [itemPlacement]);
  useEffect(() => { topbarItemsRef.current = topbarItems; }, [topbarItems]);

  // Save sidebar config - stable callback that reads from refs
  const saveSidebarConfig = useCallback(() => {
    if (!orgId || !hasInitializedRef.current || isSavingRef.current) return;

    const currentNavOrder = navOrderRef.current;
    const currentCollapsed = collapsedSectionsRef.current;
    const currentSections = customSectionsRef.current;
    const currentDockConfig = {
      enabled: dockEnabledRef.current,
      items: dockItemsRef.current,
      size: dockSizeRef.current,
      autoHide: dockAutoHideRef.current,
    };
    const currentItemPlacement = itemPlacementRef.current;

    const apiFormatSections = currentSections.map(section => ({
      id: section.id,
      name: section.label,
      items: [] as string[],
    }));

    const navOrderStr = JSON.stringify(currentNavOrder);
    const collapsedStr = JSON.stringify(currentCollapsed);
    const sectionsStr = JSON.stringify(apiFormatSections);
    const dockStr = JSON.stringify(currentDockConfig);
    const placementStr = JSON.stringify(currentItemPlacement);
    const currentTopbarItems = topbarItemsRef.current;
    const topbarStr = JSON.stringify(currentTopbarItems);

    // Only save if something actually changed from what the API had
    const hasChanges =
      navOrderStr !== apiDataRef.current.navOrder ||
      collapsedStr !== apiDataRef.current.collapsedSections ||
      sectionsStr !== apiDataRef.current.customSections ||
      dockStr !== apiDataRef.current.dock ||
      placementStr !== apiDataRef.current.itemPlacement ||
      topbarStr !== apiDataRef.current.topbarItems;

    if (!hasChanges) return;

    // Mark as saving and update what we consider "API data" to prevent re-saves
    isSavingRef.current = true;
    apiDataRef.current = {
      navOrder: navOrderStr,
      collapsedSections: collapsedStr,
      customSections: sectionsStr,
      dock: dockStr,
      itemPlacement: placementStr,
      topbarItems: topbarStr,
    };

    updateSidebarConfig.mutate(
      {
        navOrder: currentNavOrder,
        collapsedSections: currentCollapsed,
        customSections: apiFormatSections,
        dock: currentDockConfig,
        itemPlacement: currentItemPlacement,
        topbarItems: currentTopbarItems,
      },
      {
        onSettled: () => {
          // Reset saving flag after mutation completes (success or error)
          isSavingRef.current = false;
        },
      }
    );
  }, [orgId, updateSidebarConfig]);

  // Save when exiting edit mode - but only once, with debounce
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastEditModeRef = useRef(editMode);

  useEffect(() => {
    // Only trigger save when editMode transitions from true to false
    const wasEditing = lastEditModeRef.current;
    lastEditModeRef.current = editMode;

    if (wasEditing && !editMode && hasInitializedRef.current) {
      // Clear any pending save
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      saveTimeoutRef.current = setTimeout(() => {
        saveSidebarConfig();
        saveTimeoutRef.current = null;
      }, 500);
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [editMode, saveSidebarConfig]);

  // Sync unread counts from API to store
  useEffect(() => {
    if (unreadData) {
      setUnreadCounts(
        unreadData.total,
        unreadData.channels,
        unreadData.latestSenders,
        unreadData.channelNames
      );
    }
  }, [unreadData, setUnreadCounts]);

  // Add new group handler
  const handleAddGroup = () => {
    if (newGroupName.trim()) {
      const newSection: NavSection = {
        id: `custom-${Date.now()}`,
        label: newGroupName.trim(),
        order: allSections.length,
        collapsible: true,
        isCustom: true,
      };
      setCustomSections(prev => [...prev, newSection]);
      setNewGroupName('');
      setShowNewGroupInput(false);
    }
  };

  // Delete group handler
  const handleDeleteGroup = (sectionId: string) => {
    setCustomSections(prev => prev.filter(s => s.id !== sectionId));
    // Move items from deleted section back to default
    setCustomNavOrder(prev => {
      const next = { ...prev };
      const itemsToMove = next[sectionId] || [];
      delete next[sectionId];
      if (itemsToMove.length > 0) {
        next['default'] = [...(next['default'] || []), ...itemsToMove];
      }
      return next;
    });
  };

  const toggleSection = (sectionId: string) => {
    setCollapsedSections(prev => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };


  // Fetch module configurations and branding
  const { data: moduleConfigsData } = useModuleConfigs();
  const { data: customModulesData } = useCustomModules();
  const { data: brandingData } = useBranding();

  const moduleConfigs = moduleConfigsData?.modules || [];
  const customModules = customModulesData?.modules || [];

  // Check if specific modules are enabled at org level
  // Default to true if no config exists (module not explicitly disabled)
  const isModuleEnabled = (moduleId: CoreModuleId) => {
    const config = moduleConfigs.find((c) => c.moduleId === moduleId);
    if (!config) return true;
    return config.enabled;
  };

  // Build navigation items (all in default section initially)
  const navigation = useMemo(() => {
    const navItems: NavItem[] = [];

    navItems.push({ name: 'Dashboard', href: '/', icon: SquaresFour, sortOrder: 0, section: 'default' });
    navItems.push({ name: 'CRM', href: '/crm', icon: ChartLineUp, requiredCapabilities: ['view_contacts'], sortOrder: 1, section: 'default' });
    navItems.push({ name: 'Tasks', href: '/tasks', icon: coreModuleIcons.tasks, requiredCapabilities: ['view_tasks'], sortOrder: 2, section: 'default', badge: pendingTasksCount > 0 ? pendingTasksCount : undefined });
    navItems.push({ name: 'Calendar', href: '/calendar', icon: Calendar, sortOrder: 3, section: 'default', badge: todayEventsCount > 0 ? todayEventsCount : undefined });

    // Collect unique senders from all channels with unread messages
    const uniqueSendersMap = new Map<string, { initials: string; odId: string }>();
    Object.values(latestSenders).forEach((sender) => {
      if (sender.odId && !uniqueSendersMap.has(sender.odId)) {
        const initials = `${sender.firstName?.charAt(0) || ''}${sender.lastName?.charAt(0) || ''}`.toUpperCase();
        if (initials) {
          uniqueSendersMap.set(sender.odId, { initials, odId: sender.odId });
        }
      }
    });
    const allSenderAvatars = Array.from(uniqueSendersMap.values());
    const displayedAvatars = allSenderAvatars.slice(0, 3);
    const extraSendersCount = allSenderAvatars.length > 3 ? allSenderAvatars.length - 3 : 0;

    // Get unread channel names
    const unreadChannelsList = Object.entries(unreadByChannel)
      .filter(([, count]) => count > 0)
      .map(([channelId]) => channelNames[channelId])
      .filter(Boolean);

    navItems.push({
      name: 'Messages',
      href: '/messages',
      icon: ChatCircle,
      sortOrder: 4,
      section: 'default',
      badge: unreadMessages > 0 ? unreadMessages : undefined,
      senderAvatars: unreadMessages > 0 && displayedAvatars.length > 0 ? displayedAvatars : undefined,
      extraSendersCount: unreadMessages > 0 ? extraSendersCount : undefined,
      unreadChannels: unreadChannelsList.length > 0 ? unreadChannelsList : undefined,
    });
    navItems.push({ name: 'Emails', href: '/emails', icon: Envelope, sortOrder: 5, section: 'default', badge: unreadEmailsCount > 0 ? unreadEmailsCount : undefined });
    navItems.push({ name: 'Files', href: '/files', icon: coreModuleIcons.files, requiredCapabilities: ['view_documents'], sortOrder: 6, section: 'default' });
    navItems.push({ name: 'Forms', href: '/forms', icon: FileText, sortOrder: 7, section: 'default' });
    navItems.push({ name: 'Contacts', href: '/contacts', icon: coreModuleIcons.contacts, requiredCapabilities: ['view_contacts'], sortOrder: 8, section: 'default' });
    navItems.push({ name: 'Workflows', href: '/workflows', icon: coreModuleIcons.workflows, requiredCapabilities: ['view_workflows'], sortOrder: 9, section: 'default' });
    navItems.push({ name: 'Financials', href: '/financials', icon: CurrencyDollar, requiredCapabilities: ['view_financials'], sortOrder: 10, section: 'default' });

    if (isModuleEnabled('invoices')) {
      navItems.push({ name: 'Invoices', href: '/invoices', icon: coreModuleIcons.invoices, requiredCapabilities: ['view_financials'], sortOrder: 11, section: 'default' });
    }

    if (isModuleEnabled('assets')) {
      navItems.push({ name: 'Assets', href: '/assets', icon: coreModuleIcons.assets, requiredCapabilities: ['view_assets'], sortOrder: 12, section: 'default' });
    }

    // Portal settings are always available (no org-level enable check needed)
    navItems.push({ name: 'Client Portal', href: '/settings/portal', icon: coreModuleIcons.portal, sortOrder: 13, section: 'default' });

    navItems.push({ name: 'Appointments', href: '/appointments', icon: coreModuleIcons.appointments, sortOrder: 14, section: 'default' });

    if (isModuleEnabled('signatures')) {
      navItems.push({ name: 'E-Signatures', href: '/signatures', icon: coreModuleIcons.signatures, sortOrder: 15, section: 'default' });
    }

    if (isModuleEnabled('meetings')) {
      navItems.push({ name: 'Meetings', href: '/meetings', icon: coreModuleIcons.meetings, sortOrder: 16, section: 'default' });
    }

    if (isModuleEnabled('reports')) {
      navItems.push({ name: 'Reports', href: '/reports', icon: coreModuleIcons.reports, requiredCapabilities: ['view_reports'], sortOrder: 17, section: 'default' });
    }

    // Ticketing System
    navItems.push({ name: 'Tickets', href: '/tickets', icon: Ticket, requiredCapabilities: ['view_tickets'], sortOrder: 18, section: 'default' });

    // Projects
    navItems.push({ name: 'Projects', href: '/projects', icon: Kanban, requiredCapabilities: ['view_projects'], sortOrder: 19, section: 'default' });

    // HR Module - hidden from sidebar for internal testing (access via /hr URL directly)
    // navItems.push({ name: 'Human Resources', href: '/hr', icon: UsersFour, sortOrder: 17, section: 'default' });

    customModules
      .filter((module) => module.enabled)
      .forEach((module, index) => {
        navItems.push({
          name: module.pluralLabel,
          href: `/custom/${module.name}`,
          icon: Stack,
          sortOrder: 20 + index,
          section: 'default',
          color: module.color,
          isCustom: true,
        });
      });

    return navItems.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [moduleConfigs, customModules, unreadMessages, pendingTasksCount, todayEventsCount, unreadEmailsCount, latestSenders, channelNames, unreadByChannel]);

  // Check if a module is visible based on user's sidebar preferences
  const isModuleVisible = (moduleId: string): boolean => {
    if (sidebarVisibility[moduleId] !== undefined) {
      return sidebarVisibility[moduleId];
    }
    // Default to visible (all modules shown by default)
    return true;
  };

  // Map nav item href to module ID for visibility check
  const getModuleIdFromHref = (href: string): string | null => {
    const hrefToModuleMap: Record<string, string> = {
      '/emails': 'emails',
      '/crm': 'crm',
      '/messages': 'messages',
      '/forms': 'forms',
      '/financials': 'financials',
      '/contacts': 'contacts',
      '/assets': 'assets',
      '/tasks': 'tasks',
      '/calendar': 'calendar',
      '/files': 'documents',
      '/documents': 'documents',
      '/invoices': 'invoices',
      '/workflows': 'workflows',
      '/reports': 'reports',
      '/settings/portal': 'portal',
      '/appointments': 'appointments',
      '/signatures': 'signatures',
      '/tickets': 'tickets',
      '/projects': 'projects',
      // '/hr': 'hr', // HR hidden from sidebar for internal testing
    };
    // Check for custom modules
    if (href.startsWith('/custom/')) {
      const moduleName = href.replace('/custom/', '');
      return `custom_${moduleName}`;
    }
    return hrefToModuleMap[href] || null;
  };

  // Filter by capabilities and user visibility preferences
  const filteredNavigation = navigation.filter((item) => {
    // First check capabilities
    if (item.requiredCapabilities && !hasAnyCapability(item.requiredCapabilities)) {
      return false;
    }
    // Then check user's visibility preference
    const moduleId = getModuleIdFromHref(item.href);
    if (moduleId && !isModuleVisible(moduleId)) {
      return false;
    }
    return true;
  });

  // Filter items for sidebar (exclude dock-only items)
  const sidebarNavigation = useMemo(() => {
    return filteredNavigation.filter((item) => {
      const moduleId = getModuleIdFromHref(item.href);
      if (!moduleId) return true;
      const placement = itemPlacement[moduleId];
      // Show in sidebar if: no placement set, placement is 'sidebar' or 'both'
      return !placement || placement === 'sidebar' || placement === 'both';
    });
  }, [filteredNavigation, itemPlacement]);

  // Build section override map
  const sectionOverrides = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [sectionId, hrefs] of Object.entries(customNavOrder)) {
      for (const href of hrefs) {
        map[href] = sectionId;
      }
    }
    return map;
  }, [customNavOrder]);

  // Get valid section IDs
  const validSectionIds = useMemo(() => new Set(allSections.map(s => s.id)), [allSections]);

  // Group by section for rendering (uses sidebarNavigation to exclude dock-only items)
  const navigationBySection = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const s of allSections) {
      map.set(s.id, []);
    }
    for (const item of sidebarNavigation) {
      let section = sectionOverrides[item.href] || item.section;
      if (!validSectionIds.has(section)) {
        section = 'default';
      }
      const list = map.get(section) ?? [];
      list.push(item);
      map.set(section, list);
    }
    // Apply custom ordering per section
    for (const [sectionId, items] of map.entries()) {
      const order = customNavOrder[sectionId];
      if (order?.length) {
        items.sort((a, b) => {
          const ai = order.indexOf(a.href);
          const bi = order.indexOf(b.href);
          if (ai === -1 && bi === -1) return 0;
          if (ai === -1) return 1;
          if (bi === -1) return -1;
          return ai - bi;
        });
      }
    }
    return map;
  }, [sidebarNavigation, customNavOrder, sectionOverrides, allSections, validSectionIds]);

  // Resolve the active dragged item for overlay
  const activeItem = useMemo(
    () => (activeId ? filteredNavigation.find((i) => i.href === activeId) ?? null : null),
    [activeId, filteredNavigation]
  );

  // Handle drag events
  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeHref = active.id as string;
      const overIdStr = over.id as string;

      const sourceContainer = active.data.current?.sortable?.containerId as string | undefined;
      const overContainer = (over.data.current?.sortable?.containerId as string | undefined)
        ?? (overIdStr.startsWith('droppable-') ? overIdStr.replace('droppable-', '') : undefined);

      if (!sourceContainer || !overContainer || sourceContainer === overContainer) return;

      setCustomNavOrder((prev) => {
        const next = { ...prev };
        const sourceItems = next[sourceContainer]
          ? [...next[sourceContainer]]
          : (navigationBySection.get(sourceContainer) || []).map((i) => i.href);
        const destItems = next[overContainer]
          ? [...next[overContainer]]
          : (navigationBySection.get(overContainer) || []).map((i) => i.href);

        const srcIdx = sourceItems.indexOf(activeHref);
        if (srcIdx > -1) sourceItems.splice(srcIdx, 1);

        if (!destItems.includes(activeHref)) {
          const overHref = over.data.current?.sortable ? overIdStr : null;
          const destIdx = overHref ? destItems.indexOf(overHref) : -1;
          if (destIdx >= 0) {
            destItems.splice(destIdx, 0, activeHref);
          } else {
            destItems.push(activeHref);
          }
        }

        next[sourceContainer] = sourceItems;
        next[overContainer] = destItems;
        return next;
      });
    },
    [navigationBySection]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveId(null);
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const activeHref = active.id as string;
      const overIdStr = over.id as string;

      const sourceContainer = active.data.current?.sortable?.containerId as string | undefined;
      const overContainer = (over.data.current?.sortable?.containerId as string | undefined)
        ?? (overIdStr.startsWith('droppable-') ? overIdStr.replace('droppable-', '') : undefined);

      if (!sourceContainer || !overContainer) return;

      // Handle drop to dock
      if (overContainer === 'dock') {
        const moduleId = getModuleIdFromHref(activeHref);
        if (moduleId && !dockItems.includes(moduleId)) {
          setDockItems(prev => [...prev, moduleId]);
          // Set to 'both' by default when adding to dock
          setItemPlacement(prev => ({
            ...prev,
            [moduleId]: 'both',
          }));
        }
        return;
      }

      if (sourceContainer === overContainer) {
        const items = navigationBySection.get(sourceContainer) || [];
        const oldIndex = items.findIndex((i) => i.href === activeHref);
        const newIndex = items.findIndex((i) => i.href === overIdStr);
        if (oldIndex === -1 || newIndex === -1) return;

        const reordered = arrayMove(items, oldIndex, newIndex);
        setCustomNavOrder((prev) => ({
          ...prev,
          [sourceContainer]: reordered.map((i) => i.href),
        }));
      }
    },
    [navigationBySection, dockItems]
  );

  const handleNavigate = () => {
    setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon" className="h-full">
      {/* Logo at top — consistent spacing */}
      <div className="shrink-0 flex items-center justify-between px-3 py-3 bg-card">
        <Link to="/" className="flex items-center min-w-0 group-data-[state=collapsed]:justify-center">
          <img
            src="/Suitenote-logo.png"
            alt="Suitenote"
            className="h-6 w-auto object-contain group-data-[state=collapsed]:h-5"
          />
        </Link>
      </div>
      {/* Organization switcher */}
      <SidebarHeader className="shrink-0 px-3 py-2">
        <OrgSwitcher />
      </SidebarHeader>

      {/* Navigation Content */}
      <SidebarContent>
        {editMode ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            {allSections.map((section) => {
              const items = navigationBySection.get(section.id) || [];

              return (
                <SidebarGroup key={section.id}>
                  <div className="flex items-center justify-between">
                    <SidebarGroupLabel className="flex items-center gap-2 px-2">
                      {section.collapsible ? (
                        <button onClick={() => toggleSection(section.id)} className="hover:bg-sidebar-accent rounded p-0.5 transition-colors text-sidebar-foreground/50">
                          {collapsedSections[section.id] ? (
                            <CaretRight className="h-3 w-3" />
                          ) : (
                            <CaretDown className="h-3 w-3" />
                          )}
                        </button>
                      ) : (
                        <CaretDown className="h-3 w-3 text-sidebar-foreground/50" />
                      )}
                      {section.label}
                    </SidebarGroupLabel>
                    {section.isCustom && (
                      <button
                        onClick={() => handleDeleteGroup(section.id)}
                        className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-destructive rounded opacity-0 group-hover:opacity-100 transition-opacity mr-2"
                        title="Delete group"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {(isSidebarCollapsed || !collapsedSections[section.id]) && (
                    <SidebarGroupContent>
                      <SortableContext
                        id={section.id}
                        items={items.map((i) => i.href)}
                        strategy={verticalListSortingStrategy}
                      >
                        <DroppableSection id={section.id}>
                          <SidebarMenu>
                            {items.length > 0 ? (
                              items.map((item) => {
                                const active =
                                  location.pathname === item.href ||
                                  (item.href !== '/' && location.pathname.startsWith(item.href));
                                return (
                                  <SortableNavItem
                                    key={item.href}
                                    item={item}
                                    isActive={active}
                                    isEditing
                                    onNavigate={handleNavigate}
                                  />
                                );
                              })
                            ) : (
                              <div className="px-3 py-2 text-xs text-muted-foreground italic">
                                Drag or add tabs here
                              </div>
                            )}
                          </SidebarMenu>
                        </DroppableSection>
                      </SortableContext>
                    </SidebarGroupContent>
                  )}
                </SidebarGroup>
              );
            })}

            {/* Add new group */}
            <SidebarGroup>
              {showNewGroupInput ? (
                <div className="px-2 py-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddGroup();
                        if (e.key === 'Escape') {
                          setShowNewGroupInput(false);
                          setNewGroupName('');
                        }
                      }}
                      placeholder="Group name"
                      className="flex-1 px-2 py-1 text-sm border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring bg-background"
                      autoFocus
                    />
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleAddGroup}>
                      <Check className="h-4 w-4" weight="bold" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => {
                        setShowNewGroupInput(false);
                        setNewGroupName('');
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <SidebarMenuButton onClick={() => setShowNewGroupInput(true)} className="text-primary">
                  <Plus className="h-4 w-4" />
                  <span>Add group</span>
                </SidebarMenuButton>
              )}
            </SidebarGroup>

            {/* Dock Settings Section */}
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-2">
                <span>Footer Dock</span>
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-2 space-y-3">
                  {/* Enable/Disable Toggle */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Enable Dock</span>
                    <button
                      onClick={() => setDockEnabled(!dockEnabled)}
                      className={cn(
                        "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                        dockEnabled ? "bg-primary" : "bg-muted"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                          dockEnabled ? "translate-x-4" : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>

                  {dockEnabled && (
                    <>
                      {/* Size Selector */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Size</span>
                        <div className="flex gap-1">
                          {(['small', 'medium', 'large'] as const).map((size) => (
                            <button
                              key={size}
                              onClick={() => setDockSize(size)}
                              className={cn(
                                "px-2 py-0.5 text-xs rounded transition-colors",
                                dockSize === size
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted text-muted-foreground hover:bg-muted/80"
                              )}
                            >
                              {size.charAt(0).toUpperCase() + size.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Auto-hide Toggle */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Auto-hide</span>
                        <button
                          onClick={() => setDockAutoHide(!dockAutoHide)}
                          className={cn(
                            "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                            dockAutoHide ? "bg-primary" : "bg-muted"
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                              dockAutoHide ? "translate-x-4" : "translate-x-1"
                            )}
                          />
                        </button>
                      </div>

                      {/* Dock Items List */}
                      <div className="space-y-1">
                        <span className="text-xs text-muted-foreground">Dock Items (drag from above)</span>
                        <DroppableSection id="dock">
                          <div className="min-h-[40px] rounded-md border border-dashed border-muted-foreground/30 p-1.5">
                            {dockItems.length === 0 ? (
                              <p className="text-xs text-muted-foreground/50 text-center py-1">
                                Drop items here
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {dockItems.map((moduleId) => {
                                  const navItem = filteredNavigation.find((item) => {
                                    const itemModuleId = getModuleIdFromHref(item.href);
                                    return itemModuleId === moduleId;
                                  });
                                  if (!navItem) return null;
                                  const IconComponent = navItem.icon;
                                  return (
                                    <div
                                      key={moduleId}
                                      className="flex items-center gap-1 px-1.5 py-0.5 bg-muted rounded text-xs group"
                                    >
                                      <IconComponent className="h-3 w-3" />
                                      <span className="truncate max-w-[60px]">{navItem.name}</span>
                                      <button
                                        onClick={() => {
                                          setDockItems(prev => prev.filter(id => id !== moduleId));
                                          // Remove dock-only placement when removing from dock
                                          setItemPlacement(prev => {
                                            const next = { ...prev };
                                            if (next[moduleId] === 'dock') {
                                              delete next[moduleId];
                                            } else if (next[moduleId] === 'both') {
                                              next[moduleId] = 'sidebar';
                                            }
                                            return next;
                                          });
                                        }}
                                        className="ml-0.5 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </DroppableSection>
                      </div>

                      {/* Quick add buttons for common items */}
                      <div className="space-y-1">
                        <span className="text-xs text-muted-foreground">Quick add</span>
                        <div className="flex flex-wrap gap-1">
                          {filteredNavigation
                            .filter(item => {
                              const moduleId = getModuleIdFromHref(item.href);
                              return moduleId && !dockItems.includes(moduleId);
                            })
                            .slice(0, 6)
                            .map((item) => {
                              const moduleId = getModuleIdFromHref(item.href);
                              if (!moduleId) return null;
                              const IconComponent = item.icon;
                              return (
                                <button
                                  key={moduleId}
                                  onClick={() => {
                                    setDockItems(prev => [...prev, moduleId]);
                                    // Set to 'both' by default when adding to dock
                                    setItemPlacement(prev => ({
                                      ...prev,
                                      [moduleId]: 'both',
                                    }));
                                  }}
                                  className="flex items-center gap-1 px-1.5 py-0.5 bg-muted/50 hover:bg-muted rounded text-xs transition-colors"
                                  title={`Add ${item.name} to dock`}
                                >
                                  <IconComponent className="h-3 w-3" />
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </SidebarGroupContent>
            </SidebarGroup>

            <DragOverlay dropAnimation={null}>
              {activeItem ? (() => {
                const IconComp = activeItem.icon;
                return (
                  <div className="flex items-center gap-2 px-2 py-1.5 bg-background shadow-lg rounded-md border border-border" style={{ width: 200 }}>
                    <DotsSixVertical className="h-4 w-4 text-muted-foreground" weight="bold" />
                    <IconComp className="flex-shrink-0" />
                    <span className="truncate">{activeItem.name}</span>
                  </div>
                );
              })() : null}
            </DragOverlay>
          </DndContext>
        ) : (
          /* Normal view - show items grouped by section */
          (() => {
            // Check if sidebar is completely empty
            const totalItems = Array.from(navigationBySection.values()).reduce((sum, items) => sum + items.length, 0);

            if (totalItems === 0) {
              return (
                <SidebarGroup>
                  <SidebarGroupContent>
                    <div className="px-3 py-2">
                      <p className="text-xs text-muted-foreground italic">
                        Drag or add tabs here
                      </p>
                      <Link
                        to="/modules"
                        className="text-xs text-primary hover:underline mt-1 inline-block"
                        onClick={handleNavigate}
                      >
                        Feature Settings
                      </Link>
                    </div>
                  </SidebarGroupContent>
                </SidebarGroup>
              );
            }

            return allSections.map((section) => {
              const items = navigationBySection.get(section.id) || [];
              if (items.length === 0) return null;

              return (
                <SidebarGroup key={section.id}>
                  <SidebarGroupLabel className="flex items-center gap-2">
                    {section.collapsible ? (
                      <button onClick={() => toggleSection(section.id)} className="hover:bg-sidebar-accent rounded p-0.5 transition-colors">
                        {collapsedSections[section.id] ? (
                          <CaretRight className="h-3 w-3" />
                        ) : (
                          <CaretDown className="h-3 w-3" />
                        )}
                      </button>
                    ) : (
                      <CaretDown className="h-3 w-3" />
                    )}
                    {section.label}
                  </SidebarGroupLabel>

                  {/* Always show content when sidebar is collapsed (icon mode), otherwise respect section collapse */}
                  {(isSidebarCollapsed || !collapsedSections[section.id]) && (
                    <SidebarGroupContent>
                      <SidebarMenu>
                        {items.map((item) => {
                          const active =
                            location.pathname === item.href ||
                            (item.href !== '/' && location.pathname.startsWith(item.href));
                          const IconComponent = item.icon;
                          const iconStyle = item.isCustom && item.color && !active ? { color: item.color } : undefined;
                          const showImportBadge = item.href === '/contacts' && activeImportJob &&
                            (activeImportJob.status === 'pending' || activeImportJob.status === 'processing');
                          // Build tooltip with unread channel names if available
                          const tooltipContent = item.unreadChannels?.length
                            ? `${item.name} • Unread in: ${item.unreadChannels.slice(0, 3).map(c => `#${c}`).join(', ')}${item.unreadChannels.length > 3 ? ` +${item.unreadChannels.length - 3} more` : ''}`
                            : item.name;
                          return (
                            <SidebarMenuItem key={item.href}>
                              <SidebarMenuButton asChild isActive={active} tooltip={tooltipContent}>
                                <Link to={item.href} onClick={handleNavigate} className="relative flex items-center gap-2 w-full">
                                  <IconComponent className="h-4 w-4 flex-shrink-0 text-foreground" style={iconStyle} />
                                  <span className={cn("text-[13px] font-medium truncate text-foreground", active && "font-semibold")}>{item.name}</span>
                                  {showImportBadge && (
                                    <span className="ml-auto flex items-center gap-1 text-xs text-blue-400">
                                      <ArrowsClockwise className="h-3 w-3 animate-spin" />
                                      <span>{activeImportJob.progress}%</span>
                                    </span>
                                  )}
                                  {item.badge !== undefined && item.badge > 0 && !showImportBadge && (
                                    <span className="ml-auto flex items-center gap-1">
                                      {/* Show up to 3 sender avatars for messages */}
                                      {item.senderAvatars && item.senderAvatars.length > 0 && (
                                        <span className="flex items-center -space-x-1">
                                          {item.senderAvatars.slice(0, 2).map((avatar, idx) => (
                                            <span
                                              key={avatar.odId}
                                              className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-500/10 border border-blue-500/20"
                                              style={{ zIndex: 2 - idx }}
                                            >
                                              <span className="text-[7px] font-semibold text-blue-400">{avatar.initials}</span>
                                            </span>
                                          ))}
                                        </span>
                                      )}
                                      <span className="flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#E41E3F] text-[9px] font-bold text-white">
                                        {item.badge > 99 ? '99+' : item.badge}
                                      </span>
                                    </span>
                                  )}
                                </Link>
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  )}
                </SidebarGroup>
              );
            });
          })()
        )}

      </SidebarContent>

      {/* Footer: User menu, Settings, All Features + Edit Navigation */}
      <SidebarFooter className="flex flex-col items-stretch gap-1 px-2 py-2 mt-auto border-t border-border group-data-[collapsible=icon]:group-data-[state=collapsed]:px-1 group-data-[collapsible=icon]:group-data-[state=collapsed]:items-center">
        <div className="group-data-[collapsible=icon]:group-data-[state=collapsed]:hidden flex flex-col gap-0.5 w-full min-w-0">
          <div className="flex items-center gap-1.5 w-full pb-1.5 mb-1">
            <UserMenu triggerClassName="h-8 w-8 rounded-lg flex-shrink-0" />
            <Link
              to="/settings"
              onClick={handleNavigate}
              className={cn(
                'flex items-center justify-center w-8 h-8 rounded-lg transition-colors flex-shrink-0 ml-auto',
                location.pathname.startsWith('/settings')
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
              )}
              title="Settings"
            >
              <Gear className="h-4 w-4" weight={location.pathname.startsWith('/settings') ? 'fill' : 'regular'} />
            </Link>
          </div>
          <Link
            to="/modules"
            onClick={handleNavigate}
            className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-sidebar-accent transition-colors text-sidebar-foreground"
          >
            <span className="text-sm font-medium">All Features</span>
          </Link>

          <button
            onClick={() => setEditMode(!editMode)}
            className={cn(
              "flex items-center gap-2 px-2 py-1.5 rounded-md transition-colors w-full text-left",
              editMode ? "bg-sidebar-accent" : "hover:bg-sidebar-accent"
            )}
          >
            <span className="text-sm font-medium text-sidebar-foreground">
              {editMode ? 'Done' : 'Edit Navigation'}
            </span>
          </button>

          <div className="pt-2 mt-1 border-t border-border">
            <p className="text-[11px] leading-[14px] text-muted-foreground">
              <Link to="/privacy" onClick={handleNavigate} className="hover:underline">Privacy</Link>
              {' · '}
              <Link to="/terms" onClick={handleNavigate} className="hover:underline">Terms</Link>
              {' · '}
              <Link to="/help" onClick={handleNavigate} className="hover:underline">Help</Link>
            </p>
          </div>
        </div>

        {/* Collapsed state icons */}
        <div className="hidden group-data-[collapsible=icon]:group-data-[state=collapsed]:flex flex-col items-center gap-2">
          <button
            onClick={() => setEditMode(!editMode)}
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              editMode
                ? "bg-[#1877F2] text-white"
                : "text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            )}
            title={editMode ? 'Done Editing' : 'Edit Navigation'}
          >
            <PencilSimple className="h-4 w-4" />
          </button>
          <Link
            to="/modules"
            onClick={handleNavigate}
            className="p-1.5 rounded-lg text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
            title="All Features"
          >
            <Lightbulb className="h-4 w-4" />
          </Link>
          <SidebarTrigger
            className="p-1.5 rounded-lg text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
            title="Expand sidebar"
          />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

// Vertical icon bar on the right - dock style with special notepad
function RightIconBar({
  onOpenAiChat,
  onOpenNotepad,
  isNotepadOpen,
  isAiChatOpen,
}: {
  onOpenAiChat: () => void;
  onOpenNotepad: () => void;
  isNotepadOpen: boolean;
  isAiChatOpen: boolean;
}) {
  const location = useLocation();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const getScale = (index: number): number => {
    if (hoveredIndex === null) return 1;
    const distance = Math.abs(index - hoveredIndex);
    if (distance === 0) return 1.3;
    if (distance === 1) return 1.15;
    return 1;
  };

  const getTranslateX = (index: number): number => {
    if (hoveredIndex === null) return 0;
    const distance = Math.abs(index - hoveredIndex);
    if (distance === 0) return -8;
    if (distance === 1) return -4;
    return 0;
  };

  return (
    <div
      className="hidden md:flex flex-col items-center py-4 px-2 gap-1.5 bg-sidebar-background"
    >
      {/* User Avatar - at top */}
      <div className="mb-1">
        <UserMenu triggerClassName="w-10 h-10" />
      </div>

      {/* Divider */}
      <div className="w-8 h-px bg-sidebar-border my-1" />

      {/* Notepad - Yellow icon */}
      <button
        className={cn(
          "w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-150",
          isNotepadOpen
            ? "text-amber-400 bg-amber-400/10"
            : "text-amber-400 hover:bg-amber-400/10"
        )}
        onClick={onOpenNotepad}
        title="Notepad"
        onMouseEnter={() => setHoveredIndex(0)}
        onMouseLeave={() => setHoveredIndex(null)}
        style={{
          transform: `scale(${getScale(0)}) translateX(${getTranslateX(0)}px)`,
          transition: 'transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Note className="h-6 w-6" weight={isNotepadOpen ? 'fill' : 'regular'} />
      </button>

      {/* AI Assistant */}
      <button
        className={cn(
          "w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-150",
          isAiChatOpen
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
        )}
        onClick={onOpenAiChat}
        title="AI Assistant"
        onMouseEnter={() => setHoveredIndex(1)}
        onMouseLeave={() => setHoveredIndex(null)}
        style={{
          transform: `scale(${getScale(1)}) translateX(${getTranslateX(1)}px)`,
          transition: 'transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Robot className="h-6 w-6" weight={isAiChatOpen ? 'fill' : 'regular'} />
      </button>

      {/* Calendar */}
      <Link
        to="/calendar"
        className={cn(
          "w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-150",
          location.pathname.startsWith('/calendar')
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
        )}
        title="Calendar"
        onMouseEnter={() => setHoveredIndex(2)}
        onMouseLeave={() => setHoveredIndex(null)}
        style={{
          transform: `scale(${getScale(2)}) translateX(${getTranslateX(2)}px)`,
          transition: 'transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Calendar className="h-6 w-6" weight={location.pathname.startsWith('/calendar') ? 'fill' : 'regular'} />
      </Link>

      {/* Help */}
      <Link
        to="/help"
        className={cn(
          "w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-150",
          location.pathname === '/help'
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
        )}
        title="Help"
        onMouseEnter={() => setHoveredIndex(3)}
        onMouseLeave={() => setHoveredIndex(null)}
        style={{
          transform: `scale(${getScale(3)}) translateX(${getTranslateX(3)}px)`,
          transition: 'transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Question className="h-6 w-6" weight={location.pathname === '/help' ? 'fill' : 'regular'} />
      </Link>

      {/* Settings at bottom */}
      <div className="flex-1" />
      <Link
        to="/settings"
        className={cn(
          "w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-150",
          location.pathname.startsWith('/settings')
            ? "bg-primary/15 text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
        )}
        title="Settings"
        onMouseEnter={() => setHoveredIndex(4)}
        onMouseLeave={() => setHoveredIndex(null)}
        style={{
          transform: `scale(${getScale(4)}) translateX(${getTranslateX(4)}px)`,
          transition: 'transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Gear className="h-6 w-6" weight={location.pathname.startsWith('/settings') ? 'fill' : 'regular'} />
      </Link>
    </div>
  );
}

// Main content wrapper
function MainContent({
  dockItems,
  dockConfig,
}: {
  dockItems: DockItem[];
  dockConfig: { enabled: boolean; items: string[]; size: 'small' | 'medium' | 'large'; autoHide: boolean };
}) {
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [notepadOpen, setNotepadOpen] = useState(false);
  const [notepadMinimized, setNotepadMinimized] = useState(false);
  const { setOpenMobile } = useSidebar();

  return (
    <>
      <SidebarInset className="min-h-0 flex flex-col bg-white dark:bg-background">
        {/* System Alert Banner - shows critical system alerts at the very top */}
        <SystemAlertBanner />

        {/* Trial Banner - shows above everything when trial is active */}
        <TrialBanner />

        {/* Main content area - Spotify style layout */}
        <main className="flex-1 min-h-0 overflow-hidden min-w-0 flex flex-row">
          {/* Content area with gradient background */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Spotify-style gradient background from gray-50 to white */}
            <div className="flex-1 min-w-0 overflow-auto no-scrollbar bg-white dark:bg-background">
              <Outlet />
            </div>
          </div>

          {/* Right icon bar - Gmail style */}
          <RightIconBar
            onOpenAiChat={() => {
              const newAiChatState = !aiChatOpen;
              setAiChatOpen(newAiChatState);
              if (newAiChatState && notepadOpen) {
                setNotepadOpen(false);
                setNotepadMinimized(true);
              }
            }}
            onOpenNotepad={() => {
              setNotepadOpen(!notepadOpen);
              setNotepadMinimized(false);
            }}
            isNotepadOpen={notepadOpen}
            isAiChatOpen={aiChatOpen}
          />
        </main>
      </SidebarInset>

      {/* Trial Expired Blocking Overlay */}
      <TrialExpiredBlock />

      {/* AI Chat Panel */}
      <AIChatPanel isOpen={aiChatOpen} onClose={() => setAiChatOpen(false)} />

      {/* Notepad */}
      <NotepadPanel
        isOpen={notepadOpen}
        onClose={() => {
          setNotepadOpen(false);
          setNotepadMinimized(false);
        }}
        onMinimize={() => {
          setNotepadOpen(false);
          setNotepadMinimized(true);
        }}
      />

      {/* Minimized Notepad Tab */}
      {notepadMinimized && !notepadOpen && (
        <button
          onClick={() => {
            setNotepadOpen(true);
            setNotepadMinimized(false);
          }}
          className="fixed bottom-4 right-16 z-40 flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg transition-all hover:shadow-xl hover:scale-105 bg-amber-400 border border-amber-500 text-black"
        >
          <Note className="h-4 w-4" />
          <span className="text-sm font-medium">Notes</span>
        </button>
      )}

      {/* Footer Dock - macOS style navigation dock */}
      {dockConfig.enabled && dockItems.length > 0 && (
        <FooterDock
          items={dockItems}
          size={dockConfig.size}
          autoHide={dockConfig.autoHide}
        />
      )}
    </>
  );
}

// Layout wrapper that provides dock state
function LayoutContent() {
  const { hasAnyCapability } = useAuthStore();
  const { data: sidebarConfigData } = useSidebarConfig();
  const { data: moduleConfigsData } = useModuleConfigs();
  const { data: customModulesData } = useCustomModules();
  const { unreadTotal: unreadMessages } = useChatStore();
  const { data: dashboardMetrics } = useDashboardMetrics();
  const { data: unreadEmailsData } = useUnreadInboxCount();

  // Get today's events for calendar badge
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const { data: todayEventsData } = useEvents({
    startDate: today.toISOString(),
    endDate: tomorrow.toISOString(),
  });

  // Calculate badge counts
  const pendingTasksCount = dashboardMetrics?.openTasks || 0;
  const todayEventsCount = todayEventsData?.events?.length || 0;
  const unreadEmailsCount = unreadEmailsData?.count || 0;

  const moduleConfigs = moduleConfigsData?.modules || [];
  const customModules = customModulesData?.modules || [];

  // Check if specific modules are enabled at org level
  const isModuleEnabled = (moduleId: CoreModuleId) => {
    const config = moduleConfigs.find((c) => c.moduleId === moduleId);
    if (!config) return true;
    return config.enabled;
  };

  // Dock configuration state
  const [dockConfig, setDockConfig] = useState<{ enabled: boolean; items: string[]; size: 'small' | 'medium' | 'large'; autoHide: boolean }>({
    enabled: false,
    items: [],
    size: 'medium',
    autoHide: false,
  });
  // itemPlacement will be used in future dock customization UI
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_itemPlacement, setItemPlacement] = useState<Record<string, 'sidebar' | 'dock' | 'both' | 'hidden'>>({});

  // Sync dock config from API
  useEffect(() => {
    if (sidebarConfigData) {
      if (sidebarConfigData.dock) {
        setDockConfig(sidebarConfigData.dock);
      }
      if (sidebarConfigData.itemPlacement) {
        setItemPlacement(sidebarConfigData.itemPlacement);
      }
    }
  }, [sidebarConfigData]);

  // Build full navigation for dock items
  const fullNavigation = useMemo(() => {
    const navItems: NavItem[] = [];

    navItems.push({ name: 'Dashboard', href: '/', icon: SquaresFour, sortOrder: 0, section: 'default' });
    navItems.push({ name: 'CRM', href: '/crm', icon: ChartLineUp, requiredCapabilities: ['view_contacts'], sortOrder: 1, section: 'default' });
    navItems.push({ name: 'Tasks', href: '/tasks', icon: coreModuleIcons.tasks, requiredCapabilities: ['view_tasks'], sortOrder: 2, section: 'default', badge: pendingTasksCount > 0 ? pendingTasksCount : undefined });
    navItems.push({ name: 'Calendar', href: '/calendar', icon: Calendar, sortOrder: 3, section: 'default', badge: todayEventsCount > 0 ? todayEventsCount : undefined });
    navItems.push({ name: 'Messages', href: '/messages', icon: ChatCircle, sortOrder: 4, section: 'default', badge: unreadMessages > 0 ? unreadMessages : undefined });
    navItems.push({ name: 'Emails', href: '/emails', icon: Envelope, sortOrder: 5, section: 'default', badge: unreadEmailsCount > 0 ? unreadEmailsCount : undefined });
    navItems.push({ name: 'Files', href: '/files', icon: coreModuleIcons.files, requiredCapabilities: ['view_documents'], sortOrder: 6, section: 'default' });
    navItems.push({ name: 'Forms', href: '/forms', icon: FileText, sortOrder: 7, section: 'default' });
    navItems.push({ name: 'Contacts', href: '/contacts', icon: coreModuleIcons.contacts, requiredCapabilities: ['view_contacts'], sortOrder: 8, section: 'default' });
    navItems.push({ name: 'Workflows', href: '/workflows', icon: coreModuleIcons.workflows, requiredCapabilities: ['view_workflows'], sortOrder: 9, section: 'default' });
    navItems.push({ name: 'Financials', href: '/financials', icon: CurrencyDollar, requiredCapabilities: ['view_financials'], sortOrder: 10, section: 'default' });

    if (isModuleEnabled('invoices')) {
      navItems.push({ name: 'Invoices', href: '/invoices', icon: coreModuleIcons.invoices, requiredCapabilities: ['view_financials'], sortOrder: 11, section: 'default' });
    }

    if (isModuleEnabled('assets')) {
      navItems.push({ name: 'Assets', href: '/assets', icon: coreModuleIcons.assets, requiredCapabilities: ['view_assets'], sortOrder: 12, section: 'default' });
    }

    navItems.push({ name: 'Client Portal', href: '/settings/portal', icon: coreModuleIcons.portal, sortOrder: 13, section: 'default' });
    navItems.push({ name: 'Appointments', href: '/appointments', icon: coreModuleIcons.appointments, sortOrder: 14, section: 'default' });

    if (isModuleEnabled('signatures')) {
      navItems.push({ name: 'E-Signatures', href: '/signatures', icon: coreModuleIcons.signatures, sortOrder: 15, section: 'default' });
    }

    if (isModuleEnabled('meetings')) {
      navItems.push({ name: 'Meetings', href: '/meetings', icon: coreModuleIcons.meetings, sortOrder: 16, section: 'default' });
    }

    if (isModuleEnabled('reports')) {
      navItems.push({ name: 'Reports', href: '/reports', icon: coreModuleIcons.reports, requiredCapabilities: ['view_reports'], sortOrder: 17, section: 'default' });
    }

    navItems.push({ name: 'Tickets', href: '/tickets', icon: Ticket, requiredCapabilities: ['view_tickets'], sortOrder: 18, section: 'default' });
    navItems.push({ name: 'Projects', href: '/projects', icon: Kanban, requiredCapabilities: ['view_projects'], sortOrder: 19, section: 'default' });

    customModules
      .filter((module) => module.enabled)
      .forEach((module, index) => {
        navItems.push({
          name: module.pluralLabel,
          href: `/custom/${module.name}`,
          icon: Stack,
          sortOrder: 20 + index,
          section: 'default',
          color: module.color,
          isCustom: true,
        });
      });

    return navItems.filter((item) => {
      if (item.requiredCapabilities && !hasAnyCapability(item.requiredCapabilities)) {
        return false;
      }
      return true;
    });
  }, [moduleConfigs, customModules, hasAnyCapability, unreadMessages, pendingTasksCount, todayEventsCount, unreadEmailsCount]);

  // Map nav item href to module ID
  const getModuleIdFromHref = (href: string): string | null => {
    const hrefToModuleMap: Record<string, string> = {
      '/emails': 'emails',
      '/crm': 'crm',
      '/messages': 'messages',
      '/forms': 'forms',
      '/financials': 'financials',
      '/contacts': 'contacts',
      '/assets': 'assets',
      '/tasks': 'tasks',
      '/calendar': 'calendar',
      '/files': 'documents',
      '/documents': 'documents',
      '/invoices': 'invoices',
      '/workflows': 'workflows',
      '/reports': 'reports',
      '/settings/portal': 'portal',
      '/appointments': 'appointments',
      '/signatures': 'signatures',
      '/tickets': 'tickets',
      '/projects': 'projects',
    };
    if (href.startsWith('/custom/')) {
      const moduleName = href.replace('/custom/', '');
      return `custom_${moduleName}`;
    }
    return hrefToModuleMap[href] || null;
  };

  // Build dock items from navigation
  const dockItems = useMemo((): DockItem[] => {
    if (!dockConfig.enabled || dockConfig.items.length === 0) return [];

    const items: DockItem[] = [];
    for (const moduleId of dockConfig.items) {
      const navItem = fullNavigation.find((item) => {
        const itemModuleId = getModuleIdFromHref(item.href);
        return itemModuleId === moduleId;
      });
      if (navItem) {
        items.push({
          id: moduleId,
          name: navItem.name,
          href: navItem.href,
          icon: navItem.icon,
          badge: navItem.badge,
          color: navItem.color,
        });
      }
    }
    return items;
  }, [dockConfig.enabled, dockConfig.items, fullNavigation]);

  return (
    <>
      <AppSidebar />
      <MainContent dockItems={dockItems} dockConfig={dockConfig} />
    </>
  );
}

export default function MainLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <SidebarProvider>
        <LayoutContent />
      </SidebarProvider>
    </div>
  );
}
