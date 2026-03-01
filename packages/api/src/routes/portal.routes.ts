import { Router } from 'express';
import { portalService } from '../services/portal.service';
import { authenticatePortal, requirePortalCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess } from '../utils/response';

const router = Router();

// ============ Authentication (No auth required) ============

// Lookup available portals for an email address
// Returns list of portals user has access to (for multi-portal support)
router.post('/auth/lookup', async (req, res, next) => {
  try {
    const { email } = req.body;
    const portals = await portalService.lookupPortalsForEmail(email);
    sendSuccess(res, { portals });
  } catch (error) {
    next(error);
  }
});

// Lookup portal by slug (for slug-based URLs like /portal/suitenote-sales)
router.get('/auth/lookup-slug/:slug', async (req, res, next) => {
  try {
    const { slug } = req.params;
    const portal = await portalService.lookupPortalBySlug(slug);
    sendSuccess(res, { portal });
  } catch (error) {
    next(error);
  }
});

// Portal login with access code
// If user has multiple portals, organizationId determines which one
router.post('/auth/login', async (req, res, next) => {
  try {
    const { email, accessCode, organizationId } = req.body;
    const result = await portalService.login(email, accessCode, organizationId);
    sendSuccess(res, {
      tokens: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
      user: {
        _id: result.user._id,
        email: result.user.email,
        contactId: result.user.contactId,
        organizationId: result.user.organizationId,
        status: result.user.status,
      },
      contact: {
        _id: result.profile.contact.id,
        attributes: {
          firstName: result.profile.contact.firstName,
          lastName: result.profile.contact.lastName,
          email: result.profile.contact.email,
          phone: result.profile.contact.phone,
        },
      },
      organization: {
        _id: result.profile.organization.id,
        name: result.profile.organization.name,
        branding: result.profile.organization.branding,
      },
      features: result.profile.features,
      capabilities: result.profile.capabilities,
    });
  } catch (error) {
    next(error);
  }
});

// Request new access code (for login)
router.post('/auth/request-code', async (req, res, next) => {
  try {
    const { email, organizationId } = req.body;
    const result = await portalService.requestAccessCode(email, organizationId);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

// Self-registration (if enabled in portal settings)
router.post('/auth/register', async (req, res, next) => {
  try {
    const { organizationId, email, firstName, lastName, phone } = req.body;
    const result = await portalService.selfRegister(organizationId, {
      email,
      firstName,
      lastName,
      phone,
    });
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

// Refresh token
router.post('/auth/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    const result = await portalService.refreshToken(refreshToken);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
});

// ============ Public Invoice View (No Auth) ============

// Public invoice view (no auth required) - for external invoices or checking invoice exists
// This allows viewing invoices sent to external emails (recipientEmail) without portal login
// IMPORTANT: This must be BEFORE authenticatePortal middleware
router.get(
  '/invoices/:id/public',
  async (req, res, next) => {
    try {
      const result = await portalService.getPublicInvoice(req.params.id);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Protected Routes ============

// All routes below require portal authentication
router.use(authenticatePortal);

// ============ Profile ============

// Get profile
router.get('/profile', async (req, res, next) => {
  try {
    const profile = await portalService.getProfile(
      req.portalUser!.userId,
      req.portalUser!.organizationId
    );
    sendSuccess(res, profile);
  } catch (error) {
    next(error);
  }
});

// Update profile
router.patch('/profile', async (req, res, next) => {
  try {
    const contact = await portalService.updateProfile(
      req.portalUser!.userId,
      req.portalUser!.organizationId,
      req.body
    );
    sendSuccess(res, contact);
  } catch (error) {
    next(error);
  }
});


// ============ Documents ============

// Get documents
router.get(
  '/documents',
  requirePortalCapabilities(['view_documents']),
  async (req, res, next) => {
    try {
      const { documentTypeId, limit } = req.query;
      const documents = await portalService.getDocuments({
        organizationId: req.portalUser!.organizationId,
        contactId: req.portalUser!.contactId,
        documentTypeId: documentTypeId as string,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      sendSuccess(res, { documents });
    } catch (error) {
      next(error);
    }
  }
);

// Get single document
router.get(
  '/documents/:id',
  requirePortalCapabilities(['view_documents']),
  async (req, res, next) => {
    try {
      const document = await portalService.getDocumentById(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { document });
    } catch (error) {
      next(error);
    }
  }
);

// Get document download URL
router.get(
  '/documents/:id/download',
  requirePortalCapabilities(['view_documents']),
  async (req, res, next) => {
    try {
      const downloadUrl = await portalService.getDocumentDownloadUrl(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { downloadUrl });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Events/Schedule ============

// Get upcoming events
router.get(
  '/events/upcoming',
  requirePortalCapabilities(['view_schedule']),
  async (req, res, next) => {
    try {
      const { limit } = req.query;
      const events = await portalService.getUpcomingEvents(
        req.portalUser!.organizationId,
        req.portalUser!.contactId,
        limit ? parseInt(limit as string, 10) : undefined
      );
      sendSuccess(res, { events });
    } catch (error) {
      next(error);
    }
  }
);

// Get past events
router.get(
  '/events/past',
  requirePortalCapabilities(['view_schedule']),
  async (req, res, next) => {
    try {
      const { limit } = req.query;
      const events = await portalService.getPastEvents(
        req.portalUser!.organizationId,
        req.portalUser!.contactId,
        limit ? parseInt(limit as string, 10) : undefined
      );
      sendSuccess(res, { events });
    } catch (error) {
      next(error);
    }
  }
);

// Get single event
router.get(
  '/events/:id',
  requirePortalCapabilities(['view_schedule']),
  async (req, res, next) => {
    try {
      const event = await portalService.getEventById(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { event });
    } catch (error) {
      next(error);
    }
  }
);

// Confirm event attendance
router.post(
  '/events/:id/confirm',
  requirePortalCapabilities(['view_schedule']),
  async (req, res, next) => {
    try {
      const event = await portalService.confirmEvent(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId,
        req.portalUser!.userId
      );
      sendSuccess(res, { event });
    } catch (error) {
      next(error);
    }
  }
);

// Cancel event participation
router.post(
  '/events/:id/cancel',
  requirePortalCapabilities(['view_schedule']),
  async (req, res, next) => {
    try {
      const event = await portalService.cancelEventParticipation(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId,
        req.portalUser!.userId
      );
      sendSuccess(res, { event });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Messages ============

// Get messages
router.get(
  '/messages',
  requirePortalCapabilities(['view_messages']),
  async (req, res, next) => {
    try {
      const { limit } = req.query;
      const messages = await portalService.getMessages(
        req.portalUser!.organizationId,
        req.portalUser!.contactId,
        limit ? parseInt(limit as string, 10) : undefined
      );
      sendSuccess(res, { messages });
    } catch (error) {
      next(error);
    }
  }
);

// Get single message
router.get(
  '/messages/:id',
  requirePortalCapabilities(['view_messages']),
  async (req, res, next) => {
    try {
      const message = await portalService.getMessageById(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { message });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Invoices & Payments ============

// Get invoices - use view_financials which all portal users have
router.get(
  '/invoices',
  requirePortalCapabilities(['view_financials']),
  async (req, res, next) => {
    try {
      const invoices = await portalService.getInvoices(
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { invoices });
    } catch (error) {
      next(error);
    }
  }
);

// Get single invoice
router.get(
  '/invoices/:id',
  requirePortalCapabilities(['view_financials']),
  async (req, res, next) => {
    try {
      const invoice = await portalService.getInvoiceById(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { invoice });
    } catch (error) {
      next(error);
    }
  }
);

// Get payments for invoice
router.get(
  '/invoices/:id/payments',
  requirePortalCapabilities(['view_financials']),
  async (req, res, next) => {
    try {
      const payments = await portalService.getPaymentsForInvoice(
        req.params.id,
        req.portalUser!.organizationId,
        req.portalUser!.contactId
      );
      sendSuccess(res, { payments });
    } catch (error) {
      next(error);
    }
  }
);

// Make payment
router.post(
  '/invoices/:id/pay',
  requirePortalCapabilities(['view_financials']),
  async (req, res, next) => {
    try {
      const { amount, method, stripePaymentIntentId, stripeChargeId, cardBrand, cardLast4 } =
        req.body;
      const payment = await portalService.recordPortalPayment(
        {
          organizationId: req.portalUser!.organizationId,
          invoiceId: req.params.id,
          contactId: req.portalUser!.contactId,
          amount,
          method,
          stripePaymentIntentId,
          stripeChargeId,
          cardBrand,
          cardLast4,
        },
        req.portalUser!.userId
      );
      sendSuccess(res, { payment }, 201);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Assets ============

// Get assigned assets
router.get('/assets', async (req, res, next) => {
  try {
    const assets = await portalService.getAssignedAssets(
      req.portalUser!.organizationId,
      req.portalUser!.contactId
    );
    sendSuccess(res, { assets });
  } catch (error) {
    next(error);
  }
});

export default router;
