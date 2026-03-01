import { HRJobRequisitionModel, HRJobRequisitionDocument } from '../../models/schemas/hr/jobRequisition.schema';
import { HRCandidateModel, HRCandidateDocument } from '../../models/schemas/hr/candidate.schema';
import { EmployeeModel } from '../../models/schemas/hr/employee.schema';
import { NotFoundError, ValidationError, ConflictError } from '../../utils/errors';
import { auditService } from '../audit.service';
import type { PaginationParams, RequisitionStatus, CandidateStage } from '@standard/shared';

// ============ Job Requisition ============

interface CreateRequisitionInput {
  organizationId: string;
  title: string;
  description?: string;
  jobProfileId?: string;
  departmentId: string;
  locationId?: string;
  reportingToId?: string;
  recruiterId?: string;
  openPositions?: number;
  employmentType?: string;
  workArrangement?: string;
  budgetedSalaryMin?: number;
  budgetedSalaryMax?: number;
  targetStartDate?: Date;
  targetFillDate?: Date;
  priority?: string;
  requisitionType?: string;
  justification?: string;
  hiringTeam?: Array<{ employeeId: string; role: string }>;
  interviewStages?: any[];
  customFields?: Record<string, unknown>;
}

interface UpdateRequisitionInput extends Partial<Omit<CreateRequisitionInput, 'organizationId'>> {
  status?: RequisitionStatus;
  postingDate?: Date;
  closingDate?: Date;
  isPostedInternally?: boolean;
  isPostedExternally?: boolean;
  externalJobBoards?: string[];
  careerPagePublished?: boolean;
}

interface RequisitionQuery extends PaginationParams {
  organizationId: string;
  status?: RequisitionStatus | RequisitionStatus[];
  departmentId?: string;
  recruiterId?: string;
  reportingToId?: string;
  priority?: string;
  search?: string;
}

class RecruitingService {
  // Generate requisition number
  private async generateRequisitionNumber(organizationId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await HRJobRequisitionModel.countDocuments({
      organizationId,
      createdAt: { $gte: new Date(year, 0, 1) },
    });
    return `REQ-${year}-${(count + 1).toString().padStart(4, '0')}`;
  }

  // Create requisition
  async createRequisition(input: CreateRequisitionInput, actorId: string): Promise<HRJobRequisitionDocument> {
    const requisitionNumber = await this.generateRequisitionNumber(input.organizationId);

    const requisition = await HRJobRequisitionModel.create({
      ...input,
      requisitionNumber,
      status: 'draft',
      openPositions: input.openPositions || 1,
      filledPositions: 0,
      createdById: actorId,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.requisition.create',
      entityType: 'requisition',
      entityId: requisition._id.toString(),
      metadata: { requisitionNumber, title: input.title },
    });

    return requisition;
  }

  // Get requisition by ID
  async getRequisitionById(id: string, organizationId: string): Promise<HRJobRequisitionDocument> {
    const requisition = await HRJobRequisitionModel.findOne({ _id: id, organizationId })
      .populate('departmentId', 'name')
      .populate('jobProfileId', 'title')
      .populate('reportingToId', 'firstName lastName')
      .populate('recruiterId', 'firstName lastName email')
      .populate('locationId', 'name');

    if (!requisition) {
      throw new NotFoundError('Job requisition');
    }

    return requisition;
  }

  // Query requisitions
  async queryRequisitions(query: RequisitionQuery): Promise<{ requisitions: HRJobRequisitionDocument[]; total: number }> {
    const {
      organizationId,
      status,
      departmentId,
      recruiterId,
      reportingToId,
      priority,
      search,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }
    if (departmentId) filter.departmentId = departmentId;
    if (recruiterId) filter.recruiterId = recruiterId;
    if (reportingToId) filter.reportingToId = reportingToId;
    if (priority) filter.priority = priority;

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { requisitionNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [requisitions, total] = await Promise.all([
      HRJobRequisitionModel.find(filter)
        .populate('departmentId', 'name')
        .populate('recruiterId', 'firstName lastName')
        .populate('reportingToId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRJobRequisitionModel.countDocuments(filter),
    ]);

    return { requisitions, total };
  }

  // Update requisition
  async updateRequisition(
    id: string,
    organizationId: string,
    input: UpdateRequisitionInput,
    actorId: string
  ): Promise<HRJobRequisitionDocument> {
    const requisition = await HRJobRequisitionModel.findOne({ _id: id, organizationId });
    if (!requisition) {
      throw new NotFoundError('Job requisition');
    }

    Object.assign(requisition, input);
    await requisition.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.requisition.update',
      entityType: 'requisition',
      entityId: id,
      metadata: { changes: Object.keys(input) },
    });

    return requisition;
  }

  // Change requisition status
  async changeRequisitionStatus(
    id: string,
    organizationId: string,
    newStatus: RequisitionStatus,
    actorId: string
  ): Promise<HRJobRequisitionDocument> {
    const requisition = await HRJobRequisitionModel.findOne({ _id: id, organizationId });
    if (!requisition) {
      throw new NotFoundError('Job requisition');
    }

    const oldStatus = requisition.status;

    // Handle posting date
    if (newStatus === 'open' && !requisition.postingDate) {
      requisition.postingDate = new Date();
    }

    requisition.status = newStatus;
    await requisition.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.requisition.status_change',
      entityType: 'requisition',
      entityId: id,
      metadata: { oldStatus, newStatus },
    });

    return requisition;
  }

  // ============ Candidates ============

  // Create candidate
  async createCandidate(
    input: {
      organizationId: string;
      requisitionId: string;
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      currentTitle?: string;
      currentCompany?: string;
      linkedinUrl?: string;
      source?: string;
      sourceDetails?: string;
      referredById?: string;
      resumeFileId?: string;
      resumeText?: string;
      coverLetterFileId?: string;
      coverLetterText?: string;
      totalExperienceYears?: number;
      workHistory?: any[];
      education?: any[];
      customFields?: Record<string, unknown>;
    },
    actorId: string
  ): Promise<HRCandidateDocument> {
    // Validate requisition exists and is open
    const requisition = await HRJobRequisitionModel.findOne({
      _id: input.requisitionId,
      organizationId: input.organizationId,
    });
    if (!requisition) {
      throw new NotFoundError('Job requisition');
    }

    // Check for duplicate candidate on same requisition
    const existing = await HRCandidateModel.findOne({
      organizationId: input.organizationId,
      requisitionId: input.requisitionId,
      email: input.email.toLowerCase(),
    });
    if (existing) {
      throw new ConflictError('This candidate has already applied for this position');
    }

    const candidate = await HRCandidateModel.create({
      ...input,
      email: input.email.toLowerCase(),
      stage: 'new',
      applicationDate: new Date(),
      stageChangedAt: new Date(),
    });

    // Update requisition applicant count
    await HRJobRequisitionModel.updateOne(
      { _id: input.requisitionId },
      { $inc: { totalApplicants: 1 } }
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.candidate.create',
      entityType: 'candidate',
      entityId: candidate._id.toString(),
      metadata: {
        requisitionId: input.requisitionId,
        email: input.email,
        source: input.source,
      },
    });

    return candidate;
  }

  // Get candidate by ID
  async getCandidateById(id: string, organizationId: string): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: id, organizationId })
      .populate('requisitionId', 'title requisitionNumber departmentId')
      .populate('recruiterId', 'firstName lastName email')
      .populate('referredById', 'firstName lastName');

    if (!candidate) {
      throw new NotFoundError('Candidate');
    }

    return candidate;
  }

  // Query candidates
  async queryCandidates(query: {
    organizationId: string;
    requisitionId?: string;
    stage?: CandidateStage | CandidateStage[];
    recruiterId?: string;
    source?: string;
    search?: string;
    addToTalentPool?: boolean;
  } & PaginationParams): Promise<{ candidates: HRCandidateDocument[]; total: number }> {
    const {
      organizationId,
      requisitionId,
      stage,
      recruiterId,
      source,
      search,
      addToTalentPool,
      page = 1,
      limit = 20,
      sortBy = 'applicationDate',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (requisitionId) filter.requisitionId = requisitionId;
    if (stage) {
      filter.stage = Array.isArray(stage) ? { $in: stage } : stage;
    }
    if (recruiterId) filter.recruiterId = recruiterId;
    if (source) filter.source = source;
    if (addToTalentPool !== undefined) filter.addToTalentPool = addToTalentPool;

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { currentTitle: { $regex: search, $options: 'i' } },
        { currentCompany: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [candidates, total] = await Promise.all([
      HRCandidateModel.find(filter)
        .populate('requisitionId', 'title requisitionNumber')
        .populate('recruiterId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRCandidateModel.countDocuments(filter),
    ]);

    return { candidates, total };
  }

  // Update candidate
  async updateCandidate(
    id: string,
    organizationId: string,
    input: Partial<{
      firstName: string;
      lastName: string;
      phone: string;
      currentTitle: string;
      currentCompany: string;
      linkedinUrl: string;
      recruiterId: string;
      overallRating: number;
      skillRatings: any[];
      notes: any[];
      tags: string[];
      addToTalentPool: boolean;
      talentPoolCategories: string[];
      customFields: Record<string, unknown>;
    }>,
    actorId: string
  ): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: id, organizationId });
    if (!candidate) {
      throw new NotFoundError('Candidate');
    }

    Object.assign(candidate, input);
    await candidate.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.candidate.update',
      entityType: 'candidate',
      entityId: id,
      metadata: { changes: Object.keys(input) },
    });

    return candidate;
  }

  // Move candidate to stage
  async moveCandidateStage(
    id: string,
    organizationId: string,
    newStage: CandidateStage,
    actorId: string,
    details?: {
      rejectionReason?: string;
      rejectionNotes?: string;
      withdrawalReason?: string;
    }
  ): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: id, organizationId });
    if (!candidate) {
      throw new NotFoundError('Candidate');
    }

    const oldStage = candidate.stage;
    const now = new Date();

    // Record stage history
    if (!candidate.previousStages) candidate.previousStages = [];
    candidate.previousStages.push({
      stage: oldStage,
      enteredAt: candidate.stageChangedAt || candidate.applicationDate,
      exitedAt: now,
      duration: candidate.stageChangedAt
        ? Math.round((now.getTime() - candidate.stageChangedAt.getTime()) / (1000 * 60 * 60))
        : 0,
    });

    candidate.stage = newStage;
    candidate.stageChangedAt = now;

    // Handle rejection
    if (newStage === 'rejected' && details) {
      candidate.rejectionReason = details.rejectionReason;
      candidate.rejectionNotes = details.rejectionNotes;
      candidate.rejectedAt = now;
      candidate.rejectedById = actorId as any;
    }

    // Handle withdrawal
    if (newStage === 'withdrawn' && details?.withdrawalReason) {
      candidate.withdrawalReason = details.withdrawalReason;
      candidate.withdrawnAt = now;
    }

    await candidate.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.candidate.stage_change',
      entityType: 'candidate',
      entityId: id,
      metadata: { oldStage, newStage },
    });

    return candidate;
  }

  // Schedule interview
  async scheduleInterview(
    candidateId: string,
    organizationId: string,
    interview: {
      scheduledAt: Date;
      duration: number;
      type: string;
      interviewerIds: string[];
      location?: string;
      meetingLink?: string;
      notes?: string;
    },
    actorId: string
  ): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: candidateId, organizationId });
    if (!candidate) {
      throw new NotFoundError('Candidate');
    }

    if (!candidate.interviews) candidate.interviews = [];
    candidate.interviews.push({
      ...interview,
      status: 'scheduled',
    } as any);

    await candidate.save();

    // Update requisition interview count
    await HRJobRequisitionModel.updateOne(
      { _id: candidate.requisitionId },
      { $inc: { totalInterviewed: 1 } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.interview.schedule',
      entityType: 'candidate',
      entityId: candidateId,
      metadata: {
        scheduledAt: interview.scheduledAt,
        type: interview.type,
      },
    });

    return candidate;
  }

  // Submit interview feedback
  async submitInterviewFeedback(
    candidateId: string,
    organizationId: string,
    interviewIndex: number,
    feedback: {
      rating: number;
      recommendation: string;
      strengths?: string[];
      concerns?: string[];
      notes?: string;
    },
    actorId: string
  ): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: candidateId, organizationId });
    if (!candidate) {
      throw new NotFoundError('Candidate');
    }

    if (!candidate.interviews || !candidate.interviews[interviewIndex]) {
      throw new ValidationError('Interview not found');
    }

    const interview = candidate.interviews[interviewIndex];
    if (!interview.feedback) interview.feedback = [];

    interview.feedback.push({
      interviewerId: actorId,
      ...feedback,
      submittedAt: new Date(),
    } as any);

    interview.status = 'completed';
    await candidate.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.interview.feedback',
      entityType: 'candidate',
      entityId: candidateId,
      metadata: { recommendation: feedback.recommendation },
    });

    return candidate;
  }

  // Create offer
  async createOffer(
    candidateId: string,
    organizationId: string,
    offer: {
      salary: number;
      bonus?: number;
      equity?: number;
      startDate: Date;
      expirationDate: Date;
      offerLetterFileId?: string;
      notes?: string;
    },
    actorId: string
  ): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: candidateId, organizationId });
    if (!candidate) {
      throw new NotFoundError('Candidate');
    }

    candidate.offer = {
      status: 'extended',
      ...offer,
      extendedAt: new Date(),
    };

    // Move to offer stage
    if (candidate.stage !== 'offer') {
      await this.moveCandidateStage(candidateId, organizationId, 'offer', actorId);
    }

    await candidate.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.offer.create',
      entityType: 'candidate',
      entityId: candidateId,
      metadata: { salary: offer.salary, startDate: offer.startDate },
    });

    return candidate;
  }

  // Respond to offer
  async respondToOffer(
    candidateId: string,
    organizationId: string,
    response: 'accepted' | 'declined',
    actorId: string,
    declineReason?: string
  ): Promise<HRCandidateDocument> {
    const candidate = await HRCandidateModel.findOne({ _id: candidateId, organizationId });
    if (!candidate || !candidate.offer) {
      throw new NotFoundError('Candidate or offer');
    }

    candidate.offer.status = response;
    candidate.offer.respondedAt = new Date();

    if (response === 'declined') {
      candidate.offer.declineReason = declineReason;
    }

    if (response === 'accepted') {
      candidate.hiredAt = new Date();
      await this.moveCandidateStage(candidateId, organizationId, 'hired', actorId);

      // Update requisition filled count
      await HRJobRequisitionModel.updateOne(
        { _id: candidate.requisitionId },
        { $inc: { filledPositions: 1 } }
      );
    }

    await candidate.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: `hr.offer.${response}`,
      entityType: 'candidate',
      entityId: candidateId,
      metadata: { response },
    });

    return candidate;
  }

  // Get recruiting pipeline stats
  async getPipelineStats(organizationId: string, requisitionId?: string): Promise<any> {
    const match: any = { organizationId: { $exists: true } };
    if (requisitionId) match.requisitionId = requisitionId;

    const stats = await HRCandidateModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
        },
      },
    ]);

    const bySource = await HRCandidateModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$source',
          count: { $sum: 1 },
        },
      },
    ]);

    return {
      byStage: Object.fromEntries(stats.map((s) => [s._id, s.count])),
      bySource: Object.fromEntries(bySource.map((s) => [s._id || 'unknown', s.count])),
    };
  }
}

export const recruitingService = new RecruitingService();
