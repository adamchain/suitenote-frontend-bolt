import { OrganizationModel } from '../../models/schemas/organization.schema';
import { financialService } from '../../services/financial.service';

/**
 * Mark invoices as overdue for all organizations (sent/viewed/partial with dueDate < now).
 * Runs every 15 minutes from the cron scheduler.
 */
export async function processOverdueInvoices(): Promise<{ orgsProcessed: number; totalMarked: number; errors: string[] }> {
  const orgIds = await OrganizationModel.find({ status: 'active' }).distinct('_id');
  const errors: string[] = [];
  let totalMarked = 0;

  for (const orgId of orgIds) {
    try {
      const count = await financialService.markOverdueInvoices(orgId.toString());
      totalMarked += count;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Org ${orgId}: ${msg}`);
      console.error('[cron] overdueInvoices: failed for org', orgId, err);
    }
  }

  return { orgsProcessed: orgIds.length, totalMarked, errors };
}
