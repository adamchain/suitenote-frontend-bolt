import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/notificationStore';
import { useDeleteAccount, useUpdateMyProfile, useChangePassword, useRequestDeleteOtp } from '../../services/settings.api';
import { PageSectionPage, PageHeader } from '../../components/page-sections';
import { Bell, FloppyDisk, Lock, Trash, User, Warning } from '@phosphor-icons/react';

const profileSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: z.string().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const deleteAccountSchema = z.object({
  otp: z.string().length(6, 'Verification code must be 6 digits'),
  confirmation: z.string().min(1, 'Confirmation is required'),
});

type ProfileFormData = z.infer<typeof profileSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;
type DeleteAccountFormData = z.infer<typeof deleteAccountSchema>;

export default function ProfilePage() {
  const { user, logout } = useAuthStore();
  const updateProfileMutation = useUpdateMyProfile();
  const changePasswordMutation = useChangePassword();
  const requestDeleteOtpMutation = useRequestDeleteOtp();
  const deleteAccountMutation = useDeleteAccount();
  const [otpSent, setOtpSent] = useState(false);

  const profileForm = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      phone: user?.phone || '',
    },
  });

  // Reset form when user data changes
  useEffect(() => {
    if (user) {
      profileForm.reset({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
      });
    }
  }, [user, profileForm]);

  const passwordForm = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const deleteAccountForm = useForm<DeleteAccountFormData>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: {
      otp: '',
      confirmation: '',
    },
  });

  const onProfileSubmit = async (data: ProfileFormData) => {
    try {
      await updateProfileMutation.mutateAsync({
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone || undefined,
      });
      toast.success('Profile updated successfully');
      profileForm.reset(data); // Reset form state to mark as not dirty
    } catch {
      toast.error('Failed to update profile');
    }
  };

  const onPasswordSubmit = async (data: PasswordFormData) => {
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toast.success('Password changed successfully');
      passwordForm.reset();
    } catch {
      toast.error('Failed to change password');
    }
  };

  const handleRequestOtp = async () => {
    try {
      await requestDeleteOtpMutation.mutateAsync();
      setOtpSent(true);
      toast.success('Verification code sent to your phone');
    } catch {
      toast.error('Failed to send verification code');
    }
  };

  const onDeleteAccountSubmit = async (data: DeleteAccountFormData) => {
    if (data.confirmation !== 'DELETE') {
      toast.error('Please type DELETE to confirm');
      return;
    }
    try {
      await deleteAccountMutation.mutateAsync(data.otp);
      toast.success('Account deleted successfully');
      logout();
    } catch {
      toast.error('Failed to delete account. Please check your verification code.');
    }
  };

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <PageHeader title="Your Profile" />
      <div className="flex-1 min-h-0 overflow-y-auto bg-background p-8">
        <p className="text-muted-foreground text-sm mb-6">Manage your account settings and preferences.</p>

        <Tabs defaultValue="profile" className="max-w-2xl">
        <TabsList>
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="password">
            <Lock className="h-4 w-4 mr-2" />
            Password
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-4 w-4 mr-2" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="danger">
            <Trash className="h-4 w-4 mr-2" />
            Delete Account
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    error={profileForm.formState.errors.firstName?.message}
                    required
                    {...profileForm.register('firstName')}
                  />
                  <Input
                    label="Last Name"
                    error={profileForm.formState.errors.lastName?.message}
                    required
                    {...profileForm.register('lastName')}
                  />
                </div>

                <Input
                  label="Email Address"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  helperText="Email cannot be changed. Contact support if you need to update your email."
                />

                <Input
                  label="Phone Number"
                  type="tel"
                  error={profileForm.formState.errors.phone?.message}
                  {...profileForm.register('phone')}
                />

                <div className="flex justify-end pt-4 border-t border-border">
                  <Button
                    type="submit"
                    isLoading={updateProfileMutation.isPending}
                    disabled={!profileForm.formState.isDirty}
                    leftIcon={<FloppyDisk className="h-4 w-4" />}
                  >
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="password" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
                <Input
                  label="Current Password"
                  type="password"
                  error={passwordForm.formState.errors.currentPassword?.message}
                  required
                  {...passwordForm.register('currentPassword')}
                />

                <Input
                  label="New Password"
                  type="password"
                  error={passwordForm.formState.errors.newPassword?.message}
                  required
                  {...passwordForm.register('newPassword')}
                />

                <Input
                  label="Confirm New Password"
                  type="password"
                  error={passwordForm.formState.errors.confirmPassword?.message}
                  required
                  {...passwordForm.register('confirmPassword')}
                />

                <div className="flex justify-end pt-4 border-t border-border">
                  <Button
                    type="submit"
                    isLoading={changePasswordMutation.isPending}
                    leftIcon={<Lock className="h-4 w-4" />}
                  >
                    Change Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <NotificationToggle
                  title="Task Assignments"
                  description="Get notified when a task is assigned to you"
                  defaultChecked={true}
                />
                <NotificationToggle
                  title="Task Reminders"
                  description="Get reminded about upcoming task deadlines"
                  defaultChecked={true}
                />
                <NotificationToggle
                  title="Calendar Events"
                  description="Get reminders for upcoming calendar events"
                  defaultChecked={true}
                />
                <NotificationToggle
                  title="Invoice Updates"
                  description="Get notified when invoices are paid or overdue"
                  defaultChecked={true}
                />
                <NotificationToggle
                  title="New Contacts"
                  description="Get notified when new contacts are added"
                  defaultChecked={false}
                />
                <NotificationToggle
                  title="Workflow Updates"
                  description="Get notified about workflow progress"
                  defaultChecked={true}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="danger" className="mt-6">
          <Card className="border-red-200">
            <CardHeader>
              <CardTitle className="text-red-600 flex items-center gap-2">
                <Warning className="h-5 w-5" />
                Delete Account
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-sm text-red-800">
                  <strong>Warning:</strong> This action cannot be undone. Deleting your account will:
                </p>
                <ul className="list-disc list-inside text-sm text-red-700 mt-2 space-y-1">
                  <li>Deactivate your account immediately</li>
                  <li>Remove your access to the platform</li>
                  <li>Keep your data for audit purposes</li>
                </ul>
              </div>

              <div className="space-y-4">
                {!otpSent ? (
                  <div>
                    <p className="text-sm text-muted-foreground mb-4">
                      To delete your account, we'll send a verification code to your phone number ending in {user?.phone ? `***${user.phone.slice(-4)}` : '****'}.
                    </p>
                    <Button
                      variant="danger"
                      onClick={handleRequestOtp}
                      isLoading={requestDeleteOtpMutation.isPending}
                    >
                      Send Verification Code
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={deleteAccountForm.handleSubmit(onDeleteAccountSubmit)} className="space-y-4">
                    <Input
                      label="Enter verification code"
                      placeholder="123456"
                      maxLength={6}
                      error={deleteAccountForm.formState.errors.otp?.message}
                      required
                      {...deleteAccountForm.register('otp')}
                    />

                    <Input
                      label="Type DELETE to confirm"
                      placeholder="DELETE"
                      error={deleteAccountForm.formState.errors.confirmation?.message}
                      required
                      {...deleteAccountForm.register('confirmation')}
                    />

                    <div className="flex items-center gap-3 pt-4 border-t border-border">
                      <Button
                        type="submit"
                        variant="danger"
                        isLoading={deleteAccountMutation.isPending}
                        leftIcon={<Trash className="h-4 w-4" />}
                      >
                        Delete My Account
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setOtpSent(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </PageSectionPage>
  );
}

interface NotificationToggleProps {
  title: string;
  description: string;
  defaultChecked?: boolean;
}

function NotificationToggle({ title, description, defaultChecked = false }: NotificationToggleProps) {
  const [enabled, setEnabled] = useState(defaultChecked);

  return (
    <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        onClick={() => setEnabled(!enabled)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-black ${
          enabled ? 'bg-primary' : 'bg-muted'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-primary-foreground shadow ring-0 transition duration-200 ease-in-out ${
            enabled ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
