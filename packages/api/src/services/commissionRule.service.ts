import { CommissionRule, ICommissionRule, CommissionRuleType } from '../models/schemas/commissionRule.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';

interface CreateCommissionRuleInput {
  organizationId: string;
  name: string;
  description?: string;
  ruleType: CommissionRuleType;
  percentage?: number;
  flatAmount?: number;
  tiers?: Array<{
    minAmount: number;
    maxAmount?: number;
    percentage: number;
  }>;
  rentalAmount?: number;
  rentalFrequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  serviceTypes?: string[];
  providerTypes?: string[];
  specificProviderIds?: string[];
  priority?: number;
  effectiveFrom?: Date;
  effectiveTo?: Date;
}

interface UpdateCommissionRuleInput {
  name?: string;
  description?: string;
  percentage?: number;
  flatAmount?: number;
  tiers?: Array<{
    minAmount: number;
    maxAmount?: number;
    percentage: number;
  }>;
  rentalAmount?: number;
  rentalFrequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  serviceTypes?: string[];
  providerTypes?: string[];
  specificProviderIds?: string[];
  priority?: number;
  isActive?: boolean;
  effectiveFrom?: Date;
  effectiveTo?: Date;
}

class CommissionRuleService {
  private validateRuleInput(input: CreateCommissionRuleInput | UpdateCommissionRuleInput, ruleType?: CommissionRuleType): void {
    const type = ruleType || (input as CreateCommissionRuleInput).ruleType;

    switch (type) {
      case 'percentage':
        if ((input as CreateCommissionRuleInput).percentage === undefined) {
          throw new ValidationError('Percentage is required for percentage rule type');
        }
        if ((input as CreateCommissionRuleInput).percentage! < 0 || (input as CreateCommissionRuleInput).percentage! > 100) {
          throw new ValidationError('Percentage must be between 0 and 100');
        }
        break;

      case 'flat_per_service':
        if ((input as CreateCommissionRuleInput).flatAmount === undefined) {
          throw new ValidationError('Flat amount is required for flat_per_service rule type');
        }
        if ((input as CreateCommissionRuleInput).flatAmount! < 0) {
          throw new ValidationError('Flat amount must be positive');
        }
        break;

      case 'tiered':
        if (!(input as CreateCommissionRuleInput).tiers || (input as CreateCommissionRuleInput).tiers!.length === 0) {
          throw new ValidationError('Tiers are required for tiered rule type');
        }
        // Validate tiers don't overlap
        const tiers = [...(input as CreateCommissionRuleInput).tiers!].sort((a, b) => a.minAmount - b.minAmount);
        for (let i = 0; i < tiers.length - 1; i++) {
          if (tiers[i].maxAmount && tiers[i].maxAmount! >= tiers[i + 1].minAmount) {
            throw new ValidationError('Tier ranges cannot overlap');
          }
        }
        break;

      case 'flat_rental':
        if ((input as CreateCommissionRuleInput).rentalAmount === undefined) {
          throw new ValidationError('Rental amount is required for flat_rental rule type');
        }
        if (!(input as CreateCommissionRuleInput).rentalFrequency) {
          throw new ValidationError('Rental frequency is required for flat_rental rule type');
        }
        break;
    }
  }

  async createRule(input: CreateCommissionRuleInput, actorId: string): Promise<ICommissionRule> {
    this.validateRuleInput(input);

    const rule = await CommissionRule.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      ruleType: input.ruleType,
      percentage: input.percentage,
      flatAmount: input.flatAmount,
      tiers: input.tiers,
      rentalAmount: input.rentalAmount,
      rentalFrequency: input.rentalFrequency,
      serviceTypes: input.serviceTypes || [],
      providerTypes: input.providerTypes || [],
      specificProviderIds: input.specificProviderIds || [],
      priority: input.priority || 0,
      isActive: true,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'commission_rule.create',
      entityType: 'commission_rule',
      entityId: rule._id.toString(),
      metadata: { name: input.name, ruleType: input.ruleType },
    });

    return rule;
  }

  async getRuleById(id: string, organizationId: string): Promise<ICommissionRule> {
    const rule = await CommissionRule.findOne({ _id: id, organizationId });
    if (!rule) throw new NotFoundError('Commission rule');
    return rule;
  }

  async getRules(organizationId: string, activeOnly: boolean = false): Promise<ICommissionRule[]> {
    const filter: Record<string, unknown> = { organizationId };
    if (activeOnly) filter.isActive = true;

    return CommissionRule.find(filter).sort({ priority: -1, name: 1 }).exec();
  }

  async updateRule(
    id: string,
    organizationId: string,
    input: UpdateCommissionRuleInput,
    actorId: string
  ): Promise<ICommissionRule> {
    const existingRule = await CommissionRule.findOne({ _id: id, organizationId });
    if (!existingRule) throw new NotFoundError('Commission rule');

    // Validate input based on existing rule type
    if (input.percentage !== undefined || input.flatAmount !== undefined || input.tiers !== undefined) {
      this.validateRuleInput(input, existingRule.ruleType);
    }

    const rule = await CommissionRule.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'commission_rule.update',
      entityType: 'commission_rule',
      entityId: id,
      metadata: { changes: input },
    });

    return rule!;
  }

  async deleteRule(id: string, organizationId: string, actorId: string): Promise<void> {
    const result = await CommissionRule.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Commission rule');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'commission_rule.delete',
      entityType: 'commission_rule',
      entityId: id,
      metadata: {},
    });
  }

  async toggleRuleActive(id: string, organizationId: string, isActive: boolean, actorId: string): Promise<ICommissionRule> {
    const rule = await CommissionRule.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { isActive } },
      { new: true }
    );
    if (!rule) throw new NotFoundError('Commission rule');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: isActive ? 'commission_rule.activate' : 'commission_rule.deactivate',
      entityType: 'commission_rule',
      entityId: id,
      metadata: {},
    });

    return rule;
  }

  // Get the effective commission rule for a specific provider and service
  async getEffectiveRule(
    organizationId: string,
    providerId: string,
    providerType: string,
    serviceType: string
  ): Promise<ICommissionRule | null> {
    const now = new Date();

    const rules = await CommissionRule.find({
      organizationId,
      isActive: true,
      $or: [
        { effectiveFrom: { $exists: false } },
        { effectiveFrom: { $lte: now } },
      ],
    }).sort({ priority: -1 });

    for (const rule of rules) {
      // Check effective date
      if (rule.effectiveTo && rule.effectiveTo < now) continue;

      // Check provider match
      const appliesToProvider =
        (!rule.providerTypes || rule.providerTypes.length === 0 || rule.providerTypes.includes(providerType)) &&
        (!rule.specificProviderIds || rule.specificProviderIds.length === 0 ||
          rule.specificProviderIds.some((id) => id.toString() === providerId));

      // Check service match
      const appliesToService =
        !rule.serviceTypes || rule.serviceTypes.length === 0 || rule.serviceTypes.includes(serviceType);

      if (appliesToProvider && appliesToService) {
        return rule;
      }
    }

    return null;
  }

  // Duplicate a rule
  async duplicateRule(id: string, organizationId: string, newName: string, actorId: string): Promise<ICommissionRule> {
    const original = await CommissionRule.findOne({ _id: id, organizationId });
    if (!original) throw new NotFoundError('Commission rule');

    const duplicated = await CommissionRule.create({
      organizationId,
      name: newName,
      description: original.description,
      ruleType: original.ruleType,
      percentage: original.percentage,
      flatAmount: original.flatAmount,
      tiers: original.tiers,
      rentalAmount: original.rentalAmount,
      rentalFrequency: original.rentalFrequency,
      serviceTypes: original.serviceTypes,
      providerTypes: original.providerTypes,
      specificProviderIds: [],
      priority: original.priority,
      isActive: false, // Start inactive
      effectiveFrom: original.effectiveFrom,
      effectiveTo: original.effectiveTo,
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'commission_rule.duplicate',
      entityType: 'commission_rule',
      entityId: duplicated._id.toString(),
      metadata: { sourceRuleId: id, newName },
    });

    return duplicated;
  }
}

export const commissionRuleService = new CommissionRuleService();
