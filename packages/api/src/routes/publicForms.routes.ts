import { Router } from 'express';
import { formsService } from '../services/forms.service';
import { optionalAuth } from '../middleware/auth';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { config } from '../config';

const router = Router();

// ============ Public Form Endpoints (NO AUTH REQUIRED) ============

// Serve OG meta tags HTML for social media crawlers
// This endpoint serves an HTML page with proper OG tags for link previews
router.get('/:organizationId/:formId/og', async (req, res, next) => {
  try {
    const formSchema = await formsService.getPublishedFormSchema(
      req.params.formId,
      req.params.organizationId
    );

    // Fetch organization and branding info
    const [organization, branding] = await Promise.all([
      OrganizationModel.findById(req.params.organizationId).select('displayName legalName'),
      BrandingConfigModel.findOne({ organizationId: req.params.organizationId }).select('logoUrl'),
    ]);

    const organizationName = organization?.displayName || organization?.legalName || 'Suitenote';
    const formUrl = `${config.webUrl}/forms/public/${req.params.organizationId}/${req.params.formId}`;

    // Use the preview image URL if available, otherwise fall back to default
    const previewImageUrl = formSchema.previewImageUrl || `${config.webUrl}/share-image.png`;

    // Escape HTML entities for safe embedding
    const escapeHtml = (str: string) => str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

    const title = escapeHtml(`${formSchema.name} | ${organizationName}`);
    const description = escapeHtml(formSchema.description || `Fill out this form from ${organizationName}`);

    // Return HTML with OG meta tags
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>

  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="${formUrl}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${previewImageUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${formUrl}">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${previewImageUrl}">

  <!-- Redirect to actual form page -->
  <meta http-equiv="refresh" content="0;url=${formUrl}">
  <script>window.location.href = "${formUrl}";</script>
</head>
<body>
  <p>Redirecting to form...</p>
  <p><a href="${formUrl}">Click here if not redirected automatically</a></p>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  } catch (error) {
    next(error);
  }
});

// Get published form (public)
router.get('/:organizationId/:formId', async (req, res, next) => {
  try {
    const formSchema = await formsService.getPublishedFormSchema(
      req.params.formId,
      req.params.organizationId
    );

    // Fetch organization and branding info for the form
    const [organization, branding] = await Promise.all([
      OrganizationModel.findById(req.params.organizationId).select('displayName legalName'),
      BrandingConfigModel.findOne({ organizationId: req.params.organizationId }).select('logoUrl'),
    ]);

    // Return only what's needed for rendering
    res.json({
      id: formSchema._id,
      name: formSchema.name,
      description: formSchema.description,
      fields: formSchema.fields,
      submitButtonText: formSchema.submitButtonText,
      requiresAuthentication: formSchema.requiresAuthentication,
      organizationName: organization?.displayName || organization?.legalName,
      logoUrl: branding?.logoUrl,
    });
  } catch (error) {
    next(error);
  }
});

// Submit form (public or authenticated)
router.post('/:organizationId/:formId/submit', optionalAuth, async (req, res, next) => {
  try {
    const submission = await formsService.submitForm(
      {
        organizationId: req.params.organizationId,
        formSchemaId: req.params.formId,
        data: req.body.data,
        submittedBy: req.auth?.userId,
        submitterType: req.auth?.userType as any,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        referrer: req.headers.referer,
        utmSource: req.body.utmSource,
        utmMedium: req.body.utmMedium,
        utmCampaign: req.body.utmCampaign,
      },
      req.auth?.userId
    );

    // Get form schema for success message
    const formSchema = await formsService.getPublishedFormSchema(
      req.params.formId,
      req.params.organizationId
    );

    res.status(201).json({
      success: true,
      submissionId: submission._id,
      message: formSchema.successMessage,
      redirectUrl: formSchema.redirectUrl,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
