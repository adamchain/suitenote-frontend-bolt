import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';

interface WaitlistEntry {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  currentPlatforms: string[];
  teamSize: string;
  status: 'pending' | 'approved' | 'converted';
  createdAt: string;
}

interface Stats {
  waitlist: {
    total: number;
    pending: number;
    approved: number;
    converted: number;
  };
  organizations: number;
  users: number;
}

interface CreateUserFormData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  organizationName: string;
  waitlistId?: string;
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: string;
  organization: string;
  organizationId: string;
  createdAt: string;
  lastLoginAt: string | null;
}

interface ActivityLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

interface EnabledModule {
  moduleId: string;
  singularLabel: string;
  pluralLabel: string;
}

interface SessionHistory {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

interface DataCounts {
  contacts: number;
  files: number;
  tasks: number;
  invoices: number;
  events: number;
  messages: number;
  notes: number;
}

interface RecentItem {
  type: 'contact' | 'file' | 'task' | 'note';
  id: string;
  label: string;
  status?: string;
  createdAt: string;
}

interface UserActivity {
  user: User;
  dataCounts: DataCounts;
  recentItems: RecentItem[];
  activityLogs: ActivityLog[];
  totalActivityLogs: number;
  enabledModules: EnabledModule[];
  sessionHistory: SessionHistory[];
  page: number;
  limit: number;
  totalPages: number;
}

interface SystemAlert {
  _id: string;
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

// Use same API base as rest of app so admin requests hit the API server (not the SPA server)
const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

const formatPhoneNumber = (value: string) => {
  // Remove all non-digits
  let digits = value.replace(/\D/g, '');

  // Strip leading country code '1' if present (11 digits starting with 1)
  if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  }

  // Format as (XXX) XXX-XXXX
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
};

async function adminFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('admin_token');
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers,
    },
  });

  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Admin API returned non-JSON (check that the request reaches the API server and that /api/v1 is proxied to the backend).'
    );
  }

  const data = await response.json();

  if (!response.ok) {
    const errorMsg = data.error?.message || data.error || data.message || 'Request failed';
    const details = data.error?.details;
    if (details && typeof details === 'object') {
      const detailStr = Object.entries(details).map(([k, v]) => `${k}: ${v}`).join(', ');
      throw new Error(`${errorMsg} (${detailStr})`);
    }
    throw new Error(errorMsg);
  }

  return data.data;
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'waitlist' | 'create-user' | 'users' | 'alerts'>('waitlist');
  const [stats, setStats] = useState<Stats | null>(null);
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistEntry[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<WaitlistEntry | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [createUserSuccess, setCreateUserSuccess] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editPhone, setEditPhone] = useState('');
  const [viewingUserActivity, setViewingUserActivity] = useState<UserActivity | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);

  // System Alerts state
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [editingAlert, setEditingAlert] = useState<SystemAlert | null>(null);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [alertForm, setAlertForm] = useState({
    title: '',
    message: '',
    type: 'info' as SystemAlert['type'],
    isActive: true,
    startAt: '',
    endAt: '',
    dismissible: true,
    showOnPortal: false,
  });

  const createUserForm = useForm<CreateUserFormData>({
    defaultValues: {
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      phone: '',
      organizationName: '',
    },
  });

  useEffect(() => {
    // Check if admin is authenticated
    const token = localStorage.getItem('admin_token');
    if (!token) {
      navigate('/admin');
      return;
    }

    // Verify token
    adminFetch('/admin/verify')
      .then(() => {
        loadData();
      })
      .catch(() => {
        localStorage.removeItem('admin_token');
        navigate('/admin');
      });
  }, [navigate]);

  useEffect(() => {
    if (stats) {
      loadWaitlist();
    }
  }, [statusFilter]);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [statsData, waitlistData] = await Promise.all([
        adminFetch<Stats>('/admin/stats'),
        adminFetch<{ entries: WaitlistEntry[] }>(`/admin/waitlist?status=${statusFilter}`),
      ]);
      setStats(statsData);
      setWaitlistEntries(waitlistData.entries);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadWaitlist = async () => {
    try {
      const data = await adminFetch<{ entries: WaitlistEntry[] }>(`/admin/waitlist?status=${statusFilter}`);
      setWaitlistEntries(data.entries);
    } catch (err: unknown) {
      console.error('Failed to load waitlist:', err);
    }
  };

  const loadUsers = async (search?: string) => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const data = await adminFetch<{ users: User[] }>(`/admin/users?${params.toString()}`);
      setUsers(data.users);
    } catch (err: unknown) {
      console.error('Failed to load users:', err);
    }
  };

  const handleUpdateUserPhone = async (userId: string, phone: string) => {
    try {
      await adminFetch(`/admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ phone }),
      });
      setEditingUser(null);
      setEditPhone('');
      loadUsers(userSearch);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to update user');
    }
  };

  const loadUserActivity = async (userId: string) => {
    setIsLoadingActivity(true);
    try {
      const data = await adminFetch<UserActivity>(`/admin/users/${userId}/activity`);
      setViewingUserActivity(data);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to load user activity');
    } finally {
      setIsLoadingActivity(false);
    }
  };

  const formatActionLabel = (action: string): string => {
    // Convert action like 'auth.login' to 'Login'
    const parts = action.split('.');
    const actionPart = parts[parts.length - 1];
    return actionPart
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const formatEntityType = (entityType: string): string => {
    return entityType.charAt(0).toUpperCase() + entityType.slice(1);
  };

  const updateWaitlistStatus = async (id: string, status: 'pending' | 'approved' | 'converted') => {
    try {
      await adminFetch(`/admin/waitlist/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadWaitlist();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const deleteWaitlistEntry = async (id: string) => {
    if (!confirm('Are you sure you want to delete this waitlist entry?')) return;

    try {
      await adminFetch(`/admin/waitlist/${id}`, { method: 'DELETE' });
      loadWaitlist();
      loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete entry');
    }
  };

  const handleCreateUser = async (data: CreateUserFormData) => {
    setIsCreatingUser(true);
    setCreateUserSuccess(null);
    setError(null);

    try {
      // Don't send empty strings for optional fields
      const payload = {
        ...data,
        phone: data.phone || undefined,
        waitlistId: data.waitlistId || undefined,
      };

      const result = await adminFetch<{ user: { email: string }; organization: { name: string } }>('/admin/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setCreateUserSuccess(`User ${result.user.email} created for organization ${result.organization.name}`);
      createUserForm.reset();
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleConvertWaitlist = (entry: WaitlistEntry) => {
    setSelectedEntry(entry);
    createUserForm.setValue('email', entry.email);
    createUserForm.setValue('firstName', entry.firstName);
    createUserForm.setValue('lastName', entry.lastName);
    createUserForm.setValue('organizationName', entry.organizationName);
    createUserForm.setValue('waitlistId', entry._id);
    setActiveTab('create-user');
  };

  // Load alerts
  const loadAlerts = async () => {
    try {
      const data = await adminFetch<{ alerts: SystemAlert[] }>('/admin/alerts');
      setAlerts(data.alerts);
    } catch (err: unknown) {
      console.error('Failed to load alerts:', err);
    }
  };

  // Create/Update alert
  const handleSaveAlert = async () => {
    try {
      const payload = {
        ...alertForm,
        startAt: alertForm.startAt || undefined,
        endAt: alertForm.endAt || undefined,
      };

      if (editingAlert) {
        await adminFetch(`/admin/alerts/${editingAlert._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/admin/alerts', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setIsAlertModalOpen(false);
      setEditingAlert(null);
      setAlertForm({
        title: '',
        message: '',
        type: 'info',
        isActive: true,
        startAt: '',
        endAt: '',
        dismissible: true,
        showOnPortal: false,
      });
      loadAlerts();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to save alert');
    }
  };

  // Delete alert
  const handleDeleteAlert = async (id: string) => {
    if (!confirm('Are you sure you want to delete this alert?')) return;

    try {
      await adminFetch(`/admin/alerts/${id}`, { method: 'DELETE' });
      loadAlerts();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete alert');
    }
  };

  // Toggle alert active status
  const handleToggleAlertActive = async (alert: SystemAlert) => {
    try {
      await adminFetch(`/admin/alerts/${alert._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !alert.isActive }),
      });
      loadAlerts();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to update alert');
    }
  };

  // Open edit modal
  const handleEditAlert = (alert: SystemAlert) => {
    setEditingAlert(alert);
    setAlertForm({
      title: alert.title,
      message: alert.message,
      type: alert.type,
      isActive: alert.isActive,
      startAt: alert.startAt ? new Date(alert.startAt).toISOString().slice(0, 16) : '',
      endAt: alert.endAt ? new Date(alert.endAt).toISOString().slice(0, 16) : '',
      dismissible: alert.dismissible,
      showOnPortal: alert.showOnPortal,
    });
    setIsAlertModalOpen(true);
  };

  // Open create modal
  const handleCreateAlert = () => {
    setEditingAlert(null);
    setAlertForm({
      title: '',
      message: '',
      type: 'info',
      isActive: true,
      startAt: '',
      endAt: '',
      dismissible: true,
      showOnPortal: false,
    });
    setIsAlertModalOpen(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    navigate('/admin');
  };

  if (isLoading && !stats) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-muted border-t-foreground"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <h1 className="text-xl font-bold text-foreground">Suitenote Admin</h1>
          <button
            onClick={handleLogout}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-card border border-border rounded-xl p-4">
              <p className="text-muted-foreground text-sm">Total Waitlist</p>
              <p className="text-2xl font-bold text-foreground">{stats.waitlist.total}</p>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
              <p className="text-amber-600 dark:text-amber-400 text-sm">Pending</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.waitlist.pending}</p>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
              <p className="text-emerald-600 dark:text-emerald-400 text-sm">Approved</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.waitlist.approved}</p>
            </div>
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
              <p className="text-blue-600 dark:text-blue-400 text-sm">Converted</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.waitlist.converted}</p>
            </div>
          </div>
        )}

        {/* Additional Stats */}
        {stats && (
          <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="bg-card border border-border rounded-xl p-4">
              <p className="text-muted-foreground text-sm">Total Organizations</p>
              <p className="text-2xl font-bold text-foreground">{stats.organizations}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <p className="text-muted-foreground text-sm">Total Users</p>
              <p className="text-2xl font-bold text-foreground">{stats.users}</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-4 mb-6 border-b border-border">
          <button
            onClick={() => setActiveTab('waitlist')}
            className={`pb-3 px-1 text-sm font-medium transition-colors border-b-2 ${
              activeTab === 'waitlist'
                ? 'text-foreground border-primary'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            Waitlist
          </button>
          <button
            onClick={() => {
              setActiveTab('create-user');
              setSelectedEntry(null);
              createUserForm.reset();
            }}
            className={`pb-3 px-1 text-sm font-medium transition-colors border-b-2 ${
              activeTab === 'create-user'
                ? 'text-foreground border-primary'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            Create User
          </button>
          <button
            onClick={() => {
              setActiveTab('users');
              loadUsers();
            }}
            className={`pb-3 px-1 text-sm font-medium transition-colors border-b-2 ${
              activeTab === 'users'
                ? 'text-foreground border-primary'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            Manage Users
          </button>
          <button
            onClick={() => {
              setActiveTab('alerts');
              loadAlerts();
            }}
            className={`pb-3 px-1 text-sm font-medium transition-colors border-b-2 ${
              activeTab === 'alerts'
                ? 'text-foreground border-primary'
                : 'text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            System Alerts
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {/* Waitlist Tab */}
        {activeTab === 'waitlist' && (
          <div>
            {/* Filter */}
            <div className="mb-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="converted">Converted</option>
              </select>
            </div>

            {/* Waitlist Table */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Name</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Email</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Organization</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Team Size</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Date</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {waitlistEntries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        No waitlist entries found
                      </td>
                    </tr>
                  ) : (
                    waitlistEntries.map((entry) => (
                      <tr key={entry._id} className="border-b border-border hover:bg-muted/50">
                        <td className="px-4 py-3 text-sm text-foreground">
                          {entry.firstName} {entry.lastName}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{entry.email}</td>
                        <td className="px-4 py-3 text-sm text-foreground">{entry.organizationName}</td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{entry.teamSize}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                              entry.status === 'pending'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                : entry.status === 'approved'
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {entry.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {entry.status === 'pending' && (
                              <button
                                onClick={() => updateWaitlistStatus(entry._id, 'approved')}
                                className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500"
                              >
                                Approve
                              </button>
                            )}
                            {entry.status !== 'converted' && (
                              <button
                                onClick={() => handleConvertWaitlist(entry)}
                                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500"
                              >
                                Convert
                              </button>
                            )}
                            <button
                              onClick={() => deleteWaitlistEntry(entry._id)}
                              className="text-xs text-red-600 dark:text-red-400 hover:text-red-500"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Create User Tab */}
        {activeTab === 'create-user' && (
          <div className="max-w-xl">
            {selectedEntry && (
              <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                <p className="text-blue-600 dark:text-blue-400 text-sm">
                  Creating user from waitlist entry: {selectedEntry.firstName} {selectedEntry.lastName}
                </p>
              </div>
            )}

            {createUserSuccess && (
              <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <p className="text-emerald-600 dark:text-emerald-400">{createUserSuccess}</p>
              </div>
            )}

            <form onSubmit={createUserForm.handleSubmit(handleCreateUser)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    First Name
                  </label>
                  <input
                    type="text"
                    className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                    {...createUserForm.register('firstName', { required: true })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                    {...createUserForm.register('lastName', { required: true })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Email
                </label>
                <input
                  type="email"
                  className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  {...createUserForm.register('email', { required: true })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Password
                </label>
                <input
                  type="password"
                  className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  {...createUserForm.register('password', { required: true, minLength: 8 })}
                />
                <p className="text-xs text-muted-foreground mt-1">Minimum 8 characters</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Phone Number <span className="text-muted-foreground">(for login)</span>
                </label>
                <input
                  type="tel"
                  placeholder="(555) 555-5555"
                  className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  {...createUserForm.register('phone', {
                    onChange: (e) => {
                      e.target.value = formatPhoneNumber(e.target.value);
                    },
                  })}
                />
                <p className="text-xs text-muted-foreground mt-1">User will login with this phone number via SMS code</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Organization Name
                </label>
                <input
                  type="text"
                  className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  {...createUserForm.register('organizationName', { required: true })}
                />
              </div>

              <input type="hidden" {...createUserForm.register('waitlistId')} />

              <button
                type="submit"
                disabled={isCreatingUser}
                className="w-full h-11 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center mt-6"
              >
                {isCreatingUser ? (
                  <>
                    <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
                    Creating...
                  </>
                ) : (
                  'Create User & Organization'
                )}
              </button>
            </form>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div>
            {/* Search */}
            <div className="mb-4">
              <input
                type="text"
                placeholder="Search by name, email, or phone..."
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  loadUsers(e.target.value);
                }}
                className="w-full max-w-md bg-card border border-border rounded-lg px-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {/* Users Table */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Name</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Email</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Phone</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Organization</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Last Login</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        No users found
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => (
                      <tr key={user.id} className="border-b border-border hover:bg-muted/50">
                        <td className="px-4 py-3 text-sm text-foreground">
                          {user.firstName} {user.lastName}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
                        <td className="px-4 py-3 text-sm">
                          {editingUser?.id === user.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="tel"
                                value={editPhone}
                                onChange={(e) => setEditPhone(formatPhoneNumber(e.target.value))}
                                placeholder="(555) 555-5555"
                                className="w-32 bg-card border border-border rounded px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                autoFocus
                              />
                              <button
                                onClick={() => handleUpdateUserPhone(user.id, editPhone)}
                                className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => { setEditingUser(null); setEditPhone(''); }}
                                className="text-xs text-muted-foreground hover:text-foreground"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <span className={user.phone ? 'text-foreground' : 'text-red-600 dark:text-red-400'}>
                              {user.phone ? formatPhoneNumber(user.phone) : 'Not set'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{user.organization}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                              user.status === 'active'
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {user.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {user.lastLoginAt
                            ? new Date(user.lastLoginAt).toLocaleDateString()
                            : 'Never'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => loadUserActivity(user.id)}
                              className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500"
                            >
                              View Logs
                            </button>
                            {editingUser?.id !== user.id && (
                              <button
                                onClick={() => {
                                  setEditingUser(user);
                                  setEditPhone(user.phone ? formatPhoneNumber(user.phone) : '');
                                }}
                                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500"
                              >
                                Edit Phone
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Alerts Tab */}
        {activeTab === 'alerts' && (
          <div>
            {/* Header with Create Button */}
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">System Alerts</h2>
              <button
                onClick={handleCreateAlert}
                className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
              >
                Create Alert
              </button>
            </div>

            {/* Alerts Table */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Type</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Title</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Message</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Schedule</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Created</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        No system alerts configured
                      </td>
                    </tr>
                  ) : (
                    alerts.map((alert) => (
                      <tr key={alert._id} className="border-b border-border hover:bg-muted/50">
                        <td className="px-4 py-3">
                          <button
                            onClick={() => handleToggleAlertActive(alert)}
                            className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full cursor-pointer transition-colors ${
                              alert.isActive
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30'
                                : 'bg-zinc-500/20 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-500/30'
                            }`}
                          >
                            {alert.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full capitalize ${
                              alert.type === 'error'
                                ? 'bg-red-500/20 text-red-600 dark:text-red-400'
                                : alert.type === 'warning'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                : alert.type === 'maintenance'
                                ? 'bg-purple-500/20 text-purple-600 dark:text-purple-400'
                                : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {alert.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground font-medium max-w-[150px] truncate">
                          {alert.title}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground max-w-[200px] truncate">
                          {alert.message}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {alert.startAt || alert.endAt ? (
                            <span className="text-xs">
                              {alert.startAt && `From: ${new Date(alert.startAt).toLocaleDateString()}`}
                              {alert.startAt && alert.endAt && <br />}
                              {alert.endAt && `Until: ${new Date(alert.endAt).toLocaleDateString()}`}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Always</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {new Date(alert.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleEditAlert(alert)}
                              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteAlert(alert._id)}
                              className="text-xs text-red-600 dark:text-red-400 hover:text-red-500"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Alert Create/Edit Modal */}
      {isAlertModalOpen && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {editingAlert ? 'Edit Alert' : 'Create Alert'}
              </h2>
              <button
                onClick={() => {
                  setIsAlertModalOpen(false);
                  setEditingAlert(null);
                }}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Title
                </label>
                <input
                  type="text"
                  value={alertForm.title}
                  onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })}
                  placeholder="e.g., Scheduled Maintenance"
                  className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  maxLength={100}
                />
              </div>

              {/* Message */}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Message
                </label>
                <textarea
                  value={alertForm.message}
                  onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })}
                  placeholder="Describe the alert message..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                  maxLength={500}
                />
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-2">
                  Type
                </label>
                <select
                  value={alertForm.type}
                  onChange={(e) => setAlertForm({ ...alertForm, type: e.target.value as SystemAlert['type'] })}
                  className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  <option value="info">Info - General information</option>
                  <option value="warning">Warning - Important notice</option>
                  <option value="error">Error - Critical issue (e.g., service down)</option>
                  <option value="maintenance">Maintenance - Scheduled maintenance</option>
                </select>
              </div>

              {/* Schedule */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Start At (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={alertForm.startAt}
                    onChange={(e) => setAlertForm({ ...alertForm, startAt: e.target.value })}
                    className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    End At (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={alertForm.endAt}
                    onChange={(e) => setAlertForm({ ...alertForm, endAt: e.target.value })}
                    className="w-full h-11 px-4 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>

              {/* Options */}
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertForm.isActive}
                    onChange={(e) => setAlertForm({ ...alertForm, isActive: e.target.checked })}
                    className="w-4 h-4 rounded border-border"
                  />
                  <span className="text-sm text-foreground">Active</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertForm.dismissible}
                    onChange={(e) => setAlertForm({ ...alertForm, dismissible: e.target.checked })}
                    className="w-4 h-4 rounded border-border"
                  />
                  <span className="text-sm text-foreground">Dismissible</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertForm.showOnPortal}
                    onChange={(e) => setAlertForm({ ...alertForm, showOnPortal: e.target.checked })}
                    className="w-4 h-4 rounded border-border"
                  />
                  <span className="text-sm text-foreground">Show on Client Portal</span>
                </label>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button
                onClick={() => {
                  setIsAlertModalOpen(false);
                  setEditingAlert(null);
                }}
                className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAlert}
                disabled={!alertForm.title || !alertForm.message}
                className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {editingAlert ? 'Update Alert' : 'Create Alert'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Activity Modal */}
      {(viewingUserActivity || isLoadingActivity) && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">User Activity</h2>
                {viewingUserActivity && (
                  <p className="text-sm text-muted-foreground">
                    {viewingUserActivity.user.firstName} {viewingUserActivity.user.lastName} ({viewingUserActivity.user.email})
                  </p>
                )}
              </div>
              <button
                onClick={() => setViewingUserActivity(null)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {isLoadingActivity ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-muted border-t-foreground"></div>
                </div>
              ) : viewingUserActivity ? (
                <div className="space-y-6">
                  {/* User Info Summary */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-muted/50 border border-border rounded-xl p-4">
                      <p className="text-muted-foreground text-xs mb-1">Organization</p>
                      <p className="text-sm font-medium text-foreground">{viewingUserActivity.user.organization}</p>
                    </div>
                    <div className="bg-muted/50 border border-border rounded-xl p-4">
                      <p className="text-muted-foreground text-xs mb-1">Status</p>
                      <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                        viewingUserActivity.user.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                      }`}>
                        {viewingUserActivity.user.status}
                      </span>
                    </div>
                    <div className="bg-muted/50 border border-border rounded-xl p-4">
                      <p className="text-muted-foreground text-xs mb-1">Total Activity Logs</p>
                      <p className="text-sm font-medium text-foreground">{viewingUserActivity.totalActivityLogs}</p>
                    </div>
                    <div className="bg-muted/50 border border-border rounded-xl p-4">
                      <p className="text-muted-foreground text-xs mb-1">Last Login</p>
                      <p className="text-sm font-medium text-foreground">
                        {viewingUserActivity.user.lastLoginAt
                          ? new Date(viewingUserActivity.user.lastLoginAt).toLocaleString()
                          : 'Never'}
                      </p>
                    </div>
                  </div>

                  {/* Data Created by User */}
                  <div>
                    <h3 className="text-sm font-medium text-foreground mb-3">Data Created by User</h3>
                    <div className="grid grid-cols-3 md:grid-cols-7 gap-2">
                      {[
                        { label: 'Contacts', count: viewingUserActivity.dataCounts.contacts, color: 'blue' },
                        { label: 'Files', count: viewingUserActivity.dataCounts.files, color: 'green' },
                        { label: 'Tasks', count: viewingUserActivity.dataCounts.tasks, color: 'purple' },
                        { label: 'Invoices', count: viewingUserActivity.dataCounts.invoices, color: 'yellow' },
                        { label: 'Events', count: viewingUserActivity.dataCounts.events, color: 'pink' },
                        { label: 'Messages', count: viewingUserActivity.dataCounts.messages, color: 'cyan' },
                        { label: 'Notes', count: viewingUserActivity.dataCounts.notes, color: 'orange' },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="bg-muted/50 border border-border rounded-xl p-3 text-center"
                        >
                          <p className="text-xl font-bold text-foreground">{item.count}</p>
                          <p className="text-xs text-muted-foreground">{item.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent Items Created */}
                  {viewingUserActivity.recentItems.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3">Recent Items Created</h3>
                      <div className="bg-muted/30 border border-border rounded-xl overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border bg-muted/50">
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Type</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Item</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Created</th>
                            </tr>
                          </thead>
                          <tbody>
                            {viewingUserActivity.recentItems.map((item, idx) => (
                              <tr key={`${item.type}-${item.id}-${idx}`} className="border-b border-border">
                                <td className="px-4 py-2">
                                  <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded capitalize ${
                                    item.type === 'contact' ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400' :
                                    item.type === 'file' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                                    item.type === 'task' ? 'bg-purple-500/20 text-purple-600 dark:text-purple-400' :
                                    'bg-orange-500/20 text-orange-600 dark:text-orange-400'
                                  }`}>
                                    {item.type}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-foreground max-w-[300px] truncate">{item.label}</td>
                                <td className="px-4 py-2 text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Enabled Modules */}
                  {viewingUserActivity.enabledModules.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3">Enabled Modules</h3>
                      <div className="flex flex-wrap gap-2">
                        {viewingUserActivity.enabledModules.map((module) => (
                          <span
                            key={module.moduleId}
                            className="inline-flex px-3 py-1 text-xs font-medium rounded-full bg-primary/10 text-primary border border-primary/30"
                          >
                            {module.pluralLabel}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Session History */}
                  {viewingUserActivity.sessionHistory.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3">Recent Sessions</h3>
                      <div className="bg-muted/30 border border-border rounded-xl overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border bg-muted/50">
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">IP Address</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Device</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {viewingUserActivity.sessionHistory.map((session) => (
                              <tr key={session.id} className="border-b border-border">
                                <td className="px-4 py-2 text-foreground">{session.ipAddress || 'Unknown'}</td>
                                <td className="px-4 py-2 text-muted-foreground max-w-[200px] truncate" title={session.userAgent || 'Unknown'}>
                                  {session.userAgent ? (
                                    session.userAgent.includes('Mobile') ? 'Mobile' :
                                    session.userAgent.includes('Chrome') ? 'Chrome' :
                                    session.userAgent.includes('Safari') ? 'Safari' :
                                    session.userAgent.includes('Firefox') ? 'Firefox' :
                                    'Browser'
                                  ) : 'Unknown'}
                                </td>
                                <td className="px-4 py-2 text-muted-foreground">
                                  {new Date(session.createdAt).toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Activity Logs */}
                  <div>
                    <h3 className="text-sm font-medium text-foreground mb-3">Activity Logs</h3>
                    {viewingUserActivity.activityLogs.length === 0 ? (
                      <div className="bg-muted/30 border border-border rounded-xl p-8 text-center">
                        <p className="text-muted-foreground">No activity logs found for this user</p>
                      </div>
                    ) : (
                      <div className="bg-muted/30 border border-border rounded-xl overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border bg-muted/50">
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Action</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Entity</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Details</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">IP</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {viewingUserActivity.activityLogs.map((log) => (
                              <tr key={log.id} className="border-b border-border">
                                <td className="px-4 py-2">
                                  <span className="inline-flex px-2 py-0.5 text-xs font-medium rounded bg-purple-500/20 text-purple-600 dark:text-purple-400">
                                    {formatActionLabel(log.action)}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-foreground">
                                  {formatEntityType(log.entityType)}
                                </td>
                                <td className="px-4 py-2 text-muted-foreground max-w-[200px] truncate">
                                  {log.metadata && Object.keys(log.metadata).length > 0 ? (
                                    <span title={JSON.stringify(log.metadata)}>
                                      {Object.entries(log.metadata).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(', ')}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="px-4 py-2 text-muted-foreground">{log.ipAddress || '—'}</td>
                                <td className="px-4 py-2 text-muted-foreground">
                                  {new Date(log.createdAt).toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
