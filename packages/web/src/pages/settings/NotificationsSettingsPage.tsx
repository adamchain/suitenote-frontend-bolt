import { useMemo } from 'react';
import { useNotificationPreferences, useUpdateNotificationPreferences, useSendTestNotification } from '../../services/notifications.api';
import type { NotificationType, NotificationSetting } from '@standard/shared';
import { toast } from '../../stores/notificationStore';
import { ArrowsClockwise, Bell, Calendar, Check, Clock, Envelope, PaperPlaneTilt } from '@phosphor-icons/react';
import { Button } from '../../components/ui/Button';

// Notification categories and their types
const NOTIFICATION_CATEGORIES: {
  id: string;
  label: string;
  description: string;
  types: { type: NotificationType; label: string; description: string }[];
}[] = [
  {
    id: 'contacts',
    label: 'Contacts & CRM',
    description: 'Notifications about contacts and CRM activities',
    types: [
      { type: 'new_contact', label: 'New Contact', description: 'When a new contact is added' },
      { type: 'contact_state_change', label: 'Contact State Change', description: 'When a contact moves to a new state' },
      { type: 'contact_assigned', label: 'Contact Assigned', description: 'When a contact is assigned to you' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales & Leads',
    description: 'Sales pipeline and lead notifications',
    types: [
      { type: 'new_lead', label: 'New Lead', description: 'When a new lead comes in' },
      { type: 'lead_converted', label: 'Lead Converted', description: 'When a lead becomes a contact' },
      { type: 'deal_won', label: 'Deal Won', description: 'When a deal is marked as won' },
      { type: 'deal_lost', label: 'Deal Lost', description: 'When a deal is marked as lost' },
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks',
    description: 'Task assignments and deadlines',
    types: [
      { type: 'task_assigned', label: 'Task Assigned', description: 'When a task is assigned to you' },
      { type: 'task_due_soon', label: 'Task Due Soon', description: 'Reminder when task is due soon' },
      { type: 'task_overdue', label: 'Task Overdue', description: 'When a task becomes overdue' },
      { type: 'task_completed', label: 'Task Completed', description: 'When an assigned task is completed' },
    ],
  },
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Event and scheduling notifications',
    types: [
      { type: 'event_reminder', label: 'Event Reminder', description: 'Reminders for upcoming events' },
      { type: 'event_cancelled', label: 'Event Cancelled', description: 'When an event is cancelled' },
      { type: 'event_rescheduled', label: 'Event Rescheduled', description: 'When an event is rescheduled' },
    ],
  },
  {
    id: 'documents',
    label: 'Documents',
    description: 'Document and signature notifications',
    types: [
      { type: 'document_uploaded', label: 'Document Uploaded', description: 'When a document is uploaded' },
      { type: 'document_signed', label: 'Document Signed', description: 'When a document is signed' },
      { type: 'signature_requested', label: 'Signature Requested', description: 'When your signature is needed' },
    ],
  },
  {
    id: 'financial',
    label: 'Financial',
    description: 'Invoice and payment notifications',
    types: [
      { type: 'invoice_created', label: 'Invoice Created', description: 'When an invoice is created' },
      { type: 'invoice_paid', label: 'Invoice Paid', description: 'When an invoice is paid' },
      { type: 'invoice_overdue', label: 'Invoice Overdue', description: 'When an invoice becomes overdue' },
      { type: 'payment_received', label: 'Payment Received', description: 'When a payment is received' },
    ],
  },
  {
    id: 'workflows',
    label: 'Workflows',
    description: 'Workflow and automation notifications',
    types: [
      { type: 'workflow_started', label: 'Workflow Started', description: 'When a workflow is started' },
      { type: 'workflow_step_ready', label: 'Workflow Step Ready', description: 'When a step needs your action' },
      { type: 'workflow_completed', label: 'Workflow Completed', description: 'When a workflow completes' },
      { type: 'workflow_failed', label: 'Workflow Failed', description: 'When a workflow fails' },
    ],
  },
  {
    id: 'portal',
    label: 'Client Portal',
    description: 'Portal activity notifications',
    types: [
      { type: 'portal_user_login', label: 'Portal Login', description: 'When a portal user logs in' },
      { type: 'portal_message_received', label: 'Portal Message', description: 'When you receive a message from the portal' },
    ],
  },
];

const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Phoenix', label: 'Arizona (MST)' },
  { value: 'America/Anchorage', label: 'Alaska (AKT)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (HST)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Central European (CET)' },
  { value: 'Asia/Tokyo', label: 'Japan (JST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
];

const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export default function NotificationsSettingsPage() {
  const { data: preferences, isLoading } = useNotificationPreferences();
  const updatePreferences = useUpdateNotificationPreferences();
  const sendTestNotification = useSendTestNotification();

  // Create a map of notification settings for easy lookup
  const settingsMap = useMemo(() => {
    const map = new Map<NotificationType, NotificationSetting>();
    preferences?.settings?.forEach((setting) => {
      map.set(setting.type, setting);
    });
    return map;
  }, [preferences?.settings]);

  const handleGlobalToggle = async (field: 'globalEmailEnabled' | 'globalInAppEnabled', value: boolean) => {
    try {
      await updatePreferences.mutateAsync({ [field]: value });
      toast.success('Preferences updated');
    } catch {
      toast.error('Failed to update preferences');
    }
  };

  const handleSettingChange = async (type: NotificationType, enabled: boolean, channels: { email: boolean; inApp: boolean }) => {
    const currentSettings = [...(preferences?.settings || [])];
    const existingIndex = currentSettings.findIndex((s) => s.type === type);

    if (existingIndex >= 0) {
      currentSettings[existingIndex] = { type, enabled, channels };
    } else {
      currentSettings.push({ type, enabled, channels });
    }

    try {
      await updatePreferences.mutateAsync({ settings: currentSettings });
    } catch {
      toast.error('Failed to update setting');
    }
  };

  const handleQuietHours = async (updates: {
    quietHoursEnabled?: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
  }) => {
    try {
      await updatePreferences.mutateAsync(updates);
      toast.success('Quiet hours updated');
    } catch {
      toast.error('Failed to update quiet hours');
    }
  };

  const handleDigest = async (updates: {
    dailyDigestEnabled?: boolean;
    dailyDigestTime?: string;
    weeklyReportEnabled?: boolean;
    weeklyReportDay?: number;
    timezone?: string;
  }) => {
    try {
      await updatePreferences.mutateAsync(updates);
      toast.success('Digest settings updated');
    } catch {
      toast.error('Failed to update settings');
    }
  };

  const handleSendTestNotification = async () => {
    try {
      const result = await sendTestNotification.mutateAsync();
      if (result.emailSent) {
        toast.success('Test notification sent! Check your email.');
      } else {
        toast.warning('Test notification created but email was not sent. Check your email configuration.');
      }
    } catch {
      toast.error('Failed to send test notification');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <ArrowsClockwise className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">Notifications</h1>
        <p className="text-muted-foreground mt-1">
          Manage how and when you receive notifications.
        </p>
      </div>

      {/* Test Email Section */}
      <div className="bg-card rounded-lg border border-border p-6 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-muted rounded-lg">
              <PaperPlaneTilt className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <h3 className="font-medium text-foreground">Test Email Delivery</h3>
              <p className="text-sm text-muted-foreground">Send a test notification to verify your email is configured correctly</p>
            </div>
          </div>
          <Button
            onClick={handleSendTestNotification}
            disabled={sendTestNotification.isPending}
            isLoading={sendTestNotification.isPending}
            leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
          >
            Send Test
          </Button>
        </div>
      </div>

      {/* Global Gear */}
      <div className="bg-card rounded-lg border border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Delivery Channels</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-lg">
                <Envelope className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-medium text-foreground">Email Notifications</h3>
                <p className="text-sm text-muted-foreground">Receive notifications via email</p>
              </div>
            </div>
            <ToggleSwitch
              checked={preferences?.globalEmailEnabled ?? true}
              onChange={(checked) => handleGlobalToggle('globalEmailEnabled', checked)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-muted rounded-lg">
                <Bell className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <h3 className="font-medium text-foreground">In-App Notifications</h3>
                <p className="text-sm text-muted-foreground">See notifications in the app</p>
              </div>
            </div>
            <ToggleSwitch
              checked={preferences?.globalInAppEnabled ?? true}
              onChange={(checked) => handleGlobalToggle('globalInAppEnabled', checked)}
            />
          </div>
        </div>
      </div>

      {/* Quiet Hours */}
      <div className="bg-card rounded-lg border border-border p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-50 rounded-lg">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Quiet Hours</h2>
              <p className="text-sm text-muted-foreground">Pause email notifications during specific hours</p>
            </div>
          </div>
          <ToggleSwitch
            checked={preferences?.quietHoursEnabled ?? false}
            onChange={(checked) => handleQuietHours({ quietHoursEnabled: checked })}
          />
        </div>

        {preferences?.quietHoursEnabled && (
          <div className="flex items-center gap-4 pl-12">
            <div>
              <label className="block text-sm text-muted-foreground mb-1">From</label>
              <input
                type="time"
                value={preferences.quietHoursStart || '22:00'}
                onChange={(e) => handleQuietHours({ quietHoursStart: e.target.value })}
                className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">To</label>
              <input
                type="time"
                value={preferences.quietHoursEnd || '07:00'}
                onChange={(e) => handleQuietHours({ quietHoursEnd: e.target.value })}
                className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        )}
      </div>

      {/* Digest & Reports */}
      <div className="bg-card rounded-lg border border-border p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-muted rounded-lg">
            <Calendar className="h-5 w-5 text-green-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Digest & Reports</h2>
            <p className="text-sm text-muted-foreground">Receive summary emails</p>
          </div>
        </div>

        <div className="space-y-4 pl-12">
          {/* Timezone */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Timezone</label>
            <select
              value={preferences?.timezone || 'America/New_York'}
              onChange={(e) => handleDigest({ timezone: e.target.value })}
              className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          {/* Daily Digest */}
          <div className="flex items-center justify-between py-3 border-t border-border">
            <div>
              <h4 className="font-medium text-foreground">Daily Digest</h4>
              <p className="text-sm text-muted-foreground">Summary of daily activity</p>
            </div>
            <div className="flex items-center gap-4">
              {preferences?.dailyDigestEnabled && (
                <input
                  type="time"
                  value={preferences.dailyDigestTime || '08:00'}
                  onChange={(e) => handleDigest({ dailyDigestTime: e.target.value })}
                  className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              )}
              <ToggleSwitch
                checked={preferences?.dailyDigestEnabled ?? false}
                onChange={(checked) => handleDigest({ dailyDigestEnabled: checked })}
              />
            </div>
          </div>

          {/* Weekly Report */}
          <div className="flex items-center justify-between py-3 border-t border-border">
            <div>
              <h4 className="font-medium text-foreground">Weekly Report</h4>
              <p className="text-sm text-muted-foreground">Weekly activity summary</p>
            </div>
            <div className="flex items-center gap-4">
              {preferences?.weeklyReportEnabled && (
                <select
                  value={preferences.weeklyReportDay ?? 1}
                  onChange={(e) => handleDigest({ weeklyReportDay: parseInt(e.target.value, 10) })}
                  className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {DAYS.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.label}
                    </option>
                  ))}
                </select>
              )}
              <ToggleSwitch
                checked={preferences?.weeklyReportEnabled ?? true}
                onChange={(checked) => handleDigest({ weeklyReportEnabled: checked })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Notification Types by Category */}
      <div className="space-y-6">
        {NOTIFICATION_CATEGORIES.map((category) => (
          <div key={category.id} className="bg-card rounded-lg border border-border">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground">{category.label}</h2>
              <p className="text-sm text-muted-foreground">{category.description}</p>
            </div>

            <div className="divide-y divide-border">
              {/* Header Row */}
              <div className="grid grid-cols-[1fr,80px,80px] gap-4 px-6 py-3 bg-muted text-xs font-semibold text-muted-foreground uppercase">
                <div>Notification</div>
                <div className="text-center">Email</div>
                <div className="text-center">In-App</div>
              </div>

              {/* Notification Rows */}
              {category.types.map((notificationType) => {
                const setting = settingsMap.get(notificationType.type);
                const isEnabled = setting?.enabled ?? true;
                const emailEnabled = setting?.channels?.email ?? true;
                const inAppEnabled = setting?.channels?.inApp ?? true;

                return (
                  <div
                    key={notificationType.type}
                    className="grid grid-cols-[1fr,80px,80px] gap-4 px-6 py-4 items-center"
                  >
                    <div>
                      <div className="font-medium text-foreground">{notificationType.label}</div>
                      <div className="text-sm text-muted-foreground">{notificationType.description}</div>
                    </div>
                    <div className="flex justify-center">
                      <button
                        onClick={() => handleSettingChange(notificationType.type, isEnabled, {
                          email: !emailEnabled,
                          inApp: inAppEnabled,
                        })}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          emailEnabled && isEnabled
                            ? 'bg-primary/20 text-primary'
                            : 'bg-muted text-muted-foreground'
                        }`}
                        disabled={!preferences?.globalEmailEnabled}
                      >
                        {emailEnabled && isEnabled && <Check className="h-4 w-4" />}
                      </button>
                    </div>
                    <div className="flex justify-center">
                      <button
                        onClick={() => handleSettingChange(notificationType.type, isEnabled, {
                          email: emailEnabled,
                          inApp: !inAppEnabled,
                        })}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          inAppEnabled && isEnabled
                            ? 'bg-primary/20 text-primary'
                            : 'bg-muted text-muted-foreground'
                        }`}
                        disabled={!preferences?.globalInAppEnabled}
                      >
                        {inAppEnabled && isEnabled && <Check className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Toggle Switch Component
function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
    </label>
  );
}
