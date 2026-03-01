import { Router, Request, Response, NextFunction } from 'express';
import { spreadsheetService } from '../services/spreadsheet.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ List Spreadsheets ============
router.get(
  '/',
  requireCapability('view_documents'),
  validate([
    query('search').optional().isString().trim(),
    query('owner').optional().isMongoId(),
    query('visibility').optional().isIn(['internal', 'portal_visible', 'shared']),
    query('folderId').optional({ nullable: true }),
    query('tags').optional().isString(),
    query('linkedEntityId').optional().isMongoId(),
    query('linkedEntityType').optional().isString(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await spreadsheetService.querySpreadsheets({
        organizationId: req.auth!.organizationId,
        search: req.query.search as string | undefined,
        owner: req.query.owner as string | undefined,
        visibility: req.query.visibility as string | undefined,
        folderId: req.query.folderId as string | null | undefined,
        tags: req.query.tags ? (req.query.tags as string).split(',') : undefined,
        linkedEntityId: req.query.linkedEntityId as string | undefined,
        linkedEntityType: req.query.linkedEntityType as string | undefined,
        page: req.query.page as unknown as number,
        limit: req.query.limit as unknown as number,
      });
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Get Single Spreadsheet ============
router.get(
  '/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const spreadsheet = await spreadsheetService.getSpreadsheetById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Create Spreadsheet ============
router.post(
  '/',
  requireCapability('upload_documents'),
  validate([
    body('name').isString().trim().notEmpty().withMessage('Name is required'),
    body('description').optional().isString().trim(),
    body('folderId').optional({ nullable: true }),
    body('data').optional().isArray(),
    body('visibility').optional().isIn(['internal', 'portal_visible', 'shared']),
    body('tags').optional().isArray(),
    body('linkedEntities').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const spreadsheet = await spreadsheetService.createSpreadsheet(
        {
          organizationId: req.auth!.organizationId,
          owner: req.auth!.userId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Update Spreadsheet ============
router.patch(
  '/:id',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('folderId').optional({ nullable: true }),
    body('data').optional().isArray(),
    body('visibility').optional().isIn(['internal', 'portal_visible', 'shared']),
    body('tags').optional().isArray(),
    body('linkedEntities').optional().isArray(),
    body('saveVersion').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { saveVersion, ...updateData } = req.body;
      const spreadsheet = await spreadsheetService.updateSpreadsheet(
        req.params.id,
        req.auth!.organizationId,
        updateData,
        req.auth!.userId,
        saveVersion === true
      );
      sendSuccess(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Delete Spreadsheet ============
router.delete(
  '/:id',
  requireCapability('delete_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await spreadsheetService.deleteSpreadsheet(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Share Spreadsheet ============
router.post(
  '/:id/share',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('userId').isMongoId().withMessage('Valid user ID is required'),
    body('permission').isIn(['view', 'edit', 'admin']).withMessage('Valid permission is required'),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const spreadsheet = await spreadsheetService.shareSpreadsheet(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Unshare Spreadsheet ============
router.delete(
  '/:id/share/:userId',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    param('userId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const spreadsheet = await spreadsheetService.unshareSpreadsheet(
        req.params.id,
        req.auth!.organizationId,
        req.params.userId,
        req.auth!.userId
      );
      sendSuccess(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Get Version History ============
router.get(
  '/:id/versions/:versionNumber',
  requireCapability('view_documents'),
  validate([
    param('id').isMongoId(),
    param('versionNumber').isInt({ min: 1 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await spreadsheetService.getSpreadsheetVersion(
        req.params.id,
        req.auth!.organizationId,
        parseInt(req.params.versionNumber, 10)
      );
      sendSuccess(res, { data });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Restore Version ============
router.post(
  '/:id/versions/:versionNumber/restore',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    param('versionNumber').isInt({ min: 1 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const spreadsheet = await spreadsheetService.restoreSpreadsheetVersion(
        req.params.id,
        req.auth!.organizationId,
        parseInt(req.params.versionNumber, 10),
        req.auth!.userId
      );
      sendSuccess(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Duplicate Spreadsheet ============
router.post(
  '/:id/duplicate',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').isString().trim().notEmpty().withMessage('Name is required'),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const spreadsheet = await spreadsheetService.duplicateSpreadsheet(
        req.params.id,
        req.auth!.organizationId,
        req.body.name,
        req.auth!.userId
      );
      sendCreated(res, spreadsheet);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
