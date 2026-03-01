import { google, gmail_v1 } from 'googleapis';
import mongoose from 'mongoose';
import { GmailConnectionModel } from '../models/schemas/gmailConnection.schema';
import { InboundEmailModel } from '../models/schemas/inboundEmail.schema';
import { EmailThreadPreferenceModel } from '../models/schemas/emailThreadPreference.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { parseEmailIdentity, extractContactName } from '../utils/emailParser';
import { config } from '../config';

// Create OAuth2 client
function createOAuth2Client() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri
  );
}

// Get authenticated Gmail client for a user
async function getGmailClient(organizationId: string, userId: string): Promise<gmail_v1.Gmail | null> {
  const connection = await GmailConnectionModel.findOne({
    organizationId,
    userId,
    isActive: true,
  });

  if (!connection) {
    return null;
  }

  if (!connection.refreshToken) {
    console.error('Gmail connection missing refresh token for user:', userId);
    // Mark connection as inactive since we can't refresh
    await GmailConnectionModel.updateOne(
      { _id: connection._id },
      { isActive: false }
    );
    throw new Error('Gmail access has expired. Please reconnect your Gmail account.');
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
      await GmailConnectionModel.updateOne(
        { _id: connection._id },
        {
          accessToken: tokens.access_token,
          expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : new Date(Date.now() + 3600 * 1000),
        }
      );
      console.log('Gmail token refreshed for user:', userId);
    }
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

// Get header value from message headers
function getHeader(headers: gmail_v1.Schema$MessagePartHeader[] | undefined, name: string): string | undefined {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || undefined;
}

// Decode base64url encoded content
function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(base64, 'base64').toString('utf-8');
}

// Extract body from message parts
function extractBody(payload: gmail_v1.Schema$MessagePart | undefined): { text?: string; html?: string } {
  if (!payload) return {};

  const result: { text?: string; html?: string } = {};

  // Direct body
  if (payload.body?.data) {
    const mimeType = payload.mimeType || '';
    const decoded = decodeBase64Url(payload.body.data);
    if (mimeType === 'text/plain') {
      result.text = decoded;
    } else if (mimeType === 'text/html') {
      result.html = decoded;
    }
  }

  // Multipart
  if (payload.parts) {
    for (const part of payload.parts) {
      const partBody = extractBody(part);
      if (partBody.text && !result.text) result.text = partBody.text;
      if (partBody.html && !result.html) result.html = partBody.html;
    }
  }

  return result;
}

/**
 * Find or create contact by email address
 *
 * IMPORTANT: Match by email ONLY, never by name.
 * Email is the unique identity for contacts.
 */
async function findOrCreateContact(
  organizationId: string,
  email: string,
  displayName?: string
): Promise<{ contactId: string; isNew: boolean }> {
  // Normalize email
  const normalizedEmail = email.toLowerCase().trim();

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Invalid email address for contact');
  }

  // Try to find existing contact by email ONLY
  const existingContact = await ContactModel.findOne({
    organizationId,
    'attributes.email': normalizedEmail,
  });

  if (existingContact) {
    // Optionally update name if contact has no name but we have one now
    if (displayName && (!existingContact.attributes.firstName || existingContact.attributes.firstName === 'Unknown')) {
      const { firstName, lastName } = extractContactName(normalizedEmail, displayName);
      await ContactModel.updateOne(
        { _id: existingContact._id },
        {
          'attributes.firstName': firstName,
          'attributes.lastName': lastName,
        }
      );
    }
    return { contactId: existingContact._id.toString(), isNew: false };
  }

  // Create new contact
  const { firstName, lastName } = extractContactName(normalizedEmail, displayName);

  const newContact = await ContactModel.create({
    organizationId,
    contactType: 'Lead', // Default type for auto-created contacts
    status: 'New', // Default status
    attributes: {
      firstName,
      lastName,
      email: normalizedEmail,
    },
  });

  console.log(`Auto-created contact for ${normalizedEmail}: ${newContact._id} (${firstName} ${lastName})`);
  return { contactId: newContact._id.toString(), isNew: true };
}

/**
 * Sync Gmail messages for a user
 *
 * Key behaviors:
 * - Uses Reply-To for contact matching when available (avoids system emails)
 * - Stores both From and Reply-To for reference
 * - Creates contacts using email as unique identifier
 */
export async function syncGmailMessages(
  organizationId: string,
  userId: string,
  options: {
    maxResults?: number;
    query?: string;
    syncAll?: boolean;
  } = {}
): Promise<{ synced: number; newContacts: number; errors: string[] }> {
  const gmail = await getGmailClient(organizationId, userId);
  if (!gmail) {
    throw new Error('Gmail not connected');
  }

  // Get connected email to determine message direction
  const connection = await GmailConnectionModel.findOne({ organizationId, userId, isActive: true });
  const connectedEmail = connection?.email?.toLowerCase();

  const { maxResults = 50, query = 'in:inbox', syncAll = false } = options;
  const errors: string[] = [];
  let synced = 0;
  let newContacts = 0;

  try {
    // Get message list
    const listResponse = await gmail.users.messages.list({
      userId: 'me',
      maxResults,
      q: query,
    });

    const messages = listResponse.data.messages || [];
    console.log(`Found ${messages.length} messages to sync`);

    for (const msg of messages) {
      if (!msg.id) continue;

      try {
        // Check if already synced
        const existing = await InboundEmailModel.findOne({
          userId,
          messageId: msg.id,
        });

        if (existing && !syncAll) {
          continue; // Skip already synced
        }

        // Get full message
        const fullMessage = await gmail.users.messages.get({
          userId: 'me',
          id: msg.id,
          format: 'full',
        });

        const headers = fullMessage.data.payload?.headers || [];
        const subject = getHeader(headers, 'Subject') || '(No subject)';
        const toRaw = getHeader(headers, 'To') || '';
        const date = getHeader(headers, 'Date');

        // Parse email identity using proper RFC-aware parser
        // This handles encoding, Reply-To priority, etc.
        const identity = await parseEmailIdentity(headers);
        const body = extractBody(fullMessage.data.payload);

        // Determine if this is an outbound (sent) or inbound message
        const isOutbound = connectedEmail && identity.fromEmail.toLowerCase() === connectedEmail;

        // For outbound messages, the contact is the recipient; for inbound, it's the sender
        let contactEmail: string;
        let contactName: string | undefined;

        if (isOutbound) {
          // Extract recipient email for contact matching
          const toMatch = toRaw.match(/<([^>]+@[^>]+)>/);
          contactEmail = toMatch ? toMatch[1].toLowerCase() : toRaw.split(',')[0].trim().toLowerCase();
          contactName = undefined; // Could parse from To header if needed
        } else {
          // Skip if we couldn't extract a valid contact email for inbound
          if (!identity.contactEmail) {
            console.warn(`Skipping message ${msg.id}: no valid contact email`);
            errors.push(`Message ${msg.id}: no valid contact email`);
            continue;
          }
          contactEmail = identity.contactEmail;
          contactName = identity.displayName;
        }

        // Find or create contact
        let contactId: string | undefined;
        if (contactEmail && contactEmail.includes('@')) {
          try {
            const { contactId: cId, isNew } = await findOrCreateContact(
              organizationId,
              contactEmail,
              contactName
            );
            contactId = cId;
            if (isNew) {
              newContacts++;
            }
          } catch (err) {
            console.warn(`Could not create contact for ${contactEmail}:`, err);
          }
        }

        // Parse the actual email timestamp from Gmail's internalDate (milliseconds since epoch)
        // or fall back to the Date header
        let emailReceivedAt: Date;
        if (fullMessage.data.internalDate) {
          emailReceivedAt = new Date(parseInt(fullMessage.data.internalDate, 10));
        } else if (date) {
          emailReceivedAt = new Date(date);
        } else {
          emailReceivedAt = new Date(); // Fallback to now
        }

        // Upsert the email
        await InboundEmailModel.findOneAndUpdate(
          { userId, messageId: msg.id },
          {
            organizationId,
            userId,
            messageId: msg.id,
            threadId: fullMessage.data.threadId, // Gmail thread ID for conversation grouping
            from: identity.fromEmail, // Store original From email
            fromName: identity.fromName, // Store original From name
            to: toRaw,
            subject,
            textBody: body.text,
            htmlBody: body.html,
            contactId,
            direction: isOutbound ? 'outbound' : 'inbound',
            status: isOutbound ? 'sent' : 'processed',
            processedAt: new Date(),
            receivedAt: emailReceivedAt, // Actual email timestamp
            metadata: {
              gmailId: msg.id,
              labelIds: fullMessage.data.labelIds,
              internalDate: fullMessage.data.internalDate,
              // Store Reply-To separately if different from From
              replyToEmail: identity.replyToEmail,
              // Store which email was used for contact matching
              contactMatchedBy: isOutbound ? 'to' : (identity.replyToEmail ? 'reply-to' : 'from'),
            },
          },
          { upsert: true, new: true }
        );

        synced++;
      } catch (err: any) {
        console.error(`Error syncing message ${msg.id}:`, err.message);
        errors.push(`Message ${msg.id}: ${err.message}`);
      }
    }

    // Update last sync time
    await GmailConnectionModel.updateOne(
      { organizationId, userId },
      { lastSyncAt: new Date() }
    );

    return { synced, newContacts, errors };
  } catch (err: any) {
    console.error('Gmail sync error:', err);
    throw err;
  }
}

// Get inbox messages for a user (from database)
export async function getInboxMessages(
  organizationId: string,
  userId: string,
  options: {
    page?: number;
    limit?: number;
    contactId?: string;
  } = {}
): Promise<{ emails: any[]; total: number }> {
  const { page = 1, limit = 50, contactId } = options;
  const skip = (page - 1) * limit;

  const query: any = { userId };
  if (contactId) {
    query.contactId = contactId;
  }

  const [emails, total] = await Promise.all([
    InboundEmailModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('contactId', 'attributes')
      .lean(),
    InboundEmailModel.countDocuments(query),
  ]);

  return { emails, total };
}

/**
 * Get threads (conversations) for a user
 * Groups emails by threadId and returns the latest message from each thread
 */
export async function getThreads(
  organizationId: string,
  userId: string,
  options: {
    page?: number;
    limit?: number;
    contactId?: string;
  } = {}
): Promise<{ threads: any[]; total: number }> {
  const { page = 1, limit = 50, contactId } = options;
  const skip = (page - 1) * limit;

  const matchStage: any = { userId: new mongoose.Types.ObjectId(userId) };
  if (contactId) {
    matchStage.contactId = new mongoose.Types.ObjectId(contactId);
  }

  // Get all pinned thread IDs for this user
  const pinnedPrefs = await EmailThreadPreferenceModel.find({
    userId: new mongoose.Types.ObjectId(userId),
    pinned: true,
  }).select('threadId pinnedAt').lean();

  const pinnedThreadIds = new Set(pinnedPrefs.map(p => p.threadId));
  const pinnedAtMap = new Map(pinnedPrefs.map(p => [p.threadId, p.pinnedAt]));

  // Limit total threads to prevent memory issues
  const MAX_THREADS = 1000;

  // Aggregate to group by threadId
  // Sort by receivedAt (actual email time) instead of createdAt (sync time)
  const pipeline: any[] = [
    { $match: matchStage },
    { $sort: { receivedAt: 1 } }, // Sort messages within thread by received time
    {
      $group: {
        _id: '$threadId',
        lastMessage: { $last: '$$ROOT' },
        firstMessage: { $first: '$$ROOT' },
        messageCount: { $sum: 1 },
        lastMessageAt: { $max: { $ifNull: ['$receivedAt', '$createdAt'] } },
        // Thread is unread if any inbound message has no readAt
        hasUnread: {
          $max: {
            $cond: [
              { $and: [{ $eq: ['$direction', 'inbound'] }, { $eq: [{ $ifNull: ['$readAt', null] }, null] }] },
              1,
              0
            ]
          }
        },
        participants: { $addToSet: '$from' },
      },
    },
    { $sort: { lastMessageAt: -1 } },
    { $limit: MAX_THREADS }, // Limit to prevent memory issues
  ];

  const [allThreads, countResult] = await Promise.all([
    InboundEmailModel.aggregate(pipeline).allowDiskUse(true),
    InboundEmailModel.aggregate([
      { $match: matchStage },
      { $group: { _id: '$threadId' } },
      { $count: 'total' },
    ]).allowDiskUse(true),
  ]);

  const total = countResult[0]?.total || 0;

  // Add pinned status and sort: pinned threads first (by pinnedAt), then unpinned (by lastMessageAt)
  const threadsWithPinned = allThreads.map(thread => ({
    ...thread,
    pinned: pinnedThreadIds.has(thread._id),
    pinnedAt: pinnedAtMap.get(thread._id) || null,
  }));

  // Sort: pinned first (most recently pinned first), then unpinned by lastMessageAt
  threadsWithPinned.sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    if (a.pinned && b.pinned) {
      // Both pinned: sort by pinnedAt (most recent first)
      return (b.pinnedAt?.getTime() || 0) - (a.pinnedAt?.getTime() || 0);
    }
    // Both unpinned: sort by lastMessageAt
    return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
  });

  // Apply pagination after sorting
  const paginatedThreads = threadsWithPinned.slice(skip, skip + limit);

  // Populate contact info for each thread
  const populatedThreads = await Promise.all(
    paginatedThreads.map(async (thread) => {
      const contact = thread.lastMessage.contactId
        ? await ContactModel.findById(thread.lastMessage.contactId).select('attributes').lean()
        : null;

      return {
        threadId: thread._id,
        subject: thread.firstMessage.subject,
        snippet: thread.lastMessage.textBody?.substring(0, 100) || '',
        messageCount: thread.messageCount,
        lastMessageAt: thread.lastMessageAt,
        hasUnread: thread.hasUnread === 1,
        lastMessage: {
          ...thread.lastMessage,
          contact,
        },
        contact,
        participants: thread.participants,
        pinned: thread.pinned,
        pinnedAt: thread.pinnedAt,
      };
    })
  );

  return { threads: populatedThreads, total };
}

/**
 * Get all messages in a specific thread
 */
export async function getThreadMessages(
  organizationId: string,
  userId: string,
  threadId: string
): Promise<{ messages: any[]; contact: any }> {
  const messages = await InboundEmailModel.find({
    userId,
    threadId,
  })
    .sort({ receivedAt: 1, createdAt: 1 }) // Sort by actual email time, oldest first
    .populate('contactId', 'attributes')
    .lean();

  // Get the contact from the first inbound message
  const inboundMessage = messages.find((m) => m.direction === 'inbound');
  const contact = inboundMessage?.contactId || null;

  return { messages, contact };
}

// Send email via Gmail
export async function sendGmailMessage(
  organizationId: string,
  userId: string,
  to: string,
  subject: string,
  body: string,
  options: {
    cc?: string;
    bcc?: string;
    replyTo?: string;
    threadId?: string;
    contactId?: string;
  } = {}
): Promise<{ messageId: string; threadId: string }> {
  const gmail = await getGmailClient(organizationId, userId);
  if (!gmail) {
    throw new Error('Gmail not connected');
  }

  const connection = await GmailConnectionModel.findOne({ organizationId, userId, isActive: true });
  if (!connection) {
    throw new Error('Gmail not connected');
  }

  // If replying to a thread, get the original message headers for proper threading
  let inReplyTo: string | undefined;
  let references: string | undefined;

  if (options.threadId) {
    try {
      // Get the last message in the thread to get its Message-ID for threading headers
      const lastMessage = await InboundEmailModel.findOne({
        userId,
        threadId: options.threadId,
      }).sort({ receivedAt: -1, createdAt: -1 }).lean();

      if (lastMessage?.metadata?.gmailId) {
        // Fetch the original message from Gmail to get its Message-ID header
        const originalMsg = await gmail.users.messages.get({
          userId: 'me',
          id: lastMessage.metadata.gmailId as string,
          format: 'metadata',
          metadataHeaders: ['Message-ID', 'References'],
        });

        const headers = originalMsg.data.payload?.headers || [];
        const messageIdHeader = getHeader(headers, 'Message-ID');
        const referencesHeader = getHeader(headers, 'References');

        if (messageIdHeader) {
          inReplyTo = messageIdHeader;
          // Build References header: existing references + the message we're replying to
          references = referencesHeader
            ? `${referencesHeader} ${messageIdHeader}`
            : messageIdHeader;
          console.log('Threading headers set:', { inReplyTo, references, threadId: options.threadId });
        }
      } else {
        console.warn('Last message has no gmailId in metadata:', lastMessage?._id);
      }
    } catch (err) {
      console.warn('Could not fetch original message headers for threading:', err);
      // Continue without threading headers - email will still be sent
    }
  } else {
    console.log('No threadId provided, sending as new conversation');
  }

  // Get user's email signature from their Gmail connection
  const emailSignature = connection.emailSignature || '';

  // Append user's signature if it exists, then add Suitenote signature
  const suitenoteSignature = '<span style="font-size: 11px; color: #888;">Email sent via <a href="https://www.suitenote.com" style="color: #888;">Suitenote.com</a></span>';

  let bodyWithSignature: string;
  if (emailSignature) {
    // User has signature: body + -- + user signature + suitenote signature
    bodyWithSignature = `${body}<br><br>--<br>${emailSignature}<br><br>${suitenoteSignature}`;
  } else {
    // No user signature: body + -- + suitenote signature
    bodyWithSignature = `${body}<br><br>--<br>${suitenoteSignature}`;
  }

  // Build email headers (filter out empty optional headers)
  const headers = [
    `From: ${connection.email}`,
    `To: ${to}`,
    options.cc ? `Cc: ${options.cc}` : null,
    options.bcc ? `Bcc: ${options.bcc}` : null,
    `Subject: ${subject}`,
    // Add threading headers if this is a reply
    inReplyTo ? `In-Reply-To: ${inReplyTo}` : null,
    references ? `References: ${references}` : null,
    'Content-Type: text/html; charset=utf-8',
    'MIME-Version: 1.0',
  ].filter((h): h is string => h !== null);

  // MIME format requires blank line between headers and body
  const email = headers.join('\r\n') + '\r\n\r\n' + bodyWithSignature;
  const encodedEmail = Buffer.from(email).toString('base64url');

  const response = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedEmail,
      threadId: options.threadId,
    },
  });

  const messageId = response.data.id || '';
  const threadId = response.data.threadId || '';

  // Find or create contact for recipient if not provided
  let contactId = options.contactId;
  if (!contactId) {
    try {
      const result = await findOrCreateContact(organizationId, to);
      contactId = result.contactId;
    } catch (err) {
      console.warn('Could not create contact for recipient:', err);
    }
  }

  // Store sent email in the same collection for unified threading
  const sentAt = new Date();
  await InboundEmailModel.create({
    organizationId,
    userId,
    messageId,
    threadId,
    from: connection.email,
    fromName: connection.email.split('@')[0], // Could be improved with user's name
    to,
    cc: options.cc,
    subject,
    textBody: bodyWithSignature.replace(/<[^>]*>/g, ''), // Strip HTML for text version
    htmlBody: bodyWithSignature,
    contactId,
    direction: 'outbound',
    status: 'sent',
    processedAt: sentAt,
    receivedAt: sentAt, // Use same timestamp for sent emails
    metadata: {
      gmailId: messageId,
      sentAt: sentAt.toISOString(),
    },
  });

  // Increment email usage counter
  await UsageCountersModel.updateOne(
    { organizationId },
    { $inc: { emailsSentThisMonth: 1 } },
    { upsert: true }
  );

  return { messageId, threadId };
}

/**
 * Get sent emails from the database
 * Returns emails that were sent via Gmail (direction: outbound)
 */
export async function getSentEmails(
  organizationId: string,
  userId: string,
  options: {
    page?: number;
    limit?: number;
    contactId?: string;
  } = {}
): Promise<{ emails: any[]; total: number }> {
  const { page = 1, limit = 50, contactId } = options;
  const skip = (page - 1) * limit;

  const query: any = {
    userId,
    direction: 'outbound',
  };

  if (contactId) {
    query.contactId = contactId;
  }

  const [emails, total] = await Promise.all([
    InboundEmailModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('contactId', 'attributes')
      .lean(),
    InboundEmailModel.countDocuments(query),
  ]);

  return { emails, total };
}

/**
 * Pin or unpin an email thread
 */
export async function pinThread(
  organizationId: string,
  userId: string,
  threadId: string,
  pinned: boolean
): Promise<{ pinned: boolean; pinnedAt: Date | null }> {
  const result = await EmailThreadPreferenceModel.findOneAndUpdate(
    {
      organizationId: new mongoose.Types.ObjectId(organizationId),
      userId: new mongoose.Types.ObjectId(userId),
      threadId,
    },
    {
      $set: {
        pinned,
        pinnedAt: pinned ? new Date() : null,
      },
      $setOnInsert: {
        organizationId: new mongoose.Types.ObjectId(organizationId),
        userId: new mongoose.Types.ObjectId(userId),
        threadId,
      },
    },
    {
      upsert: true,
      new: true,
    }
  );

  return {
    pinned: result.pinned,
    pinnedAt: result.pinnedAt || null,
  };
}

export const gmailService = {
  syncGmailMessages,
  getInboxMessages,
  getSentEmails,
  sendGmailMessage,
  getGmailClient,
  getThreads,
  getThreadMessages,
  pinThread,
};
