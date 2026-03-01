import api from './api';

export interface ProvisioningModuleStatus {
  moduleKey: string;
  moduleName: string;
  status: 'pending' | 'installing' | 'installed' | 'failed';
  installedAt?: string;
  error?: string;
}

export interface ProvisioningStatus {
  organizationId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  modules: ProvisioningModuleStatus[];
  startedAt?: string;
  completedAt?: string;
  progress: number;
}

/**
 * Get the current provisioning status for an organization
 */
export async function getProvisioningStatus(organizationId: string): Promise<ProvisioningStatus> {
  const response = await api.get<{ success: boolean; data: ProvisioningStatus }>(
    `/provisioning/status/${organizationId}`
  );
  return response.data.data;
}

/**
 * Retry failed module installations
 */
export async function retryProvisioning(organizationId: string): Promise<ProvisioningStatus> {
  const response = await api.post<{ success: boolean; data: ProvisioningStatus }>(
    `/provisioning/retry/${organizationId}`
  );
  return response.data.data;
}
