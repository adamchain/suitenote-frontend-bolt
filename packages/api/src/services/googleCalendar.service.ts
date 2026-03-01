import { google, calendar_v3 } from 'googleapis';
import { GoogleCalendarConnectionModel } from '../models/schemas/googleCalendarConnection.schema';
import { EventModel } from '../models/schemas/event.schema';
import { config } from '../config';

// Create OAuth2 client for calendar
function createOAuth2Client() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.calendarRedirectUri
  );
}

// Get authenticated Calendar client for a user
async function getCalendarClient(organizationId: string, userId: string): Promise<calendar_v3.Calendar | null> {
  const connection = await GoogleCalendarConnectionModel.findOne({
    organizationId,
    userId,
    isActive: true,
  });

  if (!connection) {
    return null;
  }

  if (!connection.refreshToken) {
    console.error('Google Calendar connection missing refresh token for user:', userId);
    await GoogleCalendarConnectionModel.updateOne(
      { _id: connection._id },
      { isActive: false }
    );
    throw new Error('Google Calendar access has expired. Please reconnect your Google Calendar.');
  }

  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    access_token: connection.accessToken,
    refresh_token: connection.refreshToken,
    expiry_date: connection.expiresAt.getTime(),
  });

  // Handle token refresh
  oauth2Client.on('tokens', async (tokens) => {
    if (tokens.access_token) {
      await GoogleCalendarConnectionModel.updateOne(
        { _id: connection._id },
        {
          accessToken: tokens.access_token,
          expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : new Date(Date.now() + 3600 * 1000),
        }
      );
      console.log('Google Calendar token refreshed for user:', userId);
    }
  });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

// Convert Suitenote event to Google Calendar event format
function toGoogleEvent(event: any): calendar_v3.Schema$Event {
  const googleEvent: calendar_v3.Schema$Event = {
    summary: event.title,
    description: event.description || '',
    location: event.location || undefined,
    start: event.isAllDay
      ? { date: event.startAt.toISOString().split('T')[0] }
      : { dateTime: event.startAt.toISOString() },
    end: event.isAllDay
      ? { date: event.endAt.toISOString().split('T')[0] }
      : { dateTime: event.endAt.toISOString() },
  };

  // Add attendees if there are external participants with emails
  const attendees: calendar_v3.Schema$EventAttendee[] = [];
  for (const participant of event.participants || []) {
    if (participant.externalEmail) {
      attendees.push({
        email: participant.externalEmail,
        displayName: participant.externalName,
      });
    }
  }
  if (attendees.length > 0) {
    googleEvent.attendees = attendees;
  }

  return googleEvent;
}

// Convert Google Calendar event to Suitenote event format (partial update)
function fromGoogleEvent(googleEvent: calendar_v3.Schema$Event): Partial<any> {
  const startAt = googleEvent.start?.dateTime
    ? new Date(googleEvent.start.dateTime)
    : googleEvent.start?.date
      ? new Date(googleEvent.start.date)
      : null;

  const endAt = googleEvent.end?.dateTime
    ? new Date(googleEvent.end.dateTime)
    : googleEvent.end?.date
      ? new Date(googleEvent.end.date)
      : null;

  const isAllDay = !googleEvent.start?.dateTime && !!googleEvent.start?.date;

  // Extract conference/meet link from conferenceData or hangoutLink
  let conferenceLink: string | undefined;
  let conferenceType: 'google_meet' | 'zoom' | 'teams' | 'other' | undefined;

  // Check conferenceData first (newer Google Calendar API)
  if (googleEvent.conferenceData?.entryPoints) {
    const videoEntry = googleEvent.conferenceData.entryPoints.find(
      (ep) => ep.entryPointType === 'video'
    );
    if (videoEntry?.uri) {
      conferenceLink = videoEntry.uri;
      // Detect conference type from URI
      if (conferenceLink.includes('meet.google.com')) {
        conferenceType = 'google_meet';
      } else if (conferenceLink.includes('zoom.us')) {
        conferenceType = 'zoom';
      } else if (conferenceLink.includes('teams.microsoft.com')) {
        conferenceType = 'teams';
      } else {
        conferenceType = 'other';
      }
    }
  }
  // Fall back to hangoutLink (older Google Calendar API)
  else if (googleEvent.hangoutLink) {
    conferenceLink = googleEvent.hangoutLink;
    conferenceType = 'google_meet';
  }

  // Extract participants/attendees from Google event
  const participants: Array<{
    type: 'external';
    externalEmail: string;
    externalName?: string;
    status: 'pending' | 'confirmed' | 'declined' | 'tentative';
  }> = [];

  if (googleEvent.attendees) {
    for (const attendee of googleEvent.attendees) {
      if (!attendee.email) continue;
      // Skip the organizer if they're also an attendee (optional)
      // if (attendee.organizer) continue;

      // Map Google response status to our status
      let status: 'pending' | 'confirmed' | 'declined' | 'tentative' = 'pending';
      if (attendee.responseStatus === 'accepted') {
        status = 'confirmed';
      } else if (attendee.responseStatus === 'declined') {
        status = 'declined';
      } else if (attendee.responseStatus === 'tentative') {
        status = 'tentative';
      }
      // 'needsAction' maps to 'pending'

      participants.push({
        type: 'external',
        externalEmail: attendee.email,
        externalName: attendee.displayName || undefined,
        status,
      });
    }
  }

  return {
    title: googleEvent.summary || 'Untitled Event',
    description: googleEvent.description || '',
    location: googleEvent.location || undefined,
    conferenceLink,
    conferenceType,
    participants,
    startAt,
    endAt,
    isAllDay,
    status: googleEvent.status === 'cancelled' ? 'cancelled' : 'scheduled',
  };
}

/**
 * Push a Suitenote event to Google Calendar
 * Creates or updates the event in Google Calendar
 */
export async function pushEventToGoogle(
  organizationId: string,
  userId: string,
  eventId: string
): Promise<{ googleEventId: string }> {
  const calendar = await getCalendarClient(organizationId, userId);
  if (!calendar) {
    throw new Error('Google Calendar not connected');
  }

  const connection = await GoogleCalendarConnectionModel.findOne({ organizationId, userId, isActive: true });
  if (!connection) {
    throw new Error('Google Calendar not connected');
  }

  const event = await EventModel.findOne({ _id: eventId, organizationId });
  if (!event) {
    throw new Error('Event not found');
  }

  const googleEvent = toGoogleEvent(event);

  let result: calendar_v3.Schema$Event;

  if (event.googleCalendarEventId) {
    // Update existing Google Calendar event
    const response = await calendar.events.update({
      calendarId: connection.calendarId,
      eventId: event.googleCalendarEventId,
      requestBody: googleEvent,
    });
    result = response.data;
    console.log(`Updated Google Calendar event ${event.googleCalendarEventId} for org ${organizationId}`);
  } else {
    // Create new Google Calendar event
    const response = await calendar.events.insert({
      calendarId: connection.calendarId,
      requestBody: googleEvent,
    });
    result = response.data;

    // Store the Google Calendar event ID
    await EventModel.updateOne(
      { _id: eventId },
      {
        googleCalendarEventId: result.id,
        googleCalendarSyncedAt: new Date(),
      }
    );
    console.log(`Created Google Calendar event ${result.id} for org ${organizationId}`);
  }

  return { googleEventId: result.id! };
}

/**
 * Delete an event from Google Calendar
 */
export async function deleteEventFromGoogle(
  organizationId: string,
  userId: string,
  googleEventId: string
): Promise<void> {
  const calendar = await getCalendarClient(organizationId, userId);
  if (!calendar) {
    throw new Error('Google Calendar not connected');
  }

  const connection = await GoogleCalendarConnectionModel.findOne({ organizationId, userId, isActive: true });
  if (!connection) {
    throw new Error('Google Calendar not connected');
  }

  try {
    await calendar.events.delete({
      calendarId: connection.calendarId,
      eventId: googleEventId,
    });
    console.log(`Deleted Google Calendar event ${googleEventId} for org ${organizationId}`);
  } catch (err: any) {
    // Ignore 404 errors (event already deleted)
    if (err.code !== 404) {
      throw err;
    }
  }
}

/**
 * Pull events from Google Calendar and sync to Suitenote
 * Uses incremental sync with syncToken for efficiency
 */
export async function pullEventsFromGoogle(
  organizationId: string,
  userId: string,
  options: {
    fullSync?: boolean;
    timeMin?: Date;
    timeMax?: Date;
    createdBy: string; // User ID to use for creating new events
  }
): Promise<{ created: number; updated: number; deleted: number; errors: string[] }> {
  const calendar = await getCalendarClient(organizationId, userId);
  if (!calendar) {
    throw new Error('Google Calendar not connected');
  }

  const connection = await GoogleCalendarConnectionModel.findOne({ organizationId, userId, isActive: true });
  if (!connection) {
    throw new Error('Google Calendar not connected');
  }

  const errors: string[] = [];
  let created = 0;
  let updated = 0;
  let deleted = 0;

  try {
    const listParams: calendar_v3.Params$Resource$Events$List & { conferenceDataVersion?: number } = {
      calendarId: connection.calendarId,
      maxResults: 250,
      singleEvents: true, // Expand recurring events
      conferenceDataVersion: 1, // Required to get Google Meet/conference data
    };

    // Use incremental sync if we have a syncToken and not forcing full sync
    if (connection.lastSyncToken && !options.fullSync) {
      listParams.syncToken = connection.lastSyncToken;
    } else {
      // Full sync - set time range
      listParams.timeMin = options.timeMin?.toISOString() || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      listParams.timeMax = options.timeMax?.toISOString() || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    }

    let pageToken: string | undefined;
    let newSyncToken: string | undefined;

    do {
      if (pageToken) {
        listParams.pageToken = pageToken;
      }

      const response = await calendar.events.list(listParams);
      const events = response.data.items || [];
      pageToken = response.data.nextPageToken || undefined;
      newSyncToken = response.data.nextSyncToken || undefined;

      for (const googleEvent of events) {
        if (!googleEvent.id) continue;

        try {
          // Check if event was deleted
          if (googleEvent.status === 'cancelled') {
            // Find and mark as cancelled in Suitenote
            const existingEvent = await EventModel.findOne({
              organizationId,
              googleCalendarEventId: googleEvent.id,
            });

            if (existingEvent && existingEvent.status !== 'cancelled') {
              await EventModel.updateOne(
                { _id: existingEvent._id },
                {
                  status: 'cancelled',
                  cancelledAt: new Date(),
                  googleCalendarSyncedAt: new Date(),
                }
              );
              deleted++;
            }
            continue;
          }

          // Check if event already exists in Suitenote
          const existingEvent = await EventModel.findOne({
            organizationId,
            googleCalendarEventId: googleEvent.id,
          });

          const eventData = fromGoogleEvent(googleEvent);

          if (existingEvent) {
            // Update existing event (only if changed, or force if fullSync)
            const lastSynced = existingEvent.googleCalendarSyncedAt;
            const googleUpdated = googleEvent.updated ? new Date(googleEvent.updated) : null;

            // Update if: fullSync requested, or no previous sync, or Google event is newer
            if (options.fullSync || !lastSynced || (googleUpdated && googleUpdated > lastSynced)) {
              await EventModel.updateOne(
                { _id: existingEvent._id },
                {
                  ...eventData,
                  googleCalendarSyncedAt: new Date(),
                }
              );
              updated++;
            }
          } else {
            // Create new event in Suitenote
            if (!eventData.startAt || !eventData.endAt) {
              errors.push(`Event ${googleEvent.id}: missing start or end time`);
              continue;
            }

            await EventModel.create({
              organizationId,
              title: eventData.title,
              description: eventData.description,
              location: eventData.location,
              conferenceLink: eventData.conferenceLink,
              conferenceType: eventData.conferenceType,
              startAt: eventData.startAt,
              endAt: eventData.endAt,
              isAllDay: eventData.isAllDay,
              status: 'scheduled',
              participants: eventData.participants || [],
              reminders: [],
              portalVisible: false, // Events from Google are hidden from portal by default
              createdBy: options.createdBy,
              googleCalendarEventId: googleEvent.id,
              googleCalendarSyncedAt: new Date(),
            });
            created++;
          }
        } catch (err: any) {
          console.error(`Error syncing Google event ${googleEvent.id}:`, err.message);
          errors.push(`Event ${googleEvent.id}: ${err.message}`);
        }
      }
    } while (pageToken);

    // Store the new sync token for incremental sync
    if (newSyncToken) {
      await GoogleCalendarConnectionModel.updateOne(
        { _id: connection._id },
        {
          lastSyncToken: newSyncToken,
          lastSyncAt: new Date(),
        }
      );
    }

    return { created, updated, deleted, errors };
  } catch (err: any) {
    // If sync token is invalid, reset and do full sync
    if (err.code === 410) {
      console.log('Sync token expired, performing full sync');
      await GoogleCalendarConnectionModel.updateOne(
        { _id: connection._id },
        { lastSyncToken: null }
      );
      return pullEventsFromGoogle(organizationId, userId, { ...options, fullSync: true });
    }
    throw err;
  }
}

/**
 * Set up push notifications (webhook) for real-time sync from Google
 */
export async function setupWebhook(
  organizationId: string,
  userId: string,
  webhookUrl: string
): Promise<{ channelId: string; expiration: Date }> {
  const calendar = await getCalendarClient(organizationId, userId);
  if (!calendar) {
    throw new Error('Google Calendar not connected');
  }

  const connection = await GoogleCalendarConnectionModel.findOne({ organizationId, userId, isActive: true });
  if (!connection) {
    throw new Error('Google Calendar not connected');
  }

  // Generate unique channel ID (include userId for uniqueness)
  const channelId = `suitenote-calendar-${organizationId}-${userId}-${Date.now()}`;

  // Webhook expires in 7 days (Google's max for calendar)
  const expiration = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const response = await calendar.events.watch({
    calendarId: connection.calendarId,
    requestBody: {
      id: channelId,
      type: 'web_hook',
      address: webhookUrl,
      expiration: expiration.getTime().toString(),
    },
  });

  // Store webhook info
  await GoogleCalendarConnectionModel.updateOne(
    { _id: connection._id },
    {
      webhookChannelId: channelId,
      webhookResourceId: response.data.resourceId,
      webhookExpiration: expiration,
    }
  );

  console.log(`Set up Google Calendar webhook for org ${organizationId}, expires ${expiration}`);

  return { channelId, expiration };
}

/**
 * Stop receiving push notifications
 */
export async function stopWebhook(organizationId: string, userId: string): Promise<void> {
  const calendar = await getCalendarClient(organizationId, userId);
  if (!calendar) {
    return; // Not connected, nothing to stop
  }

  const connection = await GoogleCalendarConnectionModel.findOne({ organizationId, userId, isActive: true });
  if (!connection?.webhookChannelId || !connection?.webhookResourceId) {
    return; // No webhook to stop
  }

  try {
    await calendar.channels.stop({
      requestBody: {
        id: connection.webhookChannelId,
        resourceId: connection.webhookResourceId,
      },
    });
  } catch (err: any) {
    // Ignore errors - webhook may have already expired
    console.warn('Could not stop webhook:', err.message);
  }

  // Clear webhook info
  await GoogleCalendarConnectionModel.updateOne(
    { _id: connection._id },
    {
      webhookChannelId: null,
      webhookResourceId: null,
      webhookExpiration: null,
    }
  );
}

/**
 * Get connection status for a user
 */
export async function getConnectionStatus(organizationId: string, userId: string): Promise<{
  connected: boolean;
  email?: string;
  calendarId?: string;
  lastSyncAt?: Date;
  syncEnabled?: boolean;
  webhookExpiration?: Date;
}> {
  const connection = await GoogleCalendarConnectionModel.findOne({
    organizationId,
    userId,
    isActive: true,
  });

  if (!connection) {
    return { connected: false };
  }

  return {
    connected: true,
    email: connection.email,
    calendarId: connection.calendarId,
    lastSyncAt: connection.lastSyncAt,
    syncEnabled: connection.syncEnabled,
    webhookExpiration: connection.webhookExpiration,
  };
}

/**
 * Disconnect Google Calendar for a user
 */
export async function disconnect(organizationId: string, userId: string): Promise<void> {
  // Stop webhook first
  try {
    await stopWebhook(organizationId, userId);
  } catch (err) {
    console.warn('Error stopping webhook during disconnect:', err);
  }

  // Deactivate the connection
  await GoogleCalendarConnectionModel.updateOne(
    { organizationId, userId },
    { isActive: false }
  );

  console.log(`Disconnected Google Calendar for user ${userId} in org ${organizationId}`);
}

export const googleCalendarService = {
  getCalendarClient,
  pushEventToGoogle,
  deleteEventFromGoogle,
  pullEventsFromGoogle,
  setupWebhook,
  stopWebhook,
  getConnectionStatus,
  disconnect,
};
