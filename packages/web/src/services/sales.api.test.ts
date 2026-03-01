import { describe, it, expect } from 'vitest';
import { salesKeys } from './sales.api';
import type { PipelineStage } from './sales.api';

describe('sales.api (CRM)', () => {
  describe('salesKeys', () => {
    it('exposes stages query key for pipeline stages API', () => {
      expect(salesKeys.stages()).toEqual(['sales', 'stages']);
    });

    it('exposes leads query key', () => {
      expect(salesKeys.leads()).toEqual(['sales', 'leads']);
    });
  });

  describe('Pipeline stage options for Add New Lead form', () => {
    it('maps stages to dropdown options with value and label', () => {
      const stages: PipelineStage[] = [
        {
          _id: 'stage-1',
          organizationId: 'org-1',
          name: 'New',
          order: 0,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          _id: 'stage-2',
          organizationId: 'org-1',
          name: 'Qualified',
          order: 1,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
      const options = stages.map((s) => ({ value: s._id, label: s.name }));
      expect(options).toHaveLength(2);
      expect(options[0]).toEqual({ value: 'stage-1', label: 'New' });
      expect(options[1]).toEqual({ value: 'stage-2', label: 'Qualified' });
    });

    it('handles empty stages (dropdown shows no options until loaded)', () => {
      const stages: PipelineStage[] = [];
      const options = stages.map((s) => ({ value: s._id, label: s.name }));
      expect(options).toEqual([]);
    });
  });
});
