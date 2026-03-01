/**
 * Monthly Counter Reset Job Handler
 *
 * Resets monthly usage counters (emails sent, SMS sent) at the start of each month.
 */

import { UsageCountersModel } from '../../models/schemas/usageCounters.schema';

interface ResetResult {
  orgsReset: number;
  errors: string[];
}

/**
 * Reset monthly usage counters for all organizations whose reset date has passed
 */
export async function processMonthlyCounterReset(): Promise<ResetResult> {
  const result: ResetResult = {
    orgsReset: 0,
    errors: [],
  };

  try {
    const now = new Date();

    // Find all counters where monthResetDate is null or has passed
    const countersToReset = await UsageCountersModel.find({
      $or: [
        { monthResetDate: { $exists: false } },
        { monthResetDate: null },
        { monthResetDate: { $lt: now } },
      ],
    });

    for (const counter of countersToReset) {
      try {
        // Calculate next reset date (1st of next month)
        const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

        // Reset monthly counters
        counter.emailsSentThisMonth = 0;
        counter.smsSentThisMonth = 0;
        counter.monthResetDate = nextMonth;

        await counter.save();
        result.orgsReset++;
      } catch (err: any) {
        result.errors.push(`Org ${counter.organizationId}: ${err.message}`);
      }
    }
  } catch (err: any) {
    result.errors.push(`Global error: ${err.message}`);
  }

  return result;
}
