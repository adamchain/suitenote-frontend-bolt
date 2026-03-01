import { Router, Request, Response, NextFunction } from 'express';
import { salesService } from '../services/sales.service';
import { IntakeFormModel } from '../models/schemas/intakeForm.schema';
import { validate } from '../middleware/validate';
import { body, param } from 'express-validator';
import { NotFoundError } from '../utils/errors';

const router = Router();

// Public form submission endpoint (no authentication required)

// Get form schema for embedding (public)
router.get(
  '/:organizationId/forms/:formId',
  validate([
    param('organizationId').isMongoId(),
    param('formId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const form = await IntakeFormModel.findOne({
        _id: req.params.formId,
        organizationId: req.params.organizationId,
        isActive: true,
      }).select('name description fields successMessage redirectUrl');

      if (!form) {
        throw new NotFoundError('Intake form');
      }

      res.json(form);
    } catch (error) {
      next(error);
    }
  }
);

// Submit form (public)
router.post(
  '/:organizationId/forms/:formId/submit',
  validate([
    param('organizationId').isMongoId(),
    param('formId').isMongoId(),
    body('data').isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Extract source info from request
      const source = {
        ip: req.ip || req.socket.remoteAddress,
        userAgent: req.get('user-agent'),
        referrer: req.get('referer'),
        utmSource: req.body.utmSource,
        utmMedium: req.body.utmMedium,
        utmCampaign: req.body.utmCampaign,
      };

      const submission = await salesService.submitForm({
        organizationId: req.params.organizationId,
        formId: req.params.formId,
        data: req.body.data,
        source,
      });

      // Get form to return success message
      const form = await IntakeFormModel.findById(req.params.formId).select('successMessage redirectUrl');

      res.status(201).json({
        success: true,
        submissionId: submission._id,
        message: form?.successMessage || 'Thank you for your submission!',
        redirectUrl: form?.redirectUrl,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
