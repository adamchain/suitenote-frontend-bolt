import { Router, Request, Response, NextFunction } from 'express';
import { communicationService } from '../services/communication.service';
import { broadcastService } from '../services/broadcast.service';
import { inboundEmailService, PostmarkInboundPayload } from '../services/inboundEmail.service';

const router = Router();

/**
 * Postmark Webhook Handler
 *
 * Postmark sends webhooks for various email events. Set up webhooks in your
 * Postmark dashboard at: https://account.postmarkapp.com/servers/{server}/streams/{stream}/webhooks
 *
 * Point the webhook URL to: https://your-api-domain.com/api/v1/webhooks/postmark
 *
 * Supported events:
 * - Delivery: Email was delivered to recipient's mail server
 * - Open: Recipient opened the email (requires tracking enabled)
 * - Click: Recipient clicked a link in the email
 * - Bounce: Email bounced (hard or soft)
 * - SpamComplaint: Recipient marked as spam
 */

interface PostmarkWebhookPayload {
  RecordType: 'Delivery' | 'Open' | 'Click' | 'Bounce' | 'SpamComplaint' | 'SubscriptionChange';
  MessageID: string;
  Recipient: string;
  Tag?: string;
  DeliveredAt?: string;
  ReceivedAt?: string;
  // Open event fields
  FirstOpen?: boolean;
  // Click event fields
  OriginalLink?: string;
  // Bounce event fields
  Type?: string; // HardBounce, SoftBounce, etc.
  TypeCode?: number;
  Description?: string;
  BouncedAt?: string;
  // Metadata we may have attached
  Metadata?: Record<string, string>;
}

router.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const payload = req.body as PostmarkWebhookPayload;

      console.log(`[Postmark Webhook] Received ${payload.RecordType} for MessageID: ${payload.MessageID}`);

      const messageId = payload.MessageID;
      if (!messageId) {
        res.status(200).json({ received: true, message: 'No MessageID provided' });
        return;
      }

      switch (payload.RecordType) {
        case 'Delivery':
          await communicationService.updateMessageStatusByExternalId(messageId, 'delivered');
          // Also update broadcast recipient if applicable
          await broadcastService.updateRecipientByExternalId(messageId, {
            status: 'delivered',
            deliveredAt: payload.DeliveredAt ? new Date(payload.DeliveredAt) : new Date(),
          });
          break;

        case 'Open':
          // Only update to 'read' status, don't downgrade from 'clicked'
          const openedMessage = await communicationService.updateMessageStatusByExternalId(messageId, 'read');
          // Update broadcast recipient
          await broadcastService.updateRecipientByExternalId(messageId, {
            status: 'opened',
            openedAt: payload.ReceivedAt ? new Date(payload.ReceivedAt) : new Date(),
            incrementOpenCount: true,
          });
          break;

        case 'Click':
          // Track the click
          await broadcastService.updateRecipientByExternalId(messageId, {
            status: 'clicked',
            clickedAt: payload.ReceivedAt ? new Date(payload.ReceivedAt) : new Date(),
            incrementClickCount: true,
            clickedLink: payload.OriginalLink,
          });
          break;

        case 'Bounce':
          const bounceReason = payload.Description || `${payload.Type} (Code: ${payload.TypeCode})`;
          await communicationService.updateMessageStatusByExternalId(messageId, 'bounced', bounceReason);
          await broadcastService.updateRecipientByExternalId(messageId, {
            status: 'bounced',
            failedAt: payload.BouncedAt ? new Date(payload.BouncedAt) : new Date(),
          });
          break;

        case 'SpamComplaint':
          await communicationService.updateMessageStatusByExternalId(messageId, 'failed', 'Marked as spam');
          await broadcastService.updateRecipientByExternalId(messageId, {
            status: 'unsubscribed',
          });
          break;

        default:
          console.log(`[Postmark Webhook] Unhandled event type: ${payload.RecordType}`);
      }

      // Always return 200 to acknowledge receipt
      res.status(200).json({ received: true });
    } catch (error) {
      console.error('[Postmark Webhook] Error processing webhook:', error);
      // Still return 200 to prevent Postmark from retrying
      res.status(200).json({ received: true, error: 'Processing error' });
    }
  }
);

/**
 * Postmark Inbound Email Webhook
 *
 * Set up inbound processing in Postmark:
 * 1. Go to Servers → Your Server → Message Streams → Inbound
 * 2. Configure the inbound domain (e.g., inbound.yourdomain.com)
 * 3. Set the webhook URL to: https://your-api-domain.com/api/v1/webhooks/postmark/inbound
 *
 * When someone replies to an email sent from your app, Postmark will forward it here.
 */
router.post(
  '/inbound',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const payload = req.body as PostmarkInboundPayload;

      console.log(`[Postmark Inbound] Received email from ${payload.From} - Subject: ${payload.Subject}`);

      // Process the inbound email
      const result = await inboundEmailService.processInboundEmail(payload);

      if (result) {
        console.log(`[Postmark Inbound] Successfully processed email ${payload.MessageID}`);
        res.status(200).json({ received: true, processed: true, id: result._id });
      } else {
        console.log(`[Postmark Inbound] Could not process email ${payload.MessageID} - no matching organization`);
        res.status(200).json({ received: true, processed: false, reason: 'No matching organization' });
      }
    } catch (error) {
      console.error('[Postmark Inbound] Error processing inbound email:', error);
      // Still return 200 to prevent Postmark from retrying
      res.status(200).json({ received: true, error: 'Processing error' });
    }
  }
);

export default router;
