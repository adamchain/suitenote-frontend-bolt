import { InboundEmailModel, InboundEmailDocument } from '../models/schemas/inboundEmail.schema';
import { MessageModel } from '../models/schemas/message.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { notificationService } from './notification.service';
import type { PaginationParams } from '@standard/shared';

/**
 * Postmark Inbound Email Payload
 * @see https://postmarkapp.com/developer/webhooks/inbound-webhook
 */
export interface PostmarkInboundPayload {
  FromName?: string;
  MessageStream: string;
  From: string;
  FromFull: {
    Email: string;
    Name?: string;
  };
  To: string;
  ToFull: Array<{
    Email: string;
    Name?: string;
  }>;
  Cc?: string;
  CcFull?: Array<{
    Email: string;
    Name?: string;
  }>;
  Bcc?: string;
  BccFull?: Array<{
    Email: string;
    Name?: string;
  }>;
  OriginalRecipient: string;
  Subject: string;
  MessageID: string;
  ReplyTo?: string;
  MailboxHash?: string;
  Date: string;
  TextBody?: string;
  HtmlBody?: string;
  StrippedTextReply?: string;
  Tag?: string;
  Headers: Array<{
    Name: string;
    Value: string;
  }>;
  Attachments?: Array<{
    Name: string;
    Content: string; // Base64 encoded
    ContentType: string;
    ContentLength: number;
    ContentID?: string;
  }>;
}

interface InboundEmailQuery extends PaginationParams {
  organizationId: string;
  contactId?: string;
  status?: string;
}

class InboundEmailService {
  /**
   * Process an inbound email from Postmark webhook
   */
  async processInboundEmail(payload: PostmarkInboundPayload): Promise<InboundEmailDocument | null> {
    const senderEmail = payload.FromFull?.Email || payload.From;
    const recipientEmail = payload.ToFull?.[0]?.Email || payload.To;

    console.log(`[InboundEmail] Processing email from ${senderEmail} to ${recipientEmail}`);

    // Extract the mailbox hash if present (e.g., reply+{hash}@inbound.yourdomain.com)
    // This helps us identify which organization and original message this is replying to
    const mailboxHash = payload.MailboxHash;

    // Try to find the organization by:
    // 1. Mailbox hash (if we encoded org ID in it)
    // 2. Looking up the sender as a contact
    // 3. Looking up by the recipient domain

    let organizationId: string | null = null;
    let originalMessageId: string | null = null;
    let originalExternalId: string | null = null;
    let contactId: string | null = null;

    // Try to find by In-Reply-To or References headers (standard email threading)
    const headers = this.parseHeaders(payload.Headers);
    const inReplyTo = headers['in-reply-to']?.replace(/[<>]/g, '');
    const references = headers['references']?.split(/\s+/).map(r => r.replace(/[<>]/g, ''));

    // Look for original message by Postmark MessageID in headers
    if (inReplyTo) {
      const originalMessage = await MessageModel.findOne({ externalId: inReplyTo });
      if (originalMessage) {
        organizationId = originalMessage.organizationId.toString();
        originalMessageId = originalMessage._id.toString();
        originalExternalId = inReplyTo;
        contactId = originalMessage.contactId?.toString() || null;
      }
    }

    // If not found, check references
    if (!organizationId && references?.length) {
      for (const ref of references) {
        const originalMessage = await MessageModel.findOne({ externalId: ref });
        if (originalMessage) {
          organizationId = originalMessage.organizationId.toString();
          originalMessageId = originalMessage._id.toString();
          originalExternalId = ref;
          contactId = originalMessage.contactId?.toString() || null;
          break;
        }
      }
    }

    // Try to find contact by sender email
    if (!contactId && organizationId) {
      const contact = await ContactModel.findOne({
        organizationId,
        'attributes.email': senderEmail,
      });
      if (contact) {
        contactId = contact._id.toString();
      }
    }

    // If still no organization, try to find by sender email as a contact anywhere
    if (!organizationId) {
      const contact = await ContactModel.findOne({
        'attributes.email': senderEmail,
      });
      if (contact) {
        organizationId = contact.organizationId.toString();
        contactId = contact._id.toString();
      }
    }

    // If we still can't determine the organization, we can't process this email
    if (!organizationId) {
      console.log(`[InboundEmail] Could not determine organization for email from ${senderEmail}`);
      return null;
    }

    // Check for duplicate
    const existing = await InboundEmailModel.findOne({ messageId: payload.MessageID });
    if (existing) {
      console.log(`[InboundEmail] Duplicate email ${payload.MessageID}, skipping`);
      return existing;
    }

    // Create inbound email record
    const inboundEmail = await InboundEmailModel.create({
      organizationId,
      messageId: payload.MessageID,
      from: senderEmail,
      fromName: payload.FromName || payload.FromFull?.Name,
      to: recipientEmail,
      cc: payload.Cc,
      bcc: payload.Bcc,
      subject: payload.Subject,
      textBody: payload.TextBody,
      htmlBody: payload.HtmlBody,
      strippedTextReply: payload.StrippedTextReply,
      originalMessageId,
      originalExternalId,
      contactId,
      attachments: payload.Attachments?.map(att => ({
        name: att.Name,
        contentType: att.ContentType,
        contentLength: att.ContentLength,
        contentId: att.ContentID,
      })),
      status: 'received',
      headers,
      metadata: {
        date: payload.Date,
        tag: payload.Tag,
        messageStream: payload.MessageStream,
      },
    });

    // Update the original message to mark it as having a reply
    if (originalMessageId) {
      await MessageModel.findByIdAndUpdate(originalMessageId, {
        $set: { hasReply: true, lastReplyAt: new Date() },
      });
    }

    // Create a notification for the reply
    if (contactId) {
      const contact = await ContactModel.findById(contactId);
      const contactName = contact
        ? `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() || senderEmail
        : senderEmail;

      // Find users in the organization to notify (e.g., the original sender)
      if (originalMessageId) {
        const originalMessage = await MessageModel.findById(originalMessageId);
        if (originalMessage?.sentBy) {
          await notificationService.send({
            organizationId,
            userId: originalMessage.sentBy.toString(),
            type: 'email_reply' as any,
            title: 'Email Reply Received',
            message: `${contactName} replied to your email: "${payload.Subject}"`,
            entityType: 'inbound_email',
            entityId: inboundEmail._id.toString(),
            link: `/emails?view=inbox&id=${inboundEmail._id}`,
          });
        }
      }
    }

    // Mark as processed
    inboundEmail.status = 'processed';
    inboundEmail.processedAt = new Date();
    await inboundEmail.save();

    console.log(`[InboundEmail] Successfully processed email ${payload.MessageID}`);
    return inboundEmail;
  }

  private parseHeaders(headers: Array<{ Name: string; Value: string }>): Record<string, string> {
    const result: Record<string, string> = {};
    for (const header of headers || []) {
      result[header.Name.toLowerCase()] = header.Value;
    }
    return result;
  }

  /**
   * Get inbound emails for an organization
   */
  async getInboundEmails(query: InboundEmailQuery): Promise<{ emails: InboundEmailDocument[]; total: number }> {
    const {
      organizationId,
      contactId,
      status,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };
    if (contactId) filter.contactId = contactId;
    if (status) filter.status = status;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [emails, total] = await Promise.all([
      InboundEmailModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
        .populate('originalMessageId', 'subject sentBy createdAt')
        .exec(),
      InboundEmailModel.countDocuments(filter),
    ]);

    return { emails, total };
  }

  /**
   * Get a single inbound email
   */
  async getInboundEmailById(id: string, organizationId: string): Promise<InboundEmailDocument | null> {
    return InboundEmailModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('originalMessageId', 'subject body sentBy createdAt')
      .exec();
  }

  /**
   * Get conversation thread (original message + all replies)
   */
  async getConversationThread(
    organizationId: string,
    messageId: string
  ): Promise<{
    original: any;
    replies: InboundEmailDocument[];
  }> {
    const originalMessage = await MessageModel.findOne({
      _id: messageId,
      organizationId,
    })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('sentBy', 'firstName lastName email');

    if (!originalMessage) {
      return { original: null, replies: [] };
    }

    const replies = await InboundEmailModel.find({
      organizationId,
      originalMessageId: messageId,
    })
      .sort({ createdAt: 1 })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email');

    return { original: originalMessage, replies };
  }

  /**
   * Get replies for a contact
   */
  async getRepliesForContact(
    organizationId: string,
    contactId: string,
    limit: number = 50
  ): Promise<InboundEmailDocument[]> {
    return InboundEmailModel.find({ organizationId, contactId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('originalMessageId', 'subject')
      .exec();
  }

  /**
   * Get unread reply count
   */
  async getUnreadCount(organizationId: string): Promise<number> {
    return InboundEmailModel.countDocuments({
      organizationId,
      direction: 'inbound',
      readAt: { $exists: false },
    });
  }

  /**
   * Mark email as read
   */
  async markAsRead(
    organizationId: string,
    emailId: string,
    userId: string
  ): Promise<InboundEmailDocument | null> {
    return InboundEmailModel.findOneAndUpdate(
      { _id: emailId, organizationId },
      { readAt: new Date(), readBy: userId },
      { new: true }
    );
  }

  /**
   * Mark multiple emails as read
   */
  async markManyAsRead(
    organizationId: string,
    emailIds: string[],
    userId: string
  ): Promise<number> {
    const result = await InboundEmailModel.updateMany(
      { _id: { $in: emailIds }, organizationId, readAt: { $exists: false } },
      { readAt: new Date(), readBy: userId }
    );
    return result.modifiedCount;
  }

  /**
   * Mark all emails as read
   */
  async markAllAsRead(organizationId: string, userId: string): Promise<number> {
    const result = await InboundEmailModel.updateMany(
      { organizationId, direction: 'inbound', readAt: { $exists: false } },
      { readAt: new Date(), readBy: userId }
    );
    return result.modifiedCount;
  }
}

export const inboundEmailService = new InboundEmailService();
