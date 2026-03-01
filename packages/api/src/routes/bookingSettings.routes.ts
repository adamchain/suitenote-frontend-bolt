import { Router, Request, Response, NextFunction } from 'express';
import { bookingSettingsService } from '../services/bookingSettings.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body } from 'express-validator';
import { sendSuccess } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Settings ============

router.get(
  '/',
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.getSettings(req.auth!.organizationId);
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/',
  requireCapability('manage_organization'),
  validate([
    body('onlineBookingEnabled').optional().isBoolean(),
    body('requireLogin').optional().isBoolean(),
    body('allowGuestBooking').optional().isBoolean(),
    body('minAdvanceBooking').optional().isInt({ min: 0 }),
    body('maxAdvanceBooking').optional().isInt({ min: 1 }),
    body('bookingTimeSlotInterval').optional().isIn([15, 30, 60]),
    body('cancellationPolicy').optional().isString().trim(),
    body('cancellationWindow').optional().isInt({ min: 0 }),
    body('cancellationFeeType').optional().isIn(['none', 'fixed', 'percentage', 'deposit']),
    body('cancellationFeeAmount').optional().isInt({ min: 0 }),
    body('requireDeposit').optional().isBoolean(),
    body('defaultDepositType').optional().isIn(['fixed', 'percentage']),
    body('defaultDepositAmount').optional().isInt({ min: 0 }),
    body('noShowFeeType').optional().isIn(['none', 'fixed', 'percentage']),
    body('noShowFeeAmount').optional().isInt({ min: 0 }),
    body('sendConfirmationEmail').optional().isBoolean(),
    body('sendConfirmationSms').optional().isBoolean(),
    body('reminderTimes').optional().isArray(),
    body('reminderChannels').optional().isArray(),
    body('sendFollowupEmail').optional().isBoolean(),
    body('followupDelayHours').optional().isInt({ min: 1 }),
    body('defaultBufferBetweenAppointments').optional().isInt({ min: 0 }),
    body('enableWaitlist').optional().isBoolean(),
    body('showPrices').optional().isBoolean(),
    body('showDuration').optional().isBoolean(),
    body('showProviderBios').optional().isBoolean(),
    body('allowProviderSelection').optional().isBoolean(),
    body('customFields').optional().isArray(),
    body('bookingPageTitle').optional().isString().trim(),
    body('bookingPageDescription').optional().isString().trim(),
    body('bookingPageLogoUrl').optional().isString().trim(),
    body('primaryColor').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.updateSettings(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Custom Fields ============

router.post(
  '/custom-fields',
  requireCapability('manage_organization'),
  validate([
    body('key').isString().trim().notEmpty(),
    body('label').isString().trim().notEmpty(),
    body('type').isIn(['text', 'textarea', 'select', 'checkbox', 'phone', 'email']),
    body('required').optional().isBoolean(),
    body('options').optional().isArray(),
    body('placeholder').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.addCustomField(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/custom-fields/:key',
  requireCapability('manage_organization'),
  validate([
    body('label').optional().isString().trim(),
    body('type').optional().isIn(['text', 'textarea', 'select', 'checkbox', 'phone', 'email']),
    body('required').optional().isBoolean(),
    body('options').optional().isArray(),
    body('placeholder').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.updateCustomField(
        req.auth!.organizationId,
        req.params.key,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/custom-fields/:key',
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.removeCustomField(
        req.auth!.organizationId,
        req.params.key,
        req.auth!.userId
      );
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Policies ============

router.patch(
  '/cancellation-policy',
  requireCapability('manage_organization'),
  validate([
    body('cancellationPolicy').optional().isString().trim(),
    body('cancellationWindow').isInt({ min: 0 }),
    body('cancellationFeeType').isIn(['none', 'fixed', 'percentage', 'deposit']),
    body('cancellationFeeAmount').isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.updateCancellationPolicy(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/reminders',
  requireCapability('manage_organization'),
  validate([
    body('reminderTimes').isArray(),
    body('reminderTimes.*').isInt({ min: 1 }),
    body('reminderChannels').isArray(),
    body('reminderChannels.*').isIn(['email', 'sms']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = await bookingSettingsService.updateReminderSettings(
        req.auth!.organizationId,
        req.body.reminderTimes,
        req.body.reminderChannels,
        req.auth!.userId
      );
      sendSuccess(res, settings);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
