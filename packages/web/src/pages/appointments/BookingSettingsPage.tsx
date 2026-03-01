import { useState, useEffect } from 'react';
import {
  useBookingSettings,
  useUpdateBookingSettings,
  type BookingSettings,
} from '../../services/appointments.api';
import { Button } from '../../components/ui/Button';
import { toast } from '../../stores/notificationStore';
import { ModulePage } from '../../components/modules/_shared';
import {
  Bell,
  Calendar,
  Clock,
  Copy,
  Envelope,
  Globe,
  Info,
  ArrowSquareOut,
} from '@phosphor-icons/react';

export default function BookingSettingsPage() {
  const { data: settings, isLoading } = useBookingSettings();
  const updateMutation = useUpdateBookingSettings();

  const [form, setForm] = useState<Partial<BookingSettings>>({
    allowOnlineBooking: true,
    requireApproval: false,
    allowCancellation: true,
    cancellationPolicyHours: 24,
    minAdvanceBooking: 1,
    maxAdvanceBooking: 30,
    bookingTimeSlotInterval: 30,
    defaultBufferBetweenAppointments: 15,
    reminderTimes: [1440, 120], // 24h and 2h
    reminderChannels: ['email'],
    sendConfirmationEmail: true,
    sendFollowupEmail: true,
    followupDelayHours: 24,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        allowOnlineBooking: settings.allowOnlineBooking,
        requireApproval: settings.requireApproval,
        allowCancellation: settings.allowCancellation,
        cancellationPolicyHours: settings.cancellationPolicyHours,
        minAdvanceBooking: settings.minAdvanceBooking,
        maxAdvanceBooking: settings.maxAdvanceBooking,
        bookingTimeSlotInterval: settings.bookingTimeSlotInterval,
        defaultBufferBetweenAppointments: settings.defaultBufferBetweenAppointments,
        reminderTimes: settings.reminderTimes,
        reminderChannels: settings.reminderChannels,
        sendConfirmationEmail: settings.sendConfirmationEmail,
        sendFollowupEmail: settings.sendFollowupEmail,
        followupDelayHours: settings.followupDelayHours,
      });
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      await updateMutation.mutateAsync(form);
      toast.success('Settings saved');
    } catch {
      toast.error('Failed to save settings');
    }
  };

  const toggleReminderTime = (minutes: number) => {
    setForm((prev) => ({
      ...prev,
      reminderTimes: prev.reminderTimes?.includes(minutes)
        ? prev.reminderTimes.filter((t) => t !== minutes)
        : [...(prev.reminderTimes || []), minutes],
    }));
  };

  const REMINDER_OPTIONS = [
    { label: '24 hours before', value: 1440 },
    { label: '2 hours before', value: 120 },
    { label: '1 hour before', value: 60 },
    { label: '30 minutes before', value: 30 },
  ];

  if (isLoading) {
    return (
      <ModulePage title="Booking Settings" backLink={{ to: '/appointments', label: 'Appointments' }}>
        <div className="flex-1 flex items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
        </div>
      </ModulePage>
    );
  }

  return (
    <ModulePage
      title="Booking Settings"
      backLink={{ to: '/appointments', label: 'Appointments' }}
      actions={<Button onClick={handleSave} disabled={updateMutation.isPending}>{updateMutation.isPending ? 'Saving...' : 'Save Changes'}</Button>}
    >
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-2xl space-y-8">
          {/* Online Booking Section */}
          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                <Globe className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-foreground">Online Booking</h2>
                <p className="text-sm text-muted-foreground">Allow clients to book appointments online</p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg cursor-pointer">
                <span className="text-sm text-foreground">Enable online booking</span>
                <input
                  type="checkbox"
                  checked={form.allowOnlineBooking}
                  onChange={(e) => setForm({ ...form, allowOnlineBooking: e.target.checked })}
                  className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg cursor-pointer">
                <div>
                  <span className="text-sm text-foreground">Require approval</span>
                  <p className="text-xs text-muted-foreground">Appointments need to be confirmed by staff</p>
                </div>
                <input
                  type="checkbox"
                  checked={form.requireApproval}
                  onChange={(e) => setForm({ ...form, requireApproval: e.target.checked })}
                  className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                />
              </label>
            </div>
          </div>

          {/* Scheduling Rules Section */}
          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-purple-400" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-foreground">Scheduling Rules</h2>
                <p className="text-sm text-muted-foreground">Control when appointments can be booked</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Minimum advance booking (hours)
                  </label>
                  <input
                    type="number"
                    value={form.minAdvanceBooking}
                    onChange={(e) => setForm({ ...form, minAdvanceBooking: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                    min={0}
                  />
                  <p className="text-xs text-muted-foreground mt-1">How soon can someone book?</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Maximum advance booking (days)
                  </label>
                  <input
                    type="number"
                    value={form.maxAdvanceBooking}
                    onChange={(e) => setForm({ ...form, maxAdvanceBooking: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                    min={1}
                  />
                  <p className="text-xs text-muted-foreground mt-1">How far in advance can someone book?</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Time slot interval (minutes)
                  </label>
                  <select
                    value={form.bookingTimeSlotInterval}
                    onChange={(e) => setForm({ ...form, bookingTimeSlotInterval: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                  >
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>1 hour</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Buffer between appointments (minutes)
                  </label>
                  <input
                    type="number"
                    value={form.defaultBufferBetweenAppointments}
                    onChange={(e) => setForm({ ...form, defaultBufferBetweenAppointments: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                    min={0}
                    step={5}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Cancellation Policy Section */}
          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                <Clock className="h-5 w-5 text-red-400" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-foreground">Cancellation Policy</h2>
                <p className="text-sm text-muted-foreground">Rules for appointment cancellations</p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg cursor-pointer">
                <span className="text-sm text-foreground">Allow online cancellation</span>
                <input
                  type="checkbox"
                  checked={form.allowCancellation}
                  onChange={(e) => setForm({ ...form, allowCancellation: e.target.checked })}
                  className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                />
              </label>

              {form.allowCancellation && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Minimum notice required (hours)
                  </label>
                  <input
                    type="number"
                    value={form.cancellationPolicyHours}
                    onChange={(e) => setForm({ ...form, cancellationPolicyHours: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                    min={0}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Clients must cancel at least this many hours before their appointment
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Notifications Section */}
          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                <Bell className="h-5 w-5 text-green-400" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-foreground">Notifications</h2>
                <p className="text-sm text-muted-foreground">Email notifications and reminders</p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg cursor-pointer">
                <div className="flex items-center gap-2">
                  <Envelope className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-foreground">Send confirmation email</span>
                </div>
                <input
                  type="checkbox"
                  checked={form.sendConfirmationEmail}
                  onChange={(e) => setForm({ ...form, sendConfirmationEmail: e.target.checked })}
                  className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                />
              </label>

              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Reminder emails</label>
                <div className="space-y-2">
                  {REMINDER_OPTIONS.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center gap-2 p-2 rounded hover:bg-accent cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={form.reminderTimes?.includes(option.value)}
                        onChange={() => toggleReminderTime(option.value)}
                        className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                      />
                      <span className="text-sm text-foreground">{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg cursor-pointer">
                <div>
                  <span className="text-sm text-foreground">Send follow-up email</span>
                  <p className="text-xs text-muted-foreground">After appointment completion</p>
                </div>
                <input
                  type="checkbox"
                  checked={form.sendFollowupEmail}
                  onChange={(e) => setForm({ ...form, sendFollowupEmail: e.target.checked })}
                  className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                />
              </label>

              {form.sendFollowupEmail && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Follow-up delay (hours after completion)
                  </label>
                  <input
                    type="number"
                    value={form.followupDelayHours}
                    onChange={(e) => setForm({ ...form, followupDelayHours: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                    min={1}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Public Booking Link */}
          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                <ArrowSquareOut className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-foreground">Booking Link</h2>
                <p className="text-sm text-muted-foreground">Share this link with clients to book appointments</p>
              </div>
            </div>

            <div className="bg-secondary rounded-lg p-3 flex items-center justify-between gap-3">
              <code className="text-sm text-foreground truncate flex-1">
                {window.location.origin}/book/{settings?.organizationId || 'your-org-id'}
              </code>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `${window.location.origin}/book/${settings?.organizationId || ''}`
                    );
                    toast.success('Booking link copied to clipboard');
                  }}
                  leftIcon={<Copy className="h-4 w-4" />}
                >
                  Copy
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    window.open(
                      `${window.location.origin}/book/${settings?.organizationId || ''}`,
                      '_blank'
                    );
                  }}
                  leftIcon={<ArrowSquareOut className="h-4 w-4" />}
                >
                  Open
                </Button>
              </div>
            </div>

            <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700 dark:text-blue-200">
                Clients can book appointments without creating an account. They'll receive a confirmation email with their booking details.
              </p>
            </div>
          </div>
        </div>
      </div>
    </ModulePage>
  );
}
