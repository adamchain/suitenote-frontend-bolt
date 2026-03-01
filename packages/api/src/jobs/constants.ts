/**
 * Actor used in audit logs when cron runs actions (no real user).
 */
export const CRON_ACTOR_ID = 'cron';
export const CRON_ACTOR_TYPE = 'system' as const;
