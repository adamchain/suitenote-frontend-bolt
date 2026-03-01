import { useEffect, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { usePortalAuthStore } from './stores/portalAuthStore';
import { useInactivityTimeout } from './hooks/useInactivityTimeout';
import { PageTransitionLoader } from './components/ui/PageTransitionLoader';

// Loading spinner for lazy-loaded components
function PageLoader() {
  return (
    <PageTransitionLoader
      fullScreen={false}
      message="Loading..."
      className="min-h-[400px] bg-background"
    />
  );
}

// Layouts
import MainLayout from './components/layouts/MainLayout';
import AuthLayout from './components/layouts/AuthLayout';
import SettingsLayout from './components/layouts/SettingsLayout';
import PortalLayout from './components/layouts/PortalLayout';

// UI Components
import { ToastContainer } from './components/ui/Toast';
import { CommandPalette } from './components/global';
import ScrollToTop from './components/ScrollToTop';

// Auth Pages
import LoginPage from './pages/auth/LoginPage';
import AcceptInvitePage from './pages/auth/AcceptInvitePage';

// Public Pages

// Protected Pages
import DashboardPage from './pages/DashboardPage';
import CreateOrgPage from './pages/CreateOrgPage';

// Contacts Pages
import { ContactsListPage, ContactDetailPage, CreateContactPage, EditContactPage } from './pages/contacts';

// Assets Pages
import { AssetsListPage } from './pages/assets';

// Tasks Pages (two-panel: list left, detail right)
import { TasksListPage, TaskDetailPage, TasksTwoPanelLayout } from './pages/tasks';

// Meetings Pages
import MeetingsListPage from './pages/meetings/MeetingsListPage';
import MeetingDetailPage from './pages/meetings/MeetingDetailPage';

// Workflows Pages
import { WorkflowsListPage, WorkflowInstanceDetailPage } from './pages/workflows';

// Calendar Page
import { CalendarPage } from './pages/calendar';

// Documents Page (legacy)
import { DocumentsListPage } from './pages/documents';

// Files Page
import FilesListPage from './pages/files/FilesListPage';

// Spreadsheets Pages
import { SpreadsheetsListPage, SpreadsheetEditorPage } from './pages/spreadsheets';

// Docs Pages
import { DocEditorPage } from './pages/docs';

// E-Signatures Page
import ESignaturesListPage from './pages/signatures/ESignaturesListPage';

// Invoices Pages
import { InvoicesListPage, InvoiceDetailPage } from './pages/invoices';

// Records Page (unified record list)
import RecordsPage from './pages/RecordsPage';

// Activity Page
import ActivityPage from './pages/ActivityPage';

// Calculator Page
import CalculatorPage from './pages/CalculatorPage';

// Financials Page
import FinancialsPage from './pages/FinancialsPage';

// Reports Pages
import { ReportsPage } from './pages/reports';

// Forms Pages
import { FormsListPage, FormBuilderPage, FormSubmissionsPage, PublicFormPage } from './pages/forms';

// Custom Module Pages
import { CustomModulePage, CustomRecordDetailPage } from './pages/custom';

// Messages Pages
import { MessagesPage } from './pages/messages';

// Emails Pages
import { EmailsPage } from './pages/emails';

// CRM Pages
import { CRMPage, LeadDetailPage } from './pages/crm';

// Tickets Pages
import { TicketsListPage } from './pages/tickets';

// Projects Pages
import { ProjectsListPage, ProjectDetailPage } from './pages/projects';

// Migration Pages
import { MigratePage } from './pages/migrate/MigratePage';

// HR Pages
import {
  HRDashboardPage,
  OrgChartPage,
  EmployeesListPage,
  EmployeeDetailPage,
  CreateEmployeePage,
  EditEmployeePage,
  DepartmentsListPage,
  CreateDepartmentPage,
  TimeOffListPage,
  TimeOffCalendarPage,
  RecruitingDashboardPage,
  PipelinePage,
  PerformanceDashboardPage,
  GoalsListPage,
} from './pages/hr';

// Salon Management Pages
import PayoutsPage from './pages/salon/PayoutsPage';
import InventoryPage from './pages/salon/InventoryPage';
import ChairRentalsPage from './pages/salon/ChairRentalsPage';

// Appointment & Booking Pages
import { AppointmentsPage, ServicesPage, ProvidersPage, BookingSettingsPage } from './pages/appointments';
import { PublicBookingPage } from './pages/booking';

// AI Setup Pages
import { AISetupPage, SetupWizard } from './pages/setup';

// Onboarding Wizard
import OnboardingWizard from './pages/onboarding/OnboardingWizard';

// Landing/Signup Pages
import SetupChat from './pages/SetupChat';
import LandingPage from './pages/LandingPage';
import PricingPage from './pages/PricingPage';

// Waitlist Pages
import { WaitlistPage, WaitlistThankYouPage, WaitlistPendingPage } from './pages/waitlist';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import AboutPage from './pages/AboutPage';
import SalesPage from './pages/SalesPage';

// Portal Pages
import {
  PortalLoginPage,
  PortalDashboardPage,
  PortalDocumentsPage,
  PortalSchedulePage,
  PortalMessagesPage,
  PortalInvoicesPage,
  PortalProfilePage,
} from './pages/portal';

// Profile Page
import ProfilePage from './pages/profile/ProfilePage';

// Help Page
import HelpPage from './pages/help/HelpPage';
import RoadmapPage from './pages/RoadmapPage';

// Trash Page
import { TrashPage } from './pages/trash';

// Admin Pages
import { AdminLoginPage, AdminDashboardPage } from './pages/admin';

// Settings Pages
import OrganizationSettingsPage from './pages/settings/OrganizationSettingsPage';
import BrandingSettingsPage from './pages/settings/BrandingSettingsPage';
import ModulesSettingsPage from './pages/settings/ModulesSettingsPage';
import ContactTypesSettingsPage from './pages/settings/ContactTypesSettingsPage';
import PipelineStagesSettingsPage from './pages/settings/PipelineStagesSettingsPage';
import UsersSettingsPage from './pages/settings/UsersSettingsPage';
import RolesSettingsPage from './pages/settings/RolesSettingsPage';
import IntegrationsSettingsPage from './pages/settings/IntegrationsSettingsPage';
import AIAssistantPage from './pages/settings/AIAssistantPage';
import PortalSettingsPage from './pages/settings/PortalSettingsPage';
import NotificationsSettingsPage from './pages/settings/NotificationsSettingsPage';
import TeamSettingsPage from './pages/settings/TeamSettingsPage';
import PaymentsSettingsPage from './pages/settings/PaymentsSettingsPage';
import BillingSettingsPage from './pages/settings/BillingSettingsPage';

// Protected route wrapper - redirects to login if not authenticated
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return <PageTransitionLoader message="Authenticating..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// Protected portal route wrapper - redirects to portal login if not authenticated
function ProtectedPortalRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = usePortalAuthStore();

  if (isLoading) {
    return <PageTransitionLoader message="Loading portal..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/portal/login" replace />;
  }

  return <>{children}</>;
}

// Check if running as PWA (standalone mode)
function isStandaloneMode() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

// Root: show landing when not authenticated, app (MainLayout) when authenticated
// In standalone mode (PWA), skip landing page and go straight to login/dashboard
function AuthAwareRoot() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);

  if (isLoading) {
    return <PageTransitionLoader message="Loading..." />;
  }

  if (!isAuthenticated) {
    // In standalone mode (PWA), redirect to login instead of showing landing page
    if (isStandaloneMode()) {
      return <Navigate to="/login" replace />;
    }
    if (location.pathname !== '/') {
      return <Navigate to="/" replace />;
    }
    return <LandingPage />;
  }

  return (
    <MainLayout>
      <Outlet />
    </MainLayout>
  );
}

function App() {
  const setLoading = useAuthStore((state) => state.setLoading);
  const setPortalLoading = usePortalAuthStore((state) => state.setLoading);

  // Initialize loading state to false after hydration
  useEffect(() => {
    setLoading(false);
    setPortalLoading(false);
  }, [setLoading, setPortalLoading]);

  // Auto-logout after 30 minutes of inactivity
  useInactivityTimeout();

  return (
    <Suspense fallback={<PageLoader />}>
      <ScrollToTop />
      <Routes>
        {/* Setup chat - AI-powered business configuration */}
        <Route path="/setup-chat" element={<SetupChat />} />

        {/* Setup wizard - account creation after setup-chat */}
        <Route path="/setup" element={<SetupWizard />} />

        {/* Legacy routes - redirect to setup-chat */}
        <Route path="/onboarding" element={<Navigate to="/setup-chat" replace />} />
        <Route path="/landing-chat" element={<Navigate to="/setup-chat" replace />} />

        {/* Auth routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* Team invitation acceptance (public) */}
        <Route path="/invite/:token" element={<AcceptInvitePage />} />

        {/* Waitlist routes (public) */}
        <Route path="/waitlist" element={<WaitlistPage />} />
        <Route path="/waitlist/thank-you" element={<WaitlistThankYouPage />} />
        <Route path="/waitlist/pending" element={<WaitlistPendingPage />} />

        {/* Legal & Public Pages */}
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/sales" element={<SalesPage />} />

        {/* Admin routes (separate auth system) */}
        <Route path="/admin" element={<AdminLoginPage />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />

        {/* Public form route (no authentication required) */}
        <Route path="/forms/public/:organizationId/:formId" element={<PublicFormPage />} />

        {/* Public booking route (no authentication required) */}
        <Route path="/book/:organizationId" element={<PublicBookingPage />} />

        {/* Doc editor - full screen, outside main layout */}
        <Route
          path="/docs/new"
          element={
            <ProtectedRoute>
              <DocEditorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/docs/:id"
          element={
            <ProtectedRoute>
              <DocEditorPage />
            </ProtectedRoute>
          }
        />

        {/* Root: landing when not authenticated, app when authenticated */}
        <Route path="/" element={<AuthAwareRoot />}>
          {/* Dashboard is the default view */}
          <Route index element={<DashboardPage />} />
          <Route path="dashboard" element={<DashboardPage />} />

          {/* Create new organization */}
          <Route path="create-org" element={<CreateOrgPage />} />

          {/* Activity feed */}
          <Route path="activity" element={<ActivityPage />} />

          {/* Calculator */}
          <Route path="calculator" element={<CalculatorPage />} />

          {/* Records (unified record list) */}
          <Route path="records" element={<RecordsPage />} />

          {/* Contacts routes */}
          <Route path="contacts" element={<ContactsListPage />} />
          <Route path="contacts/new" element={<CreateContactPage />} />
          <Route path="contacts/:id" element={<ContactDetailPage />} />
          <Route path="contacts/:id/edit" element={<EditContactPage />} />

          {/* Assets routes */}
          <Route path="assets" element={<AssetsListPage />} />

          {/* Tasks routes - full width list, two-panel when task selected */}
          <Route path="tasks" element={<TasksListPage />} />
          <Route path="tasks/:id" element={<TasksTwoPanelLayout />} />

          {/* Meetings routes */}
          <Route path="meetings" element={<MeetingsListPage />} />
          <Route path="meetings/:id" element={<MeetingDetailPage />} />

          {/* Workflows routes */}
          <Route path="workflows" element={<WorkflowsListPage />} />
          <Route path="workflows/instances/:id" element={<WorkflowInstanceDetailPage />} />

          {/* Calendar routes */}
          <Route path="calendar" element={<CalendarPage />} />

          {/* Files routes */}
          <Route path="files" element={<FilesListPage />} />

          {/* Spreadsheets routes */}
          <Route path="spreadsheets" element={<SpreadsheetsListPage />} />
          <Route path="spreadsheets/:id" element={<SpreadsheetEditorPage />} />

          {/* Documents routes (backward compatibility) */}
          <Route path="documents" element={<FilesListPage />} />

          {/* E-Signatures route */}
          <Route path="signatures" element={<ESignaturesListPage />} />

          {/* Financials route */}
          <Route path="financials" element={<FinancialsPage />} />

          {/* Invoices routes */}
          <Route path="invoices" element={<InvoicesListPage />} />
          <Route path="invoices/:id" element={<InvoiceDetailPage />} />

          {/* Reports routes */}
          <Route path="reports" element={<ReportsPage />} />

          {/* Forms routes */}
          <Route path="forms" element={<FormsListPage />} />
          <Route path="forms/new" element={<FormBuilderPage />} />
          <Route path="forms/:id" element={<FormSubmissionsPage />} />
          <Route path="forms/:id/edit" element={<FormBuilderPage />} />
          <Route path="forms/:id/submissions" element={<FormSubmissionsPage />} />

          {/* Custom module routes */}
          <Route path="custom/:moduleName" element={<CustomModulePage />} />
          <Route path="module/:moduleName" element={<CustomModulePage />} />
          <Route path="module/:moduleName/:recordId" element={<CustomRecordDetailPage />} />

          {/* Messages routes */}
          <Route path="messages" element={<MessagesPage />} />

          {/* Emails routes */}
          <Route path="emails" element={<EmailsPage />} />

          {/* CRM routes */}
          <Route path="crm" element={<CRMPage />} />
          <Route path="crm/leads/:id" element={<LeadDetailPage />} />

          {/* Tickets routes */}
          <Route path="tickets" element={<TicketsListPage />} />

          {/* Projects routes */}
          <Route path="projects" element={<ProjectsListPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />

          {/* Migration/Import routes */}
          <Route path="migrate" element={<MigratePage />} />

          {/* HR routes */}
          <Route path="hr" element={<HRDashboardPage />} />
          <Route path="hr/org-chart" element={<OrgChartPage />} />
          <Route path="hr/employees" element={<EmployeesListPage />} />
          <Route path="hr/employees/new" element={<CreateEmployeePage />} />
          <Route path="hr/employees/:id" element={<EmployeeDetailPage />} />
          <Route path="hr/employees/:id/edit" element={<EditEmployeePage />} />
          <Route path="hr/departments" element={<DepartmentsListPage />} />
          <Route path="hr/departments/new" element={<CreateDepartmentPage />} />
          <Route path="hr/time-off" element={<TimeOffListPage />} />
          <Route path="hr/time-off/calendar" element={<TimeOffCalendarPage />} />
          <Route path="hr/recruiting" element={<RecruitingDashboardPage />} />
          <Route path="hr/recruiting/pipeline" element={<PipelinePage />} />
          <Route path="hr/performance" element={<PerformanceDashboardPage />} />
          <Route path="hr/performance/goals" element={<GoalsListPage />} />

          {/* Salon Management routes */}
          <Route path="payouts" element={<PayoutsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="chair-rentals" element={<ChairRentalsPage />} />

          {/* Appointment & Booking routes */}
          <Route path="appointments" element={<AppointmentsPage />} />
          <Route path="appointments/services" element={<ServicesPage />} />
          <Route path="appointments/providers" element={<ProvidersPage />} />
          <Route path="appointments/settings" element={<BookingSettingsPage />} />

          {/* Features/Modules route (standalone, without settings panel) */}
          <Route path="features" element={<ModulesSettingsPage />} />
          <Route path="modules" element={<ModulesSettingsPage />} />

          {/* Profile route */}
          <Route path="profile" element={<ProfilePage />} />

          {/* Help route */}
          <Route path="help" element={<HelpPage />} />

          {/* Roadmap route */}
          <Route path="roadmap" element={<RoadmapPage />} />

          {/* Trash route */}
          <Route path="trash" element={<TrashPage />} />

          {/* Settings routes with dedicated layout */}
          <Route path="settings" element={<SettingsLayout />}>
            <Route index element={<OrganizationSettingsPage />} />
            <Route path="organization" element={<OrganizationSettingsPage />} />
            <Route path="branding" element={<BrandingSettingsPage />} />
            <Route path="modules" element={<ModulesSettingsPage />} />
            <Route path="contact-types" element={<ContactTypesSettingsPage />} />
            <Route path="pipeline" element={<PipelineStagesSettingsPage />} />
            <Route path="users" element={<UsersSettingsPage />} />
            <Route path="roles" element={<RolesSettingsPage />} />
            <Route path="teams" element={<TeamSettingsPage />} />
            <Route path="integrations" element={<IntegrationsSettingsPage />} />
            <Route path="payments" element={<PaymentsSettingsPage />} />
            <Route path="billing" element={<BillingSettingsPage />} />
            <Route path="ai-assistant" element={<AIAssistantPage />} />
            <Route path="portal" element={<PortalSettingsPage />} />
            <Route path="notifications" element={<NotificationsSettingsPage />} />
            {/* Catch-all for unimplemented settings pages - redirect to main settings */}
            <Route path="*" element={<Navigate to="/settings" replace />} />
          </Route>
        </Route>

        {/* Portal login (public) - supports both /portal/login and /portal/:slug/login */}
        <Route path="/portal/login" element={<PortalLoginPage />} />
        <Route path="/portal/:orgSlug/login" element={<PortalLoginPage />} />

        {/* Protected portal routes - supports both /portal/* and /portal/:slug/* */}
        <Route
          element={
            <ProtectedPortalRoute>
              <PortalLayout />
            </ProtectedPortalRoute>
          }
        >
          <Route path="/portal" element={<PortalDashboardPage />} />
          <Route path="/portal/:orgSlug" element={<PortalDashboardPage />} />
          <Route path="/portal/documents" element={<PortalDocumentsPage />} />
          <Route path="/portal/:orgSlug/documents" element={<PortalDocumentsPage />} />
          <Route path="/portal/schedule" element={<PortalSchedulePage />} />
          <Route path="/portal/:orgSlug/schedule" element={<PortalSchedulePage />} />
          <Route path="/portal/messages" element={<PortalMessagesPage />} />
          <Route path="/portal/:orgSlug/messages" element={<PortalMessagesPage />} />
          <Route path="/portal/messages/:messageId" element={<PortalMessagesPage />} />
          <Route path="/portal/:orgSlug/messages/:messageId" element={<PortalMessagesPage />} />
          <Route path="/portal/invoices" element={<PortalInvoicesPage />} />
          <Route path="/portal/:orgSlug/invoices" element={<PortalInvoicesPage />} />
          <Route path="/portal/invoices/:invoiceId" element={<PortalInvoicesPage />} />
          <Route path="/portal/:orgSlug/invoices/:invoiceId" element={<PortalInvoicesPage />} />
          <Route path="/portal/profile" element={<PortalProfilePage />} />
          <Route path="/portal/:orgSlug/profile" element={<PortalProfilePage />} />
        </Route>

        {/* Catch all - redirect to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>

      {/* Global Toast Notifications */}
      <ToastContainer />

      {/* Global Command Palette (Cmd+K) */}
      <CommandPalette />
    </Suspense>
  );
}

export default App;
