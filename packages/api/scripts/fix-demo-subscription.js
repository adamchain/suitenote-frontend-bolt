const mongoose = require('mongoose');

async function fixDemoSubscription() {
  require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/test';
  console.log('Connecting to:', mongoUri.substring(0, 30) + '...');
  await mongoose.connect(mongoUri);
  console.log('Connected! Database:', mongoose.connection.db.databaseName);

  const UserModel = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const OrgModel = mongoose.model('Organization', new mongoose.Schema({}, { strict: false }));

  // Find user by phone number 4845712062
  let user = await UserModel.findOne({ phone: { $regex: /4845712062/ } });

  if (!user) {
    // Try with different formats
    user = await UserModel.findOne({
      $or: [
        { phone: '4845712062' },
        { phone: '+14845712062' },
        { phone: '(484) 571-2062' },
        { phone: { $regex: /484.*571.*2062/ } }
      ]
    });
  }

  if (!user) {
    console.log('User with phone 4845712062 not found.');
    console.log('\nSearching all users...');
    const allUsers = await UserModel.find({}).limit(20);
    console.log('Available users:');
    allUsers.forEach(u => console.log(' -', u.email, '|', u.phone, '| Org:', u.organizationId?.toString()));
    await mongoose.disconnect();
    return;
  }

  console.log('\n=== USER FOUND ===');
  console.log('User ID:', user._id.toString());
  console.log('Email:', user.email);
  console.log('Phone:', user.phone);
  console.log('Organization ID:', user.organizationId?.toString());

  if (!user.organizationId) {
    console.log('ERROR: User has no organization!');
    await mongoose.disconnect();
    return;
  }

  // Get the organization
  const org = await OrgModel.findById(user.organizationId);

  if (!org) {
    console.log('ERROR: Organization not found!');
    await mongoose.disconnect();
    return;
  }

  console.log('\n=== CURRENT ORGANIZATION ===');
  console.log('Org Name:', org.displayName || org.legalName);
  console.log('Current Subscription:', JSON.stringify(org.subscription, null, 2));

  // Update to enterprise plan with unlimited users
  const now = new Date();
  const oneYearFromNow = new Date(now);
  oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);

  const updatedSubscription = {
    planId: 'enterprise',
    status: 'active',
    currentPeriodStart: now,
    currentPeriodEnd: oneYearFromNow,
    cancelAtPeriodEnd: false,
    // Keep any existing Stripe IDs if they exist
    stripeCustomerId: org.subscription?.stripeCustomerId || null,
    stripeSubscriptionId: org.subscription?.stripeSubscriptionId || null,
  };

  const result = await OrgModel.findByIdAndUpdate(
    org._id,
    {
      $set: {
        subscription: updatedSubscription,
        // Also ensure the org is marked as active
        status: 'active'
      }
    },
    { new: true }
  );

  console.log('\n=== UPDATED ORGANIZATION ===');
  console.log('New Subscription:', JSON.stringify(result.subscription, null, 2));

  // Also reset the usage counters if they exist
  const UsageCountersModel = mongoose.model('UsageCounters', new mongoose.Schema({}, { strict: false }));
  const counters = await UsageCountersModel.findOne({ organizationId: org._id });

  if (counters) {
    console.log('\n=== USAGE COUNTERS ===');
    console.log('Active Users:', counters.activeUsers);
    console.log('Contact Count:', counters.contactCount);
  }

  console.log('\n✓ Subscription updated to ENTERPRISE (unlimited users)!');
  console.log('You should now be able to create unlimited users.');

  await mongoose.disconnect();
}

fixDemoSubscription().catch(console.error);
