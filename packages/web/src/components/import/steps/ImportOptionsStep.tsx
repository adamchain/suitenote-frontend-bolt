/**
 * Import Options Step
 * User configures import options before starting
 */

import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { ImportEntityType, ImportOptions } from '@/services/import.api';
import {
  ArrowLeft,
  Play,
  Loader2,
  Users,
  Copy,
} from 'lucide-react';

interface ImportOptionsStepProps {
  entityType: ImportEntityType;
  options: ImportOptions;
  onOptionsChange: (options: ImportOptions) => void;
  onStartImport: () => void;
  onBack: () => void;
  isLoading: boolean;
  totalRecords: number;
}

// Contact types by entity
const CONTACT_TYPES = [
  { value: 'client', label: 'Client' },
  { value: 'customer', label: 'Customer' },
  { value: 'lead', label: 'Lead' },
  { value: 'prospect', label: 'Prospect' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'partner', label: 'Partner' },
  { value: 'other', label: 'Other' },
];

// Task statuses
const TASK_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

// Deal stages
const DEAL_STAGES = [
  { value: 'lead', label: 'Lead' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'closed_won', label: 'Closed Won' },
  { value: 'closed_lost', label: 'Closed Lost' },
];

// Lead statuses
const LEAD_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'unqualified', label: 'Unqualified' },
];

export function ImportOptionsStep({
  entityType,
  options,
  onOptionsChange,
  onStartImport,
  onBack,
  isLoading,
  totalRecords,
}: ImportOptionsStepProps) {
  const handleChange = (key: keyof ImportOptions, value: any) => {
    onOptionsChange({ ...options, [key]: value });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Import Options</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Configure how the import should handle your data.
        </p>
      </div>

      {/* Duplicate handling */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Copy className="h-4 w-4" />
            Duplicate Handling
          </CardTitle>
          <CardDescription>
            How should we handle records that already exist?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="skipDuplicates">Skip duplicates</Label>
              <p className="text-sm text-muted-foreground">
                Skip records that match existing {entityType} (by email or phone)
              </p>
            </div>
            <Switch
              id="skipDuplicates"
              checked={options.skipDuplicates}
              onCheckedChange={(checked) => handleChange('skipDuplicates', checked)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="updateExisting">Update existing records</Label>
              <p className="text-sm text-muted-foreground">
                Update matching records with new data instead of skipping
              </p>
            </div>
            <Switch
              id="updateExisting"
              checked={options.updateExisting}
              onCheckedChange={(checked) => handleChange('updateExisting', checked)}
              disabled={!options.skipDuplicates}
            />
          </div>
        </CardContent>
      </Card>

      {/* Entity-specific options */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            Default Values
          </CardTitle>
          <CardDescription>
            Set default values for records that don't have these fields
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Contact type (for contacts) */}
          {entityType === 'contacts' && (
            <div className="space-y-2">
              <Label>Contact Type</Label>
              <Select
                value={options.contactType || 'client'}
                onValueChange={(value) => handleChange('contactType', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent>
                  {CONTACT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Lead status (for leads) */}
          {entityType === 'leads' && (
            <div className="space-y-2">
              <Label>Default Lead Status</Label>
              <Select
                value={options.leadStatus || 'new'}
                onValueChange={(value) => handleChange('leadStatus', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status..." />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_STATUSES.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Task status (for tasks) */}
          {entityType === 'tasks' && (
            <div className="space-y-2">
              <Label>Default Task Status</Label>
              <Select
                value={options.taskStatus || 'pending'}
                onValueChange={(value) => handleChange('taskStatus', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status..." />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Deal stage (for deals) */}
          {entityType === 'deals' && (
            <div className="space-y-2">
              <Label>Default Deal Stage</Label>
              <Select
                value={options.dealStage || 'lead'}
                onValueChange={(value) => handleChange('dealStage', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select stage..." />
                </SelectTrigger>
                <SelectContent>
                  {DEAL_STAGES.map((stage) => (
                    <SelectItem key={stage.value} value={stage.value}>
                      {stage.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary */}
      <div className="bg-muted/50 rounded-lg p-4">
        <h4 className="font-medium mb-2">Ready to Import</h4>
        <p className="text-sm text-muted-foreground">
          You are about to import <span className="font-medium text-foreground">{totalRecords.toLocaleString()}</span> {entityType}.
          {options.skipDuplicates && ' Duplicates will be skipped.'}
          {options.updateExisting && ' Existing records will be updated.'}
        </p>
      </div>

      {/* Navigation */}
      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={onBack} disabled={isLoading}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <Button onClick={onStartImport} disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Starting...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Start Import
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export default ImportOptionsStep;
