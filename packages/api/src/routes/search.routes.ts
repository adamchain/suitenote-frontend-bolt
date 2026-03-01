import { Router, Request, Response, NextFunction } from 'express';
import { searchService } from '../services/search.service';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { query } from 'express-validator';
import { sendSuccess } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Universal search endpoint
router.get(
  '/',
  validate([
    query('q').isString().trim().notEmpty().withMessage('Search query is required'),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
    query('types').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const searchQuery = req.query.q as string;
      const limit = (req.query.limit as unknown as number) || 10;
      const typesParam = req.query.types as string;
      const types = typesParam ? typesParam.split(',').map((t) => t.trim()) : undefined;

      const results = await searchService.search({
        organizationId: req.auth!.organizationId,
        query: searchQuery,
        limit,
        types,
      });

      sendSuccess(res, { results });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
