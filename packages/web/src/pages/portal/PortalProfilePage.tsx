import { useState } from 'react';
import { usePortalAuthStore } from '../../stores/portalAuthStore';
import { useUpdatePortalProfile } from '../../services/portal.api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { toast } from '../../stores/notificationStore';
import { Envelope, FloppyDisk, MapPin, Phone, Shield, User } from '@phosphor-icons/react';

export default function PortalProfilePage() {
  const { profile } = usePortalAuthStore();
  const updateProfileMutation = useUpdatePortalProfile();

  const contact = profile?.contact;

  // Profile form state
  const [firstName, setFirstName] = useState(contact?.attributes?.firstName || '');
  const [lastName, setLastName] = useState(contact?.attributes?.lastName || '');
  const [phone, setPhone] = useState(contact?.attributes?.phone || '');

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfileMutation.mutateAsync({ firstName, lastName, phone });
      toast.success('Profile updated successfully');
    } catch {
      toast.error('Failed to update profile');
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">My Profile</h1>
        <p className="mt-1 text-muted-foreground">Manage your account information</p>
      </div>

      {/* Profile Information */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-muted-foreground" />
            Personal Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-foreground mb-1">
                  First Name
                </label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Enter your first name"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-foreground mb-1">
                  Last Name
                </label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Enter your last name"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Envelope className="h-5 w-5 text-muted-foreground" />
                </div>
                <input
                  type="email"
                  value={contact?.attributes?.email || profile?.user?.email || ''}
                  disabled
                  className="block w-full pl-10 pr-3 py-2 text-sm bg-muted border border-border rounded-md text-muted-foreground cursor-not-allowed"
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Contact support to change your email address
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">
                Phone Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone className="h-5 w-5 text-muted-foreground" />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter your phone number"
                  className="block w-full pl-10 pr-3 py-2 text-sm border border-border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring bg-background"
                />
              </div>
            </div>

            {contact?.attributes?.address && (
              <div>
                <label className="block text-sm font-semibold text-foreground mb-1">
                  Address
                </label>
                <div className="relative">
                  <div className="absolute top-3 left-3 pointer-events-none">
                    <MapPin className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="pl-10 py-2 text-sm text-muted-foreground">
                    {contact.attributes.address.street && (
                      <p>{contact.attributes.address.street}</p>
                    )}
                    <p>
                      {[
                        contact.attributes.address.city,
                        contact.attributes.address.state,
                        contact.attributes.address.postalCode,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    {contact.attributes.address.country && (
                      <p>{contact.attributes.address.country}</p>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Contact support to update your address
                </p>
              </div>
            )}

            <div className="pt-4">
              <Button
                type="submit"
                isLoading={updateProfileMutation.isPending}
                leftIcon={<FloppyDisk className="h-4 w-4" />}
              >
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Security Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg">
            <h4 className="font-medium text-foreground mb-1">Access Code Authentication</h4>
            <p className="text-sm text-muted-foreground">
              Your account uses secure 4-digit access codes sent to your email for login.
              Access codes expire after 24 hours for your security.
            </p>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            If you need to access your account, simply enter your email on the login page
            and we'll send you a new access code.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
