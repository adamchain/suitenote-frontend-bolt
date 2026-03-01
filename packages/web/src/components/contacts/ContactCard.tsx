import { ContactStatusBadge } from './ContactStatusBadge';
import type { Contact } from '@standard/shared';
import { Buildings, Envelope, MapPin, Phone } from '@phosphor-icons/react';

interface ContactCardProps {
  contact: Contact;
  onClick?: () => void;
}

export function ContactCard({ contact, onClick }: ContactCardProps) {
  const { attributes } = contact;

  return (
    <div
      onClick={onClick}
      className={`bg-card rounded-lg border border-border p-3 ${
        onClick ? 'cursor-pointer hover:border-primary hover:shadow-md transition-all' : ''
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            {attributes.firstName} {attributes.lastName}
          </h3>
          <p className="text-xs text-muted-foreground">
            {contact.contactType.charAt(0).toUpperCase() + contact.contactType.slice(1)}
          </p>
        </div>
        <ContactStatusBadge status={contact.status} />
      </div>

      <div className="space-y-1">
        {attributes.email && (
          <div className="flex items-center text-xs text-foreground/70">
            <Envelope className="h-3 w-3 mr-1.5 text-muted-foreground flex-shrink-0" />
            <span className="truncate">{attributes.email}</span>
          </div>
        )}

        {attributes.phone && (
          <div className="flex items-center text-xs text-foreground/70">
            <Phone className="h-3 w-3 mr-1.5 text-muted-foreground flex-shrink-0" />
            <span>{attributes.phone}</span>
          </div>
        )}

        {attributes.company && (
          <div className="flex items-center text-xs text-foreground/70">
            <Buildings className="h-3 w-3 mr-1.5 text-muted-foreground flex-shrink-0" />
            <span className="truncate">{attributes.company}</span>
          </div>
        )}

        {attributes.address?.city && (
          <div className="flex items-center text-xs text-foreground/70">
            <MapPin className="h-3 w-3 mr-1.5 text-muted-foreground flex-shrink-0" />
            <span>
              {attributes.address.city}
              {attributes.address.state && `, ${attributes.address.state}`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Compact version for lists
export function ContactCardCompact({ contact, onClick }: ContactCardProps) {
  const { attributes } = contact;

  return (
    <div
      onClick={onClick}
      className={`flex items-center justify-between px-3 py-2 rounded-lg border border-border bg-card ${
        onClick ? 'cursor-pointer hover:bg-accent hover:border-primary' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground truncate">
          {attributes.firstName} {attributes.lastName}
        </p>
        <p className="text-xs text-muted-foreground truncate">
          {attributes.email || attributes.phone || attributes.company}
        </p>
      </div>
      <ContactStatusBadge status={contact.status} />
    </div>
  );
}
