import { ServerClient, Models } from 'postmark';
import { config } from '../config';

let client: ServerClient | null = null;

function getClient(): ServerClient {
  if (!client) {
    if (!config.postmark.serverToken) {
      throw new Error('Postmark is not configured. Set POSTMARK_SERVER_TOKEN in your environment.');
    }
    client = new ServerClient(config.postmark.serverToken);
  }
  return client;
}

export interface EmailAttachment {
  name: string;
  content: string; // Base64 encoded content
  contentType: string;
  contentID?: string; // For inline attachments
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  htmlBody?: string;
  textBody?: string;
  messageStream?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export async function sendEmail(options: SendEmailOptions): Promise<{ messageId?: string }> {
  const { to, subject, htmlBody, textBody, messageStream = 'outbound', replyTo, attachments } = options;
  const c = getClient();

  console.log(`[EmailService] Sending email to: ${to}, subject: "${subject}"`);

  try {
    const emailPayload: any = {
      From: config.postmark.fromEmail,
      To: to,
      Subject: subject,
      HtmlBody: htmlBody ?? textBody ?? '',
      TextBody: textBody ?? (htmlBody ? htmlBody.replace(/<[^>]*>/g, '') : ''),
      MessageStream: messageStream,
      ReplyTo: replyTo,
      TrackOpens: true,
      TrackLinks: Models.LinkTrackingOptions.HtmlAndText,
    };

    // Add attachments if provided
    if (attachments && attachments.length > 0) {
      emailPayload.Attachments = attachments.map(att => ({
        Name: att.name,
        Content: att.content,
        ContentType: att.contentType,
        ContentID: att.contentID,
      }));
    }

    const result = await c.sendEmail(emailPayload);

    console.log(`[EmailService] Email sent successfully to: ${to}, messageId: ${result.MessageID}`);
    return { messageId: result.MessageID };
  } catch (error: any) {
    console.error(`[EmailService] Failed to send email to: ${to}, subject: "${subject}"`, {
      error: error.message,
      errorCode: error.code,
      statusCode: error.statusCode,
    });
    throw error;
  }
}

export const emailService = { sendEmail };
