import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { EventTypeModel } from '../../models/schemas/eventType.schema';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';

/**
 * Default event types if none provided
 */
const DEFAULT_EVENT_TYPES = [
  { name: 'Meeting', duration: 60, color: '#3B82F6' },
  { name: 'Call', duration: 30, color: '#10B981' },
  { name: 'Follow-up', duration: 15, color: '#F59E0B' },
  { name: 'Demo', duration: 45, color: '#8B5CF6' },
];

/**
 * Industry-specific event types
 */
const INDUSTRY_EVENT_TYPES: Record<IndustryType, Array<{ name: string; duration: number; color: string }>> = {
  property_management: [
    { name: 'Showing', duration: 30, color: '#3B82F6' },
    { name: 'Inspection', duration: 60, color: '#10B981' },
    { name: 'Maintenance Visit', duration: 120, color: '#F59E0B' },
    { name: 'Move-in', duration: 60, color: '#8B5CF6' },
    { name: 'Move-out', duration: 60, color: '#EF4444' },
  ],
  real_estate: [
    { name: 'Showing', duration: 30, color: '#3B82F6' },
    { name: 'Open House', duration: 180, color: '#10B981' },
    { name: 'Listing Appointment', duration: 60, color: '#F59E0B' },
    { name: 'Closing', duration: 120, color: '#8B5CF6' },
  ],
  home_services: [
    { name: 'Service Call', duration: 120, color: '#3B82F6' },
    { name: 'Estimate', duration: 45, color: '#10B981' },
    { name: 'Follow-up', duration: 15, color: '#F59E0B' },
  ],
  professional_services: [
    { name: 'Consultation', duration: 60, color: '#3B82F6' },
    { name: 'Strategy Session', duration: 90, color: '#10B981' },
    { name: 'Review Meeting', duration: 45, color: '#F59E0B' },
  ],
  behavioral_health: [
    { name: 'Session', duration: 50, color: '#3B82F6' },
    { name: 'Initial Assessment', duration: 90, color: '#10B981' },
    { name: 'Group Session', duration: 60, color: '#8B5CF6' },
    { name: 'Family Session', duration: 75, color: '#F59E0B' },
  ],
  legal: [
    { name: 'Consultation', duration: 60, color: '#3B82F6' },
    { name: 'Deposition', duration: 240, color: '#10B981' },
    { name: 'Court Appearance', duration: 180, color: '#EF4444' },
    { name: 'Client Meeting', duration: 45, color: '#F59E0B' },
  ],
  accounting: [
    { name: 'Tax Review', duration: 60, color: '#3B82F6' },
    { name: 'Financial Planning', duration: 90, color: '#10B981' },
    { name: 'Monthly Review', duration: 45, color: '#F59E0B' },
  ],
  fitness_wellness: [
    { name: 'Training Session', duration: 60, color: '#3B82F6' },
    { name: 'Consultation', duration: 30, color: '#10B981' },
    { name: 'Class', duration: 45, color: '#8B5CF6' },
    { name: 'Assessment', duration: 60, color: '#F59E0B' },
  ],
  auto_repair: [
    { name: 'Inspection', duration: 30, color: '#3B82F6' },
    { name: 'Service Appointment', duration: 120, color: '#10B981' },
    { name: 'Pickup', duration: 15, color: '#F59E0B' },
  ],
  salon: [
    { name: 'Haircut', duration: 45, color: '#3B82F6' },
    { name: 'Color Service', duration: 120, color: '#10B981' },
    { name: 'Consultation', duration: 30, color: '#F59E0B' },
    { name: 'Treatment', duration: 60, color: '#8B5CF6' },
  ],
  coworking: [
    { name: 'Tour', duration: 30, color: '#3B82F6' },
    { name: 'Meeting Room', duration: 60, color: '#10B981' },
    { name: 'Event', duration: 180, color: '#8B5CF6' },
  ],
  financial_services: [
    { name: 'Consultation', duration: 60, color: '#3B82F6' },
    { name: 'Review Meeting', duration: 45, color: '#10B981' },
    { name: 'Closing', duration: 90, color: '#8B5CF6' },
  ],
  other: DEFAULT_EVENT_TYPES,
};

/**
 * Industry-specific calendar labels
 */
const INDUSTRY_CALENDAR_LABELS: Record<IndustryType, { singular: string; plural: string }> = {
  property_management: { singular: 'Appointment', plural: 'Calendar' },
  real_estate: { singular: 'Appointment', plural: 'Calendar' },
  home_services: { singular: 'Appointment', plural: 'Schedule' },
  professional_services: { singular: 'Meeting', plural: 'Calendar' },
  behavioral_health: { singular: 'Session', plural: 'Sessions' },
  legal: { singular: 'Appointment', plural: 'Calendar' },
  accounting: { singular: 'Meeting', plural: 'Calendar' },
  fitness_wellness: { singular: 'Class', plural: 'Schedule' },
  auto_repair: { singular: 'Appointment', plural: 'Schedule' },
  salon: { singular: 'Appointment', plural: 'Bookings' },
  coworking: { singular: 'Booking', plural: 'Bookings' },
  financial_services: { singular: 'Appointment', plural: 'Calendar' },
  other: { singular: 'Event', plural: 'Calendar' },
};

export class CalendarInstaller implements ModuleInstaller {
  readonly moduleKey = 'calendar';
  readonly moduleName = 'Calendar & Scheduling';

  async install(
    organizationId: Types.ObjectId,
    config?: ModuleInstallConfig,
    industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      const industryKey = industry || 'other';
      const eventTypes = config?.eventTypes || INDUSTRY_EVENT_TYPES[industryKey] || DEFAULT_EVENT_TYPES;
      const labels = INDUSTRY_CALENDAR_LABELS[industryKey];
      let eventTypesCreated = 0;

      // Check if event types already exist
      const existingTypes = await EventTypeModel.countDocuments({ organizationId });

      if (existingTypes === 0) {
        // Create event types
        for (const et of eventTypes) {
          await EventTypeModel.create({
            organizationId,
            name: et.name,
            label: et.name,
            defaultDuration: et.duration,
            color: et.color,
            allowedParticipantTypes: ['internal', 'contact'],
            requiresResource: false,
            reminderDefaults: [],
            isActive: true,
          });
          eventTypesCreated++;
        }
      }

      // Create or update calendar module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'calendar' },
        {
          organizationId,
          moduleId: 'calendar',
          enabled: true,
          singularLabel: labels.singular,
          pluralLabel: labels.plural,
          sortOrder: 3,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {
          eventTypesCount: eventTypesCreated,
        },
      };
    } catch (error) {
      return {
        success: false,
        moduleKey: this.moduleKey,
        seedData: {},
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}

export const calendarInstaller = new CalendarInstaller();
