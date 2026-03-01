import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { format, parseISO, addDays, startOfDay } from 'date-fns';
import api from '../../services/api';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { toast } from '../../stores/notificationStore';
import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  Check,
  Clock,
  CurrencyDollar,
  User,
} from '@phosphor-icons/react';

// Types
interface PublicService {
  _id: string;
  name: string;
  description?: string;
  priceType: string;
  price: number;
  duration: number;
}

interface PublicProvider {
  _id: string;
  displayName: string;
  title?: string;
  profileImageUrl?: string;
}

interface AvailableSlot {
  date: string;
  time: string;
  endTime: string;
  providerId: string;
  providerName: string;
  available: boolean;
}

interface DayAvailability {
  date: string;
  slots: AvailableSlot[];
}

interface BookingSettings {
  allowOnlineBooking: boolean;
  requireApproval: boolean;
  cancellationPolicyHours: number;
}

interface OrganizationInfo {
  name: string;
  displayName: string;
  logoUrl?: string;
}

type BookingStep = 'services' | 'provider' | 'datetime' | 'details' | 'confirmation';

export default function PublicBookingPage() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const [currentStep, setCurrentStep] = useState<BookingStep>('services');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfDay(new Date()));
  const [bookingComplete, setBookingComplete] = useState(false);
  const [confirmationNumber, setConfirmationNumber] = useState('');

  // Form state for contact details
  const [contactForm, setContactForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    notes: '',
  });

  // Fetch booking settings (includes org info)
  const { data: settingsData, isLoading: loadingSettings } = useQuery({
    queryKey: ['public-booking-settings', organizationId],
    queryFn: async () => {
      const { data } = await api.get<{ organization: OrganizationInfo; settings: BookingSettings }>(
        `/public/booking/${organizationId}/settings`
      );
      return data;
    },
    enabled: !!organizationId,
  });

  const orgInfo = settingsData?.organization;
  const settings = settingsData?.settings;

  // Fetch services
  const { data: servicesResponse, isLoading: loadingServices } = useQuery({
    queryKey: ['public-booking-services', organizationId],
    queryFn: async () => {
      const { data } = await api.get<PublicService[]>(
        `/public/booking/${organizationId}/services`
      );
      return data;
    },
    enabled: !!organizationId && settings?.allowOnlineBooking,
  });

  const services = servicesResponse || [];

  // Fetch providers
  const { data: providersResponse, isLoading: loadingProviders } = useQuery({
    queryKey: ['public-booking-providers', organizationId, selectedServices],
    queryFn: async () => {
      const { data } = await api.get<PublicProvider[]>(
        `/public/booking/${organizationId}/providers`,
        { params: { serviceIds: selectedServices.join(',') } }
      );
      return data;
    },
    enabled: !!organizationId && selectedServices.length > 0,
  });

  const providers = providersResponse || [];

  // Fetch availability
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  const { data: availabilityResponse, isLoading: loadingAvailability } = useQuery({
    queryKey: ['public-booking-availability', organizationId, selectedServices, selectedProvider, currentWeekStart],
    queryFn: async () => {
      const { data } = await api.get<{ slots: DayAvailability[] }>(
        `/public/booking/${organizationId}/availability`,
        {
          params: {
            serviceIds: selectedServices.join(','),
            providerId: selectedProvider || undefined,
            startDate: format(currentWeekStart, 'yyyy-MM-dd'),
            endDate: format(addDays(currentWeekStart, 6), 'yyyy-MM-dd'),
          },
        }
      );
      return data.slots || [];
    },
    enabled: !!organizationId && selectedServices.length > 0 && currentStep === 'datetime',
  });

  const availability = availabilityResponse || [];

  // Group slots by date
  const slotsByDate = useMemo(() => {
    const map: Record<string, AvailableSlot[]> = {};
    availability.forEach((day) => {
      map[day.date] = day.slots;
    });
    return map;
  }, [availability]);

  // Book appointment mutation
  const bookMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSlot) throw new Error('No slot selected');
      const { data } = await api.post<{ appointment: { appointmentNumber: string } }>(
        `/public/booking/${organizationId}/appointments`,
        {
          services: selectedServices.map((serviceId) => ({
            serviceId,
            providerId: selectedSlot.providerId,
          })),
          scheduledStart: `${selectedSlot.date}T${selectedSlot.time}:00`,
          customer: {
            firstName: contactForm.firstName,
            lastName: contactForm.lastName,
            email: contactForm.email,
            phone: contactForm.phone,
            notes: contactForm.notes,
          },
        }
      );
      return data.appointment;
    },
    onSuccess: (appointment) => {
      setConfirmationNumber(appointment.appointmentNumber);
      setBookingComplete(true);
    },
    onError: () => {
      toast.error('Failed to book appointment. Please try again.');
    },
  });

  const toggleService = (serviceId: string) => {
    setSelectedServices((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const getTotalDuration = () => {
    return services
      .filter((s) => selectedServices.includes(s._id))
      .reduce((sum, s) => sum + s.duration, 0);
  };

  const getTotalPrice = () => {
    return services
      .filter((s) => selectedServices.includes(s._id))
      .reduce((sum, s) => sum + s.price, 0);
  };

  const canProceed = () => {
    switch (currentStep) {
      case 'services':
        return selectedServices.length > 0;
      case 'provider':
        return true; // Provider is optional
      case 'datetime':
        return selectedSlot !== null;
      case 'details':
        return contactForm.firstName && contactForm.email;
      default:
        return false;
    }
  };

  const handleNext = () => {
    const steps: BookingStep[] = ['services', 'provider', 'datetime', 'details', 'confirmation'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1]);
    }
  };

  const handleBack = () => {
    const steps: BookingStep[] = ['services', 'provider', 'datetime', 'details', 'confirmation'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(steps[currentIndex - 1]);
    }
  };

  const handleSubmit = () => {
    bookMutation.mutate();
  };

  // Show loading while fetching settings
  if (loadingSettings) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
      </div>
    );
  }

  if (!settings?.allowOnlineBooking) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="text-center">
          <CalendarCheck className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-white mb-2">Online Booking Not Available</h1>
          <p className="text-muted-foreground">Please contact us directly to schedule an appointment.</p>
        </div>
      </div>
    );
  }

  if (bookingComplete) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
            <Check className="h-8 w-8 text-green-400" />
          </div>
          <h1 className="text-2xl font-semibold text-white mb-2">Booking Confirmed!</h1>
          <p className="text-muted-foreground mb-6">
            {settings?.requireApproval
              ? 'Your appointment request has been submitted and is pending approval.'
              : 'Your appointment has been confirmed.'}
          </p>
          <div className="bg-card border border-border rounded-lg p-4 mb-6">
            <p className="text-sm text-muted-foreground mb-1">Confirmation Number</p>
            <p className="text-xl font-mono font-bold text-white">{confirmationNumber}</p>
          </div>
          <p className="text-sm text-muted-foreground">
            A confirmation email has been sent to {contactForm.email}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Header */}
      <header className="border-b border-border bg-card/50">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {orgInfo?.logoUrl ? (
              <img src={orgInfo.logoUrl} alt={orgInfo.displayName} className="h-8 w-auto" />
            ) : (
              <CalendarCheck className="h-8 w-8 text-blue-400" />
            )}
            <span className="font-semibold text-white">{orgInfo?.displayName || 'Book an Appointment'}</span>
          </div>
        </div>
      </header>

      {/* Progress Steps */}
      <div className="border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {['Services', 'Provider', 'Date & Time', 'Details'].map((step, index) => {
              const steps: BookingStep[] = ['services', 'provider', 'datetime', 'details'];
              const isActive = steps.indexOf(currentStep) >= index;
              const isCurrent = steps[index] === currentStep;

              return (
                <div key={step} className="flex items-center">
                  <div
                    className={`flex items-center gap-2 ${
                      isActive ? 'text-blue-400' : 'text-muted-foreground'
                    } ${isCurrent ? 'font-medium' : ''}`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                        isActive ? 'bg-blue-500 text-white' : 'bg-zinc-800 text-muted-foreground'
                      }`}
                    >
                      {index + 1}
                    </div>
                    <span className="hidden sm:inline text-sm">{step}</span>
                  </div>
                  {index < 3 && (
                    <div className={`w-8 sm:w-16 h-px mx-2 ${isActive ? 'bg-blue-500' : 'bg-zinc-800'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-4 py-8">
        {/* Step 1: Select Services */}
        {currentStep === 'services' && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Select Services</h2>
            <p className="text-muted-foreground mb-6">Choose one or more services for your appointment</p>

            {loadingServices ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
              </div>
            ) : (
              <div className="space-y-3">
                {services.map((service) => {
                  const isSelected = selectedServices.includes(service._id);

                  return (
                    <div
                      key={service._id}
                      onClick={() => toggleService(service._id)}
                      className={`p-4 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-500/10 border-blue-500'
                          : 'bg-card border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-medium text-white">{service.name}</h3>
                          {service.description && (
                            <p className="text-sm text-muted-foreground mt-1">{service.description}</p>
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
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                            isSelected ? 'bg-blue-500 border-blue-500' : 'border-zinc-600'
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3 text-white" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Select Provider (Optional) */}
        {currentStep === 'provider' && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Select Provider</h2>
            <p className="text-muted-foreground mb-6">Choose a specific provider or skip to see all availability</p>

            {loadingProviders ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
              </div>
            ) : (
              <div className="space-y-3">
                {/* No preference option */}
                <div
                  onClick={() => setSelectedProvider(null)}
                  className={`p-4 rounded-lg border cursor-pointer transition-all ${
                    selectedProvider === null
                      ? 'bg-blue-500/10 border-blue-500'
                      : 'bg-card border-border hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <h3 className="font-medium text-white">No Preference</h3>
                      <p className="text-sm text-muted-foreground">Show all available times</p>
                    </div>
                  </div>
                </div>

                {providers.map((provider) => {
                  const isSelected = selectedProvider === provider._id;

                  return (
                    <div
                      key={provider._id}
                      onClick={() => setSelectedProvider(provider._id)}
                      className={`p-4 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-500/10 border-blue-500'
                          : 'bg-card border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-white font-medium">
                          {provider.displayName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-medium text-white">{provider.displayName}</h3>
                          {provider.title && (
                            <p className="text-sm text-muted-foreground">{provider.title}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Select Date & Time */}
        {currentStep === 'datetime' && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Select Date & Time</h2>
            <p className="text-muted-foreground mb-6">Choose an available time slot</p>

            {/* Week navigation */}
            <div className="flex items-center justify-between mb-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentWeekStart(addDays(currentWeekStart, -7))}
                leftIcon={<CaretLeft className="h-4 w-4" />}
              >
                Previous
              </Button>
              <span className="text-sm font-medium text-foreground">
                {format(currentWeekStart, 'MMM d')} - {format(addDays(currentWeekStart, 6), 'MMM d, yyyy')}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentWeekStart(addDays(currentWeekStart, 7))}
                rightIcon={<CaretRight className="h-4 w-4" />}
              >
                Next
              </Button>
            </div>

            {loadingAvailability ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
              </div>
            ) : (
              <div className="space-y-4">
                {weekDays.map((day) => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const slots = slotsByDate[dateStr] || [];
                  const isToday = dateStr === format(new Date(), 'yyyy-MM-dd');

                  return (
                    <div key={dateStr} className="bg-card border border-border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className={`font-medium ${isToday ? 'text-blue-400' : 'text-white'}`}>
                          {format(day, 'EEEE, MMMM d')}
                          {isToday && <span className="ml-2 text-xs">(Today)</span>}
                        </h3>
                      </div>

                      {slots.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No available times</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {slots.map((slot, index) => {
                            const isSelected =
                              selectedSlot?.date === slot.date &&
                              selectedSlot?.time === slot.time &&
                              selectedSlot?.providerId === slot.providerId;

                            return (
                              <button
                                key={`${slot.date}-${slot.time}-${slot.providerId}-${index}`}
                                onClick={() => setSelectedSlot(slot)}
                                className={`px-3 py-2 rounded-lg text-sm transition-all ${
                                  isSelected
                                    ? 'bg-blue-500 text-white'
                                    : 'bg-zinc-800 text-foreground hover:bg-zinc-700'
                                }`}
                              >
                                {slot.time}
                                {!selectedProvider && (
                                  <span className="text-xs opacity-70 ml-1">({slot.providerName.split(' ')[0]})</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 4: Enter Details */}
        {currentStep === 'details' && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Your Details</h2>
            <p className="text-muted-foreground mb-6">Enter your contact information</p>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    First Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={contactForm.firstName}
                    onChange={(e) => setContactForm({ ...contactForm, firstName: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-primary/50 rounded-lg text-white focus:outline-none focus:border-zinc-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Last Name</label>
                  <input
                    type="text"
                    value={contactForm.lastName}
                    onChange={(e) => setContactForm({ ...contactForm, lastName: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-primary/50 rounded-lg text-white focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Email <span className="text-red-400">*</span>
                </label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-primary/50 rounded-lg text-white focus:outline-none focus:border-zinc-600"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Phone</label>
                <input
                  type="tel"
                  value={contactForm.phone}
                  onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-primary/50 rounded-lg text-white focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Notes (optional)</label>
                <textarea
                  value={contactForm.notes}
                  onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-primary/50 rounded-lg text-white focus:outline-none focus:border-zinc-600 resize-none"
                  rows={3}
                  placeholder="Any special requests or information..."
                />
              </div>

              {/* Booking Summary */}
              <div className="bg-card border border-border rounded-lg p-4 mt-6">
                <h3 className="font-medium text-white mb-3">Booking Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Services</span>
                    <span className="text-white">
                      {services
                        .filter((s) => selectedServices.includes(s._id))
                        .map((s) => s.name)
                        .join(', ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date & Time</span>
                    <span className="text-white">
                      {selectedSlot
                        ? `${format(parseISO(selectedSlot.date), 'MMM d, yyyy')} at ${selectedSlot.time}`
                        : '-'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Provider</span>
                    <span className="text-white">{selectedSlot?.providerName || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Duration</span>
                    <span className="text-white">{getTotalDuration()} minutes</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-primary/50">
                    <span className="text-foreground font-medium">Total</span>
                    <span className="text-white font-medium">${getTotalPrice()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-border">
          {currentStep !== 'services' ? (
            <Button variant="outline" onClick={handleBack}>
              Back
            </Button>
          ) : (
            <div />
          )}

          {currentStep === 'details' ? (
            <Button
              onClick={handleSubmit}
              disabled={!canProceed() || bookMutation.isPending}
            >
              {bookMutation.isPending ? 'Booking...' : 'Confirm Booking'}
            </Button>
          ) : (
            <Button onClick={handleNext} disabled={!canProceed()}>
              Continue
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
