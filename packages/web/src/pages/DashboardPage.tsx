import { Link } from 'react-router-dom';
import { useEnabledModules, useSidebarConfig } from '../services/settings.api';
import { useAuthStore } from '../stores/authStore';
import { useDashboardMetrics } from '../services/dashboard.api';
import { useEvents } from '../services/scheduling.api';
import { useUnreadCounts } from '../services/chat.api';
import { useUnreadInboxCount } from '../services/emails.api';
import { cn } from '../lib/utils';
import type { Capability } from '@standard/shared';
import {
  CheckSquare,
  Users,
  Calendar,
  ChatCircle,
  Envelope,
  FolderOpen,
  Receipt,
  FlowArrow,
  CurrencyDollar,
  ChartLineUp,
  Cube,
  Robot,
  PaperPlaneTilt,
  type Icon,
} from '@phosphor-icons/react';
import { useState } from 'react';

// Core module icon mapping
const coreModuleIcons: Record<string, Icon> = {
  tasks: CheckSquare,
  crm: ChartLineUp,
  contacts: Users,
  calendar: Calendar,
  messages: ChatCircle,
  emails: Envelope,
  files: FolderOpen,
  invoices: Receipt,
  workflows: FlowArrow,
  financials: CurrencyDollar,
};

// Spotify-style vibrant colors for modules
const moduleColors: Record<string, string> = {
  tasks: '#10b981',      // Emerald green
  crm: '#6366f1',        // Indigo
  contacts: '#3b82f6',   // Blue
  calendar: '#8b5cf6',   // Violet
  messages: '#ec4899',   // Pink
  emails: '#f43f5e',     // Rose
  files: '#14b8a6',      // Teal
  invoices: '#f59e0b',   // Amber
  workflows: '#a855f7',  // Purple
  financials: '#22c55e', // Green
};

// Default colors for custom modules
const customModuleColors = [
  '#06b6d4', // Cyan
  '#f97316', // Orange
  '#84cc16', // Lime
  '#db2777', // Pink-600
  '#4f46e5', // Indigo-600
  '#0ea5e9', // Sky
  '#c026d3', // Fuchsia
  '#475569', // Slate
];


// Core module routes
const coreModuleRoutes: Record<string, string> = {
  tasks: '/tasks',
  crm: '/crm',
  contacts: '/contacts',
  calendar: '/calendar',
  messages: '/messages',
  emails: '/emails',
  files: '/files',
  invoices: '/invoices',
  workflows: '/workflows',
  financials: '/financials',
};

// Core module capabilities
const coreModuleCapabilities: Record<string, Capability[]> = {
  tasks: ['view_tasks'],
  crm: ['view_contacts'],
  contacts: ['view_contacts'],
  calendar: [],
  messages: ['view_messages'],
  emails: ['view_emails'],
  files: ['view_documents'],
  invoices: ['view_invoices'],
  workflows: ['view_workflows'],
  financials: ['view_financials'],
};

// Priority order for modules (most used first)
const modulePriority: Record<string, number> = {
  tasks: 1,
  emails: 2,
  calendar: 3,
  messages: 4,
  crm: 5,
  contacts: 6,
  files: 7,
  invoices: 8,
  workflows: 9,
  financials: 10,
};

interface ModuleTile {
  id: string;
  name: string;
  href: string;
  icon: Icon;
  badge?: number;
  isCustom?: boolean;
  color: string;
}

export default function DashboardPage() {
  const { user, capabilities } = useAuthStore();
  const { data: enabledModulesData, isLoading: isLoadingModules } = useEnabledModules();
  const { data: sidebarConfig } = useSidebarConfig();
  const { data: metrics } = useDashboardMetrics();
  const { data: unreadCounts } = useUnreadCounts();
  const { data: unreadInboxCount } = useUnreadInboxCount();
  const [aiInput, setAiInput] = useState('');

  // Get today's events count
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const { data: todayEventsData } = useEvents({ startDate: today.toISOString(), endDate: tomorrow.toISOString() });

  const hasCapability = (caps: Capability[]) => {
    if (!caps || caps.length === 0) return true;
    return caps.some((cap) => capabilities?.includes(cap));
  };

  // Build list of enabled modules from the navigation endpoint
  const modules: ModuleTile[] = [];
  const moduleVisibility = sidebarConfig?.moduleVisibility || {};

  // Get modules from the enabled modules response
  const enabledModules = enabledModulesData?.modules || [];

  for (const mod of enabledModules) {
    const moduleId = mod.id;
    const route = mod.type === 'custom' ? `/custom/${moduleId}` : coreModuleRoutes[moduleId] || `/${moduleId}`;

    // Check visibility in sidebar config
    const isHidden = moduleVisibility[route] === false;
    if (isHidden) continue;

    // Check capabilities for core modules
    if (mod.type === 'core') {
      const requiredCaps = coreModuleCapabilities[moduleId] || [];
      if (!hasCapability(requiredCaps)) continue;
    }

    const Icon = mod.type === 'core' ? (coreModuleIcons[moduleId] || Cube) : Cube;

    // Calculate badges
    let badge: number | undefined;
    if (moduleId === 'tasks' && metrics?.openTasks) {
      badge = metrics.openTasks;
    } else if (moduleId === 'calendar' && todayEventsData?.events?.length) {
      badge = todayEventsData.events.length;
    } else if (moduleId === 'messages' && unreadCounts?.total) {
      badge = unreadCounts.total;
    } else if (moduleId === 'emails' && unreadInboxCount?.count) {
      badge = unreadInboxCount.count;
    }

    // Get color for the module
    const color = mod.type === 'core'
      ? moduleColors[moduleId] || '#6b7280'
      : customModuleColors[modules.filter(m => m.isCustom).length % customModuleColors.length];

    modules.push({
      id: moduleId,
      name: mod.singularLabel || mod.pluralLabel || moduleId,
      href: route,
      icon: Icon,
      badge,
      isCustom: mod.type === 'custom',
      color,
    });
  }

  // Sort modules by priority (most used first), custom modules at end
  modules.sort((a, b) => {
    if (a.isCustom && !b.isCustom) return 1;
    if (!a.isCustom && b.isCustom) return -1;
    const priorityA = modulePriority[a.id] || 99;
    const priorityB = modulePriority[b.id] || 99;
    return priorityA - priorityB;
  });

  const handleAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim()) return;
    // Dispatch event to open AI chat with the input
    window.dispatchEvent(new CustomEvent('open-ai-chat', { detail: { message: aiInput } }));
    setAiInput('');
  };

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="h-full min-h-0 flex flex-col overflow-y-auto">
      <div className="flex-1 p-4 md:p-6 max-w-5xl mx-auto w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            {greeting()}, {user?.firstName || 'there'}
          </h1>
          <p className="text-muted-foreground mt-1">
            Here's what's happening today
          </p>
        </div>

        {/* AI Chat */}
        <form onSubmit={handleAiSubmit} className="mb-6 flex gap-2">
          <div className="relative flex-1">
            <Robot className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" weight="duotone" />
            <input
              type="text"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Ask AI anything..."
              className="w-full h-10 pl-10 pr-4 rounded-lg bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            <PaperPlaneTilt className="h-4 w-4" weight="bold" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>

        {/* Quick Stats - Spotify-style colored cards */}
        {metrics && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm">
              <p className="text-3xl font-bold text-foreground tabular-nums">{metrics.openTasks || 0}</p>
              <p className="text-sm text-muted-foreground font-medium">Open Tasks</p>
            </div>
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm">
              <p className="text-3xl font-bold text-foreground tabular-nums">{todayEventsData?.events?.length || 0}</p>
              <p className="text-sm text-muted-foreground font-medium">Events Today</p>
            </div>
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm">
              <p className="text-3xl font-bold text-foreground tabular-nums">{unreadInboxCount?.count || 0}</p>
              <p className="text-sm text-muted-foreground font-medium">Unread Emails</p>
            </div>
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm">
              <p className="text-3xl font-bold text-foreground tabular-nums">
                {unreadCounts?.total || 0}
              </p>
              <p className="text-sm text-muted-foreground font-medium">Messages</p>
            </div>
          </div>
        )}

        {/* Modules Section - Spotify "Browse all" style header */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-foreground">
            Browse all
          </h2>
        </div>

        {/* Loading state */}
        {isLoadingModules && modules.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          </div>
        )}

        {/* Module Grid - Spotify-style vibrant cards */}
        {modules.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {modules.map((module) => {
              const ModuleIcon = module.icon;
              return (
                <Link
                  key={module.id}
                  to={module.href}
                  className={cn(
                    'group relative h-40 rounded-lg overflow-hidden cursor-pointer',
                    'hover:scale-105 transition-transform duration-200',
                    'shadow-lg'
                  )}
                  style={{ backgroundColor: module.color }}
                >
                  {/* Badge - white background for contrast */}
                  {module.badge && module.badge > 0 && (
                    <div className="absolute top-3 right-3 min-w-[24px] h-6 px-2 flex items-center justify-center rounded-full bg-white/90 text-gray-900 text-xs font-bold shadow-sm">
                      {module.badge > 99 ? '99+' : module.badge}
                    </div>
                  )}

                  {/* Title at top */}
                  <div className="p-4">
                    <h3 className="text-white text-lg font-semibold drop-shadow-sm">
                      {module.name}
                    </h3>
                  </div>

                  {/* Icon in bottom right corner - rotated like Spotify */}
                  <div
                    className="absolute bottom-0 right-0 w-20 h-20 flex items-center justify-center"
                    style={{
                      transform: 'translateX(8px) translateY(8px) rotate(25deg)',
                    }}
                  >
                    <div className="w-16 h-16 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-xl">
                      <ModuleIcon
                        className="h-8 w-8 text-white"
                        weight="fill"
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Empty state - only show after loading */}
        {!isLoadingModules && modules.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl bg-card border border-border">
            <Cube className="h-12 w-12 text-muted-foreground mb-4" weight="duotone" />
            <h2 className="text-lg font-semibold text-foreground mb-2">No modules available</h2>
            <p className="text-sm text-muted-foreground">
              Contact your administrator to enable modules for your account.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
