import { Router, Request, Response } from 'express';
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import { getAuthUrl, getTokens, oauth2Client, setCredentials } from '../services/googleAuth.service';
import { GmailConnectionModel } from '../models/schemas/gmailConnection.schema';
import { gmailService, getThreads, getThreadMessages, getSentEmails, pinThread } from '../services/gmail.service';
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

// GET /api/v1/email/google/status - Check Gmail connection status (requires auth)
router.get('/status', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;

    const connection = await GmailConnectionModel.findOne({
      organizationId,
      userId,
      isActive: true,
    });

    if (!connection) {
      res.json({
        success: true,
        data: {
          connected: false,
        },
      });
      return;
    }

    res.json({
      success: true,
      data: {
        connected: true,
        email: connection.email,
        connectedAt: connection.createdAt,
        lastSyncAt: connection.lastSyncAt,
        emailSignature: connection.emailSignature || '',
      },
    });
  } catch (err: any) {
    console.error('Gmail status error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to get Gmail status' },
    });
  }
});

// GET /api/v1/email/google/connect - Start OAuth flow (requires auth)
router.get('/connect', authenticate, (req: Request, res: Response): void => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;

    // Get redirect URL from query (where to send user after OAuth)
    const redirectUrl = (req.query.redirect as string) || `${config.webUrl}/emails`;

    // Create a signed state token to prevent CSRF
    const state: OAuthState = {
      organizationId,
      userId,
      redirectUrl,
    };

    const stateToken = jwt.sign(state, STATE_SECRET, { expiresIn: '10m' });

    // Generate Google auth URL with state
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/gmail.modify',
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
    console.error('Gmail connect error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to generate auth URL' },
    });
  }
});

// GET /api/v1/email/google/callback - Handle OAuth callback (no auth - redirected from Google)
router.get('/callback', async (req: Request, res: Response): Promise<void> => {
  try {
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
    const tokens = await getTokens(code);
    setCredentials(tokens);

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

    console.log('CONNECTED EMAIL:', email);
    console.log('REFRESH TOKEN:', tokens.refresh_token ? 'present' : 'missing');

    // Calculate expiry date
    const expiresAt = tokens.expiry_date ? new Date(tokens.expiry_date) : new Date(Date.now() + 3600 * 1000);

    // Upsert the connection (one per user per organization)
    await GmailConnectionModel.findOneAndUpdate(
      { organizationId: state.organizationId, userId: state.userId },
      {
        organizationId: state.organizationId,
        userId: state.userId,
        email,
        accessToken: tokens.access_token!,
        refreshToken: tokens.refresh_token!,
        expiresAt,
        scope: tokens.scope?.split(' ') || [],
        isActive: true,
        connectedBy: state.userId,
      },
      { upsert: true, new: true }
    );

    // Trigger initial deep sync in the background (don't await - let it run async)
    // Fetch last 30 days of email history on first connection
    gmailService.syncGmailMessages(state.organizationId, state.userId, {
      maxResults: 500,
      query: 'newer_than:30d',
    }).then(result => {
      console.log(`[Gmail] Initial sync complete for user ${state.userId}: ${result.synced} emails synced`);
    }).catch(err => {
      console.error(`[Gmail] Initial sync failed for user ${state.userId}:`, err.message);
    });

    // Redirect back to the app with success
    const redirectUrl = new URL(state.redirectUrl);
    redirectUrl.searchParams.set('gmail', 'connected');
    res.redirect(redirectUrl.toString());
  } catch (err: any) {
    console.error('Gmail callback error:', err);
    res.status(500).send(renderErrorPage(err.message || 'Gmail connection failed'));
  }
});

// PUT /api/v1/email/google/signature - Update user's email signature (requires auth)
router.put('/signature', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { emailSignature } = req.body;

    if (typeof emailSignature !== 'string') {
      res.status(400).json({
        success: false,
        error: { message: 'emailSignature must be a string' },
      });
      return;
    }

    const connection = await GmailConnectionModel.findOneAndUpdate(
      { organizationId, userId, isActive: true },
      { emailSignature },
      { new: true }
    );

    if (!connection) {
      res.status(404).json({
        success: false,
        error: { message: 'Gmail not connected. Please connect your Gmail account first.' },
      });
      return;
    }

    res.json({
      success: true,
      data: {
        emailSignature: connection.emailSignature || '',
      },
    });
  } catch (err: any) {
    console.error('Gmail signature update error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to update email signature' },
    });
  }
});

// DELETE /api/v1/email/google/disconnect - Disconnect Gmail (requires auth)
router.delete('/disconnect', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;

    const result = await GmailConnectionModel.findOneAndDelete({ organizationId, userId });

    if (!result) {
      res.status(404).json({
        success: false,
        error: { message: 'No Gmail connection found' },
      });
      return;
    }

    // TODO: Revoke token with Google
    // await oauth2Client.revokeToken(result.accessToken);

    res.json({
      success: true,
      data: { message: 'Gmail disconnected successfully' },
    });
  } catch (err: any) {
    console.error('Gmail disconnect error:', err);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to disconnect Gmail' },
    });
  }
});

// POST /api/v1/email/google/sync - Sync Gmail messages (requires auth)
router.post('/sync', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { maxResults = 50, query = 'in:inbox' } = req.body;

    const result = await gmailService.syncGmailMessages(organizationId, userId, {
      maxResults,
      query,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail sync error:', err);

    // Provide more specific error messages
    let message = 'Failed to sync Gmail';
    let code = 'SYNC_ERROR';

    if (err.message === 'Gmail not connected') {
      message = 'Gmail is not connected. Please connect your Gmail account first.';
      code = 'NOT_CONNECTED';
    } else if (err.code === 401 || err.message?.includes('invalid_grant') || err.message?.includes('Token has been expired')) {
      message = 'Gmail access has expired. Please disconnect and reconnect your Gmail account.';
      code = 'TOKEN_EXPIRED';
    } else if (err.code === 403 || err.message?.includes('insufficientPermissions')) {
      message = 'Insufficient Gmail permissions. Please reconnect with full permissions.';
      code = 'INSUFFICIENT_PERMISSIONS';
    } else if (err.code === 429 || err.message?.includes('rateLimitExceeded')) {
      message = 'Gmail rate limit exceeded. Please try again in a few minutes.';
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

// GET /api/v1/email/google/inbox - Get inbox messages (requires auth)
router.get('/inbox', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const contactId = req.query.contactId as string | undefined;

    const result = await gmailService.getInboxMessages(organizationId, userId, {
      page,
      limit,
      contactId,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail inbox error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to get inbox' },
    });
  }
});

// POST /api/v1/email/google/send - Send email via Gmail (requires auth)
router.post('/send', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { to, subject, body, cc, bcc, replyTo, threadId, contactId } = req.body;

    if (!to || !subject || !body) {
      res.status(400).json({
        success: false,
        error: { message: 'Missing required fields: to, subject, body' },
      });
      return;
    }

    const result = await gmailService.sendGmailMessage(organizationId, userId, to, subject, body, {
      cc,
      bcc,
      replyTo,
      threadId,
      contactId,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail send error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to send email' },
    });
  }
});

// GET /api/v1/email/google/threads - Get email threads (requires auth)
router.get('/threads', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const contactId = req.query.contactId as string | undefined;

    const result = await getThreads(organizationId, userId, {
      page,
      limit,
      contactId,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail threads error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to get threads' },
    });
  }
});

// GET /api/v1/email/google/threads/:threadId - Get messages in a thread (requires auth)
router.get('/threads/:threadId', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { threadId } = req.params;

    const result = await getThreadMessages(organizationId, userId, threadId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail thread messages error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to get thread messages' },
    });
  }
});

// POST /api/v1/email/google/threads/:threadId/pin - Pin/unpin a thread (requires auth)
router.post('/threads/:threadId/pin', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const { threadId } = req.params;
    const { pinned } = req.body;

    if (typeof pinned !== 'boolean') {
      res.status(400).json({
        success: false,
        error: { message: 'pinned must be a boolean' },
      });
      return;
    }

    const result = await pinThread(organizationId, userId, threadId, pinned);

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail pin thread error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to pin/unpin thread' },
    });
  }
});

// GET /api/v1/email/google/sent - Get sent emails (requires auth)
router.get('/sent', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId;
    const userId = req.user!.userId;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const contactId = req.query.contactId as string | undefined;

    const result = await getSentEmails(organizationId, userId, {
      page,
      limit,
      contactId,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('Gmail sent emails error:', err);
    res.status(500).json({
      success: false,
      error: { message: err.message || 'Failed to get sent emails' },
    });
  }
});

// Helper function to render error page
function renderErrorPage(message: string): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Gmail Connection Failed</title>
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
