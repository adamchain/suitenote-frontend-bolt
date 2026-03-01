import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { assetCrmService } from '../services/assetCrm.service';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

router.use(authenticate);
router.use(requireCapabilities([CAPABILITIES.ASSETS_READ]));

const org = (req: Request) => req.auth!.organizationId;
const user = (req: Request) => req.auth!.userId;

// ============ Deal stages ============
router.get('/deal-stages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getDealStages(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

// ============ Deals ============
router.get('/deals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listDeals(org(req), req.query as Record<string, unknown>);
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/deals/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getDeal(req.params.id, org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/deals',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.createDeal(org(req), user(req), req.body);
      sendCreated(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.patch(
  '/deals/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.updateDeal(req.params.id, org(req), req.body);
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.patch(
  '/deals/:id/stage',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.moveDealToStage(
        req.params.id,
        org(req),
        req.body?.stage as string
      );
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/deals/:id/close-won',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.closeDealWon(req.params.id, org(req), req.body);
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/deals/:id/close-lost',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.closeDealLost(req.params.id, org(req), req.body);
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

// ============ Contracts ============
router.get('/contracts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listContracts(org(req), req.query as Record<string, unknown>);
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/contracts/maturities', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getContractMaturities(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/contracts/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getContract(req.params.id, org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/contracts',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.createContract(org(req), req.body);
      sendCreated(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/contracts/:id/end-of-lease',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.selectEndOfLease(req.params.id, org(req), req.body);
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

// ============ Payments ============
router.get('/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listPayments(org(req), req.query as Record<string, unknown>);
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/payments/aging', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getAgingReport(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/payments/:paymentId/record',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.recordPayment(
        req.params.paymentId,
        org(req),
        req.body
      );
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

// ============ Analytics ============
router.get('/analytics/portfolio-summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getPortfolioSummary(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/analytics/cash-flow', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getCashFlow(org(req), req.query as Record<string, unknown>);
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/analytics/concentration', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getConcentration(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/analytics/performance', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getPerformance(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

// ============ Automations ============
router.get('/automations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listAutomations(
      org(req),
      req.query as Record<string, unknown>
    );
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

// ============ Alerts ============
router.get('/alerts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listAlerts(org(req), req.query as Record<string, unknown>);
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/alerts/:id/acknowledge',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.acknowledgeAlert(req.params.id, org(req));
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/alerts/:id/resolve',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.resolveAlert(req.params.id, org(req), req.body);
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/alerts/:id/snooze',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.snoozeAlert(req.params.id, org(req), req.body);
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

// ============ Funding sources ============
router.get('/funding-sources', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listFundingSources(org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/funding-sources/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getFundingSource(req.params.id, org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/funding-sources',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.createFundingSource(org(req), req.body);
      sendCreated(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.get(
  '/deals/:dealId/funding-allocations',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.listFundingAllocations(
        req.params.dealId,
        org(req)
      );
      sendSuccess(res, data);
    } catch (e) {
      next(e);
    }
  }
);

router.post(
  '/funding-allocations',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.createFundingAllocation(org(req), req.body);
      sendCreated(res, data);
    } catch (e) {
      next(e);
    }
  }
);

// ============ Partners ============
router.get('/partners', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listPartners(org(req), req.query as Record<string, unknown>);
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.get('/partners/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.getPartner(req.params.id, org(req));
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/partners',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.createPartner(org(req), req.body);
      sendCreated(res, data);
    } catch (e) {
      next(e);
    }
  }
);

// ============ Interactions ============
router.get('/interactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetCrmService.listInteractions(
      org(req),
      req.query as Record<string, unknown>
    );
    sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
});

router.post(
  '/interactions',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await assetCrmService.createInteraction(org(req), user(req), req.body);
      sendCreated(res, data);
    } catch (e) {
      next(e);
    }
  }
);

export default router;
