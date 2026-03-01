const mongoose = require('mongoose');

async function test() {
  require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/test';
  console.log('Connecting to:', mongoUri.substring(0, 30) + '...');
  await mongoose.connect(mongoUri);
  console.log('Connected! Database:', mongoose.connection.db.databaseName);

  // List all collections
  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log('Collections:', collections.map(c => c.name).join(', '));

  const UserModel = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  let user = await UserModel.findOne({ email: 'spt@gmail.com' });

  if (!user) {
    // Try partial match
    user = await UserModel.findOne({ email: { $regex: /spt/i } });
  }

  if (!user) {
    // Try by phone
    user = await UserModel.findOne({ phone: { $regex: /4845712062/ } });
  }

  if (!user) {
    // List all users
    const allUsers = await UserModel.find({}).limit(10);
    console.log('User not found. Available users:');
    allUsers.forEach(u => console.log(' -', u.email, u.phone));

    // Also check organizations
    const OrgModel = mongoose.model('Organization', new mongoose.Schema({}, { strict: false }));
    const orgs = await OrgModel.find({}).limit(5);
    console.log('\nOrganizations:');
    orgs.forEach(o => console.log(' -', o._id.toString(), o.displayName || o.legalName));

    await mongoose.disconnect();
    return;
  }

  console.log('User found:', user._id.toString());
  console.log('Organization:', user.organizationId?.toString());

  const CustomModuleModel = mongoose.model('CustomModule', new mongoose.Schema({}, { strict: false }));
  const modules = await CustomModuleModel.find({ organizationId: user.organizationId });

  console.log('\n=== CUSTOM MODULES ===');
  for (const mod of modules) {
    console.log('\n--- ' + mod.pluralLabel + ' ---');
    console.log('Name:', mod.name);
    console.log('Status:', mod.enabled ? 'Active' : 'Disabled');
    console.log('Description:', mod.description);
    console.log('Fields:', mod.fields?.length || 0);
    if (mod.fields) {
      mod.fields.forEach((f, i) => {
        console.log('  ' + (i+1) + '. ' + f.label + ' (' + f.type + ')' + (f.required ? ' *required' : ''));
        if (f.options) {
          console.log('     Options:', f.options.map(o => o.label || o).join(', '));
        }
      });
    }
    console.log('Relationships:', mod.allowedRelationships?.length || 0);
    if (mod.allowedRelationships) {
      mod.allowedRelationships.forEach((r, i) => {
        console.log('  ' + (i+1) + '. ' + r.label + ' -> ' + r.targetModuleId + ' (' + r.cardinality + ')');
      });
    }
  }

  // Check if any records exist for these modules
  const CustomRecordModel = mongoose.model('CustomModuleRecord', new mongoose.Schema({}, { strict: false }));

  for (const mod of modules) {
    const recordCount = await CustomRecordModel.countDocuments({
      organizationId: user.organizationId,
      moduleId: mod._id
    });
    console.log('\n' + mod.pluralLabel + ' records:', recordCount);
  }

  // Create test records
  console.log('\n=== CREATING TEST RECORDS ===');

  const driversModule = modules.find(m => m.name === 'driver');
  const vehiclesModule = modules.find(m => m.name === 'vehicle');

  if (driversModule) {
    // Create a test driver
    const testDriver = await CustomRecordModel.findOneAndUpdate(
      {
        organizationId: user.organizationId,
        moduleId: driversModule._id,
        'data.name': 'John Smith'
      },
      {
        $set: {
          organizationId: user.organizationId,
          moduleId: driversModule._id,
          data: {
            name: 'John Smith',
            phone: '+1 (484) 555-1234',
            email: 'john.smith@example.com',
            license_number: 'DL123456789',
            license_expiration_date: new Date('2026-06-15'),
            status: 'active'
          },
          createdBy: user._id,
          updatedAt: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true, new: true }
    );
    console.log('Created/Updated Driver:', testDriver.data.name, '- ID:', testDriver._id.toString());

    // Create a second driver
    const testDriver2 = await CustomRecordModel.findOneAndUpdate(
      {
        organizationId: user.organizationId,
        moduleId: driversModule._id,
        'data.name': 'Jane Doe'
      },
      {
        $set: {
          organizationId: user.organizationId,
          moduleId: driversModule._id,
          data: {
            name: 'Jane Doe',
            phone: '+1 (484) 555-5678',
            email: 'jane.doe@example.com',
            license_number: 'DL987654321',
            license_expiration_date: new Date('2025-12-01'),
            status: 'active'
          },
          createdBy: user._id,
          updatedAt: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true, new: true }
    );
    console.log('Created/Updated Driver:', testDriver2.data.name, '- ID:', testDriver2._id.toString());

    if (vehiclesModule) {
      // Create a test vehicle linked to the driver
      const testVehicle = await CustomRecordModel.findOneAndUpdate(
        {
          organizationId: user.organizationId,
          moduleId: vehiclesModule._id,
          'data.vin': '1HGBH41JXMN109186'
        },
        {
          $set: {
            organizationId: user.organizationId,
            moduleId: vehiclesModule._id,
            data: {
              vehicle_name: 'Company Truck 1',
              make: 'Ford',
              model: 'F-150',
              year: 2023,
              vin: '1HGBH41JXMN109186',
              license_plate: 'ABC-1234',
              mileage: 15000,
              status: 'active',
              notes: 'Primary delivery vehicle'
            },
            relationships: {
              drivers: [testDriver._id]
            },
            createdBy: user._id,
            updatedAt: new Date()
          },
          $setOnInsert: {
            createdAt: new Date()
          }
        },
        { upsert: true, new: true }
      );
      console.log('Created/Updated Vehicle:', testVehicle.data.vehicle_name, '- ID:', testVehicle._id.toString());
      console.log('  Linked to driver:', testDriver._id.toString());

      // Create second vehicle
      const testVehicle2 = await CustomRecordModel.findOneAndUpdate(
        {
          organizationId: user.organizationId,
          moduleId: vehiclesModule._id,
          'data.vin': '2HGBH41JXMN209286'
        },
        {
          $set: {
            organizationId: user.organizationId,
            moduleId: vehiclesModule._id,
            data: {
              vehicle_name: 'Company Van 1',
              make: 'Mercedes',
              model: 'Sprinter',
              year: 2022,
              vin: '2HGBH41JXMN209286',
              license_plate: 'XYZ-5678',
              mileage: 32000,
              status: 'active',
              notes: 'Cargo van for large deliveries'
            },
            relationships: {
              drivers: [testDriver2._id]
            },
            createdBy: user._id,
            updatedAt: new Date()
          },
          $setOnInsert: {
            createdAt: new Date()
          }
        },
        { upsert: true, new: true }
      );
      console.log('Created/Updated Vehicle:', testVehicle2.data.vehicle_name, '- ID:', testVehicle2._id.toString());
    }
  }

  // Verify final counts
  console.log('\n=== FINAL COUNTS ===');
  for (const mod of modules) {
    const recordCount = await CustomRecordModel.countDocuments({
      organizationId: user.organizationId,
      moduleId: mod._id
    });
    console.log(mod.pluralLabel + ':', recordCount, 'records');

    // Show the records
    const records = await CustomRecordModel.find({
      organizationId: user.organizationId,
      moduleId: mod._id
    }).limit(5);

    records.forEach(r => {
      const displayName = r.data?.name || r.data?.vehicle_name || 'Unknown';
      console.log('  -', displayName);
    });
  }

  console.log('\n✓ Test complete! Check the UI to see Drivers and Vehicles in the sidebar.');

  await mongoose.disconnect();
}

test().catch(console.error);
