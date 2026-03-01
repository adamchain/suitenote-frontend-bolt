import { Link, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { UserMenu } from '../global';
import {
  House,
  Bell,
  VideoCamera,
  Storefront,
  ChatCircle,
  UsersThree,
  Gear,
  MagnifyingGlass,
  Calendar,
  Envelope,
  CheckSquare,
  FolderOpen,
  type Icon,
} from '@phosphor-icons/react';
import { useChatStore } from '../../stores/chatStore';
import { useUnreadInboxCount } from '../../services/emails.api';
import { useDashboardMetrics } from '../../services/dashboard.api';
import { useEvents } from '../../services/scheduling.api';
import { useSidebarConfig, useBranding } from '../../services/settings.api';

// Default topbar items - can be customized via sidebar config
export interface TopBarItem {
  id: string;
  to: string;
  icon: Icon;
  title: string;
  badgeKey?: 'messages' | 'emails' | 'tasks' | 'calendar';
}

export const DEFAULT_TOPBAR_ITEMS: TopBarItem[] = [
  { id: 'dashboard', to: '/', icon: House, title: 'Dashboard' },
  { id: 'notifications', to: '/notifications', icon: Bell, title: 'Notifications', badgeKey: 'emails' },
  { id: 'meetings', to: '/meetings', icon: VideoCamera, title: 'Meetings' },
  { id: 'crm', to: '/crm', icon: Storefront, title: 'CRM' },
  { id: 'contacts', to: '/contacts', icon: UsersThree, title: 'Contacts' },
  { id: 'messages', to: '/messages', icon: ChatCircle, title: 'Messages', badgeKey: 'messages' },
];

// All available topbar items
export const ALL_TOPBAR_ITEMS: TopBarItem[] = [
  { id: 'dashboard', to: '/', icon: House, title: 'Dashboard' },
  { id: 'notifications', to: '/notifications', icon: Bell, title: 'Notifications', badgeKey: 'emails' },
  { id: 'meetings', to: '/meetings', icon: VideoCamera, title: 'Meetings' },
  { id: 'crm', to: '/crm', icon: Storefront, title: 'CRM' },
  { id: 'contacts', to: '/contacts', icon: UsersThree, title: 'Contacts' },
  { id: 'messages', to: '/messages', icon: ChatCircle, title: 'Messages', badgeKey: 'messages' },
  { id: 'calendar', to: '/calendar', icon: Calendar, title: 'Calendar', badgeKey: 'calendar' },
  { id: 'tasks', to: '/tasks', icon: CheckSquare, title: 'Tasks', badgeKey: 'tasks' },
  { id: 'emails', to: '/emails', icon: Envelope, title: 'Emails', badgeKey: 'emails' },
  { id: 'files', to: '/files', icon: FolderOpen, title: 'Files' },
];

interface NavIconProps {
  to: string;
  icon: React.ReactNode;
  activeIcon: React.ReactNode;
  title: string;
  badge?: number;
  isActive: boolean;
}

function NavIcon({ to, icon, activeIcon, title, badge, isActive }: NavIconProps) {
  return (
    <Link
      to={to}
      className={cn(
        'relative flex items-center justify-center w-[111px] h-[51px] rounded-lg transition-colors',
        isActive
          ? 'text-[#1877F2]'
          : 'text-[#73767B] hover:bg-[#F2F2F2] dark:hover:bg-white/10'
      )}
      title={title}
    >
      {isActive ? activeIcon : icon}
      {badge !== undefined && badge > 0 && (
        <span className="absolute top-1 right-6 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-[#E41E3F] text-[11px] font-bold text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
      {/* Active indicator line */}
      {isActive && (
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-[3px] bg-[#1877F2] rounded-t-sm" />
      )}
    </Link>
  );
}

export function TopBar() {
  const location = useLocation();
  const { unreadTotal: unreadMessages } = useChatStore();
  const { data: unreadEmailsData } = useUnreadInboxCount();
  const { data: dashboardMetrics } = useDashboardMetrics();
  const { data: sidebarConfig } = useSidebarConfig();
  const { data: brandingData } = useBranding();
  const unreadEmailsCount = unreadEmailsData?.count || 0;
  const pendingTasksCount = dashboardMetrics?.openTasks || 0;

  // Get today's events for calendar badge
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const { data: todayEventsData } = useEvents({
    startDate: today.toISOString(),
    endDate: tomorrow.toISOString(),
  });
  const todayEventsCount = todayEventsData?.events?.length || 0;

  // Determine which items to show - from config or defaults
  const configItems = sidebarConfig?.topbarItems;
  const visibleItems = configItems
    ? configItems.map(id => ALL_TOPBAR_ITEMS.find(item => item.id === id)).filter(Boolean) as TopBarItem[]
    : DEFAULT_TOPBAR_ITEMS;

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const getBadge = (badgeKey?: string): number | undefined => {
    switch (badgeKey) {
      case 'messages': return unreadMessages > 0 ? unreadMessages : undefined;
      case 'emails': return unreadEmailsCount > 0 ? unreadEmailsCount : undefined;
      case 'tasks': return pendingTasksCount > 0 ? pendingTasksCount : undefined;
      case 'calendar': return todayEventsCount > 0 ? todayEventsCount : undefined;
      default: return undefined;
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[56px] bg-white dark:bg-[#242526] border-b border-gray-200 dark:border-white/10">
      <div className="h-full flex items-center justify-between px-4">
        {/* Left section - Logo + Search */}
        <div className="flex items-center gap-2">
          {/* Suitenote Logo */}
          <Link to="/" className="flex-shrink-0">
            <img
              src="/Suitenote-logo.png"
              alt="Suitenote"
              className="h-10 w-auto object-contain"
            />
          </Link>

          {/* Search */}
          <div className="hidden sm:block ml-2">
            <div className="relative">
              <div className="flex items-center bg-[#F0F2F5] dark:bg-[#3A3B3C] rounded-full px-3 py-2 w-[240px] focus-within:w-[300px] transition-all">
                <MagnifyingGlass className="h-4 w-4 text-[#65676B] dark:text-[#B0B3B8] mr-2" />
                <input
                  type="text"
                  placeholder="Search Suitenote"
                  className="bg-transparent border-none outline-none text-sm text-[#050505] dark:text-[#E4E6EB] placeholder-[#65676B] dark:placeholder-[#B0B3B8] w-full"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Center section - Navigation icons */}
        <nav className="hidden md:flex items-center justify-center gap-2">
          {visibleItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <NavIcon
                key={item.id}
                to={item.to}
                icon={<IconComponent className="h-6 w-6" />}
                activeIcon={<IconComponent className="h-6 w-6" weight="fill" />}
                title={item.title}
                badge={getBadge(item.badgeKey)}
                isActive={item.to === '/' ? location.pathname === '/' : isActive(item.to)}
              />
            );
          })}
        </nav>

        {/* Right section - Profile + Settings */}
        <div className="flex items-center gap-2">
          {/* Profile Picture */}
          <UserMenu triggerClassName="w-10 h-10" />

          {/* Settings */}
          <Link
            to="/settings"
            className={cn(
              'flex items-center justify-center w-10 h-10 rounded-full transition-colors',
              isActive('/settings')
                ? 'bg-[#E7F3FF] dark:bg-[#263951] text-[#1877F2]'
                : 'bg-[#E4E6E9] dark:bg-[#3A3B3C] text-[#050505] dark:text-[#E4E6EB] hover:bg-[#D8DADF] dark:hover:bg-[#4E4F50]'
            )}
            title="Settings"
          >
            <Gear className="h-5 w-5" weight={isActive('/settings') ? 'fill' : 'regular'} />
          </Link>
        </div>
      </div>
    </header>
  );
}
