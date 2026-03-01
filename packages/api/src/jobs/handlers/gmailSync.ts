import { GmailConnectionModel } from '../../models/schemas/gmailConnection.schema';
import { gmailService } from '../../services/gmail.service';

interface GmailSyncResult {
  usersProcessed: number;
  totalSynced: number;
  totalNewContacts: number;
  errors: string[];
}

/**
 * Process Gmail sync for all connected users
 * Runs every minute to keep emails up-to-date
 */
export async function processGmailSync(): Promise<GmailSyncResult> {
  const result: GmailSyncResult = {
    usersProcessed: 0,
    totalSynced: 0,
    totalNewContacts: 0,
    errors: [],
  };

  try {
    // Find all active Gmail connections
    const connections = await GmailConnectionModel.find({ isActive: true }).lean();

    if (connections.length === 0) {
      return result;
    }

    // Process each user's Gmail
    for (const connection of connections) {
      try {
        const orgId = connection.organizationId.toString();
        const userId = connection.userId.toString();

        // Sync recent emails - use newer_than to catch replies in threads
        // This catches new messages in all threads, not just inbox
        const syncResult = await gmailService.syncGmailMessages(orgId, userId, {
          maxResults: 50,
          query: 'newer_than:1d', // All messages from last 24 hours
        });

        result.usersProcessed++;
        result.totalSynced += syncResult.synced;
        result.totalNewContacts += syncResult.newContacts;

        if (syncResult.errors.length > 0) {
          result.errors.push(...syncResult.errors.map(e => `[${userId}] ${e}`));
        }

        if (syncResult.synced > 0) {
          console.log(`[gmailSync] User ${userId}: synced ${syncResult.synced} emails, ${syncResult.newContacts} new contacts`);
        }
      } catch (err: any) {
        const errorMsg = `User ${connection.userId}: ${err.message}`;
        console.error('[gmailSync] Error:', errorMsg);
        result.errors.push(errorMsg);

        // If token expired or invalid, mark connection as inactive
        if (err.message?.includes('expired') || err.message?.includes('invalid_grant')) {
          await GmailConnectionModel.updateOne(
            { _id: connection._id },
            { isActive: false }
          );
          console.log(`[gmailSync] Marked connection ${connection._id} as inactive due to auth error`);
        }
      }
    }
  } catch (err: any) {
    console.error('[gmailSync] Fatal error:', err);
    result.errors.push(`Fatal: ${err.message}`);
  }

  return result;
}
