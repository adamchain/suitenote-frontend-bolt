import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { chatService } from '../services/chat.service';
import { storageService } from '../services/storage.service';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// Configure multer for chat attachment uploads
const uploadDir = path.join(process.cwd(), 'uploads', 'chat');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB limit for chat attachments
  },
});

// All routes require authentication
router.use(authenticate);

// ============ UNREAD COUNTS ============

// Get unread message counts for all channels
router.get(
  '/unread',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await chatService.getUnreadCounts(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, counts);
    } catch (error) {
      next(error);
    }
  }
);

// ============ ATTACHMENTS ============

// Upload a chat attachment
router.post(
  '/attachments',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: { message: 'No file uploaded' },
        });
        return;
      }

      // Generate storage path
      const storagePath = `chat-attachments/${req.auth!.organizationId}/${Date.now()}-${req.file.originalname}`;

      // Upload file to cloud storage
      const fileBuffer = fs.readFileSync(req.file.path);
      const uploadResult = await storageService.uploadBuffer(fileBuffer, storagePath, {
        contentType: req.file.mimetype,
        makePublic: true,
      });

      // Clean up local temp file
      fs.unlinkSync(req.file.path);

      sendCreated(res, {
        name: req.file.originalname,
        url: uploadResult.publicUrl, // Extract just the public URL string
        type: req.file.mimetype,
        size: req.file.size,
      });
    } catch (error) {
      // Clean up uploaded file on error
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch {
          // Ignore cleanup errors
        }
      }
      next(error);
    }
  }
);

// ============ CHANNELS ============

// Create a new channel
router.post(
  '/channels',
  validate([
    body('name').isString().trim().notEmpty().isLength({ max: 80 }),
    body('description').optional().isString().trim().isLength({ max: 500 }),
    body('type').isIn(['public', 'private']),
    body('members').optional().isArray(),
    body('members.*').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channel = await chatService.createChannel(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendCreated(res, channel);
    } catch (error) {
      next(error);
    }
  }
);

// Get all channels for the user
router.get(
  '/channels',
  validate([
    query('type').optional().isIn(['public', 'private', 'direct']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channels = await chatService.getChannels(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.type as 'public' | 'private' | 'direct' | undefined
      );
      sendSuccess(res, channels);
    } catch (error) {
      next(error);
    }
  }
);

// Get or create a direct message channel
router.post(
  '/channels/direct',
  validate([
    body('userId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channel = await chatService.getOrCreateDirectChannel(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body.userId
      );
      sendSuccess(res, channel);
    } catch (error) {
      next(error);
    }
  }
);

// Get a specific channel
router.get(
  '/channels/:channelId',
  validate([
    param('channelId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channel = await chatService.getChannelById(
        req.params.channelId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, channel);
    } catch (error) {
      next(error);
    }
  }
);

// Add member to channel
router.post(
  '/channels/:channelId/members',
  validate([
    param('channelId').isMongoId(),
    body('userId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channel = await chatService.addMemberToChannel(
        req.params.channelId,
        req.auth!.organizationId,
        req.body.userId,
        req.auth!.userId
      );
      sendSuccess(res, channel);
    } catch (error) {
      next(error);
    }
  }
);

// Leave channel
router.delete(
  '/channels/:channelId/members/me',
  validate([
    param('channelId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channel = await chatService.removeMemberFromChannel(
        req.params.channelId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, channel);
    } catch (error) {
      next(error);
    }
  }
);

// Archive channel
router.post(
  '/channels/:channelId/archive',
  validate([
    param('channelId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const channel = await chatService.archiveChannel(
        req.params.channelId,
        req.auth!.organizationId
      );
      sendSuccess(res, channel);
    } catch (error) {
      next(error);
    }
  }
);

// Mark channel as read
router.post(
  '/channels/:channelId/read',
  validate([
    param('channelId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await chatService.markChannelAsRead(
        req.auth!.organizationId,
        req.params.channelId,
        req.auth!.userId
      );
      sendSuccess(res, { success: true });
    } catch (error) {
      next(error);
    }
  }
);

// ============ MESSAGES ============

// Send a message
router.post(
  '/channels/:channelId/messages',
  validate([
    param('channelId').isMongoId(),
    body('content').isString().trim().isLength({ max: 10000 }),
    body('replyToId').optional().isMongoId(),
    body('attachments').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Require either content or attachments
      if (!req.body.content && (!req.body.attachments || req.body.attachments.length === 0)) {
        res.status(400).json({
          success: false,
          error: { message: 'Message must have content or attachments' },
        });
        return;
      }

      const message = await chatService.sendMessage(
        req.auth!.organizationId,
        req.params.channelId,
        req.auth!.userId,
        req.body
      );
      sendCreated(res, message);
    } catch (error) {
      next(error);
    }
  }
);

// Get messages in a channel
router.get(
  '/channels/:channelId/messages',
  validate([
    param('channelId').isMongoId(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('before').optional().isISO8601(),
    query('after').optional().isISO8601(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const messages = await chatService.getMessages(
        req.auth!.organizationId,
        req.params.channelId,
        req.auth!.userId,
        {
          limit: req.query.limit as unknown as number,
          before: req.query.before as string,
          after: req.query.after as string,
        }
      );
      sendSuccess(res, messages);
    } catch (error) {
      next(error);
    }
  }
);

// Edit a message
router.patch(
  '/messages/:messageId',
  validate([
    param('messageId').isMongoId(),
    body('content').isString().trim().notEmpty().isLength({ max: 10000 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const message = await chatService.editMessage(
        req.params.messageId,
        req.auth!.organizationId,
        req.auth!.userId,
        req.body.content
      );
      sendSuccess(res, message);
    } catch (error) {
      next(error);
    }
  }
);

// Delete a message
router.delete(
  '/messages/:messageId',
  validate([
    param('messageId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await chatService.deleteMessage(
        req.params.messageId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);

// Add reaction to message
router.post(
  '/messages/:messageId/reactions',
  validate([
    param('messageId').isMongoId(),
    body('emoji').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const message = await chatService.addReaction(
        req.params.messageId,
        req.auth!.organizationId,
        req.auth!.userId,
        req.body.emoji
      );
      sendSuccess(res, message);
    } catch (error) {
      next(error);
    }
  }
);

// Remove reaction from message
router.delete(
  '/messages/:messageId/reactions/:emoji',
  validate([
    param('messageId').isMongoId(),
    param('emoji').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const message = await chatService.removeReaction(
        req.params.messageId,
        req.auth!.organizationId,
        req.auth!.userId,
        req.params.emoji
      );
      sendSuccess(res, message);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
