import { Router, Request, Response, NextFunction } from 'express';
import { recruitingService } from '../../services/hr/recruiting.service';
import { authenticate, requireCapability } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../../utils/response';

const router = Router();

router.use(authenticate);

// ============ Job Requisitions ============

// Get pipeline stats
router.get(
  '/pipeline/stats',
  requireCapability('view_requisitions'),
  validate([query('requisitionId').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await recruitingService.getPipelineStats(
        req.auth!.organizationId,
        req.query.requisitionId as string
      );
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Create requisition
router.post(
  '/requisitions',
  requireCapability('create_requisitions'),
  validate([
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString(),
    body('jobProfileId').optional().isMongoId(),
    body('departmentId').isMongoId(),
    body('locationId').optional().isMongoId(),
    body('reportingToId').optional().isMongoId(),
    body('recruiterId').optional().isMongoId(),
    body('openPositions').optional().isInt({ min: 1 }),
    body('employmentType').optional().isIn(['full_time', 'part_time', 'contractor', 'intern', 'temporary']),
    body('workArrangement').optional().isIn(['remote', 'hybrid', 'onsite']),
    body('budgetedSalaryMin').optional().isInt({ min: 0 }),
    body('budgetedSalaryMax').optional().isInt({ min: 0 }),
    body('targetStartDate').optional().isISO8601().toDate(),
    body('targetFillDate').optional().isISO8601().toDate(),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('requisitionType').optional().isIn(['new_position', 'backfill', 'expansion', 'reorg']),
    body('justification').optional().isString(),
    body('hiringTeam').optional().isArray(),
    body('interviewStages').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requisition = await recruitingService.createRequisition(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, requisition);
    } catch (error) {
      next(error);
    }
  }
);

// List requisitions
router.get(
  '/requisitions',
  requireCapability('view_requisitions'),
  validate([
    query('status').optional().custom((value) => {
      if (Array.isArray(value)) return true;
      return ['draft', 'pending_approval', 'approved', 'open', 'on_hold', 'filled', 'cancelled', 'closed'].includes(value);
    }),
    query('departmentId').optional().isMongoId(),
    query('recruiterId').optional().isMongoId(),
    query('reportingToId').optional().isMongoId(),
    query('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    query('search').optional().isString().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await recruitingService.queryRequisitions({
        organizationId: req.auth!.organizationId,
        status: req.query.status as any,
        departmentId: req.query.departmentId as string,
        recruiterId: req.query.recruiterId as string,
        reportingToId: req.query.reportingToId as string,
        priority: req.query.priority as string,
        search: req.query.search as string,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        requisitions: result.requisitions,
        meta: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get requisition by ID
router.get(
  '/requisitions/:id',
  requireCapability('view_requisitions'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requisition = await recruitingService.getRequisitionById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, requisition);
    } catch (error) {
      next(error);
    }
  }
);

// Update requisition
router.patch(
  '/requisitions/:id',
  requireCapability('create_requisitions'),
  validate([
    param('id').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString(),
    body('openPositions').optional().isInt({ min: 1 }),
    body('budgetedSalaryMin').optional().isInt({ min: 0 }),
    body('budgetedSalaryMax').optional().isInt({ min: 0 }),
    body('targetStartDate').optional().isISO8601().toDate(),
    body('targetFillDate').optional().isISO8601().toDate(),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('isPostedInternally').optional().isBoolean(),
    body('isPostedExternally').optional().isBoolean(),
    body('externalJobBoards').optional().isArray(),
    body('careerPagePublished').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requisition = await recruitingService.updateRequisition(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, requisition);
    } catch (error) {
      next(error);
    }
  }
);

// Change requisition status
router.patch(
  '/requisitions/:id/status',
  requireCapability('create_requisitions'),
  validate([
    param('id').isMongoId(),
    body('status').isIn(['draft', 'pending_approval', 'approved', 'open', 'on_hold', 'filled', 'cancelled', 'closed']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const requisition = await recruitingService.changeRequisitionStatus(
        req.params.id,
        req.auth!.organizationId,
        req.body.status,
        req.auth!.userId
      );
      sendSuccess(res, requisition);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Candidates ============

// Create candidate
router.post(
  '/candidates',
  requireCapability('manage_candidates'),
  validate([
    body('requisitionId').isMongoId(),
    body('firstName').isString().trim().notEmpty(),
    body('lastName').isString().trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('phone').optional().isString().trim(),
    body('currentTitle').optional().isString().trim(),
    body('currentCompany').optional().isString().trim(),
    body('linkedinUrl').optional().isURL(),
    body('source').optional().isString().trim(),
    body('sourceDetails').optional().isString().trim(),
    body('referredById').optional().isMongoId(),
    body('resumeFileId').optional().isMongoId(),
    body('resumeText').optional().isString(),
    body('totalExperienceYears').optional().isInt({ min: 0 }),
    body('workHistory').optional().isArray(),
    body('education').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.createCandidate(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// List candidates
router.get(
  '/candidates',
  requireCapability('view_candidates'),
  validate([
    query('requisitionId').optional().isMongoId(),
    query('stage').optional().custom((value) => {
      if (Array.isArray(value)) return true;
      return ['new', 'screening', 'phone_screen', 'interview', 'technical', 'final_interview', 'offer', 'hired', 'rejected', 'withdrawn'].includes(value);
    }),
    query('recruiterId').optional().isMongoId(),
    query('source').optional().isString().trim(),
    query('search').optional().isString().trim(),
    query('addToTalentPool').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await recruitingService.queryCandidates({
        organizationId: req.auth!.organizationId,
        requisitionId: req.query.requisitionId as string,
        stage: req.query.stage as any,
        recruiterId: req.query.recruiterId as string,
        source: req.query.source as string,
        search: req.query.search as string,
        addToTalentPool: req.query.addToTalentPool as unknown as boolean,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        candidates: result.candidates,
        meta: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get candidate by ID
router.get(
  '/candidates/:id',
  requireCapability('view_candidates'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.getCandidateById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// Update candidate
router.patch(
  '/candidates/:id',
  requireCapability('manage_candidates'),
  validate([
    param('id').isMongoId(),
    body('firstName').optional().isString().trim(),
    body('lastName').optional().isString().trim(),
    body('phone').optional().isString().trim(),
    body('currentTitle').optional().isString().trim(),
    body('currentCompany').optional().isString().trim(),
    body('recruiterId').optional().isMongoId(),
    body('overallRating').optional().isInt({ min: 1, max: 5 }),
    body('skillRatings').optional().isArray(),
    body('tags').optional().isArray(),
    body('addToTalentPool').optional().isBoolean(),
    body('talentPoolCategories').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.updateCandidate(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// Move candidate to stage
router.patch(
  '/candidates/:id/stage',
  requireCapability('manage_candidates'),
  validate([
    param('id').isMongoId(),
    body('stage').isIn(['new', 'screening', 'phone_screen', 'interview', 'technical', 'final_interview', 'offer', 'hired', 'rejected', 'withdrawn']),
    body('rejectionReason').optional().isString().trim(),
    body('rejectionNotes').optional().isString().trim(),
    body('withdrawalReason').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.moveCandidateStage(
        req.params.id,
        req.auth!.organizationId,
        req.body.stage,
        req.auth!.userId,
        {
          rejectionReason: req.body.rejectionReason,
          rejectionNotes: req.body.rejectionNotes,
          withdrawalReason: req.body.withdrawalReason,
        }
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// Schedule interview
router.post(
  '/candidates/:id/interviews',
  requireCapability('manage_candidates'),
  validate([
    param('id').isMongoId(),
    body('scheduledAt').isISO8601().toDate(),
    body('duration').isInt({ min: 15 }),
    body('type').isIn(['phone_screen', 'video', 'onsite', 'technical', 'panel', 'final']),
    body('interviewerIds').isArray({ min: 1 }),
    body('interviewerIds.*').isMongoId(),
    body('location').optional().isString().trim(),
    body('meetingLink').optional().isString().trim(),
    body('notes').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.scheduleInterview(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// Submit interview feedback
router.post(
  '/candidates/:id/interviews/:index/feedback',
  requireCapability('manage_candidates'),
  validate([
    param('id').isMongoId(),
    param('index').isInt({ min: 0 }).toInt(),
    body('rating').isInt({ min: 1, max: 5 }),
    body('recommendation').isIn(['strong_hire', 'hire', 'no_hire', 'strong_no_hire']),
    body('strengths').optional().isArray(),
    body('concerns').optional().isArray(),
    body('notes').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.submitInterviewFeedback(
        req.params.id,
        req.auth!.organizationId,
        req.params.index as unknown as number,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// Create offer
router.post(
  '/candidates/:id/offer',
  requireCapability('make_hiring_decisions'),
  validate([
    param('id').isMongoId(),
    body('salary').isInt({ min: 0 }),
    body('bonus').optional().isInt({ min: 0 }),
    body('equity').optional().isInt({ min: 0 }),
    body('startDate').isISO8601().toDate(),
    body('expirationDate').isISO8601().toDate(),
    body('offerLetterFileId').optional().isMongoId(),
    body('notes').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.createOffer(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

// Respond to offer
router.patch(
  '/candidates/:id/offer/response',
  requireCapability('make_hiring_decisions'),
  validate([
    param('id').isMongoId(),
    body('response').isIn(['accepted', 'declined']),
    body('declineReason').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const candidate = await recruitingService.respondToOffer(
        req.params.id,
        req.auth!.organizationId,
        req.body.response,
        req.auth!.userId,
        req.body.declineReason
      );
      sendSuccess(res, candidate);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
