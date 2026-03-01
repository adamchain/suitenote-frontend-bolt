import { Router, Request, Response } from 'express';
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import { GoogleCalendarConnectionModel } from '../models/schemas/googleCalendarConnection.schema';
import { googleCalendarService } from '../services/googleCalendar.service';
import { authenticate } from '../middleware/auth';
import { config } from '../config';

const router = Router();

// State token secret (use JWT secret for simplicity)
const STATE_SECRET = config.jwt.secret;

interface OAuthState {
  organizationId: string;
  userId: string;
  redirectUrl: string;
}

// Create OAuth2 client for calendar
function createOAuth2Client() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.calendarRedirectUri
  );
}

// GET /api/v1/calendar/google/status - Check Google Calendar connection status for current user
router.get('/status', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const status = await googleCalendarService.getConnectionStatus(organizationId, userId);

    res.json({
      success: true,
      data: status,
    });
  } catch (err: any) {
    console.error('Google Calendar status error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get Google Calendar status' },
    });
  }
});

// GET /api/v1/calendar/google/connect - Start OAuth flow
router.get('/connect', authenticate, (req: Request, res: Response): void => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;

    // Get redirect URL from query (where to send user after OAuth)
    const redirectUrl = (req.query.redirect as string) || `${config.webUrl}/calendar`;

    // Create a signed state token to prevent CSRF
    const state: OAuthState = {
      organizationId,
      userId,
      redirectUrl,
    };

    const stateToken = jwt.sign(state, STATE_SECRET, { expiresIn: '10m' });

    // Generate Google auth URL with calendar scopes
    const oauth2Client = createOAuth2Client();
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/userinfo.email',
        'openid',
      ],
      state: stateToken,
    });

    res.json({
      success: true,
      data: { authUrl },
    });
  } catch (err: any) {
    console.error('Google Calendar connect error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to generate auth URL' },
    });
  }
});

// GET /api/v1/calendar/google/callback - Handle OAuth callback
router.get('/callback', async (req: Request, res: Response): Promise<void> => {
  console.log('Google Calendar callback received:', { query: req.query });
  try {
    // Check for error from Google
    const error = req.query.error as string;
    if (error) {
      console.error('Google OAuth error:', error);
      res.status(400).send(renderErrorPage(`Google authorization failed: ${error}`));
      return;
    }

    const code = req.query.code as string;
    const stateToken = req.query.state as string;

    if (!code || !stateToken) {
      res.status(400).send(renderErrorPage('Missing authorization code or state'));
      return;
    }

    // Verify state token
    let state: OAuthState;
    try {
      state = jwt.verify(stateToken, STATE_SECRET) as OAuthState;
    } catch {
      res.status(400).send(renderErrorPage('Invalid or expired state token. Please try connecting again.'));
      return;
    }

    // Exchange code for tokens
    const oauth2Client = createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Get user's email address
    const oauth2 = google.oauth2({
      auth: oauth2Client,
      version: 'v2',
    });

    const userInfo = await oauth2.userinfo.get();
    const email = userInfo.data.email;

    if (!email) {
      res.status(400).send(renderErrorPage('Could not retrieve email address from Google'));
      return;
    }

    console.log('CONNECTED CALENDAR EMAIL:', email);
    console.log('REFRESH TOKEN:', tokens.refresh_token ? 'present' : 'missing');

    // Calculate expiry date
    const expiresAt = tokens.expiry_date ? new Date(tokens.expiry_date) : new Date(Date.now() + 3600 * 1000);

    // Upsert the connection (one per user per organization)
    await GoogleCalendarConnectionModel.findOneAndUpdate(
      { organizationId: state.organizationId, userId: state.userId },
      {
        organizationId: state.organizationId,
        userId: state.userId,
        email,
        accessToken: tokens.access_token!,
        refreshToken: tokens.refresh_token!,
        expiresAt,
        scope: tokens.scope?.split(' ') || [],
        calendarId: 'primary', // Default to primary calendar
        syncEnabled: true,
        isActive: true,
      },
      { upsert: true, new: true }
    );

    // Redirect back to the app with success
    const redirectUrl = new URL(state.redirectUrl);
    redirectUrl.searchParams.set('google_calendar', 'connected');
    res.redirect(redirectUrl.toString());
  } catch (err: any) {
    console.error('Google Calendar callback error:', err);
    res.status(500).send(renderErrorPage(err.message || 'Google Calendar connection failed'));
  }
});

// DELETE /api/v1/calendar/google/disconnect - Disconnect Google Calendar for current user
router.delete('/disconnect', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    await googleCalendarService.disconnect(organizationId, userId);

    res.json({
      success: true,
      data: { message: 'Google Calendar disconnected successfully' },
    });
  } catch (err: any) {
    console.error('Google Calendar disconnect error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to disconnect Google Calendar' },
    });
  }
});

// POST /api/v1/calendar/google/sync - Bidirectional sync with Google Calendar for current user
router.post('/sync', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { fullSync = false, timeMin, timeMax } = req.body;

    // First, push all local events that haven't been synced to Google yet
    // Only push events created by this user
    const { EventModel } = await import('../models/schemas/event.schema');
    const unsyncedEvents = await EventModel.find({
      organizationId,
      createdBy: userId,
      googleCalendarEventId: { $exists: false },
      status: { $nin: ['cancelled'] },
    });

    let pushed = 0;
    const pushErrors: string[] = [];

    for (const event of unsyncedEvents) {
      try {
        await googleCalendarService.pushEventToGoogle(organizationId, userId, event._id.toString());
        pushed++;
      } catch (err: any) {
        console.error(`Failed to push event ${event._id} to Google:`, err.message);
        pushErrors.push(`${event.title}: ${err.message}`);
      }
    }

    // Then, pull events from Google Calendar
    const pullResult = await googleCalendarService.pullEventsFromGoogle(organizationId, userId, {
      fullSync,
      timeMin: timeMin ? new Date(timeMin) : undefined,
      timeMax: timeMax ? new Date(timeMax) : undefined,
      createdBy: userId,
    });

    res.json({
      success: true,
      data: {
        ...pullResult,
        pushed,
        pushErrors,
      },
    });
  } catch (err: any) {
    console.error('Google Calendar sync error:', err);

    let message = 'Failed to sync Google Calendar';
    let code = 'SYNC_ERROR';

    if (err.message === 'Google Calendar not connected') {
      message = 'Google Calendar is not connected. Please connect your Google Calendar first.';
      code = 'NOT_CONNECTED';
    } else if (err.code === 401 || err.message?.includes('invalid_grant')) {
      message = 'Google Calendar access has expired. Please disconnect and reconnect.';
      code = 'TOKEN_EXPIRED';
    } else if (err.code === 403) {
      message = 'Insufficient Google Calendar permissions. Please reconnect with full permissions.';
      code = 'INSUFFICIENT_PERMISSIONS';
    } else if (err.code === 429) {
      message = 'Google API rate limit exceeded. Please try again in a few minutes.';
      code = 'RATE_LIMITED';
    } else if (err.message) {
      message = err.message;
    }

    res.status(500).json({
      success: false,
      error: { message, code },
    });
  }
});

// POST /api/v1/calendar/google/push/:eventId - Push a single event to Google Calendar
router.post('/push/:eventId', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { eventId } = req.params;

    const result = await googleCalendarService.pushEventToGoogle(organizationId, userId, eventId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Google Calendar push error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to push event to Google Calendar' },
    });
  }
});

// POST /api/v1/calendar/google/webhook/setup - Set up push notifications for current user
router.post('/webhook/setup', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;

    // Construct webhook URL based on API URL
    const webhookUrl = `${config.apiUrl}/api/v1/calendar/google/webhook`;

    const result = await googleCalendarService.setupWebhook(organizationId, userId, webhookUrl);

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Google Calendar webhook setup error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to set up webhook' },
    });
  }
});

// POST /api/v1/calendar/google/webhook - Receive push notifications from Google (no auth)
router.post('/webhook', async (req: Request, res: Response): Promise<void> => {
  try {
    // Get headers from Google
    const channelId = req.headers['x-goog-channel-id'] as string;
    const resourceState = req.headers['x-goog-resource-state'] as string;

    console.log(`Google Calendar webhook: channel=${channelId}, state=${resourceState}`);

    // Acknowledge immediately (Google requires fast response)
    res.status(200).send('OK');

    // Only process actual changes (not sync messages)
    if (resourceState === 'sync') {
      return;
    }

    // Find the connection by channel ID
    const connection = await GoogleCalendarConnectionModel.findOne({
      webhookChannelId: channelId,
      isActive: true,
    });

    if (!connection) {
      console.warn('Webhook received for unknown channel:', channelId);
      return;
    }

    // Trigger sync for this user (async, don't wait)
    googleCalendarService.pullEventsFromGoogle(
      connection.organizationId.toString(),
      connection.userId.toString(),
      { createdBy: connection.userId.toString() }
    ).catch(err => {
      console.error('Webhook-triggered sync failed:', err);
    });
  } catch (err: any) {
    console.error('Google Calendar webhook error:', err);
    // Still return 200 to prevent Google from retrying
    res.status(200).send('OK');
  }
});

// POST /api/v1/calendar/google/meet-link - Generate a Google Meet link for current user
router.post('/meet-link', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;

    // Get the Google Calendar connection for this user
    const connection = await GoogleCalendarConnectionModel.findOne({
      organizationId,
      userId,
      isActive: true,
    });

    if (!connection) {
      res.status(400).json({
        success: false,
        error: { message: 'Google Calendar not connected', code: 'NOT_CONNECTED' },
      });
      return;
    }

    if (!connection.refreshToken) {
      res.status(400).json({
        success: false,
        error: { message: 'Google Calendar access has expired. Please reconnect.', code: 'TOKEN_EXPIRED' },
      });
      return;
    }

    // Create OAuth client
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
      }
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    // Create a temporary event with conference data to get a Meet link
    // We'll create and immediately delete it, keeping just the Meet link
    const tempEvent = await calendar.events.insert({
      calendarId: connection.calendarId || 'primary',
      conferenceDataVersion: 1,
      requestBody: {
        summary: 'Temporary event for Meet link',
        start: {
          dateTime: new Date().toISOString(),
          timeZone: 'UTC',
        },
        end: {
          dateTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          timeZone: 'UTC',
        },
        conferenceData: {
          createRequest: {
            requestId: `meet-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            conferenceSolutionKey: {
              type: 'hangoutsMeet',
            },
          },
        },
      },
    });

    // Extract the Meet link
    const meetLink = tempEvent.data.conferenceData?.entryPoints?.find(
      (ep) => ep.entryPointType === 'video'
    )?.uri || tempEvent.data.hangoutLink;

    if (!meetLink) {
      // Delete the temp event if no link was created
      if (tempEvent.data.id) {
        await calendar.events.delete({
          calendarId: connection.calendarId || 'primary',
          eventId: tempEvent.data.id,
        }).catch(() => {});
      }

      res.status(500).json({
        success: false,
        error: { message: 'Failed to generate Google Meet link' },
      });
      return;
    }

    // Delete the temporary event
    if (tempEvent.data.id) {
      await calendar.events.delete({
        calendarId: connection.calendarId || 'primary',
        eventId: tempEvent.data.id,
      }).catch((err) => {
        console.warn('Failed to delete temp event:', err.message);
      });
    }

    res.json({
      success: true,
      data: { meetLink },
    });
  } catch (err: any) {
    console.error('Google Meet link generation error:', err);

    let message = 'Failed to generate Google Meet link';
    if (err.code === 401 || err.message?.includes('invalid_grant')) {
      message = 'Google Calendar access has expired. Please disconnect and reconnect.';
    } else if (err.code === 403) {
      message = 'Insufficient permissions. Please reconnect Google Calendar with full permissions.';
    }

    res.status(500).json({
      success: false,
      error: { message },
    });
  }
});

// PATCH /api/v1/calendar/google/settings - Update sync settings for current user
router.patch('/settings', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { syncEnabled, calendarId } = req.body;

    const update: Record<string, any> = {};
    if (typeof syncEnabled === 'boolean') {
      update.syncEnabled = syncEnabled;
    }
    if (calendarId) {
      update.calendarId = calendarId;
    }

    await GoogleCalendarConnectionModel.updateOne(
      { organizationId, userId, isActive: true },
      update
    );

    res.json({
      success: true,
      data: { message: 'Settings updated' },
    });
  } catch (err: any) {
    console.error('Google Calendar settings error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to update settings' },
    });
  }
});

// Helper function to render error page
function renderErrorPage(message: string): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Google Calendar Connection Failed</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #0a0a0a; color: #fff; }
          .card { background: #18181b; padding: 40px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); text-align: center; max-width: 400px; border: 1px solid #27272a; }
          h1 { color: #ef4444; margin-bottom: 16px; font-size: 20px; }
          p { color: #a1a1aa; margin-bottom: 24px; line-height: 1.5; }
          a { color: #3b82f6; text-decoration: none; }
          a:hover { text-decoration: underline; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Connection Failed</h1>
          <p>${message}</p>
          <a href="javascript:window.close()">Close this window</a>
        </div>
      </body>
    </html>
  `;
}

export default router;
