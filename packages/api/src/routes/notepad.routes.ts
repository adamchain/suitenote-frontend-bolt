import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body } from 'express-validator';
import { notepadService } from '../services/notepad.service';
import { sendSuccess } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get user's notepad
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const notepad = await notepadService.getNotepad(
        req.auth!.userId,
        req.auth!.organizationId
      );
      sendSuccess(res, notepad);
    } catch (error) {
      next(error);
    }
  }
);

// Save user's notepad
router.put(
  '/',
  validate([
    body('folders').isArray(),
    body('folders.*.id').isString().notEmpty(),
    body('folders.*.name').isString().notEmpty(),
    body('notes').isArray(),
    body('notes.*.id').isString().notEmpty(),
    body('notes.*.folderId').isString().notEmpty(),
    body('notes.*.title').isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const notepad = await notepadService.saveNotepad(
        req.auth!.userId,
        req.auth!.organizationId,
        req.body
      );
      sendSuccess(res, notepad);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
