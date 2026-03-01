import { useState, useMemo } from 'react';
import { Outlet, Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { usePortalAuthStore, PortalFeatures } from '../../stores/portalAuthStore';
import { usePortalLogout } from '../../services/portal.api';
import type { Capability } from '@standard/shared';
import { Calendar, ChatCircle, CurrencyDollar, FileText, House, List, SignOut, User, X } from '@phosphor-icons/react';

interface NavItem {
  name: string;
  path: string; // Relative path without /portal prefix
  icon: React.ElementType;
  requiredCapability?: Capability;
  requiredFeature?: keyof PortalFeatures;
}

const navigationItems: NavItem[] = [
  { name: 'Dashboard', path: '', icon: House },
  { name: 'Documents', path: '/documents', icon: FileText, requiredCapability: 'view_documents', requiredFeature: 'documents' },
  { name: 'Schedule', path: '/schedule', icon: Calendar, requiredCapability: 'view_schedule', requiredFeature: 'schedule' },
  { name: 'Messages', path: '/messages', icon: ChatCircle, requiredCapability: 'view_messages', requiredFeature: 'messages' },
  { name: 'Invoices', path: '/invoices', icon: CurrencyDollar, requiredCapability: 'view_financials', requiredFeature: 'invoices' },
];

export default function PortalLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { orgSlug } = useParams<{ orgSlug?: string }>();
  const { profile, hasCapability, hasFeature } = usePortalAuthStore();
  const logoutMutation = usePortalLogout();

  // Build base path based on whether we have a slug
  const basePath = orgSlug ? `/portal/${orgSlug}` : '/portal';

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate(orgSlug ? `/portal/${orgSlug}/login` : '/portal/login');
  };

  // Build navigation with proper hrefs based on slug
  const filteredNavigation = useMemo(() => {
    return navigationItems
      .filter((item) => {
        // Check if feature is enabled (from portal settings)
        if (item.requiredFeature && !hasFeature(item.requiredFeature)) return false;
        // Check if user has capability (from their role)
        if (item.requiredCapability && !hasCapability(item.requiredCapability)) return false;
        return true;
      })
      .map((item) => ({
        ...item,
        href: `${basePath}${item.path}`,
      }));
  }, [basePath, hasFeature, hasCapability]);

  const userName = profile?.contact?.attributes?.firstName
    ? `${profile.contact.attributes.firstName} ${profile.contact.attributes.lastName || ''}`.trim()
    : profile?.user?.email || 'User';

  const orgName = profile?.organization?.name || 'Client Portal';
  const orgLogo = profile?.organization?.branding?.logoUrl;
  const primaryColor = profile?.organization?.branding?.primaryColor || '#106ebe';

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Navigation Bar (compact) */}
      <header className="h-10 flex items-center justify-between px-3 bg-sidebar border-b border-sidebar-border text-foreground select-none z-50 flex-shrink-0">
        <div className="flex items-center gap-2">
          {/* Mobile menu button */}
          <button
            className="lg:hidden w-8 h-8 flex items-center justify-center hover:bg-accent rounded transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <List className="h-4 w-4" />
          </button>

          {/* Logo and Org Name */}
          <div className="flex items-center gap-2">
            {orgLogo ? (
              <img src={orgLogo} alt={orgName} className="h-5 w-5 rounded object-contain" />
            ) : (
              <div
                className="h-5 w-5 rounded flex items-center justify-center text-foreground font-bold text-[10px]"
                style={{ backgroundColor: primaryColor }}
              >
                {orgName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="hidden sm:block">
              <div className="font-semibold text-foreground text-sm">{orgName}</div>
            </div>
          </div>
        </div>

        {/* User info and logout */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-sidebar-accent flex items-center justify-center text-[10px] font-medium text-foreground">
              {userName.charAt(0).toUpperCase()}
            </div>
            <span className="text-xs text-gray-300">{userName}</span>
          </div>
          <button
            onClick={handleLogout}
            className="w-7 h-7 flex items-center justify-center hover:bg-accent rounded transition-colors text-muted-foreground hover:text-foreground"
            title="Sign out"
          >
            <SignOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar (compact) */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-44 bg-sidebar border-r border-sidebar-border transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:relative lg:z-0 lg:top-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          style={{ top: sidebarOpen ? 0 : undefined }}
        >
          <div className="flex flex-col h-full">
            {/* Mobile header */}
            <div className="lg:hidden flex items-center justify-between h-10 px-3 border-b border-sidebar-border">
              <div className="flex items-center gap-2">
                {orgLogo ? (
                  <img src={orgLogo} alt={orgName} className="h-5 w-5 rounded object-contain" />
                ) : (
                  <div
                    className="h-5 w-5 rounded flex items-center justify-center text-foreground font-bold text-[10px]"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {orgName.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="font-semibold text-foreground text-xs">{orgName}</span>
              </div>
              <button
                className="p-1 hover:bg-accent rounded text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-2 py-2 space-y-0.5 overflow-y-auto">
              {filteredNavigation.map((item) => {
                const isActive =
                  location.pathname === item.href ||
                  (item.href !== basePath && location.pathname.startsWith(item.href));
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center px-2 py-1 text-xs font-medium rounded transition-colors ${
                      isActive
                        ? 'bg-accent text-foreground'
                        : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 mr-2 flex-shrink-0 ${
                        isActive ? 'text-foreground' : 'text-muted-foreground'
                      }`}
                      weight={isActive ? 'fill' : 'regular'}
                    />
                    {item.name}
                  </Link>
                );
              })}
            </nav>

            {/* Profile link at bottom */}
            <div className="px-2 py-2 border-t border-sidebar-border">
              <Link
                to={`${basePath}/profile`}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-2 py-1 text-xs font-medium rounded transition-colors ${
                  location.pathname === `${basePath}/profile`
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                }`}
              >
                <User
                  className={`h-3.5 w-3.5 mr-2 flex-shrink-0 ${
                    location.pathname === `${basePath}/profile` ? 'text-foreground' : 'text-muted-foreground'
                  }`}
                  weight={location.pathname === `${basePath}/profile` ? 'fill' : 'regular'}
                />
                My Profile
              </Link>
            </div>

            {/* Powered by footer */}
            <div className="px-2 py-2 border-t border-sidebar-border">
              <a
                href="https://www.suitenote.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground hover:text-muted-foreground transition-colors"
              >
                <span>Powered by</span>
                <img src="/favicon.png" alt="Suitenote" className="h-3 w-3" />
                <span className="font-medium">Suitenote</span>
              </a>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto bg-background p-2">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
