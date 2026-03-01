import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import type { Capability } from '@standard/shared';
import { Briefcase, Buildings, CaretDown, CaretLeft, CaretRight, Envelope, Gear, User, Users, Receipt, Upload, List, X } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';
import { SearchInput } from '../ui/SearchInput';
import { IconButton } from '../ui/Button';

interface SettingsSection {
  id: string;
  label: string;
  icon: React.ElementType;
  items: SettingsItem[];
}

interface SettingsItem {
  name: string;
  href: string;
  description: string;
  requiredCapabilities?: Capability[];
}

// Gear organized by user mental model:
// Me → My company → My staff → My operations → My automations → My security → My data
const settingsSections: SettingsSection[] = [
  // 1) Personal (always first - users click this first)
  {
    id: 'personal',
    label: 'Personal',
    icon: User,
    items: [
      {
        name: 'Profile',
        href: '/profile',
        description: 'Your account settings',
      },
      {
        name: 'Notifications',
        href: '/settings/notifications',
        description: 'Email and in-app alerts',
      },
    ],
  },
  // 2) Billing & Subscription (important for admins)
  {
    id: 'billing',
    label: 'Billing',
    icon: Receipt,
    items: [
      {
        name: 'Subscription',
        href: '/settings/billing',
        description: 'Plan, billing & invoices',
        requiredCapabilities: ['manage_organization'],
      },
    ],
  },
  // 3) Company Setup
  {
    id: 'company',
    label: 'Company Setup',
    icon: Buildings,
    items: [
      {
        name: 'Organization',
        href: '/settings/organization',
        description: 'Company name and details',
        requiredCapabilities: ['manage_organization'],
      },
      {
        name: 'Branding',
        href: '/settings/branding',
        description: 'Colors, logos, and themes',
        requiredCapabilities: ['manage_organization'],
      },
      {
        name: 'Locations',
        href: '/settings/locations',
        description: 'Office locations and branches',
        requiredCapabilities: ['manage_organization'],
      },
      {
        name: 'Client Portal',
        href: '/settings/portal',
        description: 'Customer-facing portal',
        requiredCapabilities: ['manage_organization'],
      },
      {
        name: 'Payments',
        href: '/settings/payments',
        description: 'Stripe & payment methods',
        requiredCapabilities: ['manage_integrations'],
      },
    ],
  },
  // 3) Team & Permissions (who else is using this?)
  {
    id: 'team',
    label: 'Team & Permissions',
    icon: Users,
    items: [
      {
        name: 'Users',
        href: '/settings/users',
        description: 'Manage team members',
        requiredCapabilities: ['manage_users'],
      },
      {
        name: 'Teams',
        href: '/settings/teams',
        description: 'Organize users into groups',
        requiredCapabilities: ['manage_users'],
      },
      {
        name: 'Roles & Permissions',
        href: '/settings/roles',
        description: 'Define access levels',
        requiredCapabilities: ['manage_roles'],
      },
    ],
  },
  // 4) Business Configuration (core of your platform)
  {
    id: 'business',
    label: 'Business Configuration',
    icon: Briefcase,
    items: [
      {
        name: 'Sales Pipeline',
        href: '/settings/pipeline',
        description: 'Pipeline stages for leads',
        requiredCapabilities: ['manage_organization'],
      },
      {
        name: 'Contact Types',
        href: '/settings/contact-types',
        description: 'Configure contact lifecycles',
        requiredCapabilities: ['manage_organization'],
      },
      {
        name: 'Custom Fields',
        href: '/settings/custom-fields',
        description: 'Add fields to records',
        requiredCapabilities: ['manage_organization'],
      },
    ],
  },
  // 5) Communication & Automation (operational behavior)
  {
    id: 'communication',
    label: 'Communication',
    icon: Envelope,
    items: [
      {
        name: 'Email Settings',
        href: '/settings/email',
        description: 'SMTP and templates',
        requiredCapabilities: ['manage_organization'],
      },
    ],
  },
  // 6) Data Management
  {
    id: 'data',
    label: 'Data Management',
    icon: Upload,
    items: [
      {
        name: 'Import Data',
        href: '/migrate',
        description: 'Import from other platforms',
        requiredCapabilities: ['manage_organization'],
      },
    ],
  },
];

export default function SettingsLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasAnyCapability } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<string[]>(
    settingsSections.map((s) => s.id)
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Filter sections based on capabilities
  const filteredSections = settingsSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (!item.requiredCapabilities) return true;
        return hasAnyCapability(item.requiredCapabilities);
      }),
    }))
    .filter((section) => section.items.length > 0);

  // Filter by search
  const searchFilteredSections = searchQuery
    ? filteredSections
        .map((section) => ({
          ...section,
          items: section.items.filter(
            (item) =>
              item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              item.description.toLowerCase().includes(searchQuery.toLowerCase())
          ),
        }))
        .filter((section) => section.items.length > 0)
    : filteredSections;

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId]
    );
  };

  // Close mobile sidebar when navigating
  const handleNavClick = () => {
    setMobileSidebarOpen(false);
  };

  // Sidebar content component (reused for desktop and mobile)
  const SidebarContent = () => (
    <>
      {/* Header with back button */}
      <div className="page-bar-row border-b border-border flex items-center gap-3">
        <IconButton
          variant="ghost"
          size="icon"
          onClick={() => navigate('/')}
          aria-label="Back"
          className="-ml-1.5"
        >
          <CaretLeft className="h-5 w-5" />
        </IconButton>
        <div className="flex items-center gap-2 flex-1">
          <Gear className="h-5 w-5 text-muted-foreground" />
          <span className="font-semibold text-foreground">Settings</span>
        </div>
        {/* Close button for mobile */}
        <button
          onClick={() => setMobileSidebarOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Search */}
      <div className="p-3 border-b border-border">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search settings..."
          debounceMs={0}
        />
      </div>

      {/* Navigation sections */}
      <nav className="flex-1 min-h-0 overflow-y-auto py-2">
        {searchFilteredSections.map((section) => {
          const isExpanded = expandedSections.includes(section.id);
          const SectionIcon = section.icon;
          const hasActiveItem = section.items.some(
            (item) => item.href === location.pathname
          );

          return (
            <div key={section.id} className="mb-1">
              <button
                onClick={() => toggleSection(section.id)}
                className={`w-full flex items-center justify-between px-4 py-2 text-sm font-semibold transition-colors ${
                  hasActiveItem
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <div className="flex items-center gap-3">
                  <SectionIcon className="h-4 w-4" />
                  <span>{section.label}</span>
                </div>
                {isExpanded ? (
                  <CaretDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <CaretRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {isExpanded && (
                <div className="mt-1 space-y-0.5">
                  {section.items.map((item) => {
                    const isActive = item.href === location.pathname;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onClick={handleNavClick}
                        className={`block mx-2 px-3 py-2 rounded-md text-sm transition-colors ${
                          isActive
                            ? 'bg-muted text-foreground font-semibold'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        <div className="pl-7">
                          <div className={isActive ? 'font-semibold' : 'font-semibold'}>
                            {item.name}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {item.description}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </>
  );

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-background">
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 page-bar-row bg-background border-b border-border flex items-center gap-3">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="p-1.5 -ml-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <List className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <Gear className="h-5 w-5 text-muted-foreground" />
          <span className="font-semibold text-foreground">Settings</span>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 z-50 bg-black/50"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="md:hidden fixed inset-y-0 left-0 z-50 w-72 bg-background border-r border-border flex flex-col">
            <SidebarContent />
          </aside>
        </>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-72 bg-background border-r border-border flex-col flex-shrink-0 min-h-0 overflow-hidden">
        <SidebarContent />
      </aside>

      {/* Main content */}
      <main className="flex-1 min-h-0 overflow-y-auto bg-background pt-14 md:pt-0">
        <div className="max-w-4xl mx-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
