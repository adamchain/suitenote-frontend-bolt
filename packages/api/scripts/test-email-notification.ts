/**
 * Test script for email notifications
 * Run with: npx ts-node scripts/test-email-notification.ts
 */

import mongoose from 'mongoose';
import { config } from '../src/config';
import { notificationService } from '../src/services/notification.service';
import { UserModel } from '../src/models/schemas/user.schema';
import { OrganizationModel } from '../src/models/schemas/organization.schema';

const TEST_EMAIL = 'achain123@gmail.com';

async function main() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  try {
    // Find a user with this email, or find any user to test with
    let user = await UserModel.findOne({ email: TEST_EMAIL });

    if (!user) {
      console.log(`No user found with email ${TEST_EMAIL}, looking for any active user...`);
      user = await UserModel.findOne({ status: 'active' });
    }

    if (!user) {
      console.error('No users found in database. Please create a user first.');
      process.exit(1);
    }

    console.log(`Found user: ${user.firstName} ${user.lastName} (${user.email})`);
    console.log(`User ID: ${user._id}`);
    console.log(`Organization ID: ${user.organizationId}`);

    const organization = await OrganizationModel.findById(user.organizationId);
    console.log(`Organization: ${organization?.displayName || organization?.legalName || 'Unknown'}`);

    // Test 1: Send direct email (bypasses notification preferences)
    console.log('\n--- Test 1: Direct Email ---');
    console.log(`Sending direct test email to ${TEST_EMAIL}...`);

    await notificationService.sendEmailDirect({
      to: TEST_EMAIL,
      subject: 'Test Email from Suitenote',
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
    console.log('✅ Direct email sent successfully!');

    // Test 2: Send notification through the notification system
    console.log('\n--- Test 2: Notification System Email ---');
    console.log('Sending notification (will respect user preferences)...');

    await notificationService.send({
      organizationId: user.organizationId.toString(),
      userId: user._id.toString(),
      type: 'task_assigned',
      title: 'Test Task Notification',
      message: 'This is a test notification to verify the notification system is working. You have been assigned a new task: "Review email notification system"',
      entityType: 'task',
      entityId: 'test-task-123',
      link: '/tasks',
    });
    console.log('✅ Notification created successfully!');
    console.log('Note: Email will only be sent if user has email notifications enabled for this type.');

    // Test 3: Send multiple notification types
    console.log('\n--- Test 3: Multiple Notification Types ---');

    const testNotifications = [
      {
        type: 'invoice_paid' as const,
        title: 'Invoice Paid',
        message: 'Invoice #INV-00001 has been paid in full ($500.00)',
      },
      {
        type: 'deal_won' as const,
        title: 'Deal Won!',
        message: 'Congratulations! Deal "Enterprise Contract" was marked as won ($10,000)',
      },
      {
        type: 'document_signed' as const,
        title: 'Document Signed',
        message: 'Contract Agreement has been signed by all parties',
      },
    ];

    for (const notif of testNotifications) {
      console.log(`Sending ${notif.type} notification...`);
      await notificationService.send({
        organizationId: user.organizationId.toString(),
        userId: user._id.toString(),
        type: notif.type,
        title: notif.title,
        message: notif.message,
        entityType: 'test',
        entityId: 'test-123',
        link: '/',
      });
      console.log(`✅ ${notif.type} notification sent`);
    }

    console.log('\n========================================');
    console.log('All tests completed successfully!');
    console.log('========================================');
    console.log(`\nCheck ${TEST_EMAIL} inbox for test emails.`);
    console.log('Note: Some emails may be in spam folder.');
    console.log('\nIf you don\'t receive emails, check:');
    console.log('1. POSTMARK_SERVER_TOKEN is configured in .env');
    console.log('2. User notification preferences allow email');
    console.log('3. Postmark sender email is verified');

  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

main();
