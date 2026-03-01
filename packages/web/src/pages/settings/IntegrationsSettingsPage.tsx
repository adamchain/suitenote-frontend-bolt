import { useState } from 'react';
import {
  useIntegrations,
  useDisableIntegration,
  useTestIntegration,
} from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { toast } from '../../stores/notificationStore';
import { ChatCircle, CreditCard, Envelope, Gear, Lightning } from '@phosphor-icons/react';

const integrationInfo: Record<string, { name: string; description: string; icon: typeof Lightning }> = {
  stripe: {
    name: 'Stripe',
    description: 'Process payments and manage subscriptions',
    icon: CreditCard,
  },
  sendgrid: {
    name: 'SendGrid',
    description: 'Send transactional emails',
    icon: Envelope,
  },
  twilio: {
    name: 'Twilio',
    description: 'Send SMS messages',
    icon: ChatCircle,
  },
  google_calendar: {
    name: 'Google Calendar',
    description: 'Sync events with Google Calendar',
    icon: Lightning,
  },
};

export default function IntegrationsSettingsPage() {
  const [testingProvider, setTestingProvider] = useState<string | null>(null);

  const { data: integrations = [], isLoading } = useIntegrations();
  const disableMutation = useDisableIntegration();
  const testMutation = useTestIntegration();

  const handleTest = async (provider: string) => {
    setTestingProvider(provider);
    try {
      const result = await testMutation.mutateAsync(provider);
      if (result.success) {
        toast.success('Connection test successful');
      } else {
        toast.error(result.message || 'Connection test failed');
      }
    } catch (error) {
      toast.error('Failed to test connection');
    } finally {
      setTestingProvider(null);
    }
  };

  const handleDisable = async (provider: string) => {
    try {
      await disableMutation.mutateAsync(provider);
      toast.success('Integration disabled');
    } catch (error) {
      toast.error('Failed to disable integration');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Integrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">Connect your favorite tools and services</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.entries(integrationInfo).map(([provider, info]) => {
          const integration = integrations.find((i) => i.provider === provider);
          const isEnabled = integration?.status === 'active';
          const Icon = info.icon;

          return (
            <Card key={provider}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-muted rounded-lg">
                      <Icon className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground">{info.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{info.description}</p>
                    </div>
                  </div>
                  <Badge variant={isEnabled ? 'success' : 'secondary'}>
                    {isEnabled ? 'Connected' : 'Not Connected'}
                  </Badge>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  {isEnabled ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleTest(provider)}
                        isLoading={testingProvider === provider}
                      >
                        Test Connection
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDisable(provider)}
                        isLoading={disableMutation.isPending}
                      >
                        Disable
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" size="sm">
                      <Gear className="h-4 w-4 mr-1" />
                      Configure
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
