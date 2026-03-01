import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUserOrganizations, useSwitchOrganization } from '../../services/settings.api';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { Buildings, CaretRight, Check, CircleNotch, Gear, SignOut, User, Sun, Moon, Desktop } from '@phosphor-icons/react';
import { useTheme, type Theme } from '../../providers/ThemeProvider';

interface UserMenuProps {
  /** Optional class for the trigger button (e.g. when inside a pill). */
  triggerClassName?: string;
  /** Show user name next to avatar */
  showName?: boolean;
}

const themeOptions: { value: Theme; icon: typeof Sun; label: string }[] = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
  { value: 'system', icon: Desktop, label: 'System' },
];

export default function UserMenu({ triggerClassName, showName }: UserMenuProps = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [showOrgSwitcher, setShowOrgSwitcher] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<{ bottom?: number; top?: number; left?: number; right?: number }>({});
  const { user, organization, setAuth, logout } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: organizations = [], isLoading: loadingOrgs } = useUserOrganizations();
  const switchOrgMutation = useSwitchOrganization();

  // Update dropdown position when opened - position above trigger (drop-up) and to the left
  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const dropdownHeight = 400; // Approximate max height of dropdown
      const dropdownWidth = 256; // w-64 = 16rem = 256px
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;

      // Calculate left position - align dropdown to the left of trigger (so it doesn't get cut off on right edge)
      const leftPos = Math.max(8, rect.right - dropdownWidth);

      // Prefer drop-up if there's enough space above, or if we're in the bottom half of screen
      if (spaceAbove > dropdownHeight || spaceAbove > spaceBelow) {
        // Drop-up: position above the trigger
        setDropdownPosition({
          bottom: window.innerHeight - rect.top + 8,
          left: leftPos,
        });
      } else {
        // Drop-down: position below the trigger (fallback)
        setDropdownPosition({
          top: rect.bottom + 8,
          left: leftPos,
        });
      }
    }
  }, [isOpen]);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const clickedTrigger = triggerRef.current?.contains(target);
      const clickedDropdown = dropdownRef.current?.contains(target);
      if (!clickedTrigger && !clickedDropdown) {
        setIsOpen(false);
        setShowOrgSwitcher(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSwitchOrg = async (orgId: string) => {
    try {
      const result = await switchOrgMutation.mutateAsync(orgId);
      setAuth(result.user, result.organization, result.tokens, result.capabilities);
      toast.success(`Switched to ${result.organization.displayName || result.organization.legalName}`);
      setIsOpen(false);
      setShowOrgSwitcher(false);
      // Reload the page to refresh all data
      window.location.reload();
    } catch {
      toast.error('Failed to switch organization');
    }
  };

  const initial = user
    ? (user.firstName?.charAt(0) || user.lastName?.charAt(0) || '?').toUpperCase()
    : '?';

  const hasMultipleOrgs = organizations.length > 1;

  const displayName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email : '';

  return (
    <div className="relative flex items-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={cn(
          'flex items-center flex-shrink-0 transition-colors focus:outline-none',
          showName
            ? 'gap-2 px-2 py-1.5 rounded-lg hover:bg-sidebar-accent w-full justify-start'
            : 'justify-center rounded-full border border-border bg-card text-foreground hover:border-primary focus:ring-2 focus:ring-primary/50',
          !showName && (triggerClassName ?? 'h-8 w-8'),
          showName && triggerClassName
        )}
      >
        <span className={cn(
          "flex items-center justify-center rounded-full flex-shrink-0 bg-sidebar-accent text-sidebar-foreground",
          showName ? "h-8 w-8" : "h-full w-full"
        )}>
          <span className="text-xs font-medium">
            {initial}
          </span>
        </span>
        {showName && (
          <div className="flex flex-col items-start min-w-0 flex-1">
            <span className="text-sm font-medium text-sidebar-foreground truncate w-full">
              {displayName}
            </span>
            <span className="text-xs text-sidebar-foreground/50 truncate w-full">
              {user?.email}
            </span>
          </div>
        )}
      </button>

      {isOpen && createPortal(
        <div
          ref={dropdownRef}
          className="fixed w-64 bg-card rounded-lg shadow-lg border border-border z-[9999] max-h-[80vh] overflow-y-auto"
          style={dropdownPosition}
        >
          {/* User info */}
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-semibold text-foreground">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            {organization && (
              <p className="text-xs text-muted-foreground/70 mt-1">
                {organization.displayName || organization.legalName}
              </p>
            )}
          </div>

          {/* Theme switcher */}
          <div className="px-4 py-3 border-b border-border">
            <p className="text-xs font-medium text-muted-foreground mb-2">Appearance</p>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-secondary">
              {themeOptions.map(({ value, icon: Icon, label }) => (
                <button
                  key={value}
                  onClick={() => setTheme(value)}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-all',
                    theme === value
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  title={label}
                >
                  <Icon className="h-3.5 w-3.5" weight={theme === value ? 'fill' : 'regular'} />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Organization switcher section */}
          {hasMultipleOrgs && (
            <div className="py-1 border-b border-border">
              <button
                onClick={() => setShowOrgSwitcher(!showOrgSwitcher)}
                className="flex items-center justify-between w-full px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Buildings className="h-4 w-4 text-muted-foreground" />
                  Switch Organization
                </div>
                <CaretRight className={cn("h-4 w-4 text-muted-foreground transition-transform", showOrgSwitcher && "rotate-90")} />
              </button>

              {showOrgSwitcher && (
                <div className="py-1 px-2">
                  {loadingOrgs ? (
                    <div className="flex items-center justify-center py-2">
                      <CircleNotch className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    organizations.map((org) => (
                      <button
                        key={org.organizationId}
                        onClick={() => !org.isCurrent && handleSwitchOrg(org.organizationId)}
                        disabled={org.isCurrent || switchOrgMutation.isPending}
                        className={cn(
                          "flex items-center justify-between w-full px-3 py-2 text-sm rounded-md transition-colors",
                          org.isCurrent
                            ? "bg-primary/10 text-primary cursor-default"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        <div className="text-left">
                          <p className="font-medium">{org.organizationName}</p>
                          <p className="text-xs text-muted-foreground/70">{org.roleName}</p>
                        </div>
                        {org.isCurrent && <Check className="h-4 w-4" />}
                        {switchOrgMutation.isPending && switchOrgMutation.variables === org.organizationId && (
                          <CircleNotch className="h-4 w-4 animate-spin" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* List items */}
          <div className="py-1">
            <Link
              to="/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors"
            >
              <User className="h-4 w-4 text-muted-foreground" />
              Your Profile
            </Link>
            <Link
              to="/settings/organization"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors"
            >
              <Gear className="h-4 w-4 text-muted-foreground" />
              Settings
            </Link>
          </div>

          {/* Logout */}
          <div className="py-1 border-t border-border">
            <button
              onClick={() => {
                setIsOpen(false);
                logout();
              }}
              className="flex items-center gap-3 w-full px-4 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
            >
              <SignOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
