import cron from 'node-cron';
import { config } from '../config';
import {
  processScheduledCampaigns,
  processOverdueInvoices,
  processScheduledWorkflows,
  processContactImports,
  processMonthlyCounterReset,
  processGmailSync,
} from './handlers';
import { processWorkflowSteps } from './handlers/workflowStepExecutor';
import { processAppointmentReminders } from './handlers/appointmentReminder.handler';
import { processImportJobs } from './handlers/imports/universalImport';

let campaignsRunning = false;
let overdueRunning = false;
let workflowsRunning = false;
let workflowStepsRunning = false;
let contactImportsRunning = false;
let universalImportsRunning = false;
let appointmentRemindersRunning = false;
let monthlyResetRunning = false;
let gmailSyncRunning = false;

/**
 * Start the cron job system. Safe to call multiple times (no-op if already started).
 * Disabled in test environment.
 */
export function startScheduler(): void {
  if (config.env === 'test') {
    return;
  }

  // Every minute: scheduled email campaigns (send when scheduledFor <= now)
  cron.schedule('* * * * *', () => {
    if (campaignsRunning) return;
    campaignsRunning = true;
    processScheduledCampaigns()
      .then((r) => {
        if (r.processed > 0 || r.errors.length > 0) {
          console.log('[cron] scheduledCampaigns:', { processed: r.processed, errors: r.errors.length });
        }
      })
      .catch((err) => console.error('[cron] scheduledCampaigns error:', err))
      .finally(() => {
        campaignsRunning = false;
      });
  });

  // Every 15 minutes: mark overdue invoices (sent/viewed/partial with dueDate < now)
  cron.schedule('*/15 * * * *', () => {
    if (overdueRunning) return;
    overdueRunning = true;
    processOverdueInvoices()
      .then((r) => {
        if (r.totalMarked > 0 || r.errors.length > 0) {
          console.log('[cron] overdueInvoices:', {
            orgsProcessed: r.orgsProcessed,
            totalMarked: r.totalMarked,
            errors: r.errors.length,
          });
        }
      })
      .catch((err) => console.error('[cron] overdueInvoices error:', err))
      .finally(() => {
        overdueRunning = false;
      });
  });

  // Every 5 minutes: scheduled workflows (placeholder for auto-starting instances)
  cron.schedule('*/5 * * * *', () => {
    if (workflowsRunning) return;
    workflowsRunning = true;
    processScheduledWorkflows()
      .then((r) => {
        if (r.templatesFound > 0 || r.instancesStarted > 0 || r.errors.length > 0) {
          console.log('[cron] scheduledWorkflows:', {
            templatesFound: r.templatesFound,
            instancesStarted: r.instancesStarted,
            errors: r.errors.length,
          });
        }
      })
      .catch((err) => console.error('[cron] scheduledWorkflows error:', err))
      .finally(() => {
        workflowsRunning = false;
      });
  });

  // Every 30 seconds: execute auto-run workflow steps
  cron.schedule('*/30 * * * * *', () => {
    if (workflowStepsRunning) {
      console.log('[cron] workflowSteps skipped - already running');
      return;
    }
    workflowStepsRunning = true;
    processWorkflowSteps()
      .then(() => {
        // Silent success is normal
      })
      .catch((err) => console.error('[cron] workflowSteps error:', err))
      .finally(() => {
        workflowStepsRunning = false;
      });
  });

  // Every 5 seconds: process contact import jobs (legacy - for contacts type only)
  cron.schedule('*/5 * * * * *', () => {
    if (contactImportsRunning) return;
    contactImportsRunning = true;
    processContactImports()
      .then((r) => {
        if (r.jobsProcessed > 0 || r.errors.length > 0) {
          console.log('[cron] contactImports:', {
            jobsProcessed: r.jobsProcessed,
            recordsProcessed: r.recordsProcessed,
            errors: r.errors.length,
          });
        }
      })
      .catch((err) => console.error('[cron] contactImports error:', err))
      .finally(() => {
        contactImportsRunning = false;
      });
  });

  // Every 5 seconds: process universal import jobs (all entity types)
  cron.schedule('*/5 * * * * *', () => {
    if (universalImportsRunning) return;
    universalImportsRunning = true;
    processImportJobs()
      .then((r) => {
        if (r.jobsProcessed > 0 || r.errors.length > 0) {
          console.log('[cron] universalImports:', {
            jobsProcessed: r.jobsProcessed,
            recordsProcessed: r.recordsProcessed,
            errors: r.errors.length,
          });
        }
      })
      .catch((err) => console.error('[cron] universalImports error:', err))
      .finally(() => {
        universalImportsRunning = false;
      });
  });

  // Every 15 minutes: process appointment reminders (24h, 2h, and follow-ups)
  cron.schedule('*/15 * * * *', () => {
    if (appointmentRemindersRunning) return;
    appointmentRemindersRunning = true;
    processAppointmentReminders()
      .then((r) => {
        const totalSent = r.reminders24h.sent + r.reminders2h.sent + r.followups.sent;
        const totalErrors = r.reminders24h.errors.length + r.reminders2h.errors.length + r.followups.errors.length;
        if (totalSent > 0 || totalErrors > 0) {
          console.log('[cron] appointmentReminders:', {
            '24h': { sent: r.reminders24h.sent, errors: r.reminders24h.errors.length },
            '2h': { sent: r.reminders2h.sent, errors: r.reminders2h.errors.length },
            followups: { sent: r.followups.sent, errors: r.followups.errors.length },
          });
        }
      })
      .catch((err) => console.error('[cron] appointmentReminders error:', err))
      .finally(() => {
        appointmentRemindersRunning = false;
      });
  });

  // Daily at midnight: reset monthly usage counters if needed
  cron.schedule('0 0 * * *', () => {
    if (monthlyResetRunning) return;
    monthlyResetRunning = true;
    processMonthlyCounterReset()
      .then((r) => {
        if (r.orgsReset > 0 || r.errors.length > 0) {
          console.log('[cron] monthlyCounterReset:', {
            orgsReset: r.orgsReset,
            errors: r.errors.length,
          });
        }
      })
      .catch((err) => console.error('[cron] monthlyCounterReset error:', err))
      .finally(() => {
        monthlyResetRunning = false;
      });
  });

  // Every minute: sync Gmail inboxes for all connected organizations
  cron.schedule('* * * * *', () => {
    if (gmailSyncRunning) return;
    gmailSyncRunning = true;
    processGmailSync()
      .then((r) => {
        if (r.totalSynced > 0 || r.errors.length > 0) {
          console.log('[cron] gmailSync:', {
            usersProcessed: r.usersProcessed,
            totalSynced: r.totalSynced,
            newContacts: r.totalNewContacts,
            errors: r.errors.length,
          });
        }
      })
      .catch((err) => console.error('[cron] gmailSync error:', err))
      .finally(() => {
        gmailSyncRunning = false;
      });
  });

  console.log(
    '[cron] Scheduler started: campaigns every 1m, overdue invoices every 15m, scheduled workflows every 5m, workflow steps every 30s, contact imports every 5s, universal imports every 5s, appointment reminders every 15m, gmail sync every 1m, monthly counter reset daily'
  );
}
