import { Router } from 'express';
import { formsService } from '../services/forms.service';
import { authenticate, requireCapabilities, optionalAuth } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';
import { OrganizationModel } from '../models';

const router = Router();

// ============ Form Schemas (Admin) ============

// Create form schema
router.post(
  '/schemas',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_MANAGE]),
  async (req, res, next) => {
    try {
      const formSchema = await formsService.createFormSchema(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
        },
        req.user!.userId
      );
      sendCreated(res, formSchema);
    } catch (error) {
      next(error);
    }
  }
);

// List form schemas
router.get(
  '/schemas',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const { category, publishedOnly, includeSubmissionCounts } = req.query;

      if (includeSubmissionCounts === 'true') {
        const formSchemas = await formsService.getFormSchemasWithSubmissionCounts(
          req.user!.organizationId,
          category as string,
          publishedOnly === 'true'
        );
        sendSuccess(res, formSchemas);
      } else {
        const formSchemas = await formsService.getFormSchemas(
          req.user!.organizationId,
          category as string,
          publishedOnly === 'true'
        );
        sendSuccess(res, formSchemas);
      }
    } catch (error) {
      next(error);
    }
  }
);

// Get single form schema
router.get(
  '/schemas/:id',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const formSchema = await formsService.getFormSchemaById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, formSchema);
    } catch (error) {
      next(error);
    }
  }
);

// Update form schema
router.patch(
  '/schemas/:id',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_MANAGE]),
  async (req, res, next) => {
    try {
      const formSchema = await formsService.updateFormSchema(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, formSchema);
    } catch (error) {
      next(error);
    }
  }
);

// Publish form schema
router.post(
  '/schemas/:id/publish',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_MANAGE]),
  async (req, res, next) => {
    try {
      const formSchema = await formsService.publishFormSchema(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendSuccess(res, formSchema);
    } catch (error) {
      next(error);
    }
  }
);

// Unpublish form schema
router.post(
  '/schemas/:id/unpublish',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_MANAGE]),
  async (req, res, next) => {
    try {
      const formSchema = await formsService.unpublishFormSchema(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendSuccess(res, formSchema);
    } catch (error) {
      next(error);
    }
  }
);

// Delete form schema
router.delete(
  '/schemas/:id',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_MANAGE]),
  async (req, res, next) => {
    try {
      await formsService.deleteFormSchema(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// Get form submission stats
router.get(
  '/schemas/:id/stats',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const stats = await formsService.getFormSubmissionStats(
        req.user!.organizationId,
        req.params.id
      );
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Regenerate preview image for a form
router.post(
  '/schemas/:id/regenerate-preview',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_MANAGE]),
  async (req, res, next) => {
    try {
      const formSchema = await formsService.regeneratePreviewImage(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, { previewImageUrl: formSchema.previewImageUrl });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Form Submissions (Admin) ============

// List submissions
router.get(
  '/submissions',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const { formSchemaId, contactId, status, page, limit, sortBy, sortOrder } = req.query;
      const result = await formsService.querySubmissions({
        organizationId: req.user!.organizationId,
        formSchemaId: formSchemaId as string,
        contactId: contactId as string,
        status: status as string,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get single submission
router.get(
  '/submissions/:id',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const submission = await formsService.getSubmissionById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// Get submissions for contact
router.get(
  '/contacts/:contactId/submissions',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const submissions = await formsService.getSubmissionsForContact(
        req.user!.organizationId,
        req.params.contactId
      );
      sendSuccess(res, submissions);
    } catch (error) {
      next(error);
    }
  }
);

// Overall form stats
router.get(
  '/stats',
  authenticate,
  requireCapabilities([CAPABILITIES.WORKFLOWS_READ]),
  async (req, res, next) => {
    try {
      const stats = await formsService.getFormStats(req.user!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Public Form Endpoints ============

// Get published form (public)
router.get('/public/:organizationId/forms/:formId', async (req, res, next) => {
  try {
    const formSchema = await formsService.getPublishedFormSchema(
      req.params.formId,
      req.params.organizationId
    );

    // Get organization name
    const organization = await OrganizationModel.findById(req.params.organizationId).select('displayName legalName');

    // Return only what's needed for rendering
    res.json({
      id: formSchema._id,
      name: formSchema.name,
      description: formSchema.description,
      fields: formSchema.fields,
      submitButtonText: formSchema.submitButtonText,
      requiresAuthentication: formSchema.requiresAuthentication,
      organizationName: organization?.displayName || organization?.legalName || '',
    });
  } catch (error) {
    next(error);
  }
});

// Submit form (public or authenticated)
router.post('/public/:organizationId/forms/:formId/submit', optionalAuth, async (req, res, next) => {
  try {
    const submission = await formsService.submitForm(
      {
        organizationId: req.params.organizationId,
        formSchemaId: req.params.formId,
        data: req.body.data,
        submittedBy: req.auth?.userId,
        submitterType: req.auth?.userType as any,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        referrer: req.headers.referer,
        utmSource: req.body.utmSource,
        utmMedium: req.body.utmMedium,
        utmCampaign: req.body.utmCampaign,
      },
      req.auth?.userId
    );

    // Get form schema for success message
    const formSchema = await formsService.getPublishedFormSchema(
      req.params.formId,
      req.params.organizationId
    );

    res.status(201).json({
      success: true,
      submissionId: submission._id,
      message: formSchema.successMessage,
      redirectUrl: formSchema.redirectUrl,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
