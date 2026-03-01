import { useState, useEffect } from 'react';
import { format, startOfDay } from 'date-fns';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { toast } from '../../stores/notificationStore';
import {
  useServices,
  useServiceProviders,
  useCreateAppointment,
} from '../../services/appointments.api';
import { useContacts } from '../../services/contacts.api';
import {
  Clock,
  CurrencyDollar,
  MagnifyingGlass,
  User,
} from '@phosphor-icons/react';

interface CreateAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  preselectedContactId?: string;
  preselectedDate?: Date;
}

type Step = 'contact' | 'services' | 'provider' | 'datetime' | 'review';

interface GuestInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

export function CreateAppointmentModal({
  isOpen,
  onClose,
  onSuccess,
  preselectedContactId,
  preselectedDate,
}: CreateAppointmentModalProps) {
  const [step, setStep] = useState<Step>('contact');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(preselectedContactId || null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(preselectedDate || startOfDay(new Date()));
  const [selectedTime, setSelectedTime] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [source, setSource] = useState<'phone' | 'walk_in' | 'internal'>('internal');
  const [useGuestMode, setUseGuestMode] = useState(false);
  const [guestInfo, setGuestInfo] = useState<GuestInfo>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });

  const { data: services = [], isLoading: loadingServices } = useServices();
  const { data: providers = [], isLoading: loadingProviders } = useServiceProviders();
  const { data: contactsData, isLoading: loadingContacts } = useContacts({ search: contactSearch, limit: 10 });
  const contacts = contactsData?.contacts || [];

  const createMutation = useCreateAppointment();

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(preselectedContactId ? 'services' : 'contact');
      setSelectedContactId(preselectedContactId || null);
      setSelectedServiceIds([]);
      setSelectedProviderId(null);
      setSelectedDate(preselectedDate || startOfDay(new Date()));
      setSelectedTime('09:00');
      setNotes('');
      setContactSearch('');
      setSource('internal');
      setUseGuestMode(false);
      setGuestInfo({ firstName: '', lastName: '', email: '', phone: '' });
    }
  }, [isOpen, preselectedContactId, preselectedDate]);

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s._id));
  const selectedProvider = providers.find((p) => p._id === selectedProviderId);
  const selectedContact = contacts.find((c) => c._id === selectedContactId);

  const totalDuration = selectedServices.reduce((sum, s) => sum + s.duration, 0);
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);

  const handleToggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleSubmit = async () => {
    if (!useGuestMode && !selectedContactId) {
      toast.error('Please select a contact');
      return;
    }
    if (useGuestMode && (!guestInfo.firstName || !guestInfo.email)) {
      toast.error('Please provide guest name and email');
      return;
    }
    if (selectedServiceIds.length === 0) {
      toast.error('Please select at least one service');
      return;
    }

    try {
      const scheduledStart = new Date(selectedDate);
      const [hours, minutes] = selectedTime.split(':').map(Number);
      scheduledStart.setHours(hours, minutes, 0, 0);

      const scheduledEnd = new Date(scheduledStart.getTime() + totalDuration * 60 * 1000);

      const appointmentData: any = {
        primaryProviderId: selectedProviderId || undefined,
        services: selectedServices.map((s) => ({
          serviceId: s._id,
          serviceName: s.name,
          price: s.price,
          duration: s.duration,
        })),
        scheduledStart: scheduledStart.toISOString(),
        scheduledEnd: scheduledEnd.toISOString(),
        status: 'confirmed',
        bookingSource: source,
        customerNotes: notes || undefined,
        totalPrice,
        depositPaid: 0,
      };

      if (useGuestMode) {
        appointmentData.guest = {
          firstName: guestInfo.firstName.trim(),
          lastName: guestInfo.lastName?.trim() || undefined,
          email: guestInfo.email.trim(),
          phone: guestInfo.phone?.trim() || undefined,
        };
      } else {
        appointmentData.contactId = selectedContactId;
      }

      await createMutation.mutateAsync(appointmentData);

      toast.success('Appointment created');
      onSuccess?.();
      onClose();
    } catch {
      toast.error('Failed to create appointment');
    }
  };

  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const canProceed = () => {
    switch (step) {
      case 'contact':
        if (useGuestMode) {
          return guestInfo.firstName.trim() && guestInfo.email.trim() && isValidEmail(guestInfo.email);
        }
        return !!selectedContactId;
      case 'services':
        return selectedServiceIds.length > 0;
      case 'provider':
        return true;
      case 'datetime':
        return !!selectedDate && !!selectedTime;
      case 'review':
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    const steps: Step[] = ['contact', 'services', 'provider', 'datetime', 'review'];
    const currentIndex = steps.indexOf(step);
    if (currentIndex < steps.length - 1) {
      setStep(steps[currentIndex + 1]);
    }
  };

  const handleBack = () => {
    const steps: Step[] = ['contact', 'services', 'provider', 'datetime', 'review'];
    const currentIndex = steps.indexOf(step);
    if (currentIndex > 0) {
      setStep(steps[currentIndex - 1]);
    }
  };

  const renderStepIndicator = () => {
    const steps: { key: Step; label: string }[] = [
      { key: 'contact', label: 'Contact' },
      { key: 'services', label: 'Services' },
      { key: 'provider', label: 'Provider' },
      { key: 'datetime', label: 'Date & Time' },
      { key: 'review', label: 'Review' },
    ];

    return (
      <div className="flex items-center justify-center gap-2 mb-6 px-4">
        {steps.map((s, index) => {
          const isActive = steps.findIndex((st) => st.key === step) >= index;
          const isCurrent = step === s.key;

          return (
            <div key={s.key} className="flex items-center">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                  isActive ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                } ${isCurrent ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
              >
                {index + 1}
              </div>
              {index < steps.length - 1 && (
                <div className={`w-8 h-px mx-1 ${isActive ? 'bg-primary' : 'bg-secondary'}`} />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderContactStep = () => (
    <div className="space-y-4">
      {/* Toggle between existing contact and guest */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => {
            setUseGuestMode(false);
            setSelectedContactId(null);
          }}
          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
            !useGuestMode
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary text-muted-foreground hover:text-foreground'
          }`}
        >
          Existing Contact
        </button>
        <button
          type="button"
          onClick={() => {
            setUseGuestMode(true);
            setSelectedContactId(null);
          }}
          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
            useGuestMode
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary text-muted-foreground hover:text-foreground'
          }`}
        >
          New Guest
        </button>
      </div>

      {useGuestMode ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Book for someone who isn&apos;t in your contacts. They&apos;ll receive appointment notifications at the email provided.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">First Name *</label>
              <input
                type="text"
                value={guestInfo.firstName}
                onChange={(e) => setGuestInfo({ ...guestInfo, firstName: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                placeholder="John"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Last Name</label>
              <input
                type="text"
                value={guestInfo.lastName}
                onChange={(e) => setGuestInfo({ ...guestInfo, lastName: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                placeholder="Doe"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Email *</label>
            <input
              type="email"
              value={guestInfo.email}
              onChange={(e) => setGuestInfo({ ...guestInfo, email: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              placeholder="john@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Phone (optional)</label>
            <input
              type="tel"
              value={guestInfo.phone}
              onChange={(e) => setGuestInfo({ ...guestInfo, phone: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              placeholder="+1 (555) 123-4567"
            />
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search contacts by name or email..."
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          {loadingContacts ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-foreground" />
            </div>
          ) : contacts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {contactSearch ? 'No contacts found' : 'Search for a contact'}
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {contacts.map((contact) => {
                const isSelected = selectedContactId === contact._id;
                const name = `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() || 'Unknown';

                return (
                  <div
                    key={contact._id}
                    onClick={() => setSelectedContactId(contact._id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-primary/10 border-primary'
                        : 'bg-card border-border hover:border-primary/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-foreground truncate">{name}</div>
                        <div className="text-sm text-muted-foreground truncate">{contact.attributes.email}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );

  const renderServicesStep = () => (
    <div className="space-y-4">
      {loadingServices ? (
        <div className="flex items-center justify-center py-8">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-foreground" />
        </div>
      ) : services.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No services available. Create services in Settings first.
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {services.filter((s) => s.status === 'active').map((service) => {
            const isSelected = selectedServiceIds.includes(service._id);

            return (
              <div
                key={service._id}
                onClick={() => handleToggleService(service._id)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-card border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-foreground">{service.name}</div>
                    {service.description && (
                      <div className="text-sm text-muted-foreground mt-0.5">{service.description}</div>
                    )}
                    <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {service.duration} min
                      </span>
                      <span className="flex items-center gap-1">
                        <CurrencyDollar className="h-3.5 w-3.5" />
                        {service.priceType === 'free' ? 'Free' : `$${service.price}`}
                      </span>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                      isSelected ? 'bg-primary border-primary' : 'border-border'
                    }`}
                  >
                    {isSelected && <span className="text-primary-foreground text-xs">✓</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedServiceIds.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-3 mt-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {selectedServiceIds.length} service{selectedServiceIds.length > 1 ? 's' : ''} selected
            </span>
            <span className="text-foreground font-medium">
              {totalDuration} min &middot; ${totalPrice}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  const renderProviderStep = () => (
    <div className="space-y-4">
      {loadingProviders ? (
        <div className="flex items-center justify-center py-8">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-foreground" />
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {/* No preference option */}
          <div
            onClick={() => setSelectedProviderId(null)}
            className={`p-3 rounded-lg border cursor-pointer transition-all ${
              selectedProviderId === null
                ? 'bg-primary/10 border-primary'
                : 'bg-card border-border hover:border-primary/50'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                <User className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <div className="font-medium text-foreground">No Preference</div>
                <div className="text-sm text-muted-foreground">Any available provider</div>
              </div>
            </div>
          </div>

          {providers.filter((p) => p.status === 'active').map((provider) => {
            const isSelected = selectedProviderId === provider._id;

            return (
              <div
                key={provider._id}
                onClick={() => setSelectedProviderId(provider._id)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-card border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                    {provider.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium text-foreground">{provider.displayName}</div>
                    {provider.title && (
                      <div className="text-sm text-muted-foreground">{provider.title}</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderDateTimeStep = () => {
    const timeSlots = [];
    for (let h = 8; h < 20; h++) {
      for (let m = 0; m < 60; m += 30) {
        const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        timeSlots.push(time);
      }
    }

    return (
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Date</label>
          <input
            type="date"
            value={format(selectedDate, 'yyyy-MM-dd')}
            onChange={(e) => setSelectedDate(new Date(e.target.value))}
            min={format(new Date(), 'yyyy-MM-dd')}
            className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Time</label>
          <select
            value={selectedTime}
            onChange={(e) => setSelectedTime(e.target.value)}
            className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
          >
            {timeSlots.map((time) => (
              <option key={time} value={time}>
                {format(new Date(`2000-01-01T${time}`), 'h:mm a')}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Source</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as typeof source)}
            className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
          >
            <option value="internal">Internal</option>
            <option value="phone">Phone</option>
            <option value="walk_in">Walk-in</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Notes (optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary resize-none"
            rows={3}
            placeholder="Any special instructions or notes..."
          />
        </div>
      </div>
    );
  };

  const renderReviewStep = () => (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div>
          <div className="text-xs text-muted-foreground uppercase mb-1">
            {useGuestMode ? 'Guest' : 'Contact'}
          </div>
          <div className="text-foreground font-medium">
            {useGuestMode
              ? `${guestInfo.firstName} ${guestInfo.lastName}`.trim()
              : selectedContact
              ? `${selectedContact.attributes.firstName || ''} ${selectedContact.attributes.lastName || ''}`.trim()
              : 'Unknown'}
          </div>
          <div className="text-sm text-muted-foreground">
            {useGuestMode ? guestInfo.email : selectedContact?.attributes.email}
          </div>
          {useGuestMode && guestInfo.phone && (
            <div className="text-sm text-muted-foreground">{guestInfo.phone}</div>
          )}
        </div>

        <div className="border-t border-border pt-3">
          <div className="text-xs text-muted-foreground uppercase mb-1">Services</div>
          <div className="space-y-1">
            {selectedServices.map((s) => (
              <div key={s._id} className="flex items-center justify-between text-sm">
                <span className="text-foreground">{s.name}</span>
                <span className="text-muted-foreground">{s.duration} min &middot; ${s.price}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-border pt-3">
          <div className="text-xs text-muted-foreground uppercase mb-1">Provider</div>
          <div className="text-foreground">
            {selectedProvider ? selectedProvider.displayName : 'No preference'}
          </div>
        </div>

        <div className="border-t border-border pt-3">
          <div className="text-xs text-muted-foreground uppercase mb-1">Date & Time</div>
          <div className="text-foreground">
            {format(selectedDate, 'EEEE, MMMM d, yyyy')} at{' '}
            {format(new Date(`2000-01-01T${selectedTime}`), 'h:mm a')}
          </div>
        </div>

        {notes && (
          <div className="border-t border-border pt-3">
            <div className="text-xs text-muted-foreground uppercase mb-1">Notes</div>
            <div className="text-sm text-muted-foreground">{notes}</div>
          </div>
        )}

        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-foreground font-medium">Total</div>
              <div className="text-sm text-muted-foreground">{totalDuration} minutes</div>
            </div>
            <div className="text-xl font-bold text-foreground">${totalPrice}</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New Appointment" size="lg">
      {renderStepIndicator()}

      <div className="min-h-[300px]">
        {step === 'contact' && renderContactStep()}
        {step === 'services' && renderServicesStep()}
        {step === 'provider' && renderProviderStep()}
        {step === 'datetime' && renderDateTimeStep()}
        {step === 'review' && renderReviewStep()}
      </div>

      <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
        {step !== 'contact' ? (
          <Button variant="outline" onClick={handleBack}>
            Back
          </Button>
        ) : (
          <div />
        )}

        {step === 'review' ? (
          <Button onClick={handleSubmit} disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Create Appointment'}
          </Button>
        ) : (
          <Button onClick={handleNext} disabled={!canProceed()}>
            Continue
          </Button>
        )}
      </div>
    </Modal>
  );
}
