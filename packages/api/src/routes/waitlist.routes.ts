import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { waitlistService } from '../services/waitlist.service';
import { validate } from '../middleware/validate';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// Available platforms users can select from
const AVAILABLE_PLATFORMS = [
  'Salesforce',
  'HubSpot',
  'Zoho CRM',
  'Pipedrive',
  'Monday.com',
  'Asana',
  'Trello',
  'Notion',
  'Airtable',
  'QuickBooks',
  'Xero',
  'FreshBooks',
  'Slack',
  'Microsoft Teams',
  'Google Workspace',
  'Microsoft 365',
  'Mailchimp',
  'Constant Contact',
  'Calendly',
  'Acuity',
  'DocuSign',
  'Adobe Sign',
  'Dropbox',
  'Box',
  'Zendesk',
  'Intercom',
  'Freshdesk',
] as const;

// Team size options
const TEAM_SIZES = [
  'Just me',
  '2-5',
  '6-10',
  '11-25',
  '26-50',
  '51-100',
  '100+',
] as const;

// Validation schemas
const joinWaitlistSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  organizationName: z.string().min(1).max(200),
  currentPlatforms: z.array(z.string()).default([]),
  teamSize: z.enum(TEAM_SIZES),
  demoConfig: z.string().optional(),
});

const checkEmailSchema = z.object({
  email: z.string().email(),
});

// Get available platforms and team sizes for form
router.get(
  '/options',
  (_req: Request, res: Response) => {
    sendSuccess(res, {
      platforms: AVAILABLE_PLATFORMS,
      teamSizes: TEAM_SIZES,
    });
  }
);

// Join waitlist (public endpoint)
router.post(
  '/join',
  validate({ body: joinWaitlistSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const entry = await waitlistService.join(req.body);
      sendCreated(res, {
        id: entry._id.toString(),
        email: entry.email,
        status: entry.status,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Check if email is on waitlist (public endpoint - used by login page)
router.post(
  '/check',
  validate({ body: checkEmailSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await waitlistService.checkEmail(req.body.email);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
