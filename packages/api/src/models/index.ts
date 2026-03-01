// Module 1: Identity, Access & Org Control
export * from './schemas/organization.schema';
export * from './schemas/location.schema';
export * from './schemas/role.schema';
export * from './schemas/user.schema';
export * from './schemas/externalUser.schema';
export * from './schemas/session.schema';
export * from './schemas/auditLog.schema';
export * from './schemas/brandingConfig.schema';
export * from './schemas/usageCounters.schema';

// Module 2: CRM / Contact System
export * from './schemas/contact.schema';
export * from './schemas/contactLifecycleConfig.schema';
export * from './schemas/relationship.schema';
export * from './schemas/contactNote.schema';
export * from './schemas/importJob.schema';

// Module 3: Sales & Intake
export * from './schemas/pipelineStage.schema';
export * from './schemas/lead.schema';
export * from './schemas/leadNote.schema';
export * from './schemas/intakeForm.schema';
export * from './schemas/intakeSubmission.schema';

// Module 4: Workflow & Process Engine
export * from './schemas/workflowTemplate.schema';
export * from './schemas/workflowInstance.schema';

// Module 5: Tasks & Operations
export * from './schemas/task.schema';
export * from './schemas/taskNote.schema';
export * from './schemas/meeting.schema';

// Module 6: Scheduling & Calendar
export * from './schemas/eventType.schema';
export * from './schemas/resource.schema';
export * from './schemas/event.schema';
export * from './schemas/availabilityRule.schema';
export * from './schemas/googleCalendarConnection.schema';

// Module 7: Documents & File Management
export * from './schemas/folder.schema';
export * from './schemas/file.schema';
export * from './schemas/fileType.schema';
// Note: document.schema.ts and documentType.schema.ts are legacy aliases - use file.schema.ts and fileType.schema.ts

// Module 8: Communication
export * from './schemas/messageTemplate.schema';
export * from './schemas/message.schema';

// Module 9: Financial Operations
export * from './schemas/invoice.schema';
export * from './schemas/payment.schema';

// Module 10: Inventory & Assets
export * from './schemas/assetType.schema';
export * from './schemas/asset.schema';
export * from './schemas/deal.schema';

// Module 13: Forms & Configuration
export * from './schemas/formSchema.schema';
export * from './schemas/formSubmission.schema';

// Module 14: Email Marketing / Broadcast
export * from './schemas/broadcastCampaign.schema';
export * from './schemas/broadcastRecipient.schema';

// Module 15: Integrations
export * from './schemas/integrationConfig.schema';
export * from './schemas/dataExport.schema';

// Trash / Recycle Bin
export * from './schemas/trash.schema';

// Customer Onboarding
export * from './schemas/onboardingSession.schema';

// Waitlist
export * from './schemas/waitlist.schema';

// Module 16: HR (Human Resources)
export * from './schemas/hr';

// Future modules will be added here:
// Module 3: Sales & Intake
// Module 4: Workflow & Process Engine
// Module 5: Tasks & Operations
// Module 6: Scheduling & Calendar
// Module 7: Documents & File Management
// Module 8: Communication
// Module 9: Financial Operations
// Module 10: Inventory & Assets
// Module 11: Reporting & Dashboards (no models, views only)
// Module 12: Client Portals (uses existing models)
// Module 13: Forms & Configuration
// Module 14: Email Marketing / Broadcast
// Module 15: Integrations
