import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { config } from './config';
import { defaultLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requireActiveSubscription, requireSubscriptionOrReadOnly } from './middleware/subscription';

// Import routes
import healthRoutes from './routes/health';
import stripeRoutes from './routes/stripe.routes';
import authorizeNetRoutes from './routes/authorizenet.routes';
import authRoutes from './routes/auth.routes';
import organizationRoutes from './routes/organization.routes';
import userRoutes from './routes/user.routes';
import roleRoutes from './routes/role.routes';
import auditLogRoutes from './routes/auditLog.routes';
import contactRoutes from './routes/contact.routes';
import salesRoutes from './routes/sales.routes';
import publicIntakeRoutes from './routes/publicIntake.routes';
import publicFormsRoutes from './routes/publicForms.routes';
import workflowRoutes from './routes/workflow.routes';
import taskRoutes from './routes/task.routes';
import meetingRoutes from './routes/meeting.routes';
import schedulingRoutes from './routes/scheduling.routes';
import fileRoutes from './routes/file.routes';
import docusealRoutes from './routes/docuseal.routes';
import communicationRoutes from './routes/communication.routes';
import financialRoutes from './routes/financial.routes';
import assetRoutes from './routes/asset.routes';
import reportingRoutes from './routes/reporting.routes';
import customReportsRoutes from './routes/customReports.routes';
import portalRoutes from './routes/portal.routes';
import formsRoutes from './routes/forms.routes';
import broadcastRoutes from './routes/broadcast.routes';
import emailListRoutes from './routes/emailList.routes';
import integrationRoutes from './routes/integration.routes';
import onboardingRoutes from './routes/onboarding.routes';
import moduleConfigRoutes from './routes/moduleConfig.routes';
import customModuleRecordRoutes from './routes/customModuleRecord.routes';
import aiRoutes from './routes/ai.routes';
import dashboardRoutes from './routes/dashboard.routes';
import chatRoutes from './routes/chat.routes';
import notepadRoutes from './routes/notepad.routes';
import payoutRoutes from './routes/payout.routes';
import serviceTransactionRoutes from './routes/serviceTransaction.routes';
import commissionRuleRoutes from './routes/commissionRule.routes';
import inventoryRoutes from './routes/inventory.routes';
import chairRentalRoutes from './routes/chairRental.routes';
import assetCrmRoutes from './routes/assetCrm.routes';
import quoteRoutes from './routes/quote.routes';
import portalConfigRoutes from './routes/portalConfig.routes';
import notificationRoutes from './routes/notification.routes';
import teamRoutes from './routes/team.routes';
import invitationRoutes from './routes/invitation.routes';
import calculatorRoutes from './routes/calculator.routes';
import financialsRoutes from './routes/financials.routes';
import postmarkWebhookRoutes from './routes/postmarkWebhook.routes';
import inboundEmailRoutes from './routes/inboundEmail.routes';
import dealRoutes from './routes/deal.routes';
import searchRoutes from './routes/search.routes';
import waitlistRoutes from './routes/waitlist.routes';
import googleEmailRoutes from './routes/googleEmail.routes';
import googleCalendarRoutes from './routes/googleCalendar.routes';
import provisioningRoutes from './routes/provisioning.routes';

// Appointment & Booking System
import serviceCatalogRoutes from './routes/serviceCatalog.routes';
import serviceProviderRoutes from './routes/serviceProvider.routes';
import appointmentRoutes from './routes/appointment.routes';
import bookingSettingsRoutes from './routes/bookingSettings.routes';
import publicBookingRoutes from './routes/publicBooking.routes';
import adminRoutes from './routes/admin.routes';

// HR Module
import hrRoutes from './routes/hr';

// Import System
import importRoutes from './routes/import.routes';

// Amortization (TValue)
import amortizationRoutes from './routes/amortization.routes';

// Ticketing & Projects
import ticketRoutes from './routes/ticket.routes';
import projectRoutes from './routes/project.routes';

// Spreadsheets
import spreadsheetRoutes from './routes/spreadsheet.routes';

// Trash / Recycle Bin
import trashRoutes from './routes/trash.routes';

export function createApp(): Application {
  const app = express();

  // Security middleware
  app.use(helmet());

  // CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, etc)
        if (!origin) {
          return callback(null, true);
        }
        
        // Allow configured origins
        if (config.cors.origins.includes(origin)) {
          return callback(null, true);
        }
        
        // Allow any railway.app subdomain in production
        if (origin.endsWith('.railway.app')) {
          return callback(null, true);
        }
        
        // Allow suitenote.com (www and apex) in production
        if (origin === 'https://www.suitenote.com' || origin === 'https://suitenote.com') {
          return callback(null, true);
        }
        
        // Allow localhost in development
        if (config.env !== 'production' && origin.includes('localhost')) {
          return callback(null, true);
        }
        
        console.warn(`CORS blocked origin: ${origin}`);
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Request logging
  if (config.env !== 'test') {
    app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));
  }

  // Payment webhooks need raw body - must be before json parsing
  app.use('/api/v1/stripe/webhook', express.raw({ type: 'application/json' }));
  app.use('/api/v1/stripe/subscription-webhook', express.raw({ type: 'application/json' }));
  app.use('/api/v1/authorizenet/webhook', express.raw({ type: 'application/json' }));

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Rate limiting
  app.use(defaultLimiter);

  // Trust proxy (for rate limiting behind reverse proxy)
  app.set('trust proxy', 1);

  // Serve static files from uploads directory (logos, etc.)
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // Health check routes (no auth required)
  app.use('/health', healthRoutes);

  // API v1 routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/organizations', organizationRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/roles', roleRoutes);
  app.use('/api/v1/teams', teamRoutes);
  app.use('/api/v1/invitations', invitationRoutes);
  app.use('/api/v1/audit-logs', auditLogRoutes);

  // Module 2: CRM/Contact System
  // Subscription enforcement: allows read, blocks create/update/delete without subscription
  app.use('/api/v1/contacts', requireSubscriptionOrReadOnly, contactRoutes);

  // Module 3: Sales & Intake
  app.use('/api/v1/sales', salesRoutes);
  app.use('/api/v1/public/intake', publicIntakeRoutes); // Public form submission (no auth)
  app.use('/api/v1/public/forms', publicFormsRoutes); // Public form viewing/submission (no auth)

  // Module 4: Workflow & Process Engine
  app.use('/api/v1/workflows', requireSubscriptionOrReadOnly, workflowRoutes);

  // Module 5: Tasks & Operations
  app.use('/api/v1/tasks', requireSubscriptionOrReadOnly, taskRoutes);
  app.use('/api/v1/meetings', requireSubscriptionOrReadOnly, meetingRoutes);

  // Module 6: Scheduling & Calendar
  app.use('/api/v1/scheduling', requireSubscriptionOrReadOnly, schedulingRoutes);

  // Module 7: Files & E-Signatures
  app.use('/api/v1/files', requireSubscriptionOrReadOnly, fileRoutes);
  app.use('/api/v1/documents', requireSubscriptionOrReadOnly, fileRoutes); // Backward compatibility alias
  app.use('/api/v1/docuseal', requireSubscriptionOrReadOnly, docusealRoutes);

  // Module 8: Communication
  app.use('/api/v1/communication', requireActiveSubscription, communicationRoutes);
  app.use('/api/v1/inbound-emails', inboundEmailRoutes); // Inbound emails should always be processed

  // Google Email OAuth (no auth required - handles OAuth flow)
  app.use('/api/v1/email/google', googleEmailRoutes);

  // Google Calendar OAuth (no auth required for callback - handles OAuth flow)
  app.use('/api/v1/calendar/google', googleCalendarRoutes);

  // AI (must be before /api/v1 catch-all so /api/v1/ai/demo is public)
  app.use('/api/v1/ai', aiRoutes);

  // Public Onboarding (no auth required) - must be before /api/v1 financial catch-all
  app.use('/api/v1/onboarding', onboardingRoutes);

  // Provisioning status (no auth required for onboarding polling)
  app.use('/api/v1/provisioning', provisioningRoutes);

  // Waitlist (public, no auth required)
  app.use('/api/v1/waitlist', waitlistRoutes);

  // Admin dashboard (separate auth)
  app.use('/api/v1/admin', adminRoutes);

  // Module 12: Client Portals (must be before /api/v1 financial catch-all)
  app.use('/api/v1/portal', portalRoutes);
  app.use('/api/v1/portal-config', portalConfigRoutes);

  // Notifications (must be before /api/v1 financial catch-all)
  app.use('/api/v1/notifications', notificationRoutes);

  // Payment Gateways (must be before financial routes catch-all to avoid auth on webhooks)
  app.use('/api/v1/stripe', stripeRoutes);
  app.use('/api/v1/authorizenet', authorizeNetRoutes);

  // Module 9: Financial Operations (also mount at /api/v1 so /api/v1/invoices works for frontend)
  app.use('/api/v1/financial', requireSubscriptionOrReadOnly, financialRoutes);
  app.use('/api/v1', requireSubscriptionOrReadOnly, financialRoutes);

  // Quotes (related to financial, templates & proposals)
  app.use('/api/v1/quotes', requireSubscriptionOrReadOnly, quoteRoutes);

  // Module 10: Inventory & Assets
  app.use('/api/v1/assets', requireSubscriptionOrReadOnly, assetRoutes);

  // Asset CRM (deals, contracts, payments, analytics, partners, interactions)
  app.use('/api/v1/asset-crm', assetCrmRoutes);

  // Deals / CRM Deals
  app.use('/api/v1/deals', requireSubscriptionOrReadOnly, dealRoutes);

  // Module 11: Reporting & Dashboards
  app.use('/api/v1/reports', reportingRoutes);
  app.use('/api/v1/custom-reports', customReportsRoutes);

  // Module 13: Forms & Configuration
  app.use('/api/v1/forms', requireSubscriptionOrReadOnly, formsRoutes);

  // Module 14: Email Marketing / Broadcast
  app.use('/api/v1/broadcast', requireActiveSubscription, broadcastRoutes);
  app.use('/api/v1/email-lists', requireActiveSubscription, emailListRoutes);

  // Postmark Webhooks (no auth - called by Postmark servers)
  app.use('/api/v1/webhooks/postmark', postmarkWebhookRoutes);

  // Module 15: Integrations
  app.use('/api/v1/integrations', integrationRoutes);

  // NOTE: Onboarding routes moved earlier (before /api/v1 financial catch-all)

  // Module Configuration & Customization
  app.use('/api/v1/config', moduleConfigRoutes);

  // Custom Module Records
  app.use('/api/v1/custom', customModuleRecordRoutes);

  // Dashboard
  app.use('/api/v1/dashboard', dashboardRoutes);

  // Universal Search
  app.use('/api/v1/search', searchRoutes);

  // Calculator
  app.use('/api/v1/calculator', calculatorRoutes);

  // Financials Dashboard
  app.use('/api/v1/financials', financialsRoutes);

  // Chat / Messaging
  app.use('/api/v1/chat', chatRoutes);

  // User Notepad
  app.use('/api/v1/notepad', notepadRoutes);

  // Salon Management (Payouts, Commission, Inventory, Chair Rentals)
  app.use('/api/v1/payouts', requireSubscriptionOrReadOnly, payoutRoutes);
  app.use('/api/v1/service-transactions', requireSubscriptionOrReadOnly, serviceTransactionRoutes);
  app.use('/api/v1/commission-rules', requireSubscriptionOrReadOnly, commissionRuleRoutes);
  app.use('/api/v1/inventory', requireSubscriptionOrReadOnly, inventoryRoutes);
  app.use('/api/v1/chair-rentals', requireSubscriptionOrReadOnly, chairRentalRoutes);

  // Ticketing System (Support Desk)
  app.use('/api/v1/tickets', requireSubscriptionOrReadOnly, ticketRoutes);

  // Projects
  app.use('/api/v1/projects', requireSubscriptionOrReadOnly, projectRoutes);

  // Appointment & Booking System
  app.use('/api/v1/services', requireSubscriptionOrReadOnly, serviceCatalogRoutes);
  app.use('/api/v1/service-providers', requireSubscriptionOrReadOnly, serviceProviderRoutes);
  app.use('/api/v1/appointments', requireSubscriptionOrReadOnly, appointmentRoutes);
  app.use('/api/v1/booking-settings', requireSubscriptionOrReadOnly, bookingSettingsRoutes);
  app.use('/api/v1/public/booking', publicBookingRoutes); // Public booking (no auth) - always allow clients to book

  // Module 16: HR (Human Resources)
  app.use('/api/v1/hr', requireSubscriptionOrReadOnly, hrRoutes);

  // Universal Import System
  app.use('/api/v1/import', requireSubscriptionOrReadOnly, importRoutes);

  // Amortization Calculator (TValue)
  app.use('/api/v1/amortization', requireSubscriptionOrReadOnly, amortizationRoutes);

  // Spreadsheets (Core Module - FortuneSheet)
  app.use('/api/v1/spreadsheets', requireSubscriptionOrReadOnly, spreadsheetRoutes);

  // Trash / Recycle Bin
  app.use('/api/v1/trash', requireSubscriptionOrReadOnly, trashRoutes);

  // Future module routes will be added here:
  // app.use('/api/v1/tasks', taskRoutes);
  // app.use('/api/v1/events', eventRoutes);
  // app.use('/api/v1/documents', documentRoutes);
  // app.use('/api/v1/messages', messageRoutes);
  // app.use('/api/v1/invoices', invoiceRoutes);
  // app.use('/api/v1/assets', assetRoutes);

  // 404 handler
  app.use(notFoundHandler);

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
}
