import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, Combobox, Transition } from '@headlessui/react';
import { useAuthStore } from '../../stores/authStore';
import type { Capability } from '@standard/shared';
import { ArrowRight, ChartBar, Calendar, CheckSquare, Command, CurrencyDollar, FolderOpen, Gear, GitBranch, House, MagnifyingGlass, Plus, SignOut, Sparkle, User, Users } from '@phosphor-icons/react';

interface CommandItem {
  id: string;
  name: string;
  description?: string;
  icon: React.ElementType;
  action: () => void;
  category: string;
  keywords?: string[];
  requiredCapabilities?: Capability[];
}

export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { hasAnyCapability, logout } = useAuthStore();

  // Handle keyboard shortcut
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const closeAndNavigate = useCallback(
    (path: string) => {
      setIsOpen(false);
      setQuery('');
      navigate(path);
    },
    [navigate]
  );

  const closeAndAction = useCallback((action: () => void) => {
    setIsOpen(false);
    setQuery('');
    action();
  }, []);

  // Define all commands
  const commands: CommandItem[] = useMemo(
    () => [
      // Navigation
      {
        id: 'nav-dashboard',
        name: 'Go to Dashboard',
        icon: House,
        action: () => closeAndNavigate('/'),
        category: 'Navigation',
        keywords: ['home', 'main'],
      },
      {
        id: 'nav-contacts',
        name: 'Go to Contacts',
        icon: Users,
        action: () => closeAndNavigate('/contacts'),
        category: 'Navigation',
        keywords: ['people', 'customers', 'clients'],
        requiredCapabilities: ['view_contacts'],
      },
      {
        id: 'nav-tasks',
        name: 'Go to Tasks',
        icon: CheckSquare,
        action: () => closeAndNavigate('/tasks'),
        category: 'Navigation',
        keywords: ['todo', 'todos', 'to-do'],
        requiredCapabilities: ['view_tasks'],
      },
      {
        id: 'nav-calendar',
        name: 'Go to Calendar',
        icon: Calendar,
        action: () => closeAndNavigate('/calendar'),
        category: 'Navigation',
        keywords: ['events', 'schedule', 'appointments'],
        requiredCapabilities: ['view_schedule'],
      },
      {
        id: 'nav-workflows',
        name: 'Go to Workflows',
        icon: GitBranch,
        action: () => closeAndNavigate('/workflows'),
        category: 'Navigation',
        keywords: ['automation', 'process'],
        requiredCapabilities: ['view_workflows'],
      },
      {
        id: 'nav-documents',
        name: 'Go to Documents',
        icon: FolderOpen,
        action: () => closeAndNavigate('/documents'),
        category: 'Navigation',
        keywords: ['files', 'uploads'],
        requiredCapabilities: ['view_documents'],
      },
      {
        id: 'nav-invoices',
        name: 'Go to Invoices',
        icon: CurrencyDollar,
        action: () => closeAndNavigate('/invoices'),
        category: 'Navigation',
        keywords: ['billing', 'payments', 'finance'],
        requiredCapabilities: ['view_financials'],
      },
      {
        id: 'nav-reports',
        name: 'Go to Reports',
        icon: ChartBar,
        action: () => closeAndNavigate('/reports'),
        category: 'Navigation',
        keywords: ['analytics', 'metrics', 'data'],
        requiredCapabilities: ['view_reports'],
      },

      // Quick Actions
      {
        id: 'action-new-contact',
        name: 'Create New Contact',
        description: 'Add a new contact to the system',
        icon: Plus,
        action: () => closeAndNavigate('/contacts/new'),
        category: 'Quick Actions',
        keywords: ['add', 'create', 'new', 'person'],
        requiredCapabilities: ['create_contacts'],
      },
      {
        id: 'action-new-task',
        name: 'Create New Task',
        description: 'Add a new task',
        icon: Plus,
        action: () => {
          closeAndNavigate('/tasks');
          // TODO: Open task creation modal
        },
        category: 'Quick Actions',
        keywords: ['add', 'create', 'new', 'todo'],
        requiredCapabilities: ['manage_tasks'],
      },

      // AI Setup
      {
        id: 'ai-setup',
        name: 'AI Setup Assistant',
        description: 'Configure your system with AI help',
        icon: Sparkle,
        action: () => closeAndNavigate('/setup'),
        category: 'Quick Actions',
        keywords: ['ai', 'assistant', 'configure', 'setup', 'wizard', 'help'],
      },

      // Gear
      {
        id: 'settings-main',
        name: 'Open Settings',
        icon: Gear,
        action: () => closeAndNavigate('/settings'),
        category: 'Settings',
        keywords: ['preferences', 'configuration', 'config'],
        requiredCapabilities: ['manage_organization'],
      },
      {
        id: 'settings-users',
        name: 'Manage Users',
        icon: Users,
        action: () => closeAndNavigate('/settings/users'),
        category: 'Settings',
        keywords: ['team', 'members', 'people'],
        requiredCapabilities: ['manage_users'],
      },
      {
        id: 'settings-roles',
        name: 'Manage Roles',
        icon: Gear,
        action: () => closeAndNavigate('/settings/roles'),
        category: 'Settings',
        keywords: ['permissions', 'access'],
        requiredCapabilities: ['manage_roles'],
      },

      // Account
      {
        id: 'account-profile',
        name: 'My Profile',
        icon: User,
        action: () => closeAndNavigate('/profile'),
        category: 'Account',
        keywords: ['me', 'account', 'personal'],
      },
      {
        id: 'account-logout',
        name: 'Sign Out',
        icon: SignOut,
        action: () => closeAndAction(logout),
        category: 'Account',
        keywords: ['logout', 'exit', 'leave'],
      },
    ],
    [closeAndNavigate, closeAndAction, logout]
  );

  // Filter commands by capabilities and search query
  const filteredCommands = useMemo(() => {
    const accessibleCommands = commands.filter((cmd) => {
      if (!cmd.requiredCapabilities) return true;
      return hasAnyCapability(cmd.requiredCapabilities);
    });

    if (!query) return accessibleCommands;

    const lowerQuery = query.toLowerCase();
    return accessibleCommands.filter((cmd) => {
      const nameMatch = cmd.name.toLowerCase().includes(lowerQuery);
      const descMatch = cmd.description?.toLowerCase().includes(lowerQuery);
      const keywordMatch = cmd.keywords?.some((k) =>
        k.toLowerCase().includes(lowerQuery)
      );
      return nameMatch || descMatch || keywordMatch;
    });
  }, [commands, query, hasAnyCapability]);

  // Group commands by category
  const groupedCommands = useMemo(() => {
    const groups: Record<string, CommandItem[]> = {};
    filteredCommands.forEach((cmd) => {
      if (!groups[cmd.category]) {
        groups[cmd.category] = [];
      }
      groups[cmd.category].push(cmd);
    });
    return groups;
  }, [filteredCommands]);

  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog
        as="div"
        className="fixed inset-0 z-[100] overflow-y-auto p-4 sm:p-6 md:p-20"
        onClose={setIsOpen}
      >
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50 transition-opacity" />
        </Transition.Child>

        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0 scale-95"
          enterTo="opacity-100 scale-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100 scale-100"
          leaveTo="opacity-0 scale-95"
        >
          <Dialog.Panel className="mx-auto max-w-xl transform overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-black/5 transition-all">
            <Combobox
              onChange={(item: CommandItem | null) => {
                if (item) item.action();
              }}
            >
              <div className="relative">
                <MagnifyingGlass className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-secondary-400" />
                <Combobox.Input
                  className="h-12 w-full border-0 bg-transparent pl-11 pr-4 text-secondary-900 placeholder:text-secondary-400 focus:ring-0 sm:text-sm"
                  placeholder="Type a command or search..."
                  onChange={(event) => setQuery(event.target.value)}
                  autoComplete="off"
                />
                <div className="absolute right-4 top-3 flex items-center gap-1">
                  <kbd className="hidden sm:inline-flex items-center gap-1 rounded border border-secondary-200 bg-secondary-50 px-1.5 py-0.5 text-xs text-secondary-500">
                    <Command className="h-3 w-3" />K
                  </kbd>
                </div>
              </div>

              {filteredCommands.length > 0 && (
                <Combobox.Options
                  static
                  className="max-h-80 scroll-py-2 divide-y divide-secondary-100 overflow-y-auto"
                >
                  {Object.entries(groupedCommands).map(([category, items]) => (
                    <li key={category} className="p-2">
                      <h2 className="mb-2 mt-1 px-3 text-xs font-semibold text-secondary-500 uppercase tracking-wider">
                        {category}
                      </h2>
                      <ul>
                        {items.map((item) => (
                          <Combobox.Option
                            key={item.id}
                            value={item}
                            className={({ active }) =>
                              `flex cursor-pointer select-none items-center rounded-lg px-3 py-2 ${
                                active ? 'bg-primary-50 text-primary-900' : ''
                              }`
                            }
                          >
                            {({ active }) => (
                              <>
                                <item.icon
                                  className={`h-5 w-5 flex-none ${
                                    active
                                      ? 'text-primary-600'
                                      : 'text-secondary-400'
                                  }`}
                                />
                                <div className="ml-3 flex-auto">
                                  <p
                                    className={`text-sm font-semibold ${
                                      active
                                        ? 'text-primary-900'
                                        : 'text-secondary-700'
                                    }`}
                                  >
                                    {item.name}
                                  </p>
                                  {item.description && (
                                    <p
                                      className={`text-xs ${
                                        active
                                          ? 'text-primary-600'
                                          : 'text-secondary-500'
                                      }`}
                                    >
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                                {active && (
                                  <ArrowRight className="h-4 w-4 text-primary-400" />
                                )}
                              </>
                            )}
                          </Combobox.Option>
                        ))}
                      </ul>
                    </li>
                  ))}
                </Combobox.Options>
              )}

              {query && filteredCommands.length === 0 && (
                <div className="px-6 py-14 text-center sm:px-14">
                  <MagnifyingGlass className="mx-auto h-6 w-6 text-secondary-400" />
                  <p className="mt-4 text-sm text-secondary-900">
                    No commands found for "{query}"
                  </p>
                  <p className="mt-2 text-xs text-secondary-500">
                    Try searching for something else
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center bg-secondary-50 px-4 py-2.5 text-xs text-secondary-500 border-t border-secondary-200">
                <kbd className="mx-1 flex h-5 w-5 items-center justify-center rounded border border-secondary-300 bg-white font-semibold">
                  <ArrowRight className="h-3 w-3 -rotate-90" />
                </kbd>
                <kbd className="mx-1 flex h-5 w-5 items-center justify-center rounded border border-secondary-300 bg-white font-semibold">
                  <ArrowRight className="h-3 w-3 rotate-90" />
                </kbd>
                <span className="mr-4">to navigate</span>
                <kbd className="mx-1 flex h-5 items-center justify-center rounded border border-secondary-300 bg-white px-1.5 font-semibold">
                  Enter
                </kbd>
                <span className="mr-4">to select</span>
                <kbd className="mx-1 flex h-5 items-center justify-center rounded border border-secondary-300 bg-white px-1.5 font-semibold">
                  Esc
                </kbd>
                <span>to close</span>
              </div>
            </Combobox>
          </Dialog.Panel>
        </Transition.Child>
      </Dialog>
    </Transition.Root>
  );
}

// Hook to programmatically open the command palette
export function useCommandPalette() {
  const open = useCallback(() => {
    // Dispatch a keyboard event to open the palette
    const event = new KeyboardEvent('keydown', {
      key: 'k',
      metaKey: true,
      bubbles: true,
    });
    document.dispatchEvent(event);
  }, []);

  return { open };
}
