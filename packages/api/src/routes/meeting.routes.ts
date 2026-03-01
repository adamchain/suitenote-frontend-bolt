import { Router, Request, Response, NextFunction } from 'express';
import { meetingService } from '../services/meeting.service';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';
import type { Meeting, MeetingAgendaItem, MeetingActionItem, MeetingAttendee } from '@standard/shared';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Meetings ============

// Create meeting (any authenticated user can create meetings)
// Date/time are optional for impromptu meetings
router.post(
  '/',
  validate([
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('startTime').optional().isISO8601().toDate(),
    body('endTime').optional().isISO8601().toDate(),
    body('location').optional().isString().trim(),
    body('meetingLink').optional().isString().trim(),
    body('type').optional().isIn(['video_call', 'phone_call', 'in_person', 'other']),
    body('hostId').optional().isMongoId(),
    body('attendees').optional().isArray(),
    body('attendees.*.type').optional().isIn(['user', 'contact', 'external']),
    body('attendees.*.userId').optional().isMongoId(),
    body('attendees.*.contactId').optional().isMongoId(),
    body('attendees.*.email').optional().isEmail(),
    body('attendees.*.name').optional().isString().trim(),
    body('isPrivate').optional().isBoolean(),
    body('teamId').optional().isMongoId(),
    body('contactId').optional().isMongoId(),
    body('leadId').optional().isMongoId(),
    body('taskId').optional().isMongoId(),
    // Agenda items
    body('agenda').optional().isArray(),
    body('agenda.*.id').optional().isString(),
    body('agenda.*.title').optional().isString().trim(),
    body('agenda.*.description').optional().isString().trim(),
    body('agenda.*.duration').optional().isInt({ min: 0 }),
    body('agenda.*.presenter').optional().isMongoId(),
    body('agenda.*.order').optional().isInt({ min: 0 }),
    body('agenda.*.completed').optional().isBoolean(),
    body('agenda.*.notes').optional().isString().trim(),
    // Action items
    body('actionItems').optional().isArray(),
    body('actionItems.*.id').optional().isString(),
    body('actionItems.*.title').optional().isString().trim(),
    body('actionItems.*.description').optional().isString().trim(),
    body('actionItems.*.assigneeId').optional().isMongoId(),
    body('actionItems.*.assigneeName').optional().isString().trim(),
    body('actionItems.*.dueDate').optional().isISO8601().toDate(),
    body('actionItems.*.priority').optional().isIn(['low', 'medium', 'high']),
    body('actionItems.*.status').optional().isIn(['pending', 'in_progress', 'completed']),
    body('notes').optional().isString().trim(),
    body('summary').optional().isString().trim(),
    body('reminder').optional().isInt({ min: 0 }),
    body('templateId').optional().isString().trim(),
    body('metadata').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get organization settings for privacy defaults
      let isPrivate = req.body.isPrivate;
      if (isPrivate === undefined) {
        const org = await OrganizationModel.findById(req.auth!.organizationId).select('settings.privacy');
        isPrivate = org?.settings?.privacy?.meetingsPrivateByDefault ?? false;
      }

      const meeting = await meetingService.create(
        {
          organizationId: req.auth!.organizationId,
          hostId: req.body.hostId || req.auth!.userId,
          ...req.body,
          isPrivate,
        },
        req.auth!.userId
      );
      sendCreated(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Query meetings (any authenticated user can view meetings in their org)
// Privacy: Only shows meetings the user can access (public, or private where they're host/attendee/team member)
router.get(
  '/',
  validate([
    query('hostId').optional().isMongoId(),
    query('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled', 'no_show']),
    query('type').optional().isIn(['video_call', 'phone_call', 'in_person', 'other']),
    query('contactId').optional().isMongoId(),
    query('leadId').optional().isMongoId(),
    query('teamId').optional().isMongoId(),
    query('startAfter').optional().isISO8601().toDate(),
    query('startBefore').optional().isISO8601().toDate(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await meetingService.query({
        organizationId: req.auth!.organizationId,
        userId: req.auth!.userId, // For privacy filtering
        hostId: req.query.hostId as string,
        status: req.query.status as any,
        type: req.query.type as any,
        contactId: req.query.contactId as string,
        leadId: req.query.leadId as string,
        teamId: req.query.teamId as string,
        startAfter: req.query.startAfter as unknown as Date,
        startBefore: req.query.startBefore as unknown as Date,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        meetings: result.meetings,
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

// Get my meetings (any authenticated user can view their own meetings)
router.get(
  '/my',
  validate([
    query('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled', 'no_show']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await meetingService.getMyMeetings(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.status as any,
        page,
        limit
      );
      sendSuccess(res, {
        meetings: result.meetings,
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

// Get upcoming meetings (any authenticated user can view)
router.get(
  '/upcoming',
  validate([
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limit = (req.query.limit as unknown as number) || 10;
      const meetings = await meetingService.getUpcoming(
        req.auth!.organizationId,
        req.auth!.userId,
        limit
      );
      sendSuccess(res, meetings);
    } catch (error) {
      next(error);
    }
  }
);

// Get today's meetings (any authenticated user can view)
router.get(
  '/today',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meetings = await meetingService.getTodaysMeetings(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, meetings);
    } catch (error) {
      next(error);
    }
  }
);

// Get meeting by ID (privacy enforced: user must have access)
router.get(
  '/:id',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.getById(req.params.id, req.auth!.organizationId, req.auth!.userId);
      sendSuccess(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Update meeting (any authenticated user can update meetings in their org)
router.patch(
  '/:id',
  validate([
    param('id').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('startTime').optional().isISO8601().toDate(),
    body('endTime').optional().isISO8601().toDate(),
    body('location').optional().isString().trim(),
    body('meetingLink').optional().isString().trim(),
    body('type').optional().isIn(['video_call', 'phone_call', 'in_person', 'other']),
    body('attendees').optional().isArray(),
    body('isPrivate').optional().isBoolean(),
    body('teamId').optional().isMongoId(),
    // Agenda items
    body('agenda').optional().isArray(),
    body('agenda.*.id').optional().isString(),
    body('agenda.*.title').optional().isString().trim(),
    body('agenda.*.description').optional().isString().trim(),
    body('agenda.*.duration').optional().isInt({ min: 0 }),
    body('agenda.*.presenter').optional().isMongoId(),
    body('agenda.*.order').optional().isInt({ min: 0 }),
    body('agenda.*.completed').optional().isBoolean(),
    body('agenda.*.notes').optional().isString().trim(),
    // Action items
    body('actionItems').optional().isArray(),
    body('actionItems.*.id').optional().isString(),
    body('actionItems.*.title').optional().isString().trim(),
    body('actionItems.*.description').optional().isString().trim(),
    body('actionItems.*.assigneeId').optional().isMongoId(),
    body('actionItems.*.assigneeName').optional().isString().trim(),
    body('actionItems.*.dueDate').optional().isISO8601().toDate(),
    body('actionItems.*.priority').optional().isIn(['low', 'medium', 'high']),
    body('actionItems.*.status').optional().isIn(['pending', 'in_progress', 'completed']),
    body('notes').optional().isString().trim(),
    body('summary').optional().isString().trim(),
    body('reminder').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Start meeting (any authenticated user can start meetings they're involved in)
router.post(
  '/:id/start',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.startMeeting(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Complete meeting (any authenticated user can complete meetings)
router.post(
  '/:id/complete',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.completeMeeting(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel meeting (any authenticated user can cancel meetings)
router.post(
  '/:id/cancel',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.cancelMeeting(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Mark as no-show (any authenticated user can mark no-show)
router.post(
  '/:id/no-show',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.markNoShow(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, meeting);
    } catch (error) {
      next(error);
    }
  }
);

// Delete meeting (any authenticated user can delete meetings)
router.delete(
  '/:id',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await meetingService.delete(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ AI Summary ============

// Generate AI summary for a meeting
router.post(
  '/:id/generate-summary',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const meeting = await meetingService.getById(req.params.id, req.auth!.organizationId);

      if (!meeting) {
        res.status(404).json({
          success: false,
          error: { message: 'Meeting not found' },
        });
        return;
      }

      const openaiApiKey = process.env.OPENAI_API_KEY;
      if (!openaiApiKey) {
        res.status(500).json({
          success: false,
          error: { message: 'OpenAI API key not configured' },
        });
        return;
      }

      // Build context about the meeting for AI
      const meetingContext = buildMeetingContext(meeting as unknown as Meeting);

      const systemPrompt = `You are a professional meeting summarizer. Based on the meeting details provided, create a concise summary as a bullet-point list that captures the key takeaways from the meeting.

GUIDELINES:
- Write in past tense if the meeting is completed, present tense if in progress
- Use bullet points (start each line with "• ")
- Keep each bullet point to 1-2 sentences max
- Include 3-6 bullet points depending on meeting content
- First bullet should be a brief overview (type of meeting, general purpose)
- Include key topics discussed (from agenda items)
- Mention any key decisions made
- Include action items and who they're assigned to
- If it's an impromptu meeting, note that in the overview
- Be professional but conversational

FORMAT:
• [Overview bullet - what kind of meeting and general purpose]
• [Key discussion point or topic covered]
• [Another key point or decision]
• [Action item: task - assigned to person] (if applicable)

EXAMPLES:
• Impromptu video call to align on Q4 marketing strategy
• Team agreed to increase social media ad spend by 20%
• New email campaign to launch by month-end
• Action: Sarah to draft campaign brief by Friday
• Action: Mike to finalize budget allocation

• Scheduled check-in with client on website redesign progress
• Initial mockups presented and received positive feedback
• Minor revisions requested for the color scheme
• Follow-up meeting scheduled for next week to review final designs`;

      const userPrompt = `Please generate a natural, professional summary for this meeting:\n\n${meetingContext}`;

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: 500,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('OpenAI API error:', error);
        res.status(500).json({
          success: false,
          error: { message: 'Failed to generate summary' },
        });
        return;
      }

      const data = await response.json() as { choices?: { message?: { content?: string } }[] };
      const generatedSummary = data.choices?.[0]?.message?.content?.trim() || 'Unable to generate summary.';

      // Save the generated summary to the meeting
      const updatedMeeting = await meetingService.update(
        req.params.id,
        req.auth!.organizationId,
        { summary: generatedSummary },
        req.auth!.userId
      );

      sendSuccess(res, {
        summary: generatedSummary,
        meeting: updatedMeeting,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Helper function to build meeting context for AI
function buildMeetingContext(meeting: Meeting): string {
  const lines: string[] = [];

  // Basic info
  lines.push(`Meeting Title: ${meeting.title}`);
  lines.push(`Type: ${meeting.type?.replace('_', ' ') || 'general'}`);
  lines.push(`Status: ${meeting.status}`);

  // Timing
  if (meeting.startTime && meeting.endTime) {
    const start = new Date(meeting.startTime);
    const end = new Date(meeting.endTime);
    const durationMins = Math.round((end.getTime() - start.getTime()) / (1000 * 60));
    lines.push(`Date: ${start.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}`);
    lines.push(`Time: ${start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} - ${end.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} (${durationMins} minutes)`);
  } else {
    lines.push(`This was an impromptu meeting (no scheduled time)`);
  }

  // Description
  if (meeting.description) {
    lines.push(`Description: ${meeting.description}`);
  }

  // Location
  if (meeting.location) {
    lines.push(`Location: ${meeting.location}`);
  }

  // Attendees count
  if (meeting.attendees && meeting.attendees.length > 0) {
    const attendeeNames = meeting.attendees
      .map((a: MeetingAttendee) => a.name || a.email || 'Unknown')
      .slice(0, 5)
      .join(', ');
    const moreCount = meeting.attendees.length > 5 ? ` and ${meeting.attendees.length - 5} others` : '';
    lines.push(`Attendees: ${attendeeNames}${moreCount}`);
  }

  // Agenda items
  if (meeting.agenda && meeting.agenda.length > 0) {
    lines.push(`\nAgenda Items:`);
    meeting.agenda.forEach((item: MeetingAgendaItem, i: number) => {
      const status = item.completed ? '(completed)' : '(discussed)';
      lines.push(`${i + 1}. ${item.title} ${status}`);
      if (item.notes) {
        lines.push(`   Notes: ${item.notes}`);
      }
    });
  }

  // Action items
  if (meeting.actionItems && meeting.actionItems.length > 0) {
    lines.push(`\nAction Items:`);
    meeting.actionItems.forEach((item: MeetingActionItem, i: number) => {
      const assignee = item.assigneeName ? ` (assigned to: ${item.assigneeName})` : '';
      const status = item.status === 'completed' ? ' - DONE' : '';
      lines.push(`${i + 1}. ${item.title}${assignee}${status}`);
    });
  }

  // Meeting notes
  if (meeting.notes) {
    lines.push(`\nMeeting Notes:\n${meeting.notes}`);
  }

  return lines.join('\n');
}

// ============ Stats ============

// Meetings by status (any authenticated user can view)
router.get(
  '/stats/by-status',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await meetingService.getCountsByStatus(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

export default router;
