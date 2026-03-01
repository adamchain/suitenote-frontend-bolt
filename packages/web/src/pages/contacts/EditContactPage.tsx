import { useParams, useNavigate, Link } from 'react-router-dom';
import { useContact, useUpdateContact } from '../../services/contacts.api';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Button } from '../../components/ui/Button';
import { ContactForm } from '../../components/contacts/ContactForm';
import { toast } from '../../stores/notificationStore';
import { ArrowLeft } from '@phosphor-icons/react';

export default function EditContactPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: contact, isLoading: isLoadingContact } = useContact(id!);
  const updateContactMutation = useUpdateContact();

  if (isLoadingContact) {
    return <PageLoader />;
  }

  if (!contact) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-semibold text-gray-900">Contact not found</h2>
        <p className="mt-2 text-sm text-gray-500">The contact you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/contacts')} className="mt-4">
          Back to Contacts
        </Button>
      </div>
    );
  }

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
      await updateContactMutation.mutateAsync({
        _id: contact._id,
        contactType: data.contactType,
        status: data.status,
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

      toast.success('Contact updated successfully');
      navigate(`/contacts/${contact._id}`);
    } catch (error) {
      toast.error('Failed to update contact');
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Link
        to={`/contacts/${contact._id}`}
        className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-4"
      >
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back to Contact
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Edit Contact</CardTitle>
        </CardHeader>
        <CardContent>
          <ContactForm
            contact={contact}
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/contacts/${contact._id}`)}
            isLoading={updateContactMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  );
}
