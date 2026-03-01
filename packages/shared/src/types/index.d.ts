export type ObjectId = string;
export interface BaseEntity {
    _id: ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export interface OrgScopedEntity extends BaseEntity {
    organizationId: ObjectId;
}
export interface Organization extends BaseEntity {
    legalName: string;
    displayName: string;
    industry: IndustryType;
    settings: OrganizationSettings;
    brandingConfigId?: ObjectId;
    status: OrganizationStatus;
}
export type OrganizationStatus = 'active' | 'suspended';
export type IndustryType = 'property_management' | 'real_estate' | 'home_services' | 'professional_services' | 'behavioral_health' | 'legal' | 'accounting' | 'fitness_wellness' | 'auto_repair' | 'coworking' | 'financial_services' | 'salon' | 'other';
export interface OrganizationSettings {
    timezone: string;
    currency: string;
    dateFormat: string;
    fiscalYearStart: number;
    defaults: Record<string, unknown>;
}
export interface Location extends OrgScopedEntity {
    name: string;
    address: Address;
    status: LocationStatus;
}
export type LocationStatus = 'active' | 'inactive';
export interface Address {
    street1: string;
    street2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
}
export interface BrandingConfig extends OrgScopedEntity {
    logoUrl?: string;
    primaryColor: string;
    secondaryColor: string;
    portalDomain?: string;
    emailSenderName: string;
    emailReplyTo: string;
}
export interface User extends OrgScopedEntity {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    roleId: ObjectId;
    locationIds: ObjectId[];
    teamIds?: ObjectId[];
    status: UserStatus;
    lastLoginAt?: Date;
}
export type UserStatus = 'active' | 'inactive' | 'pending';
export interface ExternalUser extends OrgScopedEntity {
    email: string;
    passwordHash?: string;
    accessCodeHash?: string;
    accessCodeExpiresAt?: Date;
    accessCodeSentAt?: Date;
    contactId: ObjectId;
    sourceOrganizationId?: ObjectId;
    portalRoleId: ObjectId;
    portalName?: string;
    status: ExternalUserStatus;
    lastLoginAt?: Date;
}
export type ExternalUserStatus = 'active' | 'inactive' | 'pending';
export interface Role extends OrgScopedEntity {
    name: string;
    description?: string;
    capabilities: Capability[];
    isSystem: boolean;
    isPortalRole: boolean;
}
export type Capability = 'view_contacts' | 'create_contacts' | 'edit_contacts' | 'delete_contacts' | 'view_documents' | 'upload_documents' | 'delete_documents' | 'view_schedule' | 'create_events' | 'edit_events' | 'delete_events' | 'view_financials' | 'create_invoices' | 'edit_invoices' | 'record_payments' | 'send_messages' | 'view_messages' | 'send_broadcasts' | 'view_workflows' | 'manage_workflows' | 'execute_workflow_steps' | 'view_tasks' | 'manage_tasks' | 'complete_tasks' | 'view_assets' | 'manage_assets' | 'view_reports' | 'export_reports' | 'manage_users' | 'manage_roles' | 'manage_organization' | 'view_audit_log' | 'manage_integrations' | 'manage_teams';
export declare const ALL_CAPABILITIES: Capability[];
export declare const PORTAL_CAPABILITIES: Capability[];
export interface Team extends OrgScopedEntity {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    memberIds: ObjectId[];
    leaderId?: ObjectId;
    settings: TeamSettings;
    isActive: boolean;
}
export interface TeamSettings {
    sharedCalendarEnabled: boolean;
    adminCalendarUserId?: ObjectId;
    canSharePortals: boolean;
    sharedPortalContactIds?: ObjectId[];
    notifyOnMemberJoin: boolean;
    notifyOnMemberLeave: boolean;
}
export interface TeamInvitation extends OrgScopedEntity {
    teamId?: ObjectId;
    email: string;
    roleId: ObjectId;
    status: InvitationStatus;
    invitedBy: ObjectId;
    expiresAt: Date;
    token: string;
    acceptedAt?: Date;
    acceptedByUserId?: ObjectId;
    message?: string;
}
export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';
export interface AuditLog extends OrgScopedEntity {
    actorId: ObjectId;
    actorType: 'user' | 'external_user' | 'system';
    action: string;
    entityType: string;
    entityId: ObjectId;
    metadata: Record<string, unknown>;
    ipAddress?: string;
}
export interface Session extends BaseEntity {
    userId: ObjectId;
    userType: 'user' | 'external_user';
    organizationId: ObjectId;
    refreshToken: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
}
export interface Contact extends OrgScopedEntity {
    contactType: string;
    status: string;
    attributes: ContactAttributes;
}
export interface ContactAttributes {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: Address;
    customFields?: Record<string, unknown>;
}
export interface ContactLifecycleConfig extends OrgScopedEntity {
    contactType: string;
    states: LifecycleState[];
}
export interface LifecycleState {
    name: string;
    label: string;
    order: number;
    isInitial: boolean;
    isFinal: boolean;
    allowedTransitions: string[];
}
export interface Relationship extends OrgScopedEntity {
    fromEntityType: string;
    fromEntityId: ObjectId;
    toEntityType: string;
    toEntityId: ObjectId;
    relationshipType: string;
    metadata?: Record<string, unknown>;
}
export interface ContactNote extends OrgScopedEntity {
    contactId: ObjectId;
    authorId: ObjectId;
    content: string;
    isInternal: boolean;
}
export interface PipelineStage extends OrgScopedEntity {
    name: string;
    order: number;
    isActive: boolean;
    metadata?: Record<string, unknown>;
}
export interface Lead extends OrgScopedEntity {
    stageId: ObjectId;
    source?: string;
    sourceDetails?: string;
    attributes: ContactAttributes;
    assignedTo?: ObjectId;
    qualificationScore?: number;
    convertedToContactId?: ObjectId;
    convertedAt?: Date;
    lostReason?: string;
    lostAt?: Date;
    metadata?: Record<string, unknown>;
}
export interface IntakeForm extends OrgScopedEntity {
    name: string;
    description?: string;
    fields: FormField[];
    isActive: boolean;
    defaultStageId?: ObjectId;
    defaultAssignedTo?: ObjectId;
    notifyUsers?: ObjectId[];
    redirectUrl?: string;
    successMessage?: string;
    metadata?: Record<string, unknown>;
}
export interface IntakeSubmission extends OrgScopedEntity {
    formId: ObjectId;
    leadId?: ObjectId;
    data: Record<string, unknown>;
    source?: {
        ip?: string;
        userAgent?: string;
        referrer?: string;
        utmSource?: string;
        utmMedium?: string;
        utmCampaign?: string;
    };
    status: IntakeSubmissionStatus;
    processedAt?: Date;
    processedBy?: ObjectId;
    rejectionReason?: string;
}
export type IntakeSubmissionStatus = 'pending' | 'processed' | 'rejected';
export interface FormField {
    name: string;
    label: string;
    type: FieldType;
    required: boolean;
    options?: string[];
    placeholder?: string;
    helpText?: string;
    validation?: FieldValidation;
    order: number;
}
export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'multiselect' | 'file' | 'checkbox' | 'email' | 'phone';
export interface FieldValidation {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;
}
export interface WorkflowTemplate extends OrgScopedEntity {
    name: string;
    description?: string;
    trigger: WorkflowTrigger;
    allowedSubjectTypes: string[];
    steps: WorkflowStep[];
    version: number;
    isActive: boolean;
}
export interface WorkflowTrigger {
    type: WorkflowTriggerType;
    config: Record<string, unknown>;
}
export type WorkflowTriggerType = 'contact_state_change' | 'intake_completed' | 'manual' | 'scheduled';
export interface WorkflowStep {
    id: string;
    name: string;
    type: WorkflowStepType;
    config: WorkflowStepConfig;
    order: number;
}
export type WorkflowStepType = 'create_task' | 'require_document' | 'update_contact_state' | 'schedule_event' | 'send_message' | 'assign_owner' | 'wait';
export type WorkflowStepConfig = CreateTaskConfig | RequireDocumentConfig | UpdateContactStateConfig | ScheduleEventConfig | SendMessageConfig | AssignOwnerConfig | WaitConfig;
export interface CreateTaskConfig {
    title: string;
    description?: string;
    defaultAssigneeRoleId?: ObjectId;
    dueDaysFromNow: number;
}
export interface RequireDocumentConfig {
    documentType: string;
    description?: string;
}
export interface UpdateContactStateConfig {
    newState: string;
}
export interface ScheduleEventConfig {
    eventType: string;
    defaultDuration: number;
    description?: string;
}
export interface SendMessageConfig {
    templateId: ObjectId;
    channel: MessageChannel;
}
export interface AssignOwnerConfig {
    roleId?: ObjectId;
    userId?: ObjectId;
}
export interface WaitConfig {
    days: number;
    hours: number;
}
export interface WorkflowInstance extends OrgScopedEntity {
    templateId: ObjectId;
    templateVersion: number;
    templateName: string;
    subjectType: string;
    subjectId: ObjectId;
    status: WorkflowInstanceStatus;
    currentStepIndex: number;
    steps: WorkflowStepInstance[];
    startedAt: Date;
    completedAt?: Date;
    cancelledAt?: Date;
    cancelReason?: string;
    ownerId?: ObjectId;
    dueDate?: Date;
    metadata?: Record<string, unknown>;
}
export type WorkflowInstanceStatus = 'active' | 'completed' | 'cancelled' | 'paused' | 'failed';
export interface WorkflowStepInstance {
    stepId: string;
    stepName: string;
    stepType: string;
    status: WorkflowStepStatus;
    startedAt?: Date;
    completedAt?: Date;
    completedBy?: ObjectId;
    result?: Record<string, unknown>;
    error?: string;
    metadata?: Record<string, unknown>;
}
export type WorkflowStepStatus = 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
export interface Task extends OrgScopedEntity {
    workflowInstanceId?: ObjectId;
    workflowStepId?: string;
    title: string;
    description?: string;
    assignedTo: ObjectId;
    status: TaskStatus;
    priority: TaskPriority;
    dueAt?: Date;
    startedAt?: Date;
    completedAt?: Date;
    completedBy?: ObjectId;
    blockedReason?: string;
    contactId?: ObjectId;
    leadId?: ObjectId;
    eventId?: ObjectId;
    documentId?: ObjectId;
    invoiceId?: ObjectId;
    assetId?: ObjectId;
    metadata?: Record<string, unknown>;
}
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';
export interface TaskNote extends OrgScopedEntity {
    taskId: ObjectId;
    authorId: ObjectId;
    content: string;
}
export interface EventTypeConfig extends OrgScopedEntity {
    name: string;
    label: string;
    defaultDuration: number;
    allowedParticipantTypes: string[];
    requiresResource: boolean;
    allowedResourceTypes?: string[];
    reminderDefaults: ReminderConfig[];
    color?: string;
    isActive: boolean;
    metadata?: Record<string, unknown>;
}
export interface ReminderConfig {
    channel: MessageChannel;
    minutesBefore: number;
}
export interface Event extends OrgScopedEntity {
    workflowInstanceId?: ObjectId;
    workflowStepId?: string;
    eventTypeId: ObjectId;
    title: string;
    description?: string;
    locationId?: ObjectId;
    resourceId?: ObjectId;
    startAt: Date;
    endAt: Date;
    isAllDay: boolean;
    status: EventStatus;
    participants: EventParticipant[];
    reminders: ReminderConfig[];
    remindersSent?: string[];
    createdBy: ObjectId;
    cancelledAt?: Date;
    cancelledBy?: ObjectId;
    cancelReason?: string;
    completedAt?: Date;
    notes?: string;
    metadata?: Record<string, unknown>;
}
export interface EventParticipant {
    type: 'internal' | 'contact' | 'external';
    userId?: ObjectId;
    contactId?: ObjectId;
    externalEmail?: string;
    externalName?: string;
    status: ParticipantStatus;
    respondedAt?: Date;
}
export type EventStatus = 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type ParticipantStatus = 'pending' | 'confirmed' | 'declined' | 'tentative';
export interface Resource extends OrgScopedEntity {
    locationId?: ObjectId;
    name: string;
    type: string;
    capacity?: number;
    description?: string;
    isActive: boolean;
    metadata?: Record<string, unknown>;
}
export interface AvailabilityRule extends OrgScopedEntity {
    locationId?: ObjectId;
    resourceId?: ObjectId;
    userId?: ObjectId;
    name: string;
    slots: TimeSlot[];
    excludeDates?: Date[];
    timezone: string;
    isActive: boolean;
    effectiveFrom?: Date;
    effectiveTo?: Date;
}
export interface TimeSlot {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
}
export interface DocumentTypeConfig extends OrgScopedEntity {
    name: string;
    label: string;
    description?: string;
    requiredForWorkflows?: string[];
    defaultVisibility: DocumentVisibility;
    allowedMimeTypes?: string[];
    maxFileSizeBytes?: number;
    isActive: boolean;
    metadata?: Record<string, unknown>;
}
export type DocumentVisibility = 'internal' | 'portal_visible';
export interface Document extends OrgScopedEntity {
    documentTypeId: ObjectId;
    name: string;
    description?: string;
    contactId?: ObjectId;
    leadId?: ObjectId;
    workflowInstanceId?: ObjectId;
    eventId?: ObjectId;
    invoiceId?: ObjectId;
    assetId?: ObjectId;
    taskId?: ObjectId;
    currentVersion: number;
    storagePath: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    versions: DocumentVersion[];
    visibility: DocumentVisibility;
    uploadedBy: ObjectId;
    tags?: string[];
    metadata?: Record<string, unknown>;
}
export interface DocumentVersion {
    versionNumber: number;
    storagePath: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedBy: ObjectId;
    uploadedAt: Date;
}
export type MessageChannel = 'email' | 'sms' | 'in_app';
export interface MessageTemplate extends OrgScopedEntity {
    name: string;
    channel: MessageChannel;
    subject?: string;
    body: string;
    variables?: string[];
    isActive: boolean;
    metadata?: Record<string, unknown>;
}
export interface Message extends OrgScopedEntity {
    channel: MessageChannel;
    recipientType: 'contact' | 'user' | 'external';
    contactId?: ObjectId;
    userId?: ObjectId;
    externalEmail?: string;
    externalPhone?: string;
    templateId?: ObjectId;
    subject?: string;
    body: string;
    status: MessageStatus;
    sentAt?: Date;
    deliveredAt?: Date;
    readAt?: Date;
    failedAt?: Date;
    failureReason?: string;
    externalId?: string;
    workflowInstanceId?: ObjectId;
    workflowStepId?: string;
    eventId?: ObjectId;
    broadcastCampaignId?: ObjectId;
    sentBy?: ObjectId;
    isAutomated: boolean;
    metadata?: Record<string, unknown>;
}
export type MessageStatus = 'pending' | 'queued' | 'sent' | 'delivered' | 'failed' | 'bounced' | 'read';
export interface Invoice extends OrgScopedEntity {
    contactId: ObjectId;
    workflowInstanceId?: ObjectId;
    workflowStepId?: string;
    invoiceNumber: string;
    status: InvoiceStatus;
    issueDate: Date;
    dueDate: Date;
    lineItems: LineItem[];
    subtotal: number;
    taxTotal: number;
    discountAmount?: number;
    discountDescription?: string;
    total: number;
    amountPaid: number;
    amountDue: number;
    currency: string;
    paymentTerms?: string;
    notes?: string;
    sentAt?: Date;
    viewedAt?: Date;
    paidAt?: Date;
    cancelledAt?: Date;
    cancelReason?: string;
    createdBy: ObjectId;
    metadata?: Record<string, unknown>;
}
export interface LineItem {
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
    taxRate?: number;
    taxAmount?: number;
    metadata?: Record<string, unknown>;
}
export type InvoiceStatus = 'draft' | 'sent' | 'viewed' | 'partial' | 'paid' | 'overdue' | 'cancelled' | 'refunded';
export interface Payment extends OrgScopedEntity {
    invoiceId: ObjectId;
    contactId: ObjectId;
    amount: number;
    currency: string;
    method: PaymentMethod;
    status: PaymentStatus;
    stripePaymentIntentId?: string;
    stripeChargeId?: string;
    stripeRefundId?: string;
    cardBrand?: string;
    cardLast4?: string;
    processedAt?: Date;
    failedAt?: Date;
    failureReason?: string;
    refundedAt?: Date;
    refundAmount?: number;
    refundReason?: string;
    recordedBy?: ObjectId;
    isPortalPayment: boolean;
    notes?: string;
    metadata?: Record<string, unknown>;
}
export type PaymentMethod = 'card' | 'bank_transfer' | 'cash' | 'check' | 'other';
export type PaymentStatus = 'pending' | 'processing' | 'succeeded' | 'failed' | 'refunded' | 'partially_refunded';
export interface AssetType extends OrgScopedEntity {
    name: string;
    description?: string;
    singularLabel: string;
    pluralLabel: string;
    attributeSchema: AssetAttributeField[];
    isSchedulable: boolean;
    defaultDuration?: number;
    trackInventory: boolean;
    color: string;
    icon?: string;
    sortOrder: number;
    isActive: boolean;
}
export interface AssetAttributeField {
    key: string;
    label: string;
    type: 'text' | 'number' | 'boolean' | 'date' | 'select';
    required: boolean;
    options?: string[];
    defaultValue?: unknown;
}
export interface Asset extends OrgScopedEntity {
    assetTypeId: ObjectId;
    locationId?: ObjectId;
    name: string;
    code?: string;
    description?: string;
    attributes: Record<string, unknown>;
    status: AssetStatus;
    assignedToContactId?: ObjectId;
    assignedAt?: Date;
    assignmentNotes?: string;
    isSchedulable: boolean;
    quantityOnHand: number;
    quantityReserved: number;
    reorderLevel?: number;
    lastMaintenanceDate?: Date;
    nextMaintenanceDate?: Date;
    maintenanceNotes?: string;
    purchaseDate?: Date;
    purchasePrice?: number;
    currentValue?: number;
    currentWorkflowInstanceId?: ObjectId;
    tags?: string[];
    isActive: boolean;
    retiredAt?: Date;
    retiredReason?: string;
    metadata?: Record<string, unknown>;
}
export type AssetStatus = 'available' | 'in_use' | 'maintenance' | 'reserved' | 'retired';
export interface InventoryItem extends OrgScopedEntity {
    name: string;
    sku?: string;
    description?: string;
    quantity: number;
    unit: string;
    status: InventoryStatus;
    locationId?: ObjectId;
    reorderLevel?: number;
    costPerUnit?: number;
    category?: string;
    metadata?: Record<string, unknown>;
}
export type InventoryStatus = 'in_stock' | 'low' | 'out_of_stock';
export interface BroadcastCampaign extends OrgScopedEntity {
    name: string;
    channel: 'email';
    audienceDefinition: AudienceDefinition;
    templateId: ObjectId;
    status: CampaignStatus;
    scheduledFor?: Date;
    sentAt?: Date;
    recipientCount?: number;
}
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled';
export interface AudienceDefinition {
    filters: AudienceFilter[];
}
export interface AudienceFilter {
    field: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than' | 'in';
    value: unknown;
}
export interface IntegrationConfig extends OrgScopedEntity {
    provider: IntegrationProvider;
    status: 'active' | 'disabled' | 'error';
    credentials: Record<string, unknown>;
    scope: string[];
    lastSyncAt?: Date;
    lastError?: string;
}
export type IntegrationProvider = 'stripe' | 'sendgrid' | 'twilio' | 'google_calendar' | 'outlook_calendar';
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: ApiError;
    meta?: ResponseMeta;
}
export interface ApiError {
    code: string;
    message: string;
    details?: Record<string, unknown>;
}
export interface ResponseMeta {
    page?: number;
    limit?: number;
    total?: number;
    hasMore?: boolean;
}
export interface PaginationParams {
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}
export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}
export interface JWTPayload {
    userId: string;
    userType: 'user' | 'external_user';
    organizationId: string;
    roleId: string;
    capabilities: Capability[];
    contactId?: string;
    iat: number;
    exp: number;
}
export interface UsageCounters extends OrgScopedEntity {
    emailsSentThisMonth: number;
    smsSentThisMonth: number;
    storageUsedBytes: number;
    activeUsers: number;
    contactCount: number;
    workflowTemplateCount: number;
    monthResetDate: Date;
}
export declare const USAGE_LIMITS: {
    readonly maxInternalUsers: 20;
    readonly maxContacts: 30000;
    readonly maxStorageBytes: number;
    readonly maxEmailsPerMonth: 5000;
    readonly maxSmsPerMonth: 500;
    readonly maxWorkflowTemplates: 10;
};
export type CoreModuleId = 'contacts' | 'assets' | 'tasks' | 'calendar' | 'documents' | 'invoices' | 'workflows' | 'reports' | 'portal';
export interface ModuleConfig extends OrgScopedEntity {
    moduleId: CoreModuleId;
    enabled: boolean;
    singularLabel: string;
    pluralLabel: string;
    icon?: string;
    sortOrder: number;
    customFields: CustomFieldDefinition[];
    customTabs: CustomTabDefinition[];
}
export interface CustomModule extends OrgScopedEntity {
    name: string;
    singularLabel: string;
    pluralLabel: string;
    description?: string;
    icon?: string;
    color?: string;
    sortOrder: number;
    enabled: boolean;
    fields: CustomFieldDefinition[];
    allowedRelationships: CustomRelationshipConfig[];
    tabs: CustomTabDefinition[];
    requiredCapability?: Capability;
}
export interface CustomFieldDefinition {
    key: string;
    label: string;
    type: CustomFieldType;
    required: boolean;
    placeholder?: string;
    helpText?: string;
    options?: CustomFieldOption[];
    min?: number;
    max?: number;
    step?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    showWhen?: {
        field: string;
        operator: 'equals' | 'not_equals' | 'contains' | 'is_empty' | 'is_not_empty';
        value?: unknown;
    };
    sortOrder: number;
    section?: string;
    width?: 'full' | 'half' | 'third';
}
export type CustomFieldType = 'text' | 'textarea' | 'number' | 'currency' | 'email' | 'phone' | 'url' | 'date' | 'datetime' | 'boolean' | 'select' | 'multiselect' | 'user' | 'contact' | 'asset' | 'file' | 'image';
export interface CustomFieldOption {
    value: string;
    label: string;
    color?: string;
}
export interface CustomTabDefinition {
    key: string;
    label: string;
    icon?: string;
    sortOrder: number;
    enabled: boolean;
    type: 'fields' | 'related_list' | 'activity_log' | 'custom';
    fieldKeys?: string[];
    relatedConfig?: {
        relatedModuleId: string;
        relationshipType: string;
        displayFields: string[];
        allowCreate: boolean;
        allowLink: boolean;
    };
}
export interface CustomRelationshipConfig {
    targetModuleId: string;
    relationshipType: string;
    label: string;
    reverseLabel?: string;
    cardinality: 'one_to_one' | 'one_to_many' | 'many_to_many';
}
export interface LabelConfig extends OrgScopedEntity {
    labels: {
        [key: string]: {
            singular: string;
            plural: string;
        };
    };
    statusLabels: {
        [entityType: string]: {
            [statusKey: string]: string;
        };
    };
    fieldLabels: {
        [entityType: string]: {
            [fieldKey: string]: string;
        };
    };
}
export declare const INDUSTRY_DEFAULTS: Record<IndustryType, Partial<Record<CoreModuleId, {
    singular: string;
    plural: string;
}>>>;
