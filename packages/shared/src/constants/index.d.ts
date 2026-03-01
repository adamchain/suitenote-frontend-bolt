export declare const CAPABILITIES: {
    readonly CONTACTS_READ: "view_contacts";
    readonly CONTACTS_CREATE: "create_contacts";
    readonly CONTACTS_UPDATE: "edit_contacts";
    readonly CONTACTS_DELETE: "delete_contacts";
    readonly DOCUMENTS_READ: "view_documents";
    readonly DOCUMENTS_UPLOAD: "upload_documents";
    readonly DOCUMENTS_DELETE: "delete_documents";
    readonly SCHEDULE_READ: "view_schedule";
    readonly EVENTS_CREATE: "create_events";
    readonly EVENTS_UPDATE: "edit_events";
    readonly EVENTS_DELETE: "delete_events";
    readonly FINANCIALS_READ: "view_financials";
    readonly INVOICES_CREATE: "create_invoices";
    readonly INVOICES_READ: "view_financials";
    readonly INVOICES_UPDATE: "edit_invoices";
    readonly INVOICES_DELETE: "delete_invoices";
    readonly PAYMENTS_CREATE: "record_payments";
    readonly PAYMENTS_READ: "view_financials";
    readonly PAYMENTS_DELETE: "delete_payments";
    readonly MESSAGES_SEND: "send_messages";
    readonly MESSAGES_READ: "view_messages";
    readonly BROADCASTS_SEND: "send_broadcasts";
    readonly WORKFLOWS_READ: "view_workflows";
    readonly WORKFLOWS_MANAGE: "manage_workflows";
    readonly WORKFLOWS_EXECUTE: "execute_workflow_steps";
    readonly TASKS_READ: "view_tasks";
    readonly TASKS_MANAGE: "manage_tasks";
    readonly TASKS_COMPLETE: "complete_tasks";
    readonly ASSETS_READ: "view_assets";
    readonly ASSETS_MANAGE: "manage_assets";
    readonly REPORTS_READ: "view_reports";
    readonly REPORTS_EXPORT: "export_reports";
    readonly USERS_MANAGE: "manage_users";
    readonly ROLES_MANAGE: "manage_roles";
    readonly ORG_MANAGE: "manage_organization";
    readonly AUDIT_READ: "view_audit_log";
    readonly INTEGRATIONS_MANAGE: "manage_integrations";
};
export declare const DEFAULT_ROLES: {
    readonly OWNER_ADMIN: {
        readonly name: "Owner / Admin";
        readonly capabilities: readonly ["view_contacts", "create_contacts", "edit_contacts", "delete_contacts", "view_documents", "upload_documents", "delete_documents", "view_schedule", "create_events", "edit_events", "delete_events", "view_financials", "create_invoices", "edit_invoices", "record_payments", "send_messages", "view_messages", "send_broadcasts", "view_workflows", "manage_workflows", "execute_workflow_steps", "view_tasks", "manage_tasks", "complete_tasks", "view_assets", "manage_assets", "view_reports", "export_reports", "manage_users", "manage_roles", "manage_organization", "view_audit_log", "manage_integrations"];
    };
    readonly MANAGER: {
        readonly name: "Manager";
        readonly capabilities: readonly ["view_contacts", "create_contacts", "edit_contacts", "view_documents", "upload_documents", "view_schedule", "create_events", "edit_events", "view_financials", "create_invoices", "send_messages", "view_messages", "view_workflows", "execute_workflow_steps", "view_tasks", "manage_tasks", "complete_tasks", "view_assets", "view_reports"];
    };
    readonly STAFF: {
        readonly name: "Staff";
        readonly capabilities: readonly ["view_contacts", "edit_contacts", "view_documents", "upload_documents", "view_schedule", "create_events", "send_messages", "view_messages", "view_tasks", "complete_tasks", "view_assets"];
    };
    readonly CONTRACTOR: {
        readonly name: "Contractor";
        readonly capabilities: readonly ["view_contacts", "view_documents", "view_schedule", "view_tasks", "complete_tasks"];
    };
    readonly PORTAL_USER: {
        readonly name: "Portal User";
        readonly capabilities: readonly ["view_contacts", "view_documents", "upload_documents", "view_schedule", "send_messages", "view_messages", "view_financials"];
    };
};
export declare const INDUSTRY_LABELS: {
    readonly property_management: {
        readonly contact: "Tenant";
        readonly contactPlural: "Tenants";
        readonly contactTypes: readonly ["Tenant", "Owner", "Applicant", "Vendor"];
        readonly lifecycleStates: readonly ["applicant", "tenant", "former_tenant"];
        readonly assetTypes: readonly ["Property", "Unit"];
    };
    readonly real_estate: {
        readonly contact: "Client";
        readonly contactPlural: "Clients";
        readonly contactTypes: readonly ["Lead", "Buyer", "Seller", "Past Client"];
        readonly lifecycleStates: readonly ["lead", "active_client", "past_client"];
        readonly assetTypes: readonly ["Listing", "Property"];
    };
    readonly home_services: {
        readonly contact: "Customer";
        readonly contactPlural: "Customers";
        readonly contactTypes: readonly ["Customer", "Lead"];
        readonly lifecycleStates: readonly ["new", "active", "inactive"];
        readonly assetTypes: readonly ["Vehicle", "Equipment"];
    };
    readonly professional_services: {
        readonly contact: "Client";
        readonly contactPlural: "Clients";
        readonly contactTypes: readonly ["Prospect", "Client", "Former Client"];
        readonly lifecycleStates: readonly ["prospect", "engaged", "former_client"];
        readonly assetTypes: readonly [];
    };
    readonly behavioral_health: {
        readonly contact: "Patient";
        readonly contactPlural: "Patients";
        readonly contactTypes: readonly ["Patient", "Prospective"];
        readonly lifecycleStates: readonly ["prospective", "admitted", "active", "discharged", "inactive"];
        readonly assetTypes: readonly ["Room", "Facility"];
    };
    readonly legal: {
        readonly contact: "Client";
        readonly contactPlural: "Clients";
        readonly contactTypes: readonly ["Prospect", "Client", "Former Client"];
        readonly lifecycleStates: readonly ["prospect", "engaged", "former_client"];
        readonly assetTypes: readonly [];
    };
    readonly accounting: {
        readonly contact: "Client";
        readonly contactPlural: "Clients";
        readonly contactTypes: readonly ["Prospect", "Client", "Former Client"];
        readonly lifecycleStates: readonly ["prospect", "engaged", "former_client"];
        readonly assetTypes: readonly [];
    };
    readonly fitness_wellness: {
        readonly contact: "Member";
        readonly contactPlural: "Members";
        readonly contactTypes: readonly ["Lead", "Member", "Former Member"];
        readonly lifecycleStates: readonly ["lead", "active_member", "former_member"];
        readonly assetTypes: readonly ["Studio", "Room", "Equipment"];
    };
    readonly auto_repair: {
        readonly contact: "Customer";
        readonly contactPlural: "Customers";
        readonly contactTypes: readonly ["Customer", "Vehicle Owner"];
        readonly lifecycleStates: readonly ["new", "active", "inactive"];
        readonly assetTypes: readonly ["Service Bay", "Vehicle"];
    };
    readonly other: {
        readonly contact: "Contact";
        readonly contactPlural: "Contacts";
        readonly contactTypes: readonly ["Contact", "Lead", "Client"];
        readonly lifecycleStates: readonly ["new", "active", "inactive"];
        readonly assetTypes: readonly [];
    };
};
export declare const HTTP_STATUS: {
    readonly OK: 200;
    readonly CREATED: 201;
    readonly NO_CONTENT: 204;
    readonly BAD_REQUEST: 400;
    readonly UNAUTHORIZED: 401;
    readonly FORBIDDEN: 403;
    readonly NOT_FOUND: 404;
    readonly CONFLICT: 409;
    readonly UNPROCESSABLE_ENTITY: 422;
    readonly TOO_MANY_REQUESTS: 429;
    readonly INTERNAL_SERVER_ERROR: 500;
};
export declare const ERROR_CODES: {
    readonly INVALID_CREDENTIALS: "INVALID_CREDENTIALS";
    readonly TOKEN_EXPIRED: "TOKEN_EXPIRED";
    readonly TOKEN_INVALID: "TOKEN_INVALID";
    readonly UNAUTHORIZED: "UNAUTHORIZED";
    readonly FORBIDDEN: "FORBIDDEN";
    readonly VALIDATION_ERROR: "VALIDATION_ERROR";
    readonly INVALID_INPUT: "INVALID_INPUT";
    readonly NOT_FOUND: "NOT_FOUND";
    readonly ALREADY_EXISTS: "ALREADY_EXISTS";
    readonly CONFLICT: "CONFLICT";
    readonly LIMIT_EXCEEDED: "LIMIT_EXCEEDED";
    readonly RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED";
    readonly INTERNAL_ERROR: "INTERNAL_ERROR";
    readonly SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE";
};
export declare const JWT_CONFIG: {
    readonly ACCESS_TOKEN_EXPIRY: "15m";
    readonly REFRESH_TOKEN_EXPIRY: "7d";
    readonly ALGORITHM: "HS256";
};
export declare const PAGINATION: {
    readonly DEFAULT_PAGE: 1;
    readonly DEFAULT_LIMIT: 20;
    readonly MAX_LIMIT: 100;
};
export declare const RATE_LIMITS: {
    readonly DEFAULT_WINDOW_MS: number;
    readonly DEFAULT_MAX_REQUESTS: 100;
    readonly AUTH_MAX_REQUESTS: 10;
    readonly EMAIL_MAX_PER_MINUTE: 10;
    readonly SMS_MAX_PER_MINUTE: 5;
};
export declare const FILE_LIMITS: {
    readonly MAX_FILE_SIZE: number;
    readonly ALLOWED_MIME_TYPES: readonly ["application/pdf", "image/jpeg", "image/png", "image/gif", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/plain", "text/csv"];
};
export declare const AUDIT_ACTIONS: {
    readonly LOGIN: "auth.login";
    readonly LOGOUT: "auth.logout";
    readonly PASSWORD_CHANGE: "auth.password_change";
    readonly ORG_UPDATE: "organization.update";
    readonly ORG_SETTINGS_UPDATE: "organization.settings_update";
    readonly USER_CREATE: "user.create";
    readonly USER_UPDATE: "user.update";
    readonly USER_DELETE: "user.delete";
    readonly USER_ROLE_CHANGE: "user.role_change";
    readonly CONTACT_CREATE: "contact.create";
    readonly CONTACT_UPDATE: "contact.update";
    readonly CONTACT_DELETE: "contact.delete";
    readonly CONTACT_STATE_CHANGE: "contact.state_change";
    readonly DOCUMENT_UPLOAD: "document.upload";
    readonly DOCUMENT_DELETE: "document.delete";
    readonly DOCUMENT_VIEW: "document.view";
    readonly WORKFLOW_START: "workflow.start";
    readonly WORKFLOW_COMPLETE: "workflow.complete";
    readonly WORKFLOW_CANCEL: "workflow.cancel";
    readonly TASK_CREATE: "task.create";
    readonly TASK_COMPLETE: "task.complete";
    readonly TASK_ASSIGN: "task.assign";
    readonly EVENT_CREATE: "event.create";
    readonly EVENT_UPDATE: "event.update";
    readonly EVENT_CANCEL: "event.cancel";
    readonly INVOICE_CREATE: "invoice.create";
    readonly INVOICE_SEND: "invoice.send";
    readonly INVOICE_CANCEL: "invoice.cancel";
    readonly PAYMENT_RECORD: "payment.record";
    readonly PAYMENT_REFUND: "payment.refund";
    readonly MESSAGE_SEND: "message.send";
    readonly BROADCAST_SEND: "broadcast.send";
};
export declare const WORKFLOW_DEFAULTS: {
    readonly TASK_DUE_DAYS: 3;
    readonly WAIT_HOURS: 24;
    readonly EVENT_DURATION_MINUTES: 60;
};
export declare const REMINDER_DEFAULTS: {
    readonly EMAIL: 1440;
    readonly SMS: 60;
    readonly IN_APP: 30;
};
