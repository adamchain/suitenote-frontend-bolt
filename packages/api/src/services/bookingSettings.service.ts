import { BookingSettingsModel, IBookingSettings, ICustomBookingField } from '../models/schemas/bookingSettings.schema';
import { NotFoundError } from '../utils/errors';
import { auditService } from './audit.service';

// ============ Interfaces ============

interface UpdateBookingSettingsInput {
  onlineBookingEnabled?: boolean;
  requireLogin?: boolean;
  allowGuestBooking?: boolean;
  minAdvanceBooking?: number;
  maxAdvanceBooking?: number;
  bookingTimeSlotInterval?: number;
  cancellationPolicy?: string;
  cancellationWindow?: number;
  cancellationFeeType?: 'none' | 'fixed' | 'percentage' | 'deposit';
  cancellationFeeAmount?: number;
  requireDeposit?: boolean;
  defaultDepositType?: 'fixed' | 'percentage';
  defaultDepositAmount?: number;
  noShowFeeType?: 'none' | 'fixed' | 'percentage';
  noShowFeeAmount?: number;
  sendConfirmationEmail?: boolean;
  sendConfirmationSms?: boolean;
  reminderTimes?: number[];
  reminderChannels?: ('email' | 'sms')[];
  sendFollowupEmail?: boolean;
  followupDelayHours?: number;
  defaultBufferBetweenAppointments?: number;
  enableWaitlist?: boolean;
  showPrices?: boolean;
  showDuration?: boolean;
  showProviderBios?: boolean;
  allowProviderSelection?: boolean;
  customFields?: ICustomBookingField[];
  bookingPageTitle?: string;
  bookingPageDescription?: string;
  bookingPageLogoUrl?: string;
  primaryColor?: string;
}

class BookingSettingsService {
  /**
   * Get booking settings for an organization, creating defaults if needed
   */
  async getSettings(organizationId: string): Promise<IBookingSettings> {
    let settings = await BookingSettingsModel.findOne({ organizationId });

    if (!settings) {
      settings = await BookingSettingsModel.create({ organizationId });
    }

    return settings;
  }

  /**
   * Update booking settings
   */
  async updateSettings(
    organizationId: string,
    input: UpdateBookingSettingsInput,
    actorId: string
  ): Promise<IBookingSettings> {
    let settings = await BookingSettingsModel.findOne({ organizationId });

    if (!settings) {
      settings = await BookingSettingsModel.create({
        organizationId,
        ...input,
      });
    } else {
      Object.assign(settings, input);
      await settings.save();
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'booking_settings.update',
      entityType: 'booking_settings',
      entityId: settings._id.toString(),
      metadata: { changes: input },
    });

    return settings;
  }

  /**
   * Get public booking settings (limited fields for public booking page)
   */
  async getPublicSettings(organizationId: string): Promise<Partial<IBookingSettings>> {
    const settings = await this.getSettings(organizationId);

    return {
      onlineBookingEnabled: settings.onlineBookingEnabled,
      requireLogin: settings.requireLogin,
      allowGuestBooking: settings.allowGuestBooking,
      minAdvanceBooking: settings.minAdvanceBooking,
      maxAdvanceBooking: settings.maxAdvanceBooking,
      bookingTimeSlotInterval: settings.bookingTimeSlotInterval,
      cancellationPolicy: settings.cancellationPolicy,
      cancellationWindow: settings.cancellationWindow,
      requireDeposit: settings.requireDeposit,
      defaultDepositType: settings.defaultDepositType,
      defaultDepositAmount: settings.defaultDepositAmount,
      showPrices: settings.showPrices,
      showDuration: settings.showDuration,
      showProviderBios: settings.showProviderBios,
      allowProviderSelection: settings.allowProviderSelection,
      customFields: settings.customFields,
      bookingPageTitle: settings.bookingPageTitle,
      bookingPageDescription: settings.bookingPageDescription,
      bookingPageLogoUrl: settings.bookingPageLogoUrl,
      primaryColor: settings.primaryColor,
    };
  }

  /**
   * Add a custom field to booking form
   */
  async addCustomField(
    organizationId: string,
    field: ICustomBookingField,
    actorId: string
  ): Promise<IBookingSettings> {
    const settings = await this.getSettings(organizationId);

    // Check for duplicate key
    if (settings.customFields.some((f) => f.key === field.key)) {
      throw new Error(`Custom field with key "${field.key}" already exists`);
    }

    settings.customFields.push(field);
    await settings.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'booking_settings.add_custom_field',
      entityType: 'booking_settings',
      entityId: settings._id.toString(),
      metadata: { field },
    });

    return settings;
  }

  /**
   * Update a custom field
   */
  async updateCustomField(
    organizationId: string,
    fieldKey: string,
    updates: Partial<ICustomBookingField>,
    actorId: string
  ): Promise<IBookingSettings> {
    const settings = await this.getSettings(organizationId);

    const fieldIndex = settings.customFields.findIndex((f) => f.key === fieldKey);
    if (fieldIndex === -1) {
      throw new NotFoundError('Custom field');
    }

    Object.assign(settings.customFields[fieldIndex], updates);
    await settings.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'booking_settings.update_custom_field',
      entityType: 'booking_settings',
      entityId: settings._id.toString(),
      metadata: { fieldKey, updates },
    });

    return settings;
  }

  /**
   * Remove a custom field
   */
  async removeCustomField(
    organizationId: string,
    fieldKey: string,
    actorId: string
  ): Promise<IBookingSettings> {
    const settings = await this.getSettings(organizationId);

    const fieldIndex = settings.customFields.findIndex((f) => f.key === fieldKey);
    if (fieldIndex === -1) {
      throw new NotFoundError('Custom field');
    }

    settings.customFields.splice(fieldIndex, 1);
    await settings.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'booking_settings.remove_custom_field',
      entityType: 'booking_settings',
      entityId: settings._id.toString(),
      metadata: { fieldKey },
    });

    return settings;
  }

  /**
   * Update reminder settings
   */
  async updateReminderSettings(
    organizationId: string,
    reminderTimes: number[],
    reminderChannels: ('email' | 'sms')[],
    actorId: string
  ): Promise<IBookingSettings> {
    const settings = await this.getSettings(organizationId);

    settings.reminderTimes = reminderTimes;
    settings.reminderChannels = reminderChannels;
    await settings.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'booking_settings.update_reminders',
      entityType: 'booking_settings',
      entityId: settings._id.toString(),
      metadata: { reminderTimes, reminderChannels },
    });

    return settings;
  }

  /**
   * Update cancellation policy
   */
  async updateCancellationPolicy(
    organizationId: string,
    input: {
      cancellationPolicy?: string;
      cancellationWindow: number;
      cancellationFeeType: 'none' | 'fixed' | 'percentage' | 'deposit';
      cancellationFeeAmount: number;
    },
    actorId: string
  ): Promise<IBookingSettings> {
    const settings = await this.getSettings(organizationId);

    settings.cancellationPolicy = input.cancellationPolicy || settings.cancellationPolicy;
    settings.cancellationWindow = input.cancellationWindow;
    settings.cancellationFeeType = input.cancellationFeeType;
    settings.cancellationFeeAmount = input.cancellationFeeAmount;
    await settings.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'booking_settings.update_cancellation_policy',
      entityType: 'booking_settings',
      entityId: settings._id.toString(),
      metadata: input,
    });

    return settings;
  }
}

export const bookingSettingsService = new BookingSettingsService();
