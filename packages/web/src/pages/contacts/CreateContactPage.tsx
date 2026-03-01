import { useNavigate, Link } from 'react-router-dom';
import { useCreateContact, useContactLifecycleConfigs } from '../../services/contacts.api';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { ContactForm } from '../../components/contacts/ContactForm';
import { toast } from '../../stores/notificationStore';
import { ArrowLeft } from '@phosphor-icons/react';

export default function CreateContactPage() {
  const navigate = useNavigate();
  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const createContactMutation = useCreateContact();

  const handleSubmit = async (data: {
    contactType: string;
    status?: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    street1?: string;
    street2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    customFields?: Record<string, unknown>;
  }) => {
    try {
      // Get initial status from lifecycle config if not provided
      let status = data.status;
      if (!status) {
        const config = lifecycleConfigs?.find((c) => c.contactType === data.contactType);
        const initialState = config?.states.find((s) => s.isInitial);
        status = initialState?.name;
      }

      const contact = await createContactMutation.mutateAsync({
        contactType: data.contactType,
        status,
        attributes: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email || undefined,
          phone: data.phone || undefined,
          company: data.company || undefined,
          address: data.street1
            ? {
                street1: data.street1,
                street2: data.street2,
                city: data.city || '',
                state: data.state || '',
                postalCode: data.postalCode || '',
                country: data.country || 'USA',
              }
            : undefined,
          customFields: data.customFields,
        },
      });

      toast.success('Contact created successfully');
      navigate(`/contacts/${contact._id}`);
    } catch (error) {
      toast.error('Failed to create contact');
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Link
        to="/contacts"
        className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-4"
      >
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back to Contacts
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Create New Contact</CardTitle>
        </CardHeader>
        <CardContent>
          <ContactForm
            onSubmit={handleSubmit}
            onCancel={() => navigate('/contacts')}
            isLoading={createContactMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  );
}
