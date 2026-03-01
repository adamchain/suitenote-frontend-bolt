import { AppointmentModel } from '../../models/schemas/appointment.schema';
import { BookingSettingsModel } from '../../models/schemas/bookingSettings.schema';
import { ContactModel } from '../../models/schemas/contact.schema';
import { ServiceProviderModel } from '../../models/schemas/serviceProvider.schema';
import { OrganizationModel } from '../../models/schemas/organization.schema';
import { LocationModel } from '../../models/schemas/location.schema';
import { notificationService } from '../../services/notification.service';

interface ReminderResult {
  processed: number;
  sent: number;
  errors: string[];
}

/**
 * Process 24-hour appointment reminders
 */
export async function process24HourReminders(): Promise<ReminderResult> {
  const result: ReminderResult = { processed: 0, sent: 0, errors: [] };

  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000); // 23 hours from now
    const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000); // 25 hours from now

    // Find appointments in the 24-hour window that haven't received this reminder
    const appointments = await AppointmentModel.find({
      status: { $in: ['confirmed', 'requested'] },
      scheduledStart: { $gte: windowStart, $lte: windowEnd },
      'remindersSent.type': { $ne: '24h_reminder' },
    });

    for (const appointment of appointments) {
      result.processed++;

      try {
        // Get booking settings
        const settings = await BookingSettingsModel.findOne({
          organizationId: appointment.organizationId,
        });

        if (!settings || !settings.reminderTimes.includes(1440)) {
          // 1440 minutes = 24 hours
          continue;
        }

        // Get contact
        const contact = await ContactModel.findById(appointment.contactId);
        if (!contact?.attributes.email) continue;

        // Get provider
        const provider = await ServiceProviderModel.findById(appointment.primaryProviderId);

        // Get organization
        const org = await OrganizationModel.findById(appointment.organizationId);

        // Get location
        const location = appointment.locationId
          ? await LocationModel.findById(appointment.locationId)
          : null;

        // Format date/time
        const dateStr = appointment.scheduledStart.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        const timeStr = appointment.scheduledStart.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        });

        const services = appointment.services.map((s) => s.serviceName).join(', ');

        // Send email reminder
        if (settings.reminderChannels.includes('email')) {
          await notificationService.sendEmailDirect({
            to: contact.attributes.email,
            subject: `Reminder: Your appointment tomorrow at ${timeStr}`,
            html: `
              <h2>Appointment Reminder</h2>
              <p>Hi ${contact.attributes.firstName},</p>
              <p>This is a friendly reminder about your upcoming appointment:</p>
              <ul>
                <li><strong>Date:</strong> ${dateStr}</li>
                <li><strong>Time:</strong> ${timeStr}</li>
                <li><strong>Services:</strong> ${services}</li>
                ${provider ? `<li><strong>With:</strong> ${provider.displayName}</li>` : ''}
                ${location ? `<li><strong>Location:</strong> ${location.name}</li>` : ''}
              </ul>
              <p><strong>Confirmation #:</strong> ${appointment.appointmentNumber}</p>
              <p>If you need to cancel or reschedule, please contact us as soon as possible.</p>
              <p>We look forward to seeing you!</p>
              <p>Best regards,<br>${org?.displayName || 'Your Service Provider'}</p>
            `,
          });

          // Record reminder sent
          await AppointmentModel.updateOne(
            { _id: appointment._id },
            {
              $push: {
                remindersSent: {
                  type: '24h_reminder',
                  channel: 'email',
                  sentAt: new Date(),
                },
              },
            }
          );

          result.sent++;
        }
      } catch (err) {
        const errorMsg = `Failed to send 24h reminder for appointment ${appointment._id}: ${err}`;
        console.error('[appointmentReminder]', errorMsg);
        result.errors.push(errorMsg);
      }
    }
  } catch (err) {
    console.error('[appointmentReminder] Error in process24HourReminders:', err);
    result.errors.push(`Process error: ${err}`);
  }

  return result;
}

/**
 * Process 2-hour appointment reminders
 */
export async function process2HourReminders(): Promise<ReminderResult> {
  const result: ReminderResult = { processed: 0, sent: 0, errors: [] };

  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() + 1.5 * 60 * 60 * 1000); // 1.5 hours from now
    const windowEnd = new Date(now.getTime() + 2.5 * 60 * 60 * 1000); // 2.5 hours from now

    // Find appointments in the 2-hour window that haven't received this reminder
    const appointments = await AppointmentModel.find({
      status: { $in: ['confirmed'] },
      scheduledStart: { $gte: windowStart, $lte: windowEnd },
      'remindersSent.type': { $ne: '2h_reminder' },
    });

    for (const appointment of appointments) {
      result.processed++;

      try {
        // Get booking settings
        const settings = await BookingSettingsModel.findOne({
          organizationId: appointment.organizationId,
        });

        if (!settings || !settings.reminderTimes.includes(120)) {
          // 120 minutes = 2 hours
          continue;
        }

        // Get contact
        const contact = await ContactModel.findById(appointment.contactId);
        if (!contact?.attributes.email) continue;

        // Get organization
        const org = await OrganizationModel.findById(appointment.organizationId);

        // Get location
        const location = appointment.locationId
          ? await LocationModel.findById(appointment.locationId)
          : null;

        // Format time
        const timeStr = appointment.scheduledStart.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        });

        // Send email reminder
        if (settings.reminderChannels.includes('email')) {
          await notificationService.sendEmailDirect({
            to: contact.attributes.email,
            subject: `Your appointment is in 2 hours`,
            html: `
              <h2>Your Appointment is Coming Up!</h2>
              <p>Hi ${contact.attributes.firstName},</p>
              <p>Just a quick reminder that your appointment is in approximately 2 hours at <strong>${timeStr}</strong>.</p>
              ${location ? `<p><strong>Location:</strong> ${location.name}${location.address ? ` - ${location.address.street1}, ${location.address.city}` : ''}</p>` : ''}
              <p><strong>Confirmation #:</strong> ${appointment.appointmentNumber}</p>
              <p>We look forward to seeing you soon!</p>
              <p>Best regards,<br>${org?.displayName || 'Your Service Provider'}</p>
            `,
          });

          // Record reminder sent
          await AppointmentModel.updateOne(
            { _id: appointment._id },
            {
              $push: {
                remindersSent: {
                  type: '2h_reminder',
                  channel: 'email',
                  sentAt: new Date(),
                },
              },
            }
          );

          result.sent++;
        }
      } catch (err) {
        const errorMsg = `Failed to send 2h reminder for appointment ${appointment._id}: ${err}`;
        console.error('[appointmentReminder]', errorMsg);
        result.errors.push(errorMsg);
      }
    }
  } catch (err) {
    console.error('[appointmentReminder] Error in process2HourReminders:', err);
    result.errors.push(`Process error: ${err}`);
  }

  return result;
}

/**
 * Process follow-up emails (sent after appointment completion)
 */
export async function processFollowupEmails(): Promise<ReminderResult> {
  const result: ReminderResult = { processed: 0, sent: 0, errors: [] };

  try {
    // Get all booking settings that have follow-up enabled
    const settingsWithFollowup = await BookingSettingsModel.find({
      sendFollowupEmail: true,
    });

    for (const settings of settingsWithFollowup) {
      const followupTime = new Date(
        Date.now() - settings.followupDelayHours * 60 * 60 * 1000
      );

      // Find completed appointments that:
      // 1. Were completed around followupDelayHours ago
      // 2. Haven't received follow-up email
      const appointments = await AppointmentModel.find({
        organizationId: settings.organizationId,
        status: 'completed',
        completedAt: {
          $lte: followupTime,
          $gte: new Date(followupTime.getTime() - 60 * 60 * 1000), // 1 hour window
        },
        'remindersSent.type': { $ne: 'followup' },
      });

      for (const appointment of appointments) {
        result.processed++;

        try {
          // Get contact
          const contact = await ContactModel.findById(appointment.contactId);
          if (!contact?.attributes.email) continue;

          // Get organization
          const org = await OrganizationModel.findById(appointment.organizationId);

          // Get provider
          const provider = await ServiceProviderModel.findById(appointment.primaryProviderId);

          const services = appointment.services.map((s) => s.serviceName).join(', ');

          await notificationService.sendEmailDirect({
            to: contact.attributes.email,
            subject: `Thank you for your visit!`,
            html: `
              <h2>Thank You for Visiting Us!</h2>
              <p>Hi ${contact.attributes.firstName},</p>
              <p>Thank you for your recent visit${provider ? ` with ${provider.displayName}` : ''}.</p>
              <p>We hope you enjoyed your <strong>${services}</strong>.</p>
              <p>We'd love to hear about your experience! If you have a moment, please leave us a review.</p>
              <p>Ready to book your next appointment? We're here when you need us.</p>
              <p>Best regards,<br>${org?.displayName || 'Your Service Provider'}</p>
            `,
          });

          // Record follow-up sent
          await AppointmentModel.updateOne(
            { _id: appointment._id },
            {
              $push: {
                remindersSent: {
                  type: 'followup',
                  channel: 'email',
                  sentAt: new Date(),
                },
              },
              $set: {
                feedbackRequestSentAt: new Date(),
              },
            }
          );

          result.sent++;
        } catch (err) {
          const errorMsg = `Failed to send follow-up for appointment ${appointment._id}: ${err}`;
          console.error('[appointmentReminder]', errorMsg);
          result.errors.push(errorMsg);
        }
      }
    }
  } catch (err) {
    console.error('[appointmentReminder] Error in processFollowupEmails:', err);
    result.errors.push(`Process error: ${err}`);
  }

  return result;
}

/**
 * Main handler that processes all appointment reminders
 */
export async function processAppointmentReminders(): Promise<{
  reminders24h: ReminderResult;
  reminders2h: ReminderResult;
  followups: ReminderResult;
}> {
  const [reminders24h, reminders2h, followups] = await Promise.all([
    process24HourReminders(),
    process2HourReminders(),
    processFollowupEmails(),
  ]);

  return { reminders24h, reminders2h, followups };
}
