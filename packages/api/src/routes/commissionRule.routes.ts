import { Router } from 'express';
import { commissionRuleService } from '../services/commissionRule.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';

const router = Router();

router.use(authenticate);

// Create commission rule
router.post(
  '/',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      const rule = await commissionRuleService.createRule(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
        },
        req.user!.userId
      );
      res.status(201).json(rule);
    } catch (error) {
      next(error);
    }
  }
);

// List commission rules
router.get(
  '/',
  requireCapabilities([CAPABILITIES.FINANCIAL_READ]),
  async (req, res, next) => {
    try {
      const { activeOnly } = req.query;
      const rules = await commissionRuleService.getRules(
        req.user!.organizationId,
        activeOnly === 'true'
      );
      res.json(rules);
    } catch (error) {
      next(error);
    }
  }
);

// Get single rule
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.FINANCIAL_READ]),
  async (req, res, next) => {
    try {
      const rule = await commissionRuleService.getRuleById(
        req.params.id,
        req.user!.organizationId
      );
      res.json(rule);
    } catch (error) {
      next(error);
    }
  }
);

// Update rule
router.patch(
  '/:id',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      const rule = await commissionRuleService.updateRule(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      res.json(rule);
    } catch (error) {
      next(error);
    }
  }
);

// Delete rule
router.delete(
  '/:id',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      await commissionRuleService.deleteRule(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Toggle rule active status
router.post(
  '/:id/toggle-active',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      const { isActive } = req.body;
      const rule = await commissionRuleService.toggleRuleActive(
        req.params.id,
        req.user!.organizationId,
        isActive,
        req.user!.userId
      );
      res.json(rule);
    } catch (error) {
      next(error);
    }
  }
);

// Get effective rule for provider/service
router.get(
  '/effective/for-provider/:providerId',
  requireCapabilities([CAPABILITIES.FINANCIAL_READ]),
  async (req, res, next) => {
    try {
      const { providerType, serviceType } = req.query;
      const rule = await commissionRuleService.getEffectiveRule(
        req.user!.organizationId,
        req.params.providerId,
        (providerType as string) || 'stylist',
        (serviceType as string) || ''
      );
      res.json(rule);
    } catch (error) {
      next(error);
    }
  }
);

// Duplicate rule
router.post(
  '/:id/duplicate',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      const { newName } = req.body;
      const rule = await commissionRuleService.duplicateRule(
        req.params.id,
        req.user!.organizationId,
        newName || 'Copy',
        req.user!.userId
      );
      res.status(201).json(rule);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
