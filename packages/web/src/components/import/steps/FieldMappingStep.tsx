/**
 * Field Mapping Step
 * User reviews and adjusts field mappings
 */

import { Button } from '@/components/ui/Button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ImportEntityType,
  FieldMappingConfig,
  MappingSuggestion,
  useFieldDefinitions,
} from '@/services/import.api';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  MinusCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FieldMappingStepProps {
  entityType: ImportEntityType;
  headers: string[];
  sampleData: Record<string, any>[];
  suggestions: MappingSuggestion[];
  mapping: Record<string, FieldMappingConfig>;
  onMappingChange: (mapping: Record<string, FieldMappingConfig>) => void;
  onNext: () => void;
  onBack: () => void;
}

const CONFIDENCE_COLORS = {
  high: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  low: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
};

export function FieldMappingStep({
  entityType,
  headers,
  sampleData,
  suggestions,
  mapping,
  onMappingChange,
  onNext,
  onBack,
}: FieldMappingStepProps) {
  const { data: fieldDefs } = useFieldDefinitions(entityType);
  const fields = fieldDefs?.fields || {};
  const requiredFields = fieldDefs?.requiredFields || [];

  // Get available target fields
  const targetFields = Object.entries(fields).map(([key, def]) => ({
    value: key,
    label: def.label,
    required: requiredFields.includes(key),
  }));

  // Get mapped target fields to prevent duplicates
  const mappedTargets = new Set(
    Object.values(mapping).map((m) => m.targetField)
  );

  // Get suggestion for a header
  const getSuggestion = (header: string): MappingSuggestion | undefined => {
    return suggestions.find((s) => s.sourceField === header);
  };

  // Handle mapping change
  const handleMappingChange = (header: string, targetField: string | null) => {
    const newMapping = { ...mapping };

    if (targetField === null || targetField === 'ignore') {
      delete newMapping[header];
    } else {
      newMapping[header] = {
        sourceField: header,
        targetField,
        transform: 'none',
      };
    }

    onMappingChange(newMapping);
  };

  // Check if all required fields are mapped
  const missingRequired = requiredFields.filter(
    (field) => !mappedTargets.has(field)
  );

  // For contacts/leads, need at least one identifier
  const hasIdentifier =
    entityType === 'contacts' || entityType === 'leads'
      ? mappedTargets.has('firstName') ||
        mappedTargets.has('lastName') ||
        mappedTargets.has('fullName') ||
        mappedTargets.has('email') ||
        mappedTargets.has('phone')
      : true;

  const canProceed = hasIdentifier && (missingRequired.length === 0 || entityType === 'contacts' || entityType === 'leads');

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Map Your Fields</h3>
        <p className="text-sm text-muted-foreground mt-1">
          We've automatically matched columns from your file. Review and adjust as needed.
        </p>
      </div>

      {/* Warnings */}
      {!hasIdentifier && (
        <div className="bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-yellow-800 dark:text-yellow-200">
            <p className="font-medium">Missing identifier</p>
            <p>Please map at least one of: Name, Email, or Phone</p>
          </div>
        </div>
      )}

      {/* Mapping table */}
      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[200px]">Your Column</TableHead>
              <TableHead className="w-[150px]">Sample Data</TableHead>
              <TableHead className="w-[100px]">Confidence</TableHead>
              <TableHead>Maps To</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {headers.map((header) => {
              const suggestion = getSuggestion(header);
              const currentMapping = mapping[header];
              const sampleValue = sampleData[0]?.[header] || '';

              return (
                <TableRow key={header}>
                  <TableCell className="font-medium">{header}</TableCell>
                  <TableCell className="text-muted-foreground text-sm truncate max-w-[150px]">
                    {sampleValue || '-'}
                  </TableCell>
                  <TableCell>
                    {suggestion ? (
                      <Badge
                        variant="outline"
                        className={cn('text-xs', CONFIDENCE_COLORS[suggestion.confidence])}
                      >
                        {suggestion.confidence}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-muted-foreground">
                        none
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={currentMapping?.targetField || 'ignore'}
                      onValueChange={(value) =>
                        handleMappingChange(header, value === 'ignore' ? null : value)
                      }
                    >
                      <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Select field..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ignore">
                          <span className="flex items-center gap-2 text-muted-foreground">
                            <MinusCircle className="h-4 w-4" />
                            Ignore this column
                          </span>
                        </SelectItem>
                        {targetFields.map((field) => {
                          const isUsed =
                            mappedTargets.has(field.value) &&
                            currentMapping?.targetField !== field.value;

                          return (
                            <SelectItem
                              key={field.value}
                              value={field.value}
                              disabled={isUsed}
                            >
                              <span className="flex items-center gap-2">
                                {field.label}
                                {field.required && (
                                  <span className="text-red-500">*</span>
                                )}
                                {isUsed && (
                                  <span className="text-xs text-muted-foreground">
                                    (already mapped)
                                  </span>
                                )}
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-1">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <span>{Object.keys(mapping).length} mapped</span>
        </div>
        <div className="flex items-center gap-1 text-muted-foreground">
          <MinusCircle className="h-4 w-4" />
          <span>{headers.length - Object.keys(mapping).length} ignored</span>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <Button onClick={onNext} disabled={!canProceed}>
          Continue
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}

export default FieldMappingStep;
