import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUserOrganizations, useSwitchOrganization, useBranding } from '../../services/settings.api';
import { getUploadUrl } from '../../services/api';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { useSidebar } from '@/components/ui/sidebar';
import { PageTransitionLoader } from '../ui/PageTransitionLoader';
import {
  CaretUpDown,
  Check,
  CircleNotch,
  Plus,
} from '@phosphor-icons/react';

interface OrgSwitcherProps {
  variant?: 'default' | 'sidebar';
}

export default function OrgSwitcher({ variant = 'sidebar' }: OrgSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [switchingOrgName, setSwitchingOrgName] = useState('');
  const { organization, setAuth } = useAuthStore();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { state: sidebarState } = useSidebar();
  const isCollapsed = sidebarState === 'collapsed';
  const isSidebar = variant === 'sidebar';

  const { data: organizations = [], isLoading: loadingOrgs } = useUserOrganizations();
  const { data: branding } = useBranding();
  const switchOrgMutation = useSwitchOrganization();
  const currentOrgLogoUrl = branding?.logoUrl ? getUploadUrl(branding.logoUrl) : null;

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSwitchOrg = async (orgId: string, orgName: string) => {
    try {
      setIsOpen(false);
      setSwitchingOrgName(orgName);
      setIsSwitching(true);

      const result = await switchOrgMutation.mutateAsync(orgId);
      setAuth(result.user, result.organization, result.tokens, result.capabilities);
      toast.success(`Switched to ${result.organization.displayName || result.organization.legalName}`);

      // Small delay to show the animation before reload
      setTimeout(() => {
        // Reload the page to refresh all data (sidebar settings are now org-specific)
        window.location.reload();
      }, 800);
    } catch {
      setIsSwitching(false);
      toast.error('Failed to switch organization');
    }
  };

  const handleCreateOrg = () => {
    setIsOpen(false);
    navigate('/create-org');
  };

  const orgName = organization?.displayName || organization?.legalName || 'Select Organization';
  const orgInitial = orgName.charAt(0).toUpperCase();

  return (
    <>
      {/* Full-screen loader when switching organizations */}
      <PageTransitionLoader
        isLoading={isSwitching}
        message={`Switching to ${switchingOrgName}...`}
      />

      <div className="relative" ref={dropdownRef}>
        <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        title={isCollapsed ? orgName : undefined}
        className={cn(
          'flex items-center transition-colors',
          isSidebar
            ? cn(
                'gap-2 w-full rounded-lg hover:bg-sidebar-accent px-2 py-1.5',
                isCollapsed && 'justify-center'
              )
            : cn(
                'gap-2 rounded-full border border-gray-300 dark:border-border hover:border-black dark:hover:border-foreground text-sm',
                isCollapsed ? 'p-1.5 justify-center' : 'px-4 py-2'
              )
        )}
      >
        {/* Org icon - use org's unique logo when available, else initial */}
        {currentOrgLogoUrl ? (
          <img
            src={currentOrgLogoUrl}
            alt=""
            className={cn("object-contain flex-shrink-0 rounded", isSidebar ? "w-8 h-8" : "w-6 h-6")}
          />
        ) : (
          <div className={cn(
            "rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-sm text-xs",
            isSidebar ? "w-8 h-8" : "w-6 h-6"
          )}>
            {orgInitial}
          </div>
        )}
        {!isCollapsed && (
          <>
            <span className={cn(
              "font-medium text-black dark:text-foreground truncate",
              isSidebar ? "text-sm max-w-[140px] flex-1 text-left" : "max-w-[120px]"
            )}>{orgName}</span>
            <CaretUpDown className="h-4 w-4 text-gray-500 dark:text-muted-foreground flex-shrink-0" />
          </>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-64 bg-card rounded shadow-xl border border-border z-[100]">
          {/* Header */}
          <div className="px-2 py-1.5 border-b border-border">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Organizations</p>
          </div>

          {/* Organization list */}
          <div className="py-0.5 max-h-56 overflow-y-auto">
            {loadingOrgs ? (
              <div className="flex items-center justify-center py-3">
                <CircleNotch className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : organizations.length === 0 ? (
              <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                No organizations found
              </div>
            ) : (
              organizations.map((org) => {
                const orgLogoUrl = org.logoUrl ? getUploadUrl(org.logoUrl) : null;
                return (
                  <button
                    key={org.organizationId}
                    onClick={() => !org.isCurrent && handleSwitchOrg(org.organizationId, org.organizationName)}
                    disabled={org.isCurrent || switchOrgMutation.isPending}
                    className={cn(
                      'flex items-center gap-2 w-full px-2 py-1.5 text-left transition-colors',
                      org.isCurrent
                        ? 'bg-primary/10'
                        : 'hover:bg-accent'
                    )}
                  >
                    {orgLogoUrl ? (
                      <img
                        src={orgLogoUrl}
                        alt={org.organizationName}
                        className="w-6 h-6 rounded object-contain"
                      />
                    ) : (
                      <div className={cn(
                        'flex items-center justify-center w-6 h-6 rounded text-xs font-bold',
                        org.isCurrent
                          ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white'
                          : 'bg-secondary text-muted-foreground'
                      )}>
                        {org.organizationName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        'text-xs font-medium truncate',
                        org.isCurrent ? 'text-foreground' : 'text-foreground/80'
                      )}>
                        {org.organizationName}
                      </p>
                      <p className="text-[10px] text-muted-foreground/70 truncate">{org.roleName}</p>
                    </div>
                    {org.isCurrent && (
                      <Check className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                    )}
                    {switchOrgMutation.isPending && switchOrgMutation.variables === org.organizationId && (
                      <CircleNotch className="h-3.5 w-3.5 animate-spin text-primary flex-shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Create new org */}
          <div className="border-t border-border py-0.5">
            <button
              onClick={handleCreateOrg}
              className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <div className="flex items-center justify-center w-6 h-6 rounded border-2 border-dashed border-border">
                <Plus className="h-3 w-3" />
              </div>
              <span>Create new organization</span>
            </button>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
