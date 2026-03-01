/**
 * Seed script to create Financial Leasing Company demo data
 * Based on specialized asset finance platform operations:
 * Deal Intake → Risk Approval → Capital Out → Cash In → Asset Managed → Exit Managed
 *
 * Run with: npx ts-node src/scripts/seedFinancialDemo.ts
 */

import mongoose from 'mongoose';
import { config } from '../config';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { UserModel } from '../models/schemas/user.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { DealModel } from '../models/schemas/deal.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { EventModel } from '../models/schemas/event.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { AssetTypeModel } from '../models/schemas/assetType.schema';
import { AssetModel } from '../models/schemas/asset.schema';
import { DocumentTypeModel } from '../models/schemas/documentType.schema';
import { WorkflowTemplateModel } from '../models/schemas/workflowTemplate.schema';
import { WorkflowInstanceModel } from '../models/schemas/workflowInstance.schema';
import { ALL_CAPABILITIES } from '@standard/shared';

const TARGET_EMAIL = 'spt@gmail.com';

async function seedFinancialDemo() {
  console.log('Connecting to database...');
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  try {
    // Find the target user
    const user = await UserModel.findOne({ email: TARGET_EMAIL.toLowerCase() });
    if (!user) {
      console.error(`User ${TARGET_EMAIL} not found. Please create the user first.`);
      // Create org and user if needed
      return await createFullDemo();
    }

    const organizationId = user.organizationId;
    const userId = user._id;

    console.log(`Found user: ${user.firstName} ${user.lastName}`);
    console.log(`Organization ID: ${organizationId}`);

    await seedDataForOrg(organizationId, userId);

  } catch (error) {
    console.error('Error seeding financial demo data:', error);
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

async function createFullDemo() {
  console.log('Creating new organization for financial leasing demo...');

  // Create organization
  const organization = await OrganizationModel.create({
    legalName: 'Apex Capital Leasing',
    displayName: 'Apex Capital',
    industry: 'financial_services',
    settings: {
      timezone: 'America/New_York',
      currency: 'USD',
      dateFormat: 'MM/DD/YYYY',
      fiscalYearStart: 1,
      defaults: {},
    },
    status: 'active',
  });

  // Create admin role
  const adminRole = await RoleModel.create({
    organizationId: organization._id,
    name: 'Administrator',
    description: 'Full system access',
    capabilities: ALL_CAPABILITIES,
    isSystem: true,
    isPortalRole: false,
  });

  // Create the user
  const user = await UserModel.create({
    organizationId: organization._id,
    email: TARGET_EMAIL.toLowerCase(),
    passwordHash: 'demo2026',
    firstName: 'Sarah',
    lastName: 'Thompson',
    roleId: adminRole._id,
    locationIds: [],
    status: 'active',
  });

  console.log(`Created user: ${TARGET_EMAIL}`);

  await seedDataForOrg(organization._id, user._id);
}

async function seedDataForOrg(organizationId: mongoose.Types.ObjectId | string, userId: mongoose.Types.ObjectId | string) {
  console.log('\n========================================');
  console.log('SEEDING FINANCIAL LEASING DEMO DATA');
  console.log('========================================\n');

  // ========================================
  // 1. DOCUMENT TYPES
  // ========================================
  console.log('Creating document types...');

  const documentTypes = await Promise.all([
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'lease_agreement' },
      {
        organizationId,
        name: 'lease_agreement',
        label: 'Lease Agreement',
        description: 'Master lease agreement document',
        defaultVisibility: 'portal_visible',
        allowedMimeTypes: ['application/pdf'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'credit_application' },
      {
        organizationId,
        name: 'credit_application',
        label: 'Credit Application',
        description: 'Customer credit application form',
        defaultVisibility: 'internal',
        allowedMimeTypes: ['application/pdf'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'financial_statements' },
      {
        organizationId,
        name: 'financial_statements',
        label: 'Financial Statements',
        description: 'Audited financial statements',
        defaultVisibility: 'internal',
        allowedMimeTypes: ['application/pdf', 'application/vnd.ms-excel'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'insurance_certificate' },
      {
        organizationId,
        name: 'insurance_certificate',
        label: 'Insurance Certificate',
        description: 'Proof of insurance coverage',
        defaultVisibility: 'portal_visible',
        allowedMimeTypes: ['application/pdf', 'image/*'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'ucc_filing' },
      {
        organizationId,
        name: 'ucc_filing',
        label: 'UCC Filing',
        description: 'Uniform Commercial Code filing',
        defaultVisibility: 'internal',
        allowedMimeTypes: ['application/pdf'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'payment_schedule' },
      {
        organizationId,
        name: 'payment_schedule',
        label: 'Payment Schedule',
        description: 'Lease payment schedule',
        defaultVisibility: 'portal_visible',
        allowedMimeTypes: ['application/pdf'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'board_approval' },
      {
        organizationId,
        name: 'board_approval',
        label: 'Board Approval',
        description: 'Board authorization letter',
        defaultVisibility: 'internal',
        allowedMimeTypes: ['application/pdf'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    DocumentTypeModel.findOneAndUpdate(
      { organizationId, name: 'delivery_confirmation' },
      {
        organizationId,
        name: 'delivery_confirmation',
        label: 'Delivery Confirmation',
        description: 'Asset delivery acceptance',
        defaultVisibility: 'portal_visible',
        allowedMimeTypes: ['application/pdf', 'image/*'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${documentTypes.length} document types`);

  // ========================================
  // 2. ASSET TYPES
  // ========================================
  console.log('Creating asset types...');

  const pianoAssetType = await AssetTypeModel.findOneAndUpdate(
    { organizationId, name: 'piano' },
    {
      organizationId,
      name: 'piano',
      description: 'Musical instruments - pianos',
      singularLabel: 'Piano',
      pluralLabel: 'Pianos',
      attributeSchema: [
        { key: 'brand', label: 'Brand', type: 'text', required: true },
        { key: 'model', label: 'Model', type: 'text', required: true },
        { key: 'serialNumber', label: 'Serial Number', type: 'text', required: true },
        { key: 'finish', label: 'Finish', type: 'select', required: false, options: ['Ebony', 'Polished Ebony', 'Walnut', 'Mahogany', 'White'] },
        { key: 'type', label: 'Type', type: 'select', required: true, options: ['Grand', 'Baby Grand', 'Upright', 'Digital'] },
        { key: 'manufactureYear', label: 'Manufacture Year', type: 'number', required: false },
      ],
      isSchedulable: false,
      trackInventory: false,
      color: '#8B4513',
      sortOrder: 1,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  console.log('  Created Piano asset type');

  // ========================================
  // 3. CONTACTS - Institutions, Dealers, Partners
  // ========================================
  console.log('Creating contacts...');

  // Institutional Customers (Lessees)
  const institutions = await Promise.all([
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'admissions@westviewcollege.edu' },
      {
        organizationId,
        contactType: 'institution',
        status: 'active',
        attributes: {
          firstName: 'Westview',
          lastName: 'College',
          email: 'admissions@westviewcollege.edu',
          phone: '(555) 234-5678',
          address: {
            street1: '1200 Campus Drive',
            city: 'Hartford',
            state: 'CT',
            postalCode: '06103',
            country: 'US',
          },
          customFields: {
            institutionType: 'College',
            enrollment: 3500,
            annualBudget: 45000000,
            creditRating: 'A',
            yearsOperating: 75,
          },
        },
      },
      { upsert: true, new: true }
    ),
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'finance@stmichaelschurch.org' },
      {
        organizationId,
        contactType: 'institution',
        status: 'active',
        attributes: {
          firstName: 'St. Michaels',
          lastName: 'Church',
          email: 'finance@stmichaelschurch.org',
          phone: '(555) 345-6789',
          address: {
            street1: '450 Cathedral Way',
            city: 'Boston',
            state: 'MA',
            postalCode: '02108',
            country: 'US',
          },
          customFields: {
            institutionType: 'Church',
            membership: 2200,
            annualBudget: 3500000,
            creditRating: 'A-',
            yearsOperating: 125,
          },
        },
      },
      { upsert: true, new: true }
    ),
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'admin@lincolnacademy.edu' },
      {
        organizationId,
        contactType: 'institution',
        status: 'active',
        attributes: {
          firstName: 'Lincoln',
          lastName: 'Academy',
          email: 'admin@lincolnacademy.edu',
          phone: '(555) 456-7890',
          address: {
            street1: '789 Scholar Lane',
            city: 'Providence',
            state: 'RI',
            postalCode: '02903',
            country: 'US',
          },
          customFields: {
            institutionType: 'Private School',
            enrollment: 850,
            annualBudget: 12000000,
            creditRating: 'A+',
            yearsOperating: 90,
          },
        },
      },
      { upsert: true, new: true }
    ),
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'grants@hopefoundation.org' },
      {
        organizationId,
        contactType: 'institution',
        status: 'active',
        attributes: {
          firstName: 'Hope',
          lastName: 'Foundation',
          email: 'grants@hopefoundation.org',
          phone: '(555) 567-8901',
          address: {
            street1: '320 Philanthropy Plaza',
            city: 'New Haven',
            state: 'CT',
            postalCode: '06510',
            country: 'US',
          },
          customFields: {
            institutionType: 'Foundation',
            endowment: 85000000,
            annualBudget: 4200000,
            creditRating: 'AA',
            yearsOperating: 45,
          },
        },
      },
      { upsert: true, new: true }
    ),
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'music@hartforduniversity.edu' },
      {
        organizationId,
        contactType: 'institution',
        status: 'prospect',
        attributes: {
          firstName: 'Hartford',
          lastName: 'University',
          email: 'music@hartforduniversity.edu',
          phone: '(555) 678-9012',
          address: {
            street1: '500 University Blvd',
            city: 'Hartford',
            state: 'CT',
            postalCode: '06105',
            country: 'US',
          },
          customFields: {
            institutionType: 'University',
            enrollment: 8500,
            annualBudget: 125000000,
            creditRating: 'AA-',
            yearsOperating: 110,
          },
        },
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${institutions.length} institutional contacts`);

  // Dealers/Partners
  const dealers = await Promise.all([
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'sales@steinwaygallery.com' },
      {
        organizationId,
        contactType: 'dealer',
        status: 'active',
        attributes: {
          firstName: 'Steinway',
          lastName: 'Gallery Northeast',
          email: 'sales@steinwaygallery.com',
          phone: '(555) 111-2222',
          address: {
            street1: '100 Piano Row',
            city: 'New York',
            state: 'NY',
            postalCode: '10019',
            country: 'US',
          },
          customFields: {
            dealerType: 'Authorized Dealer',
            territory: 'Northeast',
            commissionRate: 3.5,
            volumeTier: 'Platinum',
            dealsYTD: 24,
          },
        },
      },
      { upsert: true, new: true }
    ),
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'institutional@yamahamusic.com' },
      {
        organizationId,
        contactType: 'dealer',
        status: 'active',
        attributes: {
          firstName: 'Yamaha',
          lastName: 'Institutional Sales',
          email: 'institutional@yamahamusic.com',
          phone: '(555) 222-3333',
          address: {
            street1: '6600 Orangethorpe Ave',
            city: 'Buena Park',
            state: 'CA',
            postalCode: '90620',
            country: 'US',
          },
          customFields: {
            dealerType: 'Manufacturer Direct',
            territory: 'National',
            commissionRate: 2.0,
            volumeTier: 'Strategic',
            dealsYTD: 45,
          },
        },
      },
      { upsert: true, new: true }
    ),
    ContactModel.findOneAndUpdate(
      { organizationId, 'attributes.email': 'greg@bostonpianoworks.com' },
      {
        organizationId,
        contactType: 'dealer',
        status: 'active',
        attributes: {
          firstName: 'Greg',
          lastName: 'Morrison',
          email: 'greg@bostonpianoworks.com',
          phone: '(555) 333-4444',
          address: {
            street1: '75 Music Center Way',
            city: 'Boston',
            state: 'MA',
            postalCode: '02115',
            country: 'US',
          },
          customFields: {
            dealerType: 'Regional Dealer',
            territory: 'New England',
            commissionRate: 4.0,
            volumeTier: 'Gold',
            dealsYTD: 12,
          },
        },
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${dealers.length} dealer contacts`);

  // ========================================
  // 4. ASSETS - Pianos on Lease
  // ========================================
  console.log('Creating assets (pianos)...');

  const assets = await Promise.all([
    AssetModel.findOneAndUpdate(
      { organizationId, code: 'STW-B-2024-001' },
      {
        organizationId,
        assetTypeId: pianoAssetType._id,
        name: 'Steinway Model B Grand',
        code: 'STW-B-2024-001',
        description: "6'10\" Grand Piano - Concert Hall Quality",
        attributes: {
          brand: 'Steinway & Sons',
          model: 'Model B',
          serialNumber: 'K612345',
          finish: 'Polished Ebony',
          type: 'Grand',
          manufactureYear: 2024,
        },
        status: 'in_use',
        assignedToContactId: institutions[0]._id,
        assignedAt: new Date('2024-03-15'),
        purchaseDate: new Date('2024-02-01'),
        purchasePrice: 9500000, // $95,000 in cents
        currentValue: 9200000,
        isSchedulable: false,
        tags: ['steinway', 'grand', 'concert-quality'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    AssetModel.findOneAndUpdate(
      { organizationId, code: 'YAM-C7-2024-002' },
      {
        organizationId,
        assetTypeId: pianoAssetType._id,
        name: 'Yamaha C7X Grand',
        code: 'YAM-C7-2024-002',
        description: "7'6\" Concert Grand Piano",
        attributes: {
          brand: 'Yamaha',
          model: 'C7X',
          serialNumber: 'J2345678',
          finish: 'Ebony',
          type: 'Grand',
          manufactureYear: 2024,
        },
        status: 'in_use',
        assignedToContactId: institutions[1]._id,
        assignedAt: new Date('2024-04-01'),
        purchaseDate: new Date('2024-03-15'),
        purchasePrice: 6500000, // $65,000
        currentValue: 6300000,
        isSchedulable: false,
        tags: ['yamaha', 'grand', 'concert'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    AssetModel.findOneAndUpdate(
      { organizationId, code: 'BOS-GP-2024-003' },
      {
        organizationId,
        assetTypeId: pianoAssetType._id,
        name: 'Boston GP-178',
        code: 'BOS-GP-2024-003',
        description: "5'10\" Baby Grand - Designed by Steinway",
        attributes: {
          brand: 'Boston',
          model: 'GP-178',
          serialNumber: 'B789012',
          finish: 'Walnut',
          type: 'Baby Grand',
          manufactureYear: 2023,
        },
        status: 'in_use',
        assignedToContactId: institutions[2]._id,
        assignedAt: new Date('2024-01-20'),
        purchaseDate: new Date('2024-01-05'),
        purchasePrice: 3200000, // $32,000
        currentValue: 3100000,
        isSchedulable: false,
        tags: ['boston', 'baby-grand', 'educational'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    AssetModel.findOneAndUpdate(
      { organizationId, code: 'STW-D-2023-004' },
      {
        organizationId,
        assetTypeId: pianoAssetType._id,
        name: 'Steinway Model D Concert Grand',
        code: 'STW-D-2023-004',
        description: "8'11\" Concert Grand - Flagship Model",
        attributes: {
          brand: 'Steinway & Sons',
          model: 'Model D',
          serialNumber: 'K598765',
          finish: 'Polished Ebony',
          type: 'Grand',
          manufactureYear: 2023,
        },
        status: 'in_use',
        assignedToContactId: institutions[3]._id,
        assignedAt: new Date('2023-09-01'),
        purchaseDate: new Date('2023-08-15'),
        purchasePrice: 17500000, // $175,000
        currentValue: 16800000,
        isSchedulable: false,
        tags: ['steinway', 'concert-grand', 'flagship'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    AssetModel.findOneAndUpdate(
      { organizationId, code: 'YAM-U3-2024-005' },
      {
        organizationId,
        assetTypeId: pianoAssetType._id,
        name: 'Yamaha U3 Upright',
        code: 'YAM-U3-2024-005',
        description: "52\" Professional Upright Piano",
        attributes: {
          brand: 'Yamaha',
          model: 'U3',
          serialNumber: 'J3456789',
          finish: 'Polished Ebony',
          type: 'Upright',
          manufactureYear: 2024,
        },
        status: 'available',
        purchaseDate: new Date('2024-06-01'),
        purchasePrice: 1500000, // $15,000
        currentValue: 1500000,
        isSchedulable: false,
        tags: ['yamaha', 'upright', 'professional'],
        isActive: true,
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${assets.length} piano assets`);

  // ========================================
  // 5. DEALS - Lease Pipeline
  // ========================================
  console.log('Creating deals...');

  const deals = await Promise.all([
    // Active lease - funded
    DealModel.findOneAndUpdate(
      { organizationId, dealNumber: 'APX-2024-001' },
      {
        organizationId,
        dealNumber: 'APX-2024-001',
        name: 'Westview College - Steinway B Lease',
        stage: 'closed_won',
        contactId: institutions[0]._id,
        assetId: assets[0]._id,
        dealType: 'lease',
        equipmentType: 'Grand Piano',
        equipmentDescription: 'Steinway Model B for Music Department',
        requestedAmount: 9500000,
        approvedAmount: 9500000,
        term: 60, // 5 years
        rate: 5.25,
        paymentFrequency: 'monthly',
        estimatedPayment: 180000, // ~$1,800/month
        creditRating: 'A',
        riskRating: 'low',
        underwritingNotes: 'Strong institutional credit. Endowment-backed budget.',
        source: 'Dealer Referral',
        sourceDetails: 'Steinway Gallery Northeast',
        assignedTo: userId,
        probability: 100,
        expectedCloseDate: new Date('2024-03-01'),
        actualCloseDate: new Date('2024-03-15'),
      },
      { upsert: true, new: true }
    ),
    // Active lease - funded
    DealModel.findOneAndUpdate(
      { organizationId, dealNumber: 'APX-2024-002' },
      {
        organizationId,
        dealNumber: 'APX-2024-002',
        name: 'St. Michaels Church - Yamaha C7X Lease',
        stage: 'closed_won',
        contactId: institutions[1]._id,
        assetId: assets[1]._id,
        dealType: 'lease',
        equipmentType: 'Concert Grand',
        equipmentDescription: 'Yamaha C7X for sanctuary renovation',
        requestedAmount: 6500000,
        approvedAmount: 6500000,
        term: 48, // 4 years
        rate: 5.75,
        paymentFrequency: 'monthly',
        estimatedPayment: 152000,
        creditRating: 'A-',
        riskRating: 'low',
        underwritingNotes: 'Stable membership and tithing history.',
        source: 'Direct',
        sourceDetails: 'Website inquiry',
        assignedTo: userId,
        probability: 100,
        expectedCloseDate: new Date('2024-03-25'),
        actualCloseDate: new Date('2024-04-01'),
      },
      { upsert: true, new: true }
    ),
    // In documentation
    DealModel.findOneAndUpdate(
      { organizationId, dealNumber: 'APX-2024-003' },
      {
        organizationId,
        dealNumber: 'APX-2024-003',
        name: 'Hartford University - Fleet Lease',
        stage: 'documentation',
        contactId: institutions[4]._id,
        dealType: 'lease',
        equipmentType: 'Multiple Pianos',
        equipmentDescription: '3 Steinway B + 5 Boston GP-178 for new music building',
        requestedAmount: 45000000, // $450,000
        approvedAmount: 45000000,
        term: 84, // 7 years
        rate: 4.95,
        paymentFrequency: 'quarterly',
        estimatedPayment: 1750000,
        creditRating: 'AA-',
        riskRating: 'low',
        underwritingNotes: 'Large university with strong credit. New construction tied to capital campaign.',
        source: 'Dealer Referral',
        sourceDetails: 'Steinway Gallery Northeast',
        assignedTo: userId,
        probability: 85,
        expectedCloseDate: new Date('2024-08-15'),
      },
      { upsert: true, new: true }
    ),
    // In underwriting
    DealModel.findOneAndUpdate(
      { organizationId, dealNumber: 'APX-2024-004' },
      {
        organizationId,
        dealNumber: 'APX-2024-004',
        name: 'Grace Community Church - Piano Upgrade',
        stage: 'underwriting',
        contactId: null, // New prospect
        dealType: 'lease',
        equipmentType: 'Grand Piano',
        equipmentDescription: 'Yamaha C3X for worship center',
        requestedAmount: 3500000,
        term: 60,
        rate: 6.25,
        paymentFrequency: 'monthly',
        estimatedPayment: 68000,
        riskRating: 'medium',
        underwritingNotes: 'Awaiting financial statements. Membership growth positive.',
        source: 'Dealer Referral',
        sourceDetails: 'Boston Piano Works',
        assignedTo: userId,
        probability: 60,
        expectedCloseDate: new Date('2024-07-30'),
      },
      { upsert: true, new: true }
    ),
    // New lead
    DealModel.findOneAndUpdate(
      { organizationId, dealNumber: 'APX-2024-005' },
      {
        organizationId,
        dealNumber: 'APX-2024-005',
        name: 'New England Conservatory Expansion',
        stage: 'credit_review',
        contactId: null,
        dealType: 'lease',
        equipmentType: 'Piano Fleet',
        equipmentDescription: '10 practice room pianos + 2 concert grands',
        requestedAmount: 85000000, // $850,000
        term: 120, // 10 years
        paymentFrequency: 'quarterly',
        riskRating: 'low',
        underwritingNotes: 'Initial credit review in progress.',
        source: 'Direct',
        sourceDetails: 'Board member referral',
        assignedTo: userId,
        probability: 40,
        expectedCloseDate: new Date('2024-10-01'),
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${deals.length} deals`);

  // ========================================
  // 6. TASKS - Daily Operations
  // ========================================
  console.log('Creating tasks...');

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const lastWeek = new Date(today);
  lastWeek.setDate(lastWeek.getDate() - 7);

  const tasks = await Promise.all([
    // Credit & Underwriting
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Review Hartford University financials' },
      {
        organizationId,
        title: 'Review Hartford University financials',
        description: 'Analyze 3-year audited financials and endowment report for fleet lease deal.',
        assignedTo: userId,
        status: 'in_progress',
        priority: 'high',
        dueAt: tomorrow,
        contactId: institutions[4]._id,
        metadata: { dealNumber: 'APX-2024-003', category: 'underwriting' },
      },
      { upsert: true, new: true }
    ),
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Complete credit memo for Grace Community' },
      {
        organizationId,
        title: 'Complete credit memo for Grace Community',
        description: 'Prepare formal credit memo with risk assessment and pricing recommendation.',
        assignedTo: userId,
        status: 'pending',
        priority: 'high',
        dueAt: nextWeek,
        metadata: { dealNumber: 'APX-2024-004', category: 'underwriting' },
      },
      { upsert: true, new: true }
    ),
    // Legal & Documentation
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Generate Hartford lease documents' },
      {
        organizationId,
        title: 'Generate Hartford lease documents',
        description: 'Prepare master lease agreement and equipment schedules for 8 pianos.',
        assignedTo: userId,
        status: 'pending',
        priority: 'normal',
        dueAt: nextWeek,
        contactId: institutions[4]._id,
        metadata: { dealNumber: 'APX-2024-003', category: 'documentation' },
      },
      { upsert: true, new: true }
    ),
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'File UCC-1 for Westview lease' },
      {
        organizationId,
        title: 'File UCC-1 for Westview lease',
        description: 'Complete UCC-1 filing with CT Secretary of State.',
        assignedTo: userId,
        status: 'completed',
        priority: 'normal',
        dueAt: lastWeek,
        completedAt: lastWeek,
        completedBy: userId,
        contactId: institutions[0]._id,
        metadata: { dealNumber: 'APX-2024-001', category: 'legal' },
      },
      { upsert: true, new: true }
    ),
    // Asset Management
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Verify Steinway B delivery to Westview' },
      {
        organizationId,
        title: 'Verify Steinway B delivery to Westview',
        description: 'Confirm delivery, inspect condition, obtain acceptance signature.',
        assignedTo: userId,
        status: 'completed',
        priority: 'high',
        dueAt: new Date('2024-03-15'),
        completedAt: new Date('2024-03-15'),
        completedBy: userId,
        contactId: institutions[0]._id,
        assetId: assets[0]._id,
        metadata: { dealNumber: 'APX-2024-001', category: 'asset_management' },
      },
      { upsert: true, new: true }
    ),
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Schedule annual tuning - St. Michaels C7X' },
      {
        organizationId,
        title: 'Schedule annual tuning - St. Michaels C7X',
        description: 'Coordinate with certified Yamaha technician for annual maintenance.',
        assignedTo: userId,
        status: 'pending',
        priority: 'low',
        dueAt: new Date('2025-04-01'),
        contactId: institutions[1]._id,
        assetId: assets[1]._id,
        metadata: { category: 'maintenance' },
      },
      { upsert: true, new: true }
    ),
    // Billing & Collections
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Follow up on Hope Foundation payment' },
      {
        organizationId,
        title: 'Follow up on Hope Foundation payment',
        description: 'Q2 payment 5 days past due. Send reminder and verify ACH details.',
        assignedTo: userId,
        status: 'in_progress',
        priority: 'urgent',
        dueAt: today,
        contactId: institutions[3]._id,
        metadata: { category: 'collections' },
      },
      { upsert: true, new: true }
    ),
    // Partner Management
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Quarterly review with Steinway Gallery' },
      {
        organizationId,
        title: 'Quarterly review with Steinway Gallery',
        description: 'Review deal pipeline, discuss commission structure, plan Q3 marketing.',
        assignedTo: userId,
        status: 'pending',
        priority: 'normal',
        dueAt: nextWeek,
        contactId: dealers[0]._id,
        metadata: { category: 'partner_management' },
      },
      { upsert: true, new: true }
    ),
    // End of Lease
    TaskModel.findOneAndUpdate(
      { organizationId, title: 'Send lease maturity notice - Lincoln Academy' },
      {
        organizationId,
        title: 'Send lease maturity notice - Lincoln Academy',
        description: 'Lease matures in 90 days. Present buyout, renewal, and upgrade options.',
        assignedTo: userId,
        status: 'pending',
        priority: 'normal',
        dueAt: new Date('2024-10-20'),
        contactId: institutions[2]._id,
        assetId: assets[2]._id,
        metadata: { category: 'end_of_lease' },
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${tasks.length} tasks`);

  // ========================================
  // 7. EVENTS - Scheduled Activities
  // ========================================
  console.log('Creating events...');

  const events = await Promise.all([
    EventModel.findOneAndUpdate(
      { organizationId, title: 'Hartford University Site Visit' },
      {
        organizationId,
        title: 'Hartford University Site Visit',
        description: 'Tour new music building, meet with department head, finalize equipment placement.',
        startAt: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000), // 3 days out
        endAt: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000), // 2 hours
        status: 'confirmed',
        participants: [
          { type: 'internal', userId, status: 'confirmed' },
          { type: 'contact', contactId: institutions[4]._id, status: 'confirmed' },
        ],
        reminders: [
          { channel: 'email', minutesBefore: 1440 }, // 24 hours
          { channel: 'email', minutesBefore: 60 }, // 1 hour
        ],
        createdBy: userId,
        notes: 'Bring sample lease docs and payment calculator.',
        metadata: { dealNumber: 'APX-2024-003', eventType: 'site_visit' },
      },
      { upsert: true, new: true }
    ),
    EventModel.findOneAndUpdate(
      { organizationId, title: 'Credit Committee Review' },
      {
        organizationId,
        title: 'Credit Committee Review',
        description: 'Weekly credit committee to review pending deals and approve pricing.',
        startAt: new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000), // 2 days, 10am
        endAt: new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000 + 11 * 60 * 60 * 1000), // 1 hour
        status: 'scheduled',
        participants: [
          { type: 'internal', userId, status: 'confirmed' },
        ],
        reminders: [
          { channel: 'email', minutesBefore: 60 },
        ],
        createdBy: userId,
        notes: 'Agenda: Grace Community deal, NE Conservatory preliminary review',
        metadata: { eventType: 'internal_meeting', recurring: 'weekly' },
      },
      { upsert: true, new: true }
    ),
    EventModel.findOneAndUpdate(
      { organizationId, title: 'Steinway Delivery - Lincoln Academy' },
      {
        organizationId,
        title: 'Steinway Delivery - Lincoln Academy',
        description: 'Boston GP-178 delivery and installation.',
        startAt: new Date('2024-01-20T09:00:00'),
        endAt: new Date('2024-01-20T12:00:00'),
        status: 'completed',
        completedAt: new Date('2024-01-20T11:30:00'),
        participants: [
          { type: 'internal', userId, status: 'confirmed' },
          { type: 'contact', contactId: institutions[2]._id, status: 'confirmed' },
          { type: 'contact', contactId: dealers[2]._id, status: 'confirmed' },
        ],
        createdBy: userId,
        notes: 'Delivery confirmed. Acceptance signed.',
        metadata: { dealNumber: 'APX-2024-003', eventType: 'delivery' },
      },
      { upsert: true, new: true }
    ),
    EventModel.findOneAndUpdate(
      { organizationId, title: 'Q2 Portfolio Review' },
      {
        organizationId,
        title: 'Q2 Portfolio Review',
        description: 'Quarterly portfolio performance review with management.',
        startAt: new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000), // 2 weeks, 2pm
        endAt: new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000 + 16 * 60 * 60 * 1000), // 2 hours
        status: 'scheduled',
        participants: [
          { type: 'internal', userId, status: 'confirmed' },
        ],
        reminders: [
          { channel: 'email', minutesBefore: 1440 },
        ],
        createdBy: userId,
        notes: 'Prepare: delinquency report, yield analysis, concentration metrics',
        metadata: { eventType: 'reporting' },
      },
      { upsert: true, new: true }
    ),
    EventModel.findOneAndUpdate(
      { organizationId, title: 'Dealer Training - Boston Piano Works' },
      {
        organizationId,
        title: 'Dealer Training - Boston Piano Works',
        description: 'Train dealer on new online application portal and credit guidelines.',
        startAt: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000 + 13 * 60 * 60 * 1000), // 1 week, 1pm
        endAt: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000 + 15 * 60 * 60 * 1000), // 2 hours
        status: 'scheduled',
        participants: [
          { type: 'internal', userId, status: 'confirmed' },
          { type: 'contact', contactId: dealers[2]._id, status: 'pending' },
        ],
        reminders: [
          { channel: 'email', minutesBefore: 1440 },
        ],
        createdBy: userId,
        metadata: { eventType: 'training' },
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${events.length} events`);

  // ========================================
  // 8. INVOICES - Lease Payments
  // ========================================
  console.log('Creating invoices...');

  const invoices = await Promise.all([
    // Westview College - Monthly payments
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0301' },
      {
        organizationId,
        contactId: institutions[0]._id,
        invoiceNumber: 'INV-2024-0301',
        status: 'paid',
        issueDate: new Date('2024-03-15'),
        dueDate: new Date('2024-04-01'),
        lineItems: [{
          description: 'Lease Payment - Steinway Model B (Payment 1 of 60)',
          quantity: 1,
          unitPrice: 180000,
          amount: 180000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 180000,
        taxTotal: 0,
        total: 180000,
        amountPaid: 180000,
        amountDue: 0,
        currency: 'USD',
        paymentTerms: 'Net 15',
        paidAt: new Date('2024-03-28'),
        createdBy: userId,
        metadata: { dealNumber: 'APX-2024-001', paymentNumber: 1, assetCode: 'STW-B-2024-001' },
      },
      { upsert: true, new: true }
    ),
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0401' },
      {
        organizationId,
        contactId: institutions[0]._id,
        invoiceNumber: 'INV-2024-0401',
        status: 'paid',
        issueDate: new Date('2024-04-15'),
        dueDate: new Date('2024-05-01'),
        lineItems: [{
          description: 'Lease Payment - Steinway Model B (Payment 2 of 60)',
          quantity: 1,
          unitPrice: 180000,
          amount: 180000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 180000,
        taxTotal: 0,
        total: 180000,
        amountPaid: 180000,
        amountDue: 0,
        currency: 'USD',
        paymentTerms: 'Net 15',
        paidAt: new Date('2024-04-28'),
        createdBy: userId,
        metadata: { dealNumber: 'APX-2024-001', paymentNumber: 2, assetCode: 'STW-B-2024-001' },
      },
      { upsert: true, new: true }
    ),
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0501' },
      {
        organizationId,
        contactId: institutions[0]._id,
        invoiceNumber: 'INV-2024-0501',
        status: 'sent',
        issueDate: new Date('2024-05-15'),
        dueDate: new Date('2024-06-01'),
        lineItems: [{
          description: 'Lease Payment - Steinway Model B (Payment 3 of 60)',
          quantity: 1,
          unitPrice: 180000,
          amount: 180000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 180000,
        taxTotal: 0,
        total: 180000,
        amountPaid: 0,
        amountDue: 180000,
        currency: 'USD',
        paymentTerms: 'Net 15',
        sentAt: new Date('2024-05-15'),
        createdBy: userId,
        metadata: { dealNumber: 'APX-2024-001', paymentNumber: 3, assetCode: 'STW-B-2024-001' },
      },
      { upsert: true, new: true }
    ),
    // St. Michaels Church - Monthly payments
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0402' },
      {
        organizationId,
        contactId: institutions[1]._id,
        invoiceNumber: 'INV-2024-0402',
        status: 'paid',
        issueDate: new Date('2024-04-01'),
        dueDate: new Date('2024-04-15'),
        lineItems: [{
          description: 'Lease Payment - Yamaha C7X (Payment 1 of 48)',
          quantity: 1,
          unitPrice: 152000,
          amount: 152000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 152000,
        taxTotal: 0,
        total: 152000,
        amountPaid: 152000,
        amountDue: 0,
        currency: 'USD',
        paymentTerms: 'Net 15',
        paidAt: new Date('2024-04-12'),
        createdBy: userId,
        metadata: { dealNumber: 'APX-2024-002', paymentNumber: 1, assetCode: 'YAM-C7-2024-002' },
      },
      { upsert: true, new: true }
    ),
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0502' },
      {
        organizationId,
        contactId: institutions[1]._id,
        invoiceNumber: 'INV-2024-0502',
        status: 'paid',
        issueDate: new Date('2024-05-01'),
        dueDate: new Date('2024-05-15'),
        lineItems: [{
          description: 'Lease Payment - Yamaha C7X (Payment 2 of 48)',
          quantity: 1,
          unitPrice: 152000,
          amount: 152000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 152000,
        taxTotal: 0,
        total: 152000,
        amountPaid: 152000,
        amountDue: 0,
        currency: 'USD',
        paymentTerms: 'Net 15',
        paidAt: new Date('2024-05-14'),
        createdBy: userId,
        metadata: { dealNumber: 'APX-2024-002', paymentNumber: 2, assetCode: 'YAM-C7-2024-002' },
      },
      { upsert: true, new: true }
    ),
    // Hope Foundation - Overdue
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0403' },
      {
        organizationId,
        contactId: institutions[3]._id,
        invoiceNumber: 'INV-2024-0403',
        status: 'overdue',
        issueDate: new Date('2024-04-01'),
        dueDate: new Date('2024-04-15'),
        lineItems: [{
          description: 'Lease Payment - Steinway Model D (Q2 2024)',
          quantity: 1,
          unitPrice: 525000, // Quarterly payment
          amount: 525000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 525000,
        taxTotal: 0,
        total: 525000,
        amountPaid: 0,
        amountDue: 525000,
        currency: 'USD',
        paymentTerms: 'Net 15',
        sentAt: new Date('2024-04-01'),
        createdBy: userId,
        notes: 'Payment reminder sent. Awaiting response from finance director.',
        metadata: { dealNumber: 'APX-2023-004', paymentNumber: 3, assetCode: 'STW-D-2023-004' },
      },
      { upsert: true, new: true }
    ),
    // Lincoln Academy - Paid
    InvoiceModel.findOneAndUpdate(
      { organizationId, invoiceNumber: 'INV-2024-0404' },
      {
        organizationId,
        contactId: institutions[2]._id,
        invoiceNumber: 'INV-2024-0404',
        status: 'paid',
        issueDate: new Date('2024-04-01'),
        dueDate: new Date('2024-04-15'),
        lineItems: [{
          description: 'Lease Payment - Boston GP-178 (Q2 2024)',
          quantity: 1,
          unitPrice: 225000,
          amount: 225000,
          taxRate: 0,
          taxAmount: 0,
        }],
        subtotal: 225000,
        taxTotal: 0,
        total: 225000,
        amountPaid: 225000,
        amountDue: 0,
        currency: 'USD',
        paymentTerms: 'Net 15',
        paidAt: new Date('2024-04-10'),
        createdBy: userId,
        metadata: { dealNumber: 'APX-2024-003', paymentNumber: 2, assetCode: 'BOS-GP-2024-003' },
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${invoices.length} invoices`);

  // ========================================
  // 9. WORKFLOW TEMPLATES - Lease Lifecycle
  // ========================================
  console.log('Creating workflow templates...');

  const workflowTemplates = await Promise.all([
    WorkflowTemplateModel.findOneAndUpdate(
      { organizationId, name: 'New Lease Origination' },
      {
        organizationId,
        name: 'New Lease Origination',
        description: 'End-to-end workflow for processing new lease applications.',
        trigger: {
          type: 'manual',
          config: {},
        },
        allowedSubjectTypes: ['contact'],
        steps: [
          {
            id: 'step_1',
            name: 'Credit Application Received',
            type: 'create_task',
            config: {
              title: 'Review credit application',
              description: 'Verify application completeness and gather financial statements.',
              priority: 'high',
              dueDaysFromStart: 2,
            },
            order: 1,
          },
          {
            id: 'step_2',
            name: 'Request Financial Statements',
            type: 'require_document',
            config: {
              documentTypeName: 'financial_statements',
              description: 'Audited financials for last 3 fiscal years',
            },
            order: 2,
          },
          {
            id: 'step_3',
            name: 'Credit Analysis',
            type: 'create_task',
            config: {
              title: 'Complete credit analysis',
              description: 'Analyze financials, assess risk, prepare credit memo.',
              priority: 'high',
              dueDaysFromPrevious: 5,
            },
            order: 3,
          },
          {
            id: 'step_4',
            name: 'Credit Committee Review',
            type: 'schedule_event',
            config: {
              title: 'Credit Committee - Deal Review',
              durationMinutes: 30,
              scheduleDaysFromPrevious: 3,
            },
            order: 4,
          },
          {
            id: 'step_5',
            name: 'Generate Lease Documents',
            type: 'create_task',
            config: {
              title: 'Prepare lease documentation',
              description: 'Generate master lease agreement, equipment schedule, payment schedule.',
              priority: 'normal',
              dueDaysFromPrevious: 3,
            },
            order: 5,
          },
          {
            id: 'step_6',
            name: 'Collect Executed Documents',
            type: 'require_document',
            config: {
              documentTypeName: 'lease_agreement',
              description: 'Fully executed lease agreement with all schedules',
            },
            order: 6,
          },
          {
            id: 'step_7',
            name: 'Fund Deal',
            type: 'create_task',
            config: {
              title: 'Process funding',
              description: 'Verify all docs, release funds to dealer, book asset.',
              priority: 'high',
              dueDaysFromPrevious: 2,
            },
            order: 7,
          },
          {
            id: 'step_8',
            name: 'Update Status to Active',
            type: 'update_contact_state',
            config: {
              newState: 'active',
            },
            order: 8,
          },
        ],
        version: 1,
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    WorkflowTemplateModel.findOneAndUpdate(
      { organizationId, name: 'End of Lease Process' },
      {
        organizationId,
        name: 'End of Lease Process',
        description: 'Workflow for managing lease maturity and disposition options.',
        trigger: {
          type: 'scheduled',
          config: {
            daysBeforeLeaseEnd: 90,
          },
        },
        allowedSubjectTypes: ['contact'],
        steps: [
          {
            id: 'step_1',
            name: 'Send Maturity Notice',
            type: 'send_message',
            config: {
              channel: 'email',
              templateName: 'lease_maturity_notice',
            },
            order: 1,
          },
          {
            id: 'step_2',
            name: 'Follow-up Call',
            type: 'create_task',
            config: {
              title: 'Contact lessee re: end-of-lease options',
              description: 'Discuss buyout, renewal, upgrade, or return options.',
              priority: 'normal',
              dueDaysFromStart: 7,
            },
            order: 2,
          },
          {
            id: 'step_3',
            name: 'Prepare Option Quotes',
            type: 'create_task',
            config: {
              title: 'Generate end-of-lease quotes',
              description: 'Calculate buyout amount, renewal terms, and upgrade pricing.',
              priority: 'normal',
              dueDaysFromPrevious: 5,
            },
            order: 3,
          },
          {
            id: 'step_4',
            name: 'Customer Decision Meeting',
            type: 'schedule_event',
            config: {
              title: 'End-of-Lease Decision Meeting',
              durationMinutes: 45,
              scheduleDaysFromPrevious: 14,
            },
            order: 4,
          },
          {
            id: 'step_5',
            name: 'Process Disposition',
            type: 'create_task',
            config: {
              title: 'Execute end-of-lease disposition',
              description: 'Process buyout payment, renewal docs, or arrange asset return.',
              priority: 'high',
              dueDaysFromPrevious: 7,
            },
            order: 5,
          },
        ],
        version: 1,
        isActive: true,
      },
      { upsert: true, new: true }
    ),
    WorkflowTemplateModel.findOneAndUpdate(
      { organizationId, name: 'Delinquency Management' },
      {
        organizationId,
        name: 'Delinquency Management',
        description: 'Escalation workflow for past-due accounts.',
        trigger: {
          type: 'manual',
          config: {},
        },
        allowedSubjectTypes: ['contact'],
        steps: [
          {
            id: 'step_1',
            name: 'Day 5 Reminder',
            type: 'send_message',
            config: {
              channel: 'email',
              templateName: 'payment_reminder_friendly',
            },
            order: 1,
          },
          {
            id: 'step_2',
            name: 'Day 15 Phone Call',
            type: 'create_task',
            config: {
              title: 'Collection call - 15 days past due',
              description: 'Contact accounts payable to verify payment status.',
              priority: 'high',
              dueDaysFromStart: 10,
            },
            order: 2,
          },
          {
            id: 'step_3',
            name: 'Day 30 Formal Notice',
            type: 'send_message',
            config: {
              channel: 'email',
              templateName: 'payment_demand_formal',
            },
            order: 3,
          },
          {
            id: 'step_4',
            name: 'Day 45 Escalation',
            type: 'create_task',
            config: {
              title: 'Escalate to management',
              description: 'Prepare summary for management review. Consider legal options.',
              priority: 'urgent',
              dueDaysFromPrevious: 15,
            },
            order: 4,
          },
        ],
        version: 1,
        isActive: true,
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${workflowTemplates.length} workflow templates`);

  // ========================================
  // 10. WORKFLOW INSTANCES - Active Processes
  // ========================================
  console.log('Creating workflow instances...');

  const workflowInstances = await Promise.all([
    WorkflowInstanceModel.findOneAndUpdate(
      { organizationId, subjectId: institutions[4]._id, templateId: workflowTemplates[0]._id },
      {
        organizationId,
        templateId: workflowTemplates[0]._id,
        templateVersion: 1,
        templateName: 'New Lease Origination',
        subjectType: 'contact',
        subjectId: institutions[4]._id,
        status: 'active',
        currentStepIndex: 4, // On step 5 - Generate Lease Documents
        startedAt: new Date('2024-05-15'),
        steps: [
          {
            stepId: 'step_1',
            stepName: 'Credit Application Received',
            stepType: 'create_task',
            status: 'completed',
            startedAt: new Date('2024-05-15'),
            completedAt: new Date('2024-05-17'),
          },
          {
            stepId: 'step_2',
            stepName: 'Request Financial Statements',
            stepType: 'require_document',
            status: 'completed',
            startedAt: new Date('2024-05-17'),
            completedAt: new Date('2024-05-22'),
          },
          {
            stepId: 'step_3',
            stepName: 'Credit Analysis',
            stepType: 'create_task',
            status: 'completed',
            startedAt: new Date('2024-05-22'),
            completedAt: new Date('2024-05-28'),
          },
          {
            stepId: 'step_4',
            stepName: 'Credit Committee Review',
            stepType: 'schedule_event',
            status: 'completed',
            startedAt: new Date('2024-05-28'),
            completedAt: new Date('2024-05-31'),
          },
          {
            stepId: 'step_5',
            stepName: 'Generate Lease Documents',
            stepType: 'create_task',
            status: 'in_progress',
            startedAt: new Date('2024-06-01'),
          },
        ],
        metadata: { dealNumber: 'APX-2024-003' },
      },
      { upsert: true, new: true }
    ),
    WorkflowInstanceModel.findOneAndUpdate(
      { organizationId, subjectId: institutions[3]._id, templateId: workflowTemplates[2]._id },
      {
        organizationId,
        templateId: workflowTemplates[2]._id,
        templateVersion: 1,
        templateName: 'Delinquency Management',
        subjectType: 'contact',
        subjectId: institutions[3]._id,
        status: 'active',
        currentStepIndex: 1, // On step 2 - Phone call
        startedAt: new Date('2024-04-20'),
        steps: [
          {
            stepId: 'step_1',
            stepName: 'Day 5 Reminder',
            stepType: 'send_message',
            status: 'completed',
            startedAt: new Date('2024-04-20'),
            completedAt: new Date('2024-04-20'),
          },
          {
            stepId: 'step_2',
            stepName: 'Day 15 Phone Call',
            stepType: 'create_task',
            status: 'in_progress',
            startedAt: new Date('2024-04-30'),
          },
        ],
        metadata: { invoiceNumber: 'INV-2024-0403' },
      },
      { upsert: true, new: true }
    ),
  ]);

  console.log(`  Created ${workflowInstances.length} workflow instances`);

  // ========================================
  // SUMMARY
  // ========================================
  console.log('\n========================================');
  console.log('DEMO DATA SEED COMPLETE');
  console.log('========================================');
  console.log(`
Modules populated for ${TARGET_EMAIL}:

CONTACTS:
  - 5 Institutional customers (colleges, churches, foundations)
  - 3 Dealer/partner contacts

DEALS (Pipeline):
  - 2 Closed/funded leases
  - 1 In documentation stage
  - 1 In underwriting
  - 1 In credit review

ASSETS:
  - 5 Piano assets (Steinway, Yamaha, Boston)
  - Various stages: in_use, available

TASKS:
  - Underwriting tasks
  - Documentation tasks
  - Asset management tasks
  - Collection tasks
  - Partner management tasks
  - End-of-lease tasks

EVENTS:
  - Site visits
  - Credit committee meetings
  - Delivery events
  - Portfolio reviews
  - Dealer training

INVOICES:
  - Multiple paid invoices
  - Pending invoices
  - 1 Overdue invoice (for demo)

WORKFLOWS:
  - New Lease Origination template
  - End of Lease Process template
  - Delinquency Management template
  - 2 Active workflow instances

DOCUMENT TYPES:
  - 8 document types for lease operations
`);
}

seedFinancialDemo()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
