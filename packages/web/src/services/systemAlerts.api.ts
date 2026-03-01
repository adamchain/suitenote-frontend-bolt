import { useQuery } from '@tanstack/react-query';

// System Alert type
export interface SystemAlert {
  _id: string;
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'maintenance';
  isActive: boolean;
  startAt?: string;
  endAt?: string;
  dismissible: boolean;
  showOnPortal: boolean;
  createdAt: string;
  updatedAt: string;
}

// Use same API base as rest of app
const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

// Fetch active system alerts (public endpoint, no auth required)
async function fetchActiveAlerts(): Promise<SystemAlert[]> {
  const response = await fetch(`${API_BASE}/admin/alerts/active`);
  if (!response.ok) {
    throw new Error('Failed to fetch system alerts');
  }
  const data = await response.json();
  return data.data?.alerts || [];
}

// Query keys
export const systemAlertKeys = {
  all: ['systemAlerts'] as const,
  active: () => [...systemAlertKeys.all, 'active'] as const,
};

// Hook to get active system alerts
export function useActiveSystemAlerts() {
  return useQuery({
    queryKey: systemAlertKeys.active(),
    queryFn: fetchActiveAlerts,
    staleTime: 60 * 1000, // 1 minute
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
    retry: 1,
  });
}
