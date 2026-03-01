import { Router, Request, Response, NextFunction } from 'express';
import { notificationService } from '../services/notification.service';
import { authenticate } from '../middleware/auth';
import type { NotificationType } from '@standard/shared';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Notifications ============

// Get notifications for current user
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { read, type, limit, offset } = req.query;
    const result = await notificationService.getNotifications({
      organizationId: req.auth!.organizationId,
      userId: req.auth!.userId,
      read: read !== undefined ? read === 'true' : undefined,
      type: type as NotificationType | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      offset: offset ? parseInt(offset as string, 10) : undefined,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Get unread count
router.get('/unread-count', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await notificationService.getUnreadCount(
      req.auth!.organizationId,
      req.auth!.userId
    );
    res.json({ count });
  } catch (error) {
    next(error);
  }
});

// Mark notification as read
router.post('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const notification = await notificationService.markAsRead(
      req.params.id,
      req.auth!.organizationId,
      req.auth!.userId
    );
    res.json(notification);
  } catch (error) {
    next(error);
  }
});

// Mark all notifications as read
router.post('/mark-all-read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await notificationService.markAllAsRead(
      req.auth!.organizationId,
      req.auth!.userId
    );
    res.json({ count });
  } catch (error) {
    next(error);
  }
});

// Delete notification
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await notificationService.deleteNotification(
      req.params.id,
      req.auth!.organizationId,
      req.auth!.userId
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Delete all read notifications
router.delete('/read/all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await notificationService.deleteAllRead(
      req.auth!.organizationId,
      req.auth!.userId
    );
    res.json({ count });
  } catch (error) {
    next(error);
  }
});

// ============ Preferences ============

// Get notification preferences
router.get('/preferences', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const prefs = await notificationService.getOrCreatePreferences(
      req.auth!.organizationId,
      req.auth!.userId
    );
    res.json(prefs);
  } catch (error) {
    next(error);
  }
});

// Update notification preferences
router.patch('/preferences', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const prefs = await notificationService.updatePreferences(
      req.auth!.organizationId,
      req.auth!.userId,
      req.body
    );
    res.json(prefs);
  } catch (error) {
    next(error);
  }
});

// Send a test notification to verify email delivery works
router.post('/test', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await notificationService.send({
      organizationId: req.auth!.organizationId,
      userId: req.auth!.userId,
      type: 'task_assigned' as NotificationType,
      title: 'Test Notification',
      message: 'This is a test notification to verify that email delivery is working correctly. If you received this email, your notification settings are configured properly.',
      forceEmail: true,
      forceInApp: true,
    });
    res.json({
      success: true,
      emailSent: result.emailSent,
      inAppCreated: result.inAppCreated,
      message: result.emailSent
        ? 'Test notification sent successfully! Check your email.'
        : 'Test notification created but email was not sent. Check your email configuration.',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
