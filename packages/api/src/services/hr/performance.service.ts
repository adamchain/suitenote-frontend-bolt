import { HRPerformanceReviewModel, HRPerformanceReviewDocument } from '../../models/schemas/hr/performanceReview.schema';
import { HRGoalModel, HRGoalDocument } from '../../models/schemas/hr/goal.schema';
import { HRReviewCycleModel, HRReviewCycleDocument } from '../../models/schemas/hr/orgChart.schema';
import { HRCompetencyModel, HRCompetencyDocument } from '../../models/schemas/hr/orgChart.schema';
import { EmployeeModel } from '../../models/schemas/hr/employee.schema';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { auditService } from '../audit.service';
import type { PaginationParams, ReviewStatus, GoalStatus } from '@standard/shared';

// ============ Review Cycles ============

interface CreateReviewCycleInput {
  organizationId: string;
  name: string;
  description?: string;
  type?: string;
  periodStart: Date;
  periodEnd: Date;
  phases?: any[];
  settings?: any;
  competencyIds?: string[];
  ratingScale?: any;
  includeAllEmployees?: boolean;
  departments?: string[];
  excludedEmployees?: string[];
  minTenureDays?: number;
}

class PerformanceService {
  // ============ Review Cycles ============

  async createReviewCycle(input: CreateReviewCycleInput, actorId: string): Promise<HRReviewCycleDocument> {
    const cycle = await HRReviewCycleModel.create({
      ...input,
      status: 'draft',
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.review_cycle.create',
      entityType: 'review_cycle',
      entityId: cycle._id.toString(),
      metadata: { name: input.name },
    });

    return cycle;
  }

  async getReviewCycleById(id: string, organizationId: string): Promise<HRReviewCycleDocument> {
    const cycle = await HRReviewCycleModel.findOne({ _id: id, organizationId });
    if (!cycle) {
      throw new NotFoundError('Review cycle');
    }
    return cycle;
  }

  async queryReviewCycles(query: {
    organizationId: string;
    status?: string;
  } & PaginationParams): Promise<{ cycles: HRReviewCycleDocument[]; total: number }> {
    const { organizationId, status, page = 1, limit = 20, sortBy = 'periodEnd', sortOrder = 'desc' } = query;

    const filter: any = { organizationId };
    if (status) filter.status = status;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [cycles, total] = await Promise.all([
      HRReviewCycleModel.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).exec(),
      HRReviewCycleModel.countDocuments(filter),
    ]);

    return { cycles, total };
  }

  async launchReviewCycle(id: string, organizationId: string, actorId: string): Promise<HRReviewCycleDocument> {
    const cycle = await HRReviewCycleModel.findOne({ _id: id, organizationId });
    if (!cycle) {
      throw new NotFoundError('Review cycle');
    }

    if (cycle.status !== 'draft' && cycle.status !== 'scheduled') {
      throw new ValidationError('Review cycle cannot be launched from current status');
    }

    // Get eligible employees
    const employeeFilter: any = {
      organizationId,
      employmentStatus: 'active',
    };

    if (!cycle.includeAllEmployees && cycle.departments?.length) {
      employeeFilter.departmentId = { $in: cycle.departments };
    }

    if (cycle.excludedEmployees?.length) {
      employeeFilter._id = { $nin: cycle.excludedEmployees };
    }

    const employees = await EmployeeModel.find(employeeFilter).select('_id managerId').lean();

    // Create reviews for each employee
    const reviews = employees.map(emp => ({
      organizationId,
      reviewCycleId: id,
      employeeId: emp._id,
      reviewerId: emp.managerId || actorId, // Use manager or actor as fallback
      periodStart: cycle.periodStart,
      periodEnd: cycle.periodEnd,
      status: 'not_started',
      competencyRatings: cycle.competencyIds?.map(cId => ({
        competencyId: cId,
      })) || [],
    }));

    await HRPerformanceReviewModel.insertMany(reviews);

    // Update cycle status
    cycle.status = 'active';
    cycle.totalParticipants = employees.length;
    await cycle.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.review_cycle.launch',
      entityType: 'review_cycle',
      entityId: id,
      metadata: { participantCount: employees.length },
    });

    return cycle;
  }

  // ============ Performance Reviews ============

  async getReviewById(id: string, organizationId: string): Promise<HRPerformanceReviewDocument> {
    const review = await HRPerformanceReviewModel.findOne({ _id: id, organizationId })
      .populate('employeeId', 'firstName lastName email jobTitle departmentId')
      .populate('reviewerId', 'firstName lastName email')
      .populate('reviewCycleId', 'name periodStart periodEnd');

    if (!review) {
      throw new NotFoundError('Performance review');
    }

    return review;
  }

  async queryReviews(query: {
    organizationId: string;
    reviewCycleId?: string;
    employeeId?: string;
    reviewerId?: string;
    status?: ReviewStatus | ReviewStatus[];
  } & PaginationParams): Promise<{ reviews: HRPerformanceReviewDocument[]; total: number }> {
    const {
      organizationId,
      reviewCycleId,
      employeeId,
      reviewerId,
      status,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };
    if (reviewCycleId) filter.reviewCycleId = reviewCycleId;
    if (employeeId) filter.employeeId = employeeId;
    if (reviewerId) filter.reviewerId = reviewerId;
    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [reviews, total] = await Promise.all([
      HRPerformanceReviewModel.find(filter)
        .populate('employeeId', 'firstName lastName jobTitle')
        .populate('reviewerId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRPerformanceReviewModel.countDocuments(filter),
    ]);

    return { reviews, total };
  }

  async submitSelfReview(
    id: string,
    organizationId: string,
    selfReview: {
      accomplishments?: string;
      challenges?: string;
      developmentAreas?: string;
      careerGoals?: string;
      feedback?: string;
      overallRating?: number;
    },
    competencyRatings: Array<{ competencyId: string; selfRating: number; selfComments?: string }>,
    goalRatings: Array<{ goalId: string; selfRating: number; selfComments?: string; actualResult?: string }>,
    actorId: string
  ): Promise<HRPerformanceReviewDocument> {
    const review = await HRPerformanceReviewModel.findOne({ _id: id, organizationId });
    if (!review) {
      throw new NotFoundError('Performance review');
    }

    // Verify actor is the employee
    if (review.employeeId.toString() !== actorId) {
      throw new ValidationError('Only the employee can submit self review');
    }

    review.selfReview = {
      ...selfReview,
      completedAt: new Date(),
    };

    // Update competency ratings
    if (competencyRatings?.length) {
      for (const cr of competencyRatings) {
        const existing = review.competencyRatings?.find(
          r => r.competencyId?.toString() === cr.competencyId
        );
        if (existing) {
          existing.selfRating = cr.selfRating;
          existing.selfComments = cr.selfComments;
        }
      }
    }

    // Update goal ratings
    if (goalRatings?.length) {
      review.goalRatings = goalRatings.map(gr => ({
        goalId: gr.goalId as any,
        selfRating: gr.selfRating,
        selfComments: gr.selfComments,
        actualResult: gr.actualResult,
      }));
    }

    review.status = 'self_review_complete';
    await review.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.review.submit_self',
      entityType: 'review',
      entityId: id,
      metadata: {},
    });

    return review;
  }

  async submitManagerReview(
    id: string,
    organizationId: string,
    managerReview: {
      accomplishments?: string;
      areasForImprovement?: string;
      overallComments?: string;
      overallRating?: number;
      ratingJustification?: string;
    },
    competencyRatings: Array<{ competencyId: string; managerRating: number; managerComments?: string }>,
    goalRatings: Array<{ goalId: string; managerRating: number; managerComments?: string }>,
    recommendations: any,
    actorId: string
  ): Promise<HRPerformanceReviewDocument> {
    const review = await HRPerformanceReviewModel.findOne({ _id: id, organizationId });
    if (!review) {
      throw new NotFoundError('Performance review');
    }

    // Verify actor is the reviewer
    if (review.reviewerId.toString() !== actorId) {
      throw new ValidationError('Only the assigned reviewer can submit manager review');
    }

    review.managerReview = {
      ...managerReview,
      completedAt: new Date(),
    };

    // Update competency ratings
    if (competencyRatings?.length) {
      for (const cr of competencyRatings) {
        const existing = review.competencyRatings?.find(
          r => r.competencyId?.toString() === cr.competencyId
        );
        if (existing) {
          existing.managerRating = cr.managerRating;
          existing.managerComments = cr.managerComments;
          existing.finalRating = cr.managerRating; // Use manager rating as final by default
        }
      }
    }

    // Update goal ratings
    if (goalRatings?.length && review.goalRatings) {
      for (const gr of goalRatings) {
        const existing = review.goalRatings.find(
          r => r.goalId?.toString() === gr.goalId
        );
        if (existing) {
          existing.managerRating = gr.managerRating;
          existing.managerComments = gr.managerComments;
          existing.finalRating = gr.managerRating;
        }
      }
    }

    if (recommendations) {
      review.recommendations = recommendations;
    }

    review.finalRating = {
      overall: managerReview.overallRating,
    };

    review.status = 'manager_review_complete';
    await review.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.review.submit_manager',
      entityType: 'review',
      entityId: id,
      metadata: { overallRating: managerReview.overallRating },
    });

    return review;
  }

  async acknowledgeReview(id: string, organizationId: string, comments: string, actorId: string): Promise<HRPerformanceReviewDocument> {
    const review = await HRPerformanceReviewModel.findOne({ _id: id, organizationId });
    if (!review) {
      throw new NotFoundError('Performance review');
    }

    if (review.employeeId.toString() !== actorId) {
      throw new ValidationError('Only the employee can acknowledge the review');
    }

    review.acknowledgment = {
      ...review.acknowledgment,
      employeeAcknowledgedAt: new Date(),
      employeeComments: comments,
    };

    review.status = 'acknowledged';
    review.completedAt = new Date();

    await review.save();

    // Update cycle completion count
    await HRReviewCycleModel.updateOne(
      { _id: review.reviewCycleId },
      { $inc: { completedReviews: 1 } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.review.acknowledge',
      entityType: 'review',
      entityId: id,
      metadata: {},
    });

    return review;
  }

  // ============ Goals ============

  async createGoal(
    input: {
      organizationId: string;
      employeeId: string;
      title: string;
      description?: string;
      type?: string;
      category?: string;
      parentGoalId?: string;
      departmentId?: string;
      keyResults?: any[];
      startDate?: Date;
      dueDate: Date;
      weight?: number;
      priority?: string;
      visibility?: string;
      reviewCycleId?: string;
      requiresApproval?: boolean;
    },
    actorId: string
  ): Promise<HRGoalDocument> {
    const goal = await HRGoalModel.create({
      ...input,
      status: 'draft',
      progress: 0,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.goal.create',
      entityType: 'goal',
      entityId: goal._id.toString(),
      metadata: { title: input.title },
    });

    return goal;
  }

  async getGoalById(id: string, organizationId: string): Promise<HRGoalDocument> {
    const goal = await HRGoalModel.findOne({ _id: id, organizationId })
      .populate('employeeId', 'firstName lastName')
      .populate('departmentId', 'name')
      .populate('parentGoalId', 'title');

    if (!goal) {
      throw new NotFoundError('Goal');
    }

    return goal;
  }

  async queryGoals(query: {
    organizationId: string;
    employeeId?: string;
    departmentId?: string;
    status?: GoalStatus | GoalStatus[];
    reviewCycleId?: string;
    type?: string;
  } & PaginationParams): Promise<{ goals: HRGoalDocument[]; total: number }> {
    const {
      organizationId,
      employeeId,
      departmentId,
      status,
      reviewCycleId,
      type,
      page = 1,
      limit = 20,
      sortBy = 'dueDate',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId };
    if (employeeId) filter.employeeId = employeeId;
    if (departmentId) filter.departmentId = departmentId;
    if (reviewCycleId) filter.reviewCycleId = reviewCycleId;
    if (type) filter.type = type;
    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [goals, total] = await Promise.all([
      HRGoalModel.find(filter)
        .populate('employeeId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRGoalModel.countDocuments(filter),
    ]);

    return { goals, total };
  }

  async updateGoal(
    id: string,
    organizationId: string,
    input: Partial<{
      title: string;
      description: string;
      keyResults: any[];
      dueDate: Date;
      weight: number;
      priority: string;
      status: GoalStatus;
    }>,
    actorId: string
  ): Promise<HRGoalDocument> {
    const goal = await HRGoalModel.findOne({ _id: id, organizationId });
    if (!goal) {
      throw new NotFoundError('Goal');
    }

    Object.assign(goal, input);
    await goal.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.goal.update',
      entityType: 'goal',
      entityId: id,
      metadata: { changes: Object.keys(input) },
    });

    return goal;
  }

  async addGoalCheckIn(
    id: string,
    organizationId: string,
    checkIn: {
      progress: number;
      notes?: string;
      keyResultUpdates?: Array<{
        keyResultIndex: number;
        newValue: number;
      }>;
    },
    actorId: string
  ): Promise<HRGoalDocument> {
    const goal = await HRGoalModel.findOne({ _id: id, organizationId });
    if (!goal) {
      throw new NotFoundError('Goal');
    }

    if (!goal.checkIns) goal.checkIns = [];

    // Update key results if provided
    if (checkIn.keyResultUpdates?.length && goal.keyResults) {
      for (const update of checkIn.keyResultUpdates) {
        const kr = goal.keyResults[update.keyResultIndex];
        if (kr) {
          const previousValue = kr.currentValue || 0;
          kr.currentValue = update.newValue;

          // Add to check-in record
          if (!checkIn.keyResultUpdates) checkIn.keyResultUpdates = [];
          const existingUpdate = checkIn.keyResultUpdates.find(
            u => u.keyResultIndex === update.keyResultIndex
          );
          if (existingUpdate) {
            (existingUpdate as any).previousValue = previousValue;
          }
        }
      }
    }

    goal.checkIns.push({
      date: new Date(),
      progress: checkIn.progress,
      notes: checkIn.notes,
      createdById: actorId as any,
      keyResultUpdates: checkIn.keyResultUpdates?.map(u => ({
        ...u,
        previousValue: 0,
      })),
    });

    goal.progress = checkIn.progress;

    // Update status based on progress
    if (checkIn.progress >= 100) {
      goal.status = 'completed';
      goal.completedAt = new Date();
    } else if (checkIn.progress >= 70) {
      goal.status = 'on_track';
    } else if (checkIn.progress >= 40) {
      goal.status = 'at_risk';
    } else if (goal.status === 'draft') {
      goal.status = 'active';
    }

    await goal.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.goal.check_in',
      entityType: 'goal',
      entityId: id,
      metadata: { progress: checkIn.progress },
    });

    return goal;
  }

  // ============ Competencies ============

  async createCompetency(
    input: {
      organizationId: string;
      name: string;
      code?: string;
      description?: string;
      category?: string;
      proficiencyLevels?: any[];
      applicableToAll?: boolean;
      applicableDepartments?: string[];
      applicableJobLevels?: string[];
      defaultWeight?: number;
    },
    actorId: string
  ): Promise<HRCompetencyDocument> {
    const competency = await HRCompetencyModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.competency.create',
      entityType: 'competency',
      entityId: competency._id.toString(),
      metadata: { name: input.name },
    });

    return competency;
  }

  async queryCompetencies(query: {
    organizationId: string;
    category?: string;
    isActive?: boolean;
  } & PaginationParams): Promise<{ competencies: HRCompetencyDocument[]; total: number }> {
    const { organizationId, category, isActive, page = 1, limit = 50 } = query;

    const filter: any = { organizationId };
    if (category) filter.category = category;
    if (isActive !== undefined) filter.isActive = isActive;

    const [competencies, total] = await Promise.all([
      HRCompetencyModel.find(filter).sort({ sortOrder: 1, name: 1 }).skip((page - 1) * limit).limit(limit).exec(),
      HRCompetencyModel.countDocuments(filter),
    ]);

    return { competencies, total };
  }
}

export const performanceService = new PerformanceService();
