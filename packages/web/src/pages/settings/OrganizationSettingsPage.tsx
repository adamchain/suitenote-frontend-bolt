import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Form';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { useOrganization, useUpdateOrganization, useDeleteOrganization } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import { Buildings, FloppyDisk, Lock, Trash, Warning } from '@phosphor-icons/react';

const organizationSchema = z.object({
  displayName: z.string().min(1, 'Organization name is required'),
  timezone: z.string().optional(),
  currency: z.string().optional(),
  dateFormat: z.string().optional(),
  meetingsPrivateByDefault: z.boolean().optional(),
  tasksPrivateByDefault: z.boolean().optional(),
});

type OrganizationFormData = z.infer<typeof organizationSchema>;

const timezoneOptions = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: 'London (GMT)' },
  { value: 'Europe/Paris', label: 'Paris (CET)' },
];

const currencyOptions = [
  { value: 'USD', label: 'US Dollar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
  { value: 'GBP', label: 'British Pound (GBP)' },
  { value: 'CAD', label: 'Canadian Dollar (CAD)' },
  { value: 'AUD', label: 'Australian Dollar (AUD)' },
];

const dateFormatOptions = [
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
];

export default function OrganizationSettingsPage() {
  const navigate = useNavigate();
  const { data: organization, isLoading } = useOrganization();
  const updateMutation = useUpdateOrganization();
  const deleteMutation = useDeleteOrganization();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<OrganizationFormData>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      displayName: '',
      timezone: 'America/New_York',
      currency: 'USD',
      dateFormat: 'MM/DD/YYYY',
      meetingsPrivateByDefault: false,
      tasksPrivateByDefault: false,
    },
  });

  // Update form when organization data loads
  useEffect(() => {
    if (organization) {
      reset({
        displayName: organization.displayName || '',
        timezone: organization.settings?.timezone || 'America/New_York',
        currency: organization.settings?.currency || 'USD',
        dateFormat: organization.settings?.dateFormat || 'MM/DD/YYYY',
        meetingsPrivateByDefault: organization.settings?.privacy?.meetingsPrivateByDefault || false,
        tasksPrivateByDefault: organization.settings?.privacy?.tasksPrivateByDefault || false,
      });
    }
  }, [organization, reset]);

  const onSubmit = async (data: OrganizationFormData) => {
    try {
      await updateMutation.mutateAsync({
        displayName: data.displayName,
        settings: {
          timezone: data.timezone,
          currency: data.currency,
          dateFormat: data.dateFormat,
          privacy: {
            meetingsPrivateByDefault: data.meetingsPrivateByDefault,
            tasksPrivateByDefault: data.tasksPrivateByDefault,
          },
        },
      });
      toast.success('Organization settings saved');
    } catch (error) {
      toast.error('Failed to save settings');
    }
  };

  const handleDeleteOrganization = async () => {
    if (deleteConfirmText !== organization?.displayName) {
      toast.error('Please type the organization name to confirm');
      return;
    }

    try {
      await deleteMutation.mutateAsync();
      toast.success('Organization deleted successfully');
      navigate('/login');
    } catch (error) {
      toast.error('Failed to delete organization');
    }
  };

  if (isLoading) {
    return <PageLoader />;
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Organization Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your organization profile and preferences</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Buildings className="h-5 w-5" />
              Organization Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Organization Name"
              error={errors.displayName?.message}
              required
              {...register('displayName')}
            />

            <Select
              label="Timezone"
              options={timezoneOptions}
              {...register('timezone')}
            />

            <Select
              label="Currency"
              options={currencyOptions}
              {...register('currency')}
            />

            <Select
              label="Date Format"
              options={dateFormatOptions}
              {...register('dateFormat')}
            />
          </CardContent>
        </Card>

        {/* Privacy Settings */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Privacy Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground mb-4">
              Control default visibility settings for meetings and tasks across your organization.
            </p>

            <div className="space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('meetingsPrivateByDefault')}
                  className="mt-1 h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                />
                <div>
                  <span className="text-sm font-medium text-foreground">Private meetings by default</span>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    When enabled, new meetings are only visible to the host and attendees. Other team members won't see these meetings.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('tasksPrivateByDefault')}
                  className="mt-1 h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                />
                <div>
                  <span className="text-sm font-medium text-foreground">Private tasks by default</span>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    When enabled, tasks are only visible to the creator and assignee. Other team members won't see these tasks.
                  </p>
                </div>
              </label>
            </div>

            <div className="flex justify-end pt-4 border-t border-border">
              <Button
                type="submit"
                isLoading={isSubmitting || updateMutation.isPending}
                disabled={!isDirty}
                leftIcon={<FloppyDisk className="h-4 w-4" />}
              >
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Danger Zone */}
      <div className="mt-8">
        <Card className="border-red-500/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-500">
              <Warning className="h-5 w-5" />
              Danger Zone
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-medium text-foreground">Delete Organization</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Permanently delete this organization and all of its data. This action cannot be undone.
                </p>
              </div>
              <Button
                variant="danger"
                onClick={() => setShowDeleteConfirm(true)}
                leftIcon={<Trash className="h-4 w-4" />}
              >
                Delete Organization
              </Button>
            </div>

            {showDeleteConfirm && (
              <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                <p className="text-sm text-red-400 mb-4">
                  This will permanently delete <strong>{organization?.displayName}</strong> and all associated data including:
                </p>
                <ul className="text-sm text-red-400/80 list-disc list-inside mb-4 space-y-1">
                  <li>All contacts and their data</li>
                  <li>All files and documents</li>
                  <li>All invoices and payments</li>
                  <li>All tasks and events</li>
                  <li>All users and their accounts</li>
                  <li>All settings and configurations</li>
                </ul>
                <p className="text-sm text-foreground mb-3">
                  Type <strong className="text-red-400">{organization?.displayName}</strong> to confirm:
                </p>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Type organization name..."
                  className="w-full h-10 px-3 rounded-lg border border-red-500/30 bg-transparent text-foreground placeholder:text-zinc-600 focus:outline-none focus:border-red-500/50 mb-4"
                />
                <div className="flex items-center gap-3">
                  <Button
                    variant="danger"
                    onClick={handleDeleteOrganization}
                    isLoading={deleteMutation.isPending}
                    disabled={deleteConfirmText !== organization?.displayName}
                    leftIcon={<Trash className="h-4 w-4" />}
                  >
                    Delete Forever
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeleteConfirmText('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
