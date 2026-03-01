import mongoose from 'mongoose';
import { config } from '../config';
import { FormSchemaModel } from '../models/schemas/formSchema.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { formPreviewService } from '../services/formPreview.service';

async function generate() {
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  const formId = process.argv[2] || '699b8c1c862a501c60eb6b3a';
  const orgId = process.argv[3] || '6997a9d236d52cfc39f70902';

  const form = await FormSchemaModel.findById(formId);
  if (!form) {
    console.log('Form not found');
    process.exit(1);
  }

  console.log('Found form:', form.name);

  const [organization, branding] = await Promise.all([
    OrganizationModel.findById(orgId).select('displayName legalName'),
    BrandingConfigModel.findOne({ organizationId: orgId }).select('logoUrl'),
  ]);

  const organizationName = organization?.displayName || organization?.legalName;
  let logoUrl = branding?.logoUrl;

  if (logoUrl && !logoUrl.startsWith('http')) {
    logoUrl = `https://storage.googleapis.com/${config.gcs?.bucketName}/${logoUrl}`;
  }

  console.log('Organization:', organizationName);
  console.log('Logo URL:', logoUrl);

  console.log('Generating preview image...');
  const previewImageUrl = await formPreviewService.generateFormPreviewImage({
    form,
    organizationName,
    logoUrl,
  });

  console.log('Preview image generated:', previewImageUrl);

  await FormSchemaModel.updateOne(
    { _id: formId },
    { $set: { previewImageUrl } }
  );

  console.log('Form updated with preview image URL');

  await mongoose.disconnect();
  console.log('Done!');
}

generate().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
