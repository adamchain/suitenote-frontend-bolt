/**
 * Seed script to create demo user and organization
 * Run with: npx ts-node src/scripts/seedDemo.ts
 */

import mongoose from 'mongoose';
import { config } from '../config';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { UserModel } from '../models/schemas/user.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { ALL_CAPABILITIES } from '@standard/shared';

const DEMO_EMAIL = 'demo@demo.com';
const DEMO_PASSWORD = 'demo2026';

async function seedDemo() {
  console.log('Connecting to database...');
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  try {
    // Check if demo user already exists
    const existingUser = await UserModel.findOne({ email: DEMO_EMAIL.toLowerCase() }).select('+passwordHash');
    if (existingUser) {
      console.log('Demo user already exists. Updating password...');
      // Set plain password - the pre-save hook will hash it
      existingUser.passwordHash = DEMO_PASSWORD;
      await existingUser.save();
      console.log('Demo user password updated.');
      return;
    }

    // Create demo organization
    console.log('Creating demo organization...');
    const organization = await OrganizationModel.create({
      legalName: 'Demo Company',
      displayName: 'Demo Company',
      industry: 'professional_services',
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
    console.log('Creating admin role...');
    const adminRole = await RoleModel.create({
      organizationId: organization._id,
      name: 'Administrator',
      description: 'Full system access',
      capabilities: ALL_CAPABILITIES,
      isSystem: true,
      isPortalRole: false,
    });

    // Create demo user
    console.log('Creating demo user...');
    // Set plain password - the pre-save hook will hash it
    await UserModel.create({
      organizationId: organization._id,
      email: DEMO_EMAIL.toLowerCase(),
      passwordHash: DEMO_PASSWORD,
      firstName: 'Demo',
      lastName: 'User',
      roleId: adminRole._id,
      locationIds: [],
      status: 'active',
    });

    console.log('');
    console.log('='.repeat(50));
    console.log('Demo account created successfully!');
    console.log('='.repeat(50));
    console.log(`Email:    ${DEMO_EMAIL}`);
    console.log(`Password: ${DEMO_PASSWORD}`);
    console.log('='.repeat(50));
  } catch (error) {
    console.error('Error seeding demo data:', error);
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

seedDemo()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
