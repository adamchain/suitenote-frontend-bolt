import { BroadcastCampaignModel } from '../../models/schemas/broadcastCampaign.schema';
import { broadcastService } from '../../services/broadcast.service';
import { CRON_ACTOR_ID, CRON_ACTOR_TYPE } from '../constants';

/**
 * Find campaigns with status=scheduled and scheduledFor <= now, and send them.
 * Runs every minute from the cron scheduler.
 */
export async function processScheduledCampaigns(): Promise<{ processed: number; errors: string[] }> {
  const now = new Date();
  const campaigns = await BroadcastCampaignModel.find({
    status: 'scheduled',
    scheduledFor: { $lte: now },
  }).lean();

  const errors: string[] = [];
  let processed = 0;

  for (const campaign of campaigns) {
    try {
      await broadcastService.sendCampaignNow(
        campaign._id.toString(),
        campaign.organizationId.toString(),
        CRON_ACTOR_ID,
        CRON_ACTOR_TYPE
      );
      processed++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Campaign ${campaign._id}: ${msg}`);
      console.error('[cron] scheduledCampaigns: failed to send campaign', campaign._id, err);
    }
  }

  return { processed, errors };
}
