import { useState, useCallback, useEffect } from 'react';
import {
  useModuleConfigs,
  useCustomModules,
  useUpdateModuleConfig,
  useUpdateCustomModule,
  useDeleteCustomModule,
  useSidebarConfig,
  useUpdateSidebarConfig,
} from '../../services/settings.api';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { toast } from '../../stores/notificationStore';
import { EditModuleModal } from '../../components/settings/EditModuleModal';
import { CreateCustomModuleModal } from '../../components/settings/CreateCustomModuleModal';
import {
  PageSectionPage, PageHeader, PageHeaderTabs, PageHeaderTab, PageHeaderAction,
} from '../../components/page-sections';
import type { ModuleConfig, CustomModule, CoreModuleId, Capability } from '@standard/shared';
import {
  PRESET_MODULE_CATEGORIES,
  getPresetsByCategory,
  type ModulePreset,
} from '@standard/shared';
import {
  CalendarCheck,
  ChartBar,
  ChartLineUp,
  Calendar,
  ChatCircle,
  CheckSquare,
  CurrencyDollar,
  DotsThreeVertical,
  Envelope,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  Info,
  Kanban,
  Package,
  Pencil,
  PencilSimple,
  Plus,
  SquaresFour,
  Stack,
  Ticket,
  Trash,
  Users,
  VideoCamera,
  Wrench,
} from '@phosphor-icons/react';

// Icon mapping for core modules
const moduleIcons: Record<CoreModuleId, React.ElementType> = {
  dashboard: SquaresFour,
  emails: Envelope,
  crm: ChartLineUp,
  messages: ChatCircle,
  tools: Wrench,
  forms: FileText,
  financials: CurrencyDollar,
  contacts: Users,
  assets: Package,
  tasks: CheckSquare,
  calendar: Calendar,
  files: FolderOpen,
  invoices: CurrencyDollar,
  workflows: GitBranch,
  reports: ChartBar,
  portal: Globe,
  appointments: CalendarCheck,
  signatures: PencilSimple,
  meetings: VideoCamera,
  tickets: Ticket,
  projects: Kanban,
};

// Module capability requirements
const moduleCapabilities: Record<CoreModuleId, Capability[]> = {
  dashboard: [],
  emails: [],
  crm: ['view_contacts'],
  messages: ['view_messages'],
  tools: [],
  forms: [],
  financials: ['view_financials'],
  contacts: ['view_contacts'],
  assets: ['view_assets'],
  tasks: ['view_tasks'],
  calendar: [],
  files: ['view_documents'],
  invoices: ['view_financials'],
  workflows: ['view_workflows'],
  reports: ['view_reports'],
  portal: ['manage_organization'],
  appointments: [],
  signatures: ['view_documents'],
  meetings: [],
  tickets: [],
  projects: [],
};

// Module sections for organized display
const moduleSection = {
  frontOffice: {
    label: 'Front Office — Customers & Sales',
    modules: [
      { id: 'contacts' as CoreModuleId, name: 'Contacts', description: 'Manage people and clients' },
      { id: 'crm' as CoreModuleId, name: 'CRM', description: 'Sales pipeline and deals' },
      { id: 'emails' as CoreModuleId, name: 'Emails', description: 'Email inbox and outbox' },
      { id: 'messages' as CoreModuleId, name: 'Messages', description: 'Internal team messaging' },
      { id: 'forms' as CoreModuleId, name: 'Forms', description: 'Create and manage forms' },
      { id: 'portal' as CoreModuleId, name: 'Client Portal', description: 'Client-facing portal' },
      { id: 'signatures' as CoreModuleId, name: 'E-Signatures', description: 'Send documents for e-signature' },
      { id: 'appointments' as CoreModuleId, name: 'Online Booking', description: 'Online booking & scheduling' },
      { id: 'calendar' as CoreModuleId, name: 'Calendar', description: 'Schedule and appointments' },
      { id: 'meetings' as CoreModuleId, name: 'Meetings', description: 'Schedule and track meetings' },
    ],
  },
  operations: {
    label: 'Operations — Work & Delivery',
    modules: [
      { id: 'tasks' as CoreModuleId, name: 'Tasks', description: 'To-dos and assignments' },
      { id: 'projects' as CoreModuleId, name: 'Projects', description: 'Project management and tracking' },
      { id: 'tickets' as CoreModuleId, name: 'Tickets', description: 'Support tickets and issue tracking' },
      { id: 'workflows' as CoreModuleId, name: 'Workflows', description: 'Automate business processes' },
      { id: 'assets' as CoreModuleId, name: 'Assets', description: 'Track properties and equipment' },
      { id: 'files' as CoreModuleId, name: 'Files', description: 'Store and organize files' },
      { id: 'tools' as CoreModuleId, name: 'Tools', description: 'Productivity tools' },
      { id: 'dashboard' as CoreModuleId, name: 'Dashboard', description: 'Overview and quick access' },
    ],
  },
  backOffice: {
    label: 'Back Office — Money & Management',
    modules: [
      { id: 'invoices' as CoreModuleId, name: 'Invoices', description: 'Billing and payments' },
      { id: 'financials' as CoreModuleId, name: 'Financials', description: 'Financial overview' },
      { id: 'reports' as CoreModuleId, name: 'Reports', description: 'Analytics and dashboards' },
    ],
  },
};

// All available core modules (flat list for compatibility)
const sidebarModules: Array<{ id: CoreModuleId; name: string; description: string }> = [
  ...moduleSection.frontOffice.modules,
  ...moduleSection.operations.modules,
  ...moduleSection.backOffice.modules,
];

export default function ModulesSettingsPage() {
  const [activeTab, setActiveTab] = useState('sidebar');
  const [editingModule, setEditingModule] = useState<ModuleConfig | null>(null);
  const [editingCustomModule, setEditingCustomModule] = useState<CustomModule | null>(null);
  const [moduleToDelete, setModuleToDelete] = useState<CustomModule | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [presetForCreate, setPresetForCreate] = useState<ModulePreset | null>(null);

  const { hasCapability, hasAnyCapability, organization } = useAuthStore();
  const orgId = organization?._id;

  // Fetch sidebar config from API
  const { data: sidebarConfigData, isLoading: isLoadingSidebar } = useSidebarConfig();
  const updateSidebarConfig = useUpdateSidebarConfig();

  const [sidebarVisibility, setSidebarVisibility] = useState<Record<string, boolean>>({});

  // Sync local state with API data
  useEffect(() => {
    if (sidebarConfigData?.moduleVisibility) {
      setSidebarVisibility(sidebarConfigData.moduleVisibility);
    }
  }, [sidebarConfigData]);

  const { data: moduleConfigsData, isLoading: isLoadingModules, error: modulesError } = useModuleConfigs();
  const { data: customModulesData, isLoading: isLoadingCustom, error: customError } = useCustomModules();
  const updateModuleMutation = useUpdateModuleConfig();
  const updateCustomModuleMutation = useUpdateCustomModule();
  const deleteModuleMutation = useDeleteCustomModule();

  const isAdmin = hasCapability('manage_organization');

  const moduleConfigs = moduleConfigsData?.modules || [];
  const customModules = customModulesData?.modules || [];

  // Check if user has capability for a module
  const hasModuleCapability = useCallback((moduleId: CoreModuleId): boolean => {
    const caps = moduleCapabilities[moduleId];
    if (!caps || caps.length === 0) return true;
    return hasAnyCapability(caps);
  }, [hasAnyCapability]);

  // Get module visibility (user preference or default to true for new accounts)
  const isModuleVisible = useCallback((moduleId: string): boolean => {
    if (sidebarVisibility[moduleId] !== undefined) {
      return sidebarVisibility[moduleId];
    }
    // Default: visible (all modules shown by default)
    return true;
  }, [sidebarVisibility]);

  // Toggle module visibility in user's sidebar (saves to API)
  const handleToggleSidebarVisibility = (moduleId: string, label: string) => {
    const newVisibility = { ...sidebarVisibility, [moduleId]: !isModuleVisible(moduleId) };
    setSidebarVisibility(newVisibility);
    updateSidebarConfig.mutate({ moduleVisibility: newVisibility });
    // Dispatch event to notify MainLayout to refresh
    window.dispatchEvent(new CustomEvent('sidebar-visibility-changed'));
    toast.success(`${label} ${newVisibility[moduleId] ? 'added to' : 'removed from'} sidebar`);
  };

  // Admin: Toggle org-level module enabled state
  const handleToggleOrgModule = async (moduleId: CoreModuleId, currentEnabled: boolean, label: string) => {
    try {
      await updateModuleMutation.mutateAsync({ moduleId, enabled: !currentEnabled });
      toast.success(`${label} ${currentEnabled ? 'disabled' : 'enabled'} for organization`);
    } catch {
      toast.error('Failed to update module');
    }
  };

  const handleDeleteCustomModule = async () => {
    if (!moduleToDelete) return;
    try {
      await deleteModuleMutation.mutateAsync(moduleToDelete._id);
      toast.success('Module deleted');
      setModuleToDelete(null);
    } catch {
      toast.error('Failed to delete module');
    }
  };

  const handleToggleCustomModule = async (module: CustomModule) => {
    if (isAdmin) {
      try {
        await updateCustomModuleMutation.mutateAsync({ id: module._id, enabled: !module.enabled });
        toast.success(module.enabled ? 'Module disabled' : 'Module enabled');
      } catch {
        toast.error('Failed to update module');
      }
    } else {
      // Non-admin: just toggle sidebar visibility
      handleToggleSidebarVisibility(`custom_${module.name}`, module.pluralLabel);
    }
  };

  // For org-level enabled check
  const getOrgModuleEnabled = (moduleId: CoreModuleId): boolean => {
    const config = moduleConfigs.find(m => m.moduleId === moduleId);
    return config?.enabled ?? false;
  };

  const getModuleConfig = (moduleId: CoreModuleId): ModuleConfig | undefined => {
    return moduleConfigs.find(m => m.moduleId === moduleId);
  };

  const isLoading = isLoadingModules || isLoadingCustom || isLoadingSidebar;
  const hasError = modulesError || customError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <p className="text-red-400 mb-2">Failed to load modules</p>
        <p className="text-sm text-muted-foreground">Please try again later.</p>
      </div>
    );
  }

  const tabs = isAdmin
    ? [
        { id: 'sidebar', label: 'Your Sidebar' },
        { id: 'org', label: 'Organization' },
        { id: 'custom', label: 'Custom Modules' },
        { id: 'presets', label: 'Templates' },
      ]
    : [
        { id: 'sidebar', label: 'Your Sidebar' },
      ];

  return (
    <>
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <PageHeader
          title="Features"
          actions={isAdmin ? <PageHeaderAction onClick={() => setIsCreateModalOpen(true)} icon={Plus}>New Module</PageHeaderAction> : undefined}
          tabs={
            <PageHeaderTabs>
              {tabs.map((tab) => (
                <PageHeaderTab key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
                  {tab.label}
                </PageHeaderTab>
              ))}
            </PageHeaderTabs>
          }
        />

        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          {/* Your Sidebar Tab - User's personal sidebar preferences */}
          {activeTab === 'sidebar' && (
            <div className="space-y-6">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-card border border-border">
                <Info className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground">
                    Choose which modules appear in your sidebar. This only affects your view.
                  </p>
                  {!isAdmin && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Some modules may not be available based on your permissions.
                    </p>
                  )}
                </div>
              </div>

              {/* Front Office */}
              <div>
                <h2 className="text-sm font-medium text-muted-foreground mb-3">{moduleSection.frontOffice.label}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {moduleSection.frontOffice.modules.map((module) => {
                    const hasCapability = hasModuleCapability(module.id);
                    const isVisible = isModuleVisible(module.id);
                    const Icon = moduleIcons[module.id];
                    const config = getModuleConfig(module.id);
                    const displayName = config?.pluralLabel || module.name;

                    if (!hasCapability) {
                      return (
                        <div
                          key={module.id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card/30 border-border opacity-50 cursor-not-allowed"
                        >
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-zinc-200 dark:bg-zinc-800">
                            <Icon className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-muted-foreground truncate">{displayName}</p>
                            <p className="text-xs text-muted-foreground">No access</p>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleSidebarVisibility(module.id, displayName)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isVisible
                            ? 'bg-card border-primary/50 hover:border-zinc-600'
                            : 'bg-card/50 border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isVisible ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}>
                          <Icon className={`h-4 w-4 ${isVisible ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isVisible ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{module.description}</p>
                        </div>
                        <Badge variant={isVisible ? 'success' : 'secondary'} className="text-xs">
                          {isVisible ? 'Visible' : 'Hidden'}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Operations */}
              <div>
                <h2 className="text-sm font-medium text-muted-foreground mb-3">{moduleSection.operations.label}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {moduleSection.operations.modules.map((module) => {
                    const hasCapability = hasModuleCapability(module.id);
                    const isVisible = isModuleVisible(module.id);
                    const Icon = moduleIcons[module.id];
                    const config = getModuleConfig(module.id);
                    const displayName = config?.pluralLabel || module.name;

                    if (!hasCapability) {
                      return (
                        <div
                          key={module.id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card/30 border-border opacity-50 cursor-not-allowed"
                        >
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-zinc-200 dark:bg-zinc-800">
                            <Icon className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-muted-foreground truncate">{displayName}</p>
                            <p className="text-xs text-muted-foreground">No access</p>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleSidebarVisibility(module.id, displayName)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isVisible
                            ? 'bg-card border-primary/50 hover:border-zinc-600'
                            : 'bg-card/50 border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isVisible ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}>
                          <Icon className={`h-4 w-4 ${isVisible ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isVisible ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{module.description}</p>
                        </div>
                        <Badge variant={isVisible ? 'success' : 'secondary'} className="text-xs">
                          {isVisible ? 'Visible' : 'Hidden'}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Back Office */}
              <div>
                <h2 className="text-sm font-medium text-muted-foreground mb-3">{moduleSection.backOffice.label}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {moduleSection.backOffice.modules.map((module) => {
                    const hasCapability = hasModuleCapability(module.id);
                    const isVisible = isModuleVisible(module.id);
                    const Icon = moduleIcons[module.id];
                    const config = getModuleConfig(module.id);
                    const displayName = config?.pluralLabel || module.name;

                    if (!hasCapability) {
                      return (
                        <div
                          key={module.id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card/30 border-border opacity-50 cursor-not-allowed"
                        >
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-zinc-200 dark:bg-zinc-800">
                            <Icon className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-muted-foreground truncate">{displayName}</p>
                            <p className="text-xs text-muted-foreground">No access</p>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleSidebarVisibility(module.id, displayName)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isVisible
                            ? 'bg-card border-primary/50 hover:border-zinc-600'
                            : 'bg-card/50 border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isVisible ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}>
                          <Icon className={`h-4 w-4 ${isVisible ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isVisible ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{module.description}</p>
                        </div>
                        <Badge variant={isVisible ? 'success' : 'secondary'} className="text-xs">
                          {isVisible ? 'Visible' : 'Hidden'}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Custom modules in sidebar */}
              {customModules.filter(m => m.enabled).length > 0 && (
                <div>
                  <h2 className="text-sm font-medium text-muted-foreground mb-3">Custom Modules</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {customModules.filter(m => m.enabled).map((module) => {
                      const moduleKey = `custom_${module.name}`;
                      const isVisible = isModuleVisible(moduleKey);

                      return (
                        <div
                          key={module._id}
                          onClick={() => handleToggleSidebarVisibility(moduleKey, module.pluralLabel)}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                            isVisible
                              ? 'bg-card border-primary/50 hover:border-zinc-600'
                              : 'bg-card/50 border-border hover:border-primary/50'
                          }`}
                        >
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: isVisible ? `${module.color}20` : '#27272a' }}
                          >
                            <Stack className="h-4 w-4" style={{ color: isVisible ? module.color : '#71717a' }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium truncate ${isVisible ? 'text-foreground' : 'text-muted-foreground'}`}>
                              {module.pluralLabel}
                            </p>
                          </div>
                          <Badge variant={isVisible ? 'success' : 'secondary'} className="text-xs">
                            {isVisible ? 'Visible' : 'Hidden'}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Organization Tab - Admin only: org-level module settings */}
          {activeTab === 'org' && isAdmin && (
            <div className="space-y-6">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-100 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30">
                <Info className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-amber-800 dark:text-amber-200">
                    These settings affect all users in your organization. Disabling a module hides it from everyone.
                  </p>
                </div>
              </div>

              {/* Front Office */}
              <div>
                <h2 className="text-sm font-medium text-muted-foreground mb-3">{moduleSection.frontOffice.label}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {moduleSection.frontOffice.modules.map((module) => {
                    const isEnabled = getOrgModuleEnabled(module.id);
                    const config = getModuleConfig(module.id);
                    const Icon = moduleIcons[module.id];
                    const displayName = config?.pluralLabel || module.name;

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleOrgModule(module.id, isEnabled, displayName)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isEnabled
                            ? 'bg-card border-primary/50 hover:border-zinc-600'
                            : 'bg-card/50 border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isEnabled ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}>
                          <Icon className={`h-4 w-4 ${isEnabled ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isEnabled ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{module.description}</p>
                        </div>
                        {config && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingModule(config);
                            }}
                            className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Operations */}
              <div>
                <h2 className="text-sm font-medium text-muted-foreground mb-3">{moduleSection.operations.label}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {moduleSection.operations.modules.map((module) => {
                    const isEnabled = getOrgModuleEnabled(module.id);
                    const config = getModuleConfig(module.id);
                    const Icon = moduleIcons[module.id];
                    const displayName = config?.pluralLabel || module.name;

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleOrgModule(module.id, isEnabled, displayName)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isEnabled
                            ? 'bg-card border-primary/50 hover:border-zinc-600'
                            : 'bg-card/50 border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isEnabled ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}>
                          <Icon className={`h-4 w-4 ${isEnabled ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isEnabled ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{module.description}</p>
                        </div>
                        {config && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingModule(config);
                            }}
                            className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Back Office */}
              <div>
                <h2 className="text-sm font-medium text-muted-foreground mb-3">{moduleSection.backOffice.label}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {moduleSection.backOffice.modules.map((module) => {
                    const isEnabled = getOrgModuleEnabled(module.id);
                    const config = getModuleConfig(module.id);
                    const Icon = moduleIcons[module.id];
                    const displayName = config?.pluralLabel || module.name;

                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleOrgModule(module.id, isEnabled, displayName)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isEnabled
                            ? 'bg-card border-primary/50 hover:border-zinc-600'
                            : 'bg-card/50 border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isEnabled ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}>
                          <Icon className={`h-4 w-4 ${isEnabled ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isEnabled ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{module.description}</p>
                        </div>
                        {config && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingModule(config);
                            }}
                            className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Custom Modules Tab - Admin only */}
          {activeTab === 'custom' && isAdmin && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Create modules to track data specific to your business.
                </p>
                <Button size="sm" onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                  Create Module
                </Button>
              </div>

              {customModules.length > 0 ? (
                <div className="space-y-3">
                  {customModules.map((module) => (
                    <div
                      key={module._id}
                      className={`flex items-center gap-4 p-4 rounded-2xl shadow-sm border border-border bg-card ${
                        !module.enabled && 'opacity-75'
                      }`}
                    >
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${module.color}20` }}
                      >
                        <Stack className="h-5 w-5" style={{ color: module.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium text-foreground">{module.pluralLabel}</h3>
                          <Badge variant={module.enabled ? 'success' : 'secondary'} className="text-xs">
                            {module.enabled ? 'Active' : 'Disabled'}
                          </Badge>
                        </div>
                        {module.description && (
                          <p className="text-sm text-muted-foreground mt-0.5">{module.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {module.fields?.length || 0} fields
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleCustomModule(module)}
                          disabled={updateCustomModuleMutation.isPending}
                        >
                          {module.enabled ? 'Disable' : 'Enable'}
                        </Button>
                        <Dropdown
                          trigger={
                            <button className="p-2 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
                              <DotsThreeVertical className="h-4 w-4" />
                            </button>
                          }
                          items={[
                            {
                              label: 'Edit',
                              icon: <Pencil className="h-4 w-4" />,
                              onClick: () => setEditingCustomModule(module),
                            },
                            {
                              label: 'Delete',
                              icon: <Trash className="h-4 w-4" />,
                              onClick: () => setModuleToDelete(module),
                              variant: 'danger',
                            },
                          ]}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-12 h-12 rounded-lg bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center mb-4">
                    <Stack className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <h3 className="text-base font-medium text-foreground mb-1">No custom modules</h3>
                  <p className="text-sm text-muted-foreground mb-4 max-w-sm">
                    Create modules to track horses, properties, vehicles, equipment, or any other entity.
                  </p>
                  <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                    Create Module
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Templates Tab - Admin only */}
          {activeTab === 'presets' && isAdmin && (
            <div className="space-y-6">
              <p className="text-sm text-muted-foreground">
                Pre-built module templates to get you started quickly.
              </p>
              {(Object.entries(PRESET_MODULE_CATEGORIES) as [keyof typeof PRESET_MODULE_CATEGORIES, { label: string; order: number }][])
                .sort((a, b) => a[1].order - b[1].order)
                .map(([categoryId]) => {
                  const category = PRESET_MODULE_CATEGORIES[categoryId as keyof typeof PRESET_MODULE_CATEGORIES];
                  const presets = getPresetsByCategory(categoryId as keyof typeof PRESET_MODULE_CATEGORIES);
                  if (presets.length === 0) return null;

                  return (
                    <div key={String(categoryId)}>
                      <h2 className="text-sm font-medium text-muted-foreground mb-3">{category.label}</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {presets.map((preset: ModulePreset) => {
                          const isCore = !!preset.coreModuleId;
                          const isEnabled = isCore && moduleConfigs.some((c) => c.moduleId === preset.coreModuleId && c.enabled);

                          return (
                            <div
                              key={preset.id}
                              className="p-4 rounded-lg border border-border bg-card hover:border-primary/50 transition-colors"
                            >
                              <div className="flex items-start gap-3">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${!preset.color ? 'bg-zinc-200 dark:bg-zinc-800' : ''}`}
                                  style={preset.color ? { backgroundColor: `${preset.color}20` } : undefined}
                                >
                                  <Stack className={`h-4 w-4 ${!preset.color ? 'text-muted-foreground' : ''}`} style={preset.color ? { color: preset.color } : undefined} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-medium text-foreground truncate">{preset.pluralLabel}</h3>
                                    {isCore && (
                                      <Badge variant={isEnabled ? 'success' : 'secondary'} className="text-xs">
                                        {isEnabled ? 'Active' : 'Built-in'}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{preset.description}</p>
                                </div>
                              </div>
                              {!isCore && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full mt-3"
                                  onClick={() => {
                                    setPresetForCreate(preset);
                                    setIsCreateModalOpen(true);
                                  }}
                                >
                                  Use Template
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </PageSectionPage>

      {/* Edit Core Module Modal */}
      {editingModule && (
        <EditModuleModal
          isOpen={!!editingModule}
          onClose={() => setEditingModule(null)}
          module={editingModule}
        />
      )}

      {/* Create Module Modal */}
      <CreateCustomModuleModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setPresetForCreate(null);
        }}
        preset={presetForCreate ?? undefined}
      />

      {/* Edit Custom Module Modal */}
      {editingCustomModule && (
        <CreateCustomModuleModal
          isOpen={!!editingCustomModule}
          onClose={() => setEditingCustomModule(null)}
          module={editingCustomModule}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!moduleToDelete}
        onClose={() => setModuleToDelete(null)}
        onConfirm={handleDeleteCustomModule}
        title="Delete Module"
        message={`Delete "${moduleToDelete?.pluralLabel}"? This will remove all associated data.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteModuleMutation.isPending}
      />
    </>
  );
}
