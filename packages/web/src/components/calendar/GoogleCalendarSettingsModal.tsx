import { useState } from 'react';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Switch } from '../ui/switch';
import {
  useGoogleCalendarStatus,
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useSyncGoogleCalendar,
  useUpdateGoogleCalendarSettings,
} from '../../services/googleCalendar.api';
import { toast } from '../../stores/notificationStore';
import { GoogleLogo, ArrowsClockwise, CheckCircle, WarningCircle, Link, LinkBreak } from '@phosphor-icons/react';
import { format } from 'date-fns';

interface GoogleCalendarSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GoogleCalendarSettingsModal({ isOpen, onClose }: GoogleCalendarSettingsModalProps) {
  const { data: status, isLoading: statusLoading, refetch } = useGoogleCalendarStatus();
  const connectMutation = useConnectGoogleCalendar();
  const disconnectMutation = useDisconnectGoogleCalendar();
  const syncMutation = useSyncGoogleCalendar();
  const updateSettingsMutation = useUpdateGoogleCalendarSettings();

  const [isSyncing, setIsSyncing] = useState(false);

  const handleConnect = async () => {
    try {
      const result = await connectMutation.mutateAsync(window.location.href);
      // Redirect to Google OAuth
      window.location.href = result.authUrl;
    } catch (error) {
      toast.error('Failed to start Google Calendar connection');
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Google Calendar? Events will no longer sync.')) {
      return;
    }

    try {
      await disconnectMutation.mutateAsync();
      toast.success('Google Calendar disconnected');
      refetch();
    } catch (error) {
      toast.error('Failed to disconnect Google Calendar');
    }
  };

  const handleSync = async (fullSync = false) => {
    setIsSyncing(true);
    try {
      const result = await syncMutation.mutateAsync({ fullSync });
      const parts: string[] = [];
      if (result.pushed > 0) parts.push(`${result.pushed} pushed to Google`);
      if (result.created > 0) parts.push(`${result.created} imported`);
      if (result.updated > 0) parts.push(`${result.updated} updated`);
      if (result.deleted > 0) parts.push(`${result.deleted} removed`);

      const message = parts.length > 0 ? `Sync complete: ${parts.join(', ')}` : 'Sync complete: No changes';
      toast.success(message);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to sync with Google Calendar');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleSync = async (enabled: boolean) => {
    try {
      await updateSettingsMutation.mutateAsync({ syncEnabled: enabled });
      toast.success(enabled ? 'Sync enabled' : 'Sync disabled');
      refetch();
    } catch (error) {
      toast.error('Failed to update settings');
    }
  };

  if (statusLoading) {
    return (
      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalBody className="py-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-white/20 border-t-white" />
          </div>
        </ModalBody>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <ModalHeader>
        <ModalTitle className="flex items-center gap-2">
          <GoogleLogo className="w-5 h-5" weight="bold" />
          Google Calendar
        </ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="space-y-6">
          {/* Connection Status */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted border border-border">
            <div className="flex items-center gap-3">
              {status?.connected ? (
                <CheckCircle className="w-6 h-6 text-green-400" weight="fill" />
              ) : (
                <WarningCircle className="w-6 h-6 text-yellow-400" weight="fill" />
              )}
              <div>
                <p className="text-sm font-medium text-foreground">
                  {status?.connected ? 'Connected' : 'Not Connected'}
                </p>
                {status?.connected && status.email && (
                  <p className="text-xs text-muted-foreground">{status.email}</p>
                )}
              </div>
            </div>
            {status?.connected ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDisconnect}
                disabled={disconnectMutation.isPending}
                className="text-red-400 hover:text-red-300 hover:bg-red-400/10"
              >
                <LinkBreak className="w-4 h-4 mr-1" />
                Disconnect
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={handleConnect}
                disabled={connectMutation.isPending}
              >
                <Link className="w-4 h-4 mr-1" />
                Connect
              </Button>
            )}
          </div>

          {status?.connected && (
            <>
              {/* Sync Settings */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">Auto-sync Events</p>
                    <p className="text-xs text-muted-foreground">
                      Automatically sync events between Suitenote and Google Calendar
                    </p>
                  </div>
                  <Switch
                    checked={status.syncEnabled ?? true}
                    onCheckedChange={handleToggleSync}
                    disabled={updateSettingsMutation.isPending}
                  />
                </div>

                {status.lastSyncAt && (
                  <p className="text-xs text-muted-foreground">
                    Last synced: {format(new Date(status.lastSyncAt), 'MMM d, yyyy h:mm a')}
                  </p>
                )}
              </div>

              {/* Manual Sync */}
              <div className="pt-4 border-t border-border space-y-2">
                <Button
                  variant="secondary"
                  onClick={() => handleSync(false)}
                  disabled={isSyncing}
                  className="w-full"
                >
                  <ArrowsClockwise className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Syncing...' : 'Sync Now'}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => handleSync(true)}
                  disabled={isSyncing}
                  className="w-full text-muted-foreground hover:text-foreground"
                  size="sm"
                >
                  Full Sync (re-fetch all events)
                </Button>
                <p className="mt-2 text-xs text-muted-foreground text-center">
                  Pull events from Google Calendar and push local events to Google
                </p>
              </div>

              {/* Help Text */}
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-xs text-blue-300">
                  When connected, events created or updated in Suitenote will automatically appear in your Google Calendar.
                  Events created in Google Calendar can be synced to Suitenote using the "Sync Now" button.
                </p>
              </div>
            </>
          )}

          {!status?.connected && (
            <div className="p-4 rounded-lg bg-muted border border-border">
              <p className="text-sm text-foreground mb-2">
                Connect your Google Calendar to:
              </p>
              <ul className="space-y-1 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3 h-3 text-green-400" />
                  Sync events between Suitenote and Google Calendar
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3 h-3 text-green-400" />
                  See Suitenote events on your phone and other devices
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3 h-3 text-green-400" />
                  Import events from Google Calendar into Suitenote
                </li>
              </ul>
            </div>
          )}
        </div>
      </ModalBody>
    </Modal>
  );
}
