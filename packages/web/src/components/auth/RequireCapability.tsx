import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import type { Capability } from '@standard/shared';
import { ShieldSlash } from '@phosphor-icons/react';

interface RequireCapabilityProps {
  /** Required capabilities - user must have at least one */
  capabilities: Capability[];
  /** If true, user must have ALL capabilities (default: false - any one is sufficient) */
  requireAll?: boolean;
  /** Content to render if user has permission */
  children: ReactNode;
  /** Redirect path if user lacks permission (default: show message) */
  redirectTo?: string;
  /** Show a "no permission" message instead of redirecting (default: true) */
  showMessage?: boolean;
}

/**
 * Wrapper component that only renders children if user has required capabilities.
 * Use this to protect routes or hide UI elements based on permissions.
 *
 * @example
 * // Protect a route - user needs manage_users capability
 * <RequireCapability capabilities={['manage_users']}>
 *   <UsersSettingsPage />
 * </RequireCapability>
 *
 * @example
 * // Hide a button if user lacks permission
 * <RequireCapability capabilities={['manage_organization']} showMessage={false}>
 *   <Button>Edit Organization</Button>
 * </RequireCapability>
 */
export function RequireCapability({
  capabilities,
  requireAll = false,
  children,
  redirectTo,
  showMessage = true,
}: RequireCapabilityProps) {
  const { hasAnyCapability, hasAllCapabilities, isAuthenticated } = useAuthStore();

  // Check if user has required capabilities
  const hasPermission = requireAll
    ? hasAllCapabilities(capabilities)
    : hasAnyCapability(capabilities);

  // If not authenticated, redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // If user has permission, render children
  if (hasPermission) {
    return <>{children}</>;
  }

  // If redirectTo is specified, redirect
  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  // Show "no permission" message
  if (showMessage) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <ShieldSlash className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">
          Access Restricted
        </h2>
        <p className="text-muted-foreground text-center max-w-md">
          You don't have permission to view this page. Contact your administrator
          if you believe you should have access.
        </p>
      </div>
    );
  }

  // Hide completely (no message)
  return null;
}

/**
 * Hook to check capabilities in components.
 * Useful for conditionally rendering UI elements.
 *
 * @example
 * const { canManageUsers, canViewReports } = useCapabilityCheck({
 *   canManageUsers: ['manage_users'],
 *   canViewReports: ['view_reports'],
 * });
 *
 * if (canManageUsers) {
 *   // show user management UI
 * }
 */
export function useCapabilityCheck<T extends Record<string, Capability[]>>(
  checks: T
): Record<keyof T, boolean> {
  const { hasAnyCapability } = useAuthStore();

  const results = {} as Record<keyof T, boolean>;
  for (const [key, capabilities] of Object.entries(checks)) {
    results[key as keyof T] = hasAnyCapability(capabilities);
  }

  return results;
}

export default RequireCapability;
