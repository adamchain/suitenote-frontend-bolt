# Stripe Subscription Configuration Audit

**Date:** February 2026
**Status:** FIXED - Critical Issues Resolved

---

## Executive Summary

After reviewing the Stripe configuration and subscription enforcement code, **several critical gaps** were identified. The subscription service has well-designed methods (`canAddUser()`, `hasActiveSubscription()`) but **they are never called** in the application routes. This means plan limits are not enforced.

---

## Subscription Tiers Defined

| Plan | Price | User Limit | Trial | Notes |
|------|-------|------------|-------|-------|
| **Launch** | $29/month (flat) | 2 users | 14 days | Entry-level |
| **Business** | $29/user/month | Unlimited | 14 days | Per-seat pricing |
| **Enterprise** | $49/user/month | Unlimited | None | Min 50 users (not enforced) |

**Source:** `packages/api/src/services/subscription.service.ts:36-40`

```typescript
const PLAN_LIMITS: Record<PlanId, { maxUsers: number; trialDays: number }> = {
  launch: { maxUsers: 2, trialDays: 14 },
  business: { maxUsers: Infinity, trialDays: 14 },
  enterprise: { maxUsers: Infinity, trialDays: 0 },
};
```

---

## Global Usage Limits Defined

| Resource | Limit | Enforced? |
|----------|-------|-----------|
| Internal Users | 20 per org | Yes (global) |
| Contacts | 30,000 per org | Yes |
| Storage | 10 GB per org | Yes |
| Emails/Month | 5,000 | Yes |
| SMS/Month | 500 | Yes |
| Workflow Templates | 10 | **No** |

**Source:** `packages/shared/src/types/index.ts:1473-1480`

---

## Critical Issues

### Issue #1: Plan User Limits NOT Enforced

**Severity:** Critical

**Problem:** The `canAddUser()` method exists in `subscription.service.ts:634-664` but is **never called** anywhere in the codebase.

**Evidence:**
```bash
$ grep -r "canAddUser" packages/api/src/
# Only found in subscription.service.ts definition - never imported or called
```

**Impact:**
- Launch plan customers can add unlimited users (should be limited to 2)
- No revenue protection for per-seat plans
- Users bypass paywall

**Current Code (user.routes.ts:83-102):**
```typescript
router.post('/', requireAuth, requireCapability('manage_users'), ...,
  async (req, res, next) => {
    const user = await userService.create({...}); // No subscription check!
    sendCreated(res, user);
  }
);
```

**Fix Required:**
```typescript
router.post('/', requireAuth, requireCapability('manage_users'), ...,
  async (req, res, next) => {
    // ADD THIS CHECK:
    const canAdd = await subscriptionService.canAddUser(req.auth.organizationId);
    if (!canAdd.allowed) {
      throw new LimitExceededError(canAdd.reason);
    }

    const user = await userService.create({...});
    sendCreated(res, user);
  }
);
```

---

### Issue #2: Subscription Status NOT Validated

**Severity:** Critical

**Problem:** The `hasActiveSubscription()` method exists but is never used to gate features.

**Evidence:**
```bash
$ grep -r "hasActiveSubscription" packages/api/src/
# Only found in subscription.service.ts definition - never called in routes/middleware
```

**Impact:**
- Organizations with canceled/past_due subscriptions can still use all features
- No enforcement of trial period after expiration
- Revenue loss from non-paying customers

**Current State:**
- Trial status endpoint shows banner but doesn't block access
- Banner is dismissible daily
- No middleware prevents feature access

**Fix Required:** Create subscription validation middleware:
```typescript
// middleware/requireSubscription.ts
export const requireActiveSubscription = async (req, res, next) => {
  const hasActive = await subscriptionService.hasActiveSubscription(req.auth.organizationId);
  if (!hasActive) {
    throw new PaymentRequiredError('Active subscription required');
  }
  next();
};
```

---

### Issue #3: Global Limits Applied to ALL Plans

**Severity:** Medium

**Problem:** `USAGE_LIMITS` applies uniformly to all plans. Launch plan gets same limits as Enterprise.

**Current Limits (same for all plans):**
- 20 users (Launch should be 2)
- 30,000 contacts (Launch should have lower limit)
- 10 GB storage (Launch should have lower limit)

**Fix Required:** Per-plan limit configuration:
```typescript
const PLAN_USAGE_LIMITS = {
  launch: {
    maxUsers: 2,
    maxContacts: 1000,
    maxStorageBytes: 5 * 1024 * 1024 * 1024, // 5 GB
    maxEmailsPerMonth: 1000,
  },
  business: {
    maxUsers: Infinity,
    maxContacts: 30000,
    maxStorageBytes: 50 * 1024 * 1024 * 1024, // 50 GB
    maxEmailsPerMonth: 10000,
  },
  enterprise: {
    maxUsers: Infinity,
    maxContacts: Infinity,
    maxStorageBytes: Infinity,
    maxEmailsPerMonth: Infinity,
  },
};
```

---

### Issue #4: Free Trial Not Enforced After Expiration

**Severity:** Medium

**Problem:** Trial period (7 days) shows a dismissible banner but doesn't block access.

**Current Flow:**
1. Org created → `freeTrialStartDate` set
2. Trial status endpoint calculates `daysRemaining`
3. Banner shown to user (dismissible daily)
4. Trial expires → **Nothing happens**, user continues using app

**Fix Required:**
- Add middleware to check trial status on protected routes
- Block feature access after trial expires without subscription
- Show hard paywall, not dismissible banner

---

### Issue #5: Monthly Counters Never Reset

**Severity:** Medium

**Problem:** `monthResetDate` field exists on UsageCounters but `checkAndResetMonthly()` is never called.

**Location:** `packages/api/src/models/schemas/usageCounters.schema.ts`

```typescript
checkAndResetMonthly(): boolean {
  const now = new Date();
  if (!this.monthResetDate || now > this.monthResetDate) {
    // Reset monthly counters
    this.emailsSentThisMonth = 0;
    this.smsSentThisMonth = 0;
    // Set next reset date
    this.monthResetDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return true;
  }
  return false;
}
```

**Impact:** Email/SMS limits may never reset, blocking users permanently after reaching limit.

**Fix Required:** Add cron job or call in email/SMS services before checking limits.

---

### Issue #6: Workflow Template Limits Never Checked

**Severity:** Low

**Problem:** `maxWorkflowTemplates: 10` defined but never validated.

**Evidence:** No grep results for workflow template limit checks.

**Fix Required:** Add limit check in workflow template creation service.

---

## What's Working Correctly

| Feature | Status | Location |
|---------|--------|----------|
| Storage limit enforcement | **Working** | `file.service.ts:156-164` |
| Contact limit enforcement | **Working** | `contact.service.ts:51-56` |
| Email/SMS monthly limits | **Working** | `communication.service.ts:169-180` |
| Stripe webhook handling | **Working** | `stripe.routes.ts:762-852` |
| Subscription sync to org | **Working** | `subscription.service.ts:450-485` |
| Quantity updates (seats) | **Working** | `subscription.service.ts:260-285` |
| Plan changes with proration | **Working** | `subscription.service.ts:290-329` |
| Billing portal | **Working** | `subscription.service.ts:240-255` |

---

## User Count Tracking Flow

**How it SHOULD work:**

```
User Creation Request
        ↓
[1] Check subscription.canAddUser() ← NOT HAPPENING
        ↓
[2] Check USAGE_LIMITS.maxInternalUsers ← Working (global limit)
        ↓
[3] Create user
        ↓
[4] Increment UsageCounters.activeUsers ← Working
```

**Current implementation skips step [1]**, meaning:
- Launch plan can have 20 users instead of 2
- Business/Enterprise don't track seats against Stripe quantity

---

## Recommended Fixes (Priority Order)

### P0 - Critical (Revenue Impact)

1. **Add subscription check before user creation**
   - File: `packages/api/src/routes/user.routes.ts:83-102`
   - Import and call `subscriptionService.canAddUser()`
   - Return 402 Payment Required if not allowed

2. **Create subscription validation middleware**
   - New file: `packages/api/src/middleware/subscription.ts`
   - Check `hasActiveSubscription()` on protected routes
   - Apply to all feature routes (contacts, files, calendar, etc.)

3. **Enforce trial expiration**
   - Modify trial-status logic to block access, not just show banner
   - Add middleware to check trial status

### P1 - High (Data Integrity)

4. **Implement per-plan usage limits**
   - Create `PLAN_USAGE_LIMITS` configuration
   - Update limit checks to use plan-specific values
   - Update Launch plan to have reduced limits

5. **Add monthly counter reset job**
   - Add cron job to scheduler
   - Reset `emailsSentThisMonth` and `smsSentThisMonth` on 1st of month

### P2 - Medium

6. **Add workflow template limit check**
   - Check count before creating new templates
   - Throw `LimitExceededError` when exceeded

7. **Sync Stripe quantity with actual user count**
   - When adding users on Business/Enterprise plans
   - Auto-update Stripe subscription quantity
   - Apply prorations

### P3 - Low

8. **Enforce Enterprise 50-user minimum**
   - Validate at checkout time
   - Prevent Enterprise plan purchase with fewer seats

---

## Files to Modify

| File | Changes Required |
|------|------------------|
| `routes/user.routes.ts` | Add `canAddUser()` check before create |
| `middleware/subscription.ts` | **NEW** - Create subscription validation middleware |
| `routes/index.ts` | Apply subscription middleware to feature routes |
| `shared/types/index.ts` | Add `PLAN_USAGE_LIMITS` configuration |
| `services/user.service.ts` | Check plan-specific limits, not just global |
| `jobs/scheduler.ts` | Add monthly counter reset job |
| `services/workflow.service.ts` | Add template limit check |

---

## Testing Checklist

After fixes are implemented:

- [ ] Launch plan cannot add 3rd user
- [ ] Canceled subscription blocks feature access
- [ ] Expired trial blocks feature access (not just banner)
- [ ] Business plan syncs seat count to Stripe
- [ ] Monthly email/SMS counters reset on 1st
- [ ] Launch plan has lower contact/storage limits
- [ ] Workflow template limit enforced

---

## Summary

The Stripe integration is **technically sound** but **enforcement is missing**. The subscription service has all the right methods, but they're not wired into the application flow. This is a significant revenue risk as users can bypass plan limits.

**Estimated fix effort:** 2-3 days for P0/P1 items

---

## FIXES IMPLEMENTED (February 2026)

### 1. Created Subscription Validation Middleware
**File:** `packages/api/src/middleware/subscription.ts`

- `requireActiveSubscription` - Blocks access if no active subscription or trial expired
- `requireSubscriptionOrReadOnly` - Allows read access, blocks writes for expired subscriptions
- `attachSubscriptionStatus` - Attaches subscription info to request for downstream use

### 2. Added canAddUser Check to User Creation
**File:** `packages/api/src/routes/user.routes.ts`

- Now calls `subscriptionService.canAddUser()` before creating users
- Launch plan users will be blocked at 2 users with upgrade prompt
- Throws `LimitExceededError` with clear message

### 3. Applied Subscription Middleware to Feature Routes
**File:** `packages/api/src/app.ts`

Applied `requireSubscriptionOrReadOnly` to:
- Contacts, Workflows, Tasks, Meetings, Scheduling
- Files, Documents, Docuseal
- Financial, Quotes, Assets, Deals
- Forms, Services, Appointments, Inventory
- Payouts, Commission Rules, Chair Rentals

Applied `requireActiveSubscription` (stricter) to:
- Communication (sending emails/SMS)
- Broadcast (email campaigns)

### 4. Created Per-Plan Usage Limits
**File:** `packages/shared/src/types/index.ts`

```typescript
PLAN_USAGE_LIMITS = {
  launch: {
    maxUsers: 2,
    maxContacts: 1000,
    maxStorageBytes: 5 GB,
    maxEmailsPerMonth: 1000,
    maxSmsPerMonth: 100,
    maxWorkflowTemplates: 5,
  },
  business: {
    maxUsers: Infinity,
    maxContacts: 30000,
    maxStorageBytes: 50 GB,
    maxEmailsPerMonth: 10000,
    maxSmsPerMonth: 1000,
    maxWorkflowTemplates: 50,
  },
  enterprise: {
    // All unlimited
  },
}
```

Added `getPlanLimits(planId)` helper function.

### 5. Updated Services to Use Plan-Specific Limits
- `user.service.ts` - Plan-aware user limits
- `contact.service.ts` - Plan-aware contact limits
- `file.service.ts` - Plan-aware storage limits
- `communication.service.ts` - Plan-aware email/SMS limits

### 6. Added Monthly Counter Reset Job
**Files:**
- `packages/api/src/jobs/handlers/monthlyCounterReset.ts`
- `packages/api/src/jobs/scheduler.ts`

- Runs daily at midnight
- Resets `emailsSentThisMonth` and `smsSentThisMonth`
- Sets next reset date to 1st of following month

---

## REMAINING ITEMS (Lower Priority)

1. **Workflow template limit enforcement** - Not yet implemented
2. **Enterprise 50-user minimum validation** - Not yet implemented at checkout
3. **Stripe quantity sync on Business/Enterprise** - User additions don't auto-update Stripe seat count
