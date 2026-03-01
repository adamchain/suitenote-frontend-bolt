/**
 * Test script for email notifications
 * Run with: node scripts/test-email-notification.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { ObjectId } = mongoose.Types;

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/standard_software';
const POSTMARK_TOKEN = process.env.POSTMARK_SERVER_TOKEN;
const TEST_EMAIL = 'achain123@gmail.com';

async function main() {
  console.log('========================================');
  console.log('Email Notification Test Script');
  console.log('========================================\n');

  // Check environment
  console.log('Environment Check:');
  console.log(`- MONGODB_URI: ${MONGODB_URI ? '✅ Set' : '❌ Not set'}`);
  console.log(`- POSTMARK_SERVER_TOKEN: ${POSTMARK_TOKEN ? '✅ Set' : '❌ Not set'}`);
  console.log(`- Test recipient: ${TEST_EMAIL}`);
  console.log('');

  if (!POSTMARK_TOKEN) {
    console.error('❌ POSTMARK_SERVER_TOKEN is not set. Cannot send emails.');
    console.log('Please set POSTMARK_SERVER_TOKEN in your .env file.');
    process.exit(1);
  }

  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB\n');

  // Import models after connection
  const { UserModel } = require('../dist/models/schemas/user.schema');
  const { OrganizationModel } = require('../dist/models/schemas/organization.schema');
  const { notificationService } = require('../dist/services/notification.service');

  try {
    // Find a user
    let user = await UserModel.findOne({ email: TEST_EMAIL });

    if (!user) {
      console.log(`No user found with email ${TEST_EMAIL}, looking for any active user...`);
      user = await UserModel.findOne({ status: 'active' });
    }

    if (!user) {
      console.error('❌ No users found in database. Please create a user first.');
      process.exit(1);
    }

    console.log(`Found user: ${user.firstName} ${user.lastName} (${user.email})`);
    console.log(`User ID: ${user._id}`);
    console.log(`Organization ID: ${user.organizationId}`);

    const organization = await OrganizationModel.findById(user.organizationId);
    console.log(`Organization: ${organization?.displayName || organization?.legalName || 'Unknown'}\n`);

    // Test 1: Send direct email (bypasses notification preferences)
    console.log('--- Test 1: Direct Email (bypasses preferences) ---');
    console.log(`Sending direct test email to ${TEST_EMAIL}...`);

    try {
      await notificationService.sendEmailDirect({
        to: TEST_EMAIL,
        subject: 'Test Email from Suitenote - Direct',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h1 style="color: #1f1f1f;">Test Email Notification</h1>
            <p style="color: #666; font-size: 16px; line-height: 1.6;">
              This is a test email from Suitenote to verify that email notifications are working correctly.
            </p>
            <div style="background-color: #f0fdf4; border: 1px solid #22c55e; border-radius: 8px; padding: 16px; margin: 20px 0;">
              <p style="color: #16a34a; margin: 0; font-weight: 600;">
                ✅ Email delivery is working!
              </p>
            </div>
            <p style="color: #666; font-size: 14px;">
              Sent at: ${new Date().toISOString()}
            </p>
          </div>
        `,
      });
      console.log('✅ Direct email sent successfully!\n');
    } catch (err) {
      console.error('❌ Direct email failed:', err.message);
      console.log('');
    }

    // Test 2: Send notification through the notification system
    console.log('--- Test 2: Task Assigned Notification ---');
    console.log('Sending task_assigned notification...');

    // Generate valid ObjectIds for test entities
    const testTaskId = new ObjectId().toString();
    const testInvoiceId = new ObjectId().toString();
    const testDealId = new ObjectId().toString();

    try {
      await notificationService.send({
        organizationId: user.organizationId.toString(),
        userId: user._id.toString(),
        type: 'task_assigned',
        title: 'New Task Assigned',
        message: 'You have been assigned a new task: "Review email notification system" - This is a test notification.',
        entityType: 'task',
        entityId: testTaskId,
        link: '/tasks',
      });
      console.log('✅ Task notification created!\n');
    } catch (err) {
      console.error('❌ Task notification failed:', err.message);
      console.log('');
    }

    // Test 3: Invoice Paid notification
    console.log('--- Test 3: Invoice Paid Notification ---');
    console.log('Sending invoice_paid notification...');

    try {
      await notificationService.send({
        organizationId: user.organizationId.toString(),
        userId: user._id.toString(),
        type: 'invoice_paid',
        title: 'Invoice Paid',
        message: 'Invoice #INV-00001 has been paid in full ($500.00)',
        entityType: 'invoice',
        entityId: testInvoiceId,
        link: '/invoices',
      });
      console.log('✅ Invoice notification created!\n');
    } catch (err) {
      console.error('❌ Invoice notification failed:', err.message);
      console.log('');
    }

    // Test 4: Deal Won notification
    console.log('--- Test 4: Deal Won Notification ---');
    console.log('Sending deal_won notification...');

    try {
      await notificationService.send({
        organizationId: user.organizationId.toString(),
        userId: user._id.toString(),
        type: 'deal_won',
        title: 'Deal Won!',
        message: 'Congratulations! Deal "Enterprise Contract" was marked as won ($10,000)',
        entityType: 'deal',
        entityId: testDealId,
        link: '/crm',
      });
      console.log('✅ Deal notification created!\n');
    } catch (err) {
      console.error('❌ Deal notification failed:', err.message);
      console.log('');
    }

    console.log('========================================');
    console.log('All tests completed!');
    console.log('========================================');
    console.log(`\nCheck ${TEST_EMAIL} inbox for test emails.`);
    console.log('Note: Some emails may be in spam folder.\n');
    console.log('If you don\'t receive notification emails, check:');
    console.log('1. User has email notifications enabled in Settings > Notifications');
    console.log('2. Specific notification types are enabled for email delivery');
    console.log('3. User is not in quiet hours');

  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

main();
