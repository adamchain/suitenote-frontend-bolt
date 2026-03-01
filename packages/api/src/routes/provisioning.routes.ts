import { Router } from 'express';
import { Types } from 'mongoose';
import { tenantProvisioningService } from '../provisioning/tenantProvisioning.service';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

/**
 * GET /api/v1/provisioning/status/:organizationId
 * Get the current provisioning status for an organization
 * This endpoint is public (no auth required) during onboarding
 */
router.get('/status/:organizationId', async (req, res) => {
  try {
    const { organizationId } = req.params;

    if (!Types.ObjectId.isValid(organizationId)) {
      return sendError(res, 'Invalid organization ID', 400);
    }

    const status = await tenantProvisioningService.getProvisioningStatus(
      new Types.ObjectId(organizationId)
    );

    return sendSuccess(res, status);
  } catch (error) {
    console.error('Error getting provisioning status:', error);
    return sendError(res, 'Failed to get provisioning status', 500);
  }
});

/**
 * POST /api/v1/provisioning/retry/:organizationId
 * Retry failed module installations
 * Requires authentication
 */
router.post('/retry/:organizationId', async (req, res) => {
  try {
    const { organizationId } = req.params;
    const { config } = req.body;

    if (!Types.ObjectId.isValid(organizationId)) {
      return sendError(res, 'Invalid organization ID', 400);
    }

    await tenantProvisioningService.retryFailedModules(
      new Types.ObjectId(organizationId),
      config
    );

    const status = await tenantProvisioningService.getProvisioningStatus(
      new Types.ObjectId(organizationId)
    );

    return sendSuccess(res, status);
  } catch (error) {
    console.error('Error retrying provisioning:', error);
    return sendError(res, 'Failed to retry provisioning', 500);
  }
});

export default router;
