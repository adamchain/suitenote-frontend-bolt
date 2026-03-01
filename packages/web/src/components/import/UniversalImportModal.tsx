/**
 * Universal Import Modal
 * Multi-step wizard for importing data from various sources
 */

import { useState, useCallback, Fragment, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/Button';
import {
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  ImportEntityType,
  SourcePlatform,
  FieldMappingConfig,
  ImportOptions,
  FileUploadResult,
  useCreateImportJob,
  useImportJobStatus,
} from '@/services/import.api';
import { SourceSelectStep } from './steps/SourceSelectStep';
import { FileUploadStep } from './steps/FileUploadStep';
import { FieldMappingStep } from './steps/FieldMappingStep';
import { ImportOptionsStep } from './steps/ImportOptionsStep';
import { ImportProgressStep } from './steps/ImportProgressStep';
import { ImportCompleteStep } from './steps/ImportCompleteStep';
import { cn } from '@/lib/utils';

export type ImportStep =
  | 'source'
  | 'upload'
  | 'mapping'
  | 'options'
  | 'importing'
  | 'complete';

interface UniversalImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: ImportEntityType;
  onComplete?: (result: { successCount: number; failureCount: number }) => void;
}

const STEP_LABELS: Record<ImportStep, string> = {
  source: 'Source',
  upload: 'Upload',
  mapping: 'Map Fields',
  options: 'Options',
  importing: 'Importing',
  complete: 'Complete',
};

const STEP_ORDER: ImportStep[] = ['source', 'upload', 'mapping', 'options', 'importing', 'complete'];

export function UniversalImportModal({
  isOpen,
  onClose,
  entityType,
  onComplete,
}: UniversalImportModalProps) {
  // State
  const [currentStep, setCurrentStep] = useState<ImportStep>('source');
  const [sourcePlatform, setSourcePlatform] = useState<SourcePlatform | undefined>();
  const [uploadResult, setUploadResult] = useState<FileUploadResult | null>(null);
  const [fieldMapping, setFieldMapping] = useState<Record<string, FieldMappingConfig>>({});
  const [importOptions, setImportOptions] = useState<ImportOptions>({
    skipDuplicates: true,
    updateExisting: false,
  });
  const [importJobId, setImportJobId] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<Record<string, any>[]>([]);

  // Mutations
  const createImportJob = useCreateImportJob();

  // Import job status (polls while importing)
  const { data: jobStatus } = useImportJobStatus(importJobId);

  // Get current step index
  const currentStepIndex = STEP_ORDER.indexOf(currentStep);

  // Reset state
  const resetState = useCallback(() => {
    setCurrentStep('source');
    setSourcePlatform(undefined);
    setUploadResult(null);
    setFieldMapping({});
    setImportOptions({ skipDuplicates: true, updateExisting: false });
    setImportJobId(null);
    setParsedData([]);
  }, []);

  // Handle close
  const handleClose = () => {
    resetState();
    onClose();
  };

  // Navigation
  const goToStep = (step: ImportStep) => {
    setCurrentStep(step);
  };

  const goBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(STEP_ORDER[prevIndex]);
    }
  };

  // Handle source selection
  const handleSourceSelect = (platform: SourcePlatform) => {
    setSourcePlatform(platform);
    goToStep('upload');
  };

  // Handle file upload complete
  const handleUploadComplete = (result: FileUploadResult, data: Record<string, any>[]) => {
    setUploadResult(result);
    setParsedData(data);

    // Convert suggestions to field mapping
    const mapping: Record<string, FieldMappingConfig> = {};
    for (const suggestion of result.suggestions.suggestions) {
      mapping[suggestion.sourceField] = {
        sourceField: suggestion.sourceField,
        targetField: suggestion.targetField,
        transform: suggestion.transform || 'none',
      };
    }
    setFieldMapping(mapping);

    goToStep('mapping');
  };

  // Handle mapping change
  const handleMappingChange = (newMapping: Record<string, FieldMappingConfig>) => {
    setFieldMapping(newMapping);
  };

  // Handle options change
  const handleOptionsChange = (newOptions: ImportOptions) => {
    setImportOptions(newOptions);
  };

  // Start import
  const handleStartImport = async () => {
    try {
      const result = await createImportJob.mutateAsync({
        entityType,
        data: parsedData,
        mapping: fieldMapping,
        options: importOptions,
        sourcePlatform,
        originalFileName: uploadResult?.filename,
        fileSize: uploadResult?.fileSize,
      });

      setImportJobId(result.id);
      goToStep('importing');
    } catch (error) {
      console.error('Failed to create import job:', error);
    }
  };

  // Handle import complete
  const handleImportComplete = () => {
    if (jobStatus) {
      onComplete?.({
        successCount: jobStatus.successCount,
        failureCount: jobStatus.failureCount,
      });
    }
    goToStep('complete');
  };

  // Check if job is complete
  useEffect(() => {
    if (jobStatus?.status === 'completed' || jobStatus?.status === 'failed') {
      goToStep('complete');
    }
  }, [jobStatus?.status]);

  // Render step content
  const renderStepContent = () => {
    switch (currentStep) {
      case 'source':
        return (
          <SourceSelectStep
            onSelect={handleSourceSelect}
            onSkip={() => {
              setSourcePlatform('csv');
              goToStep('upload');
            }}
          />
        );

      case 'upload':
        return (
          <FileUploadStep
            entityType={entityType}
            sourcePlatform={sourcePlatform}
            onUploadComplete={handleUploadComplete}
            onBack={goBack}
          />
        );

      case 'mapping':
        return uploadResult ? (
          <FieldMappingStep
            entityType={entityType}
            headers={uploadResult.headers}
            sampleData={uploadResult.sampleRows}
            suggestions={uploadResult.suggestions.suggestions}
            mapping={fieldMapping}
            onMappingChange={handleMappingChange}
            onNext={() => goToStep('options')}
            onBack={goBack}
          />
        ) : null;

      case 'options':
        return (
          <ImportOptionsStep
            entityType={entityType}
            options={importOptions}
            onOptionsChange={handleOptionsChange}
            onStartImport={handleStartImport}
            onBack={goBack}
            isLoading={createImportJob.isPending}
            totalRecords={parsedData.length}
          />
        );

      case 'importing':
        return importJobId ? (
          <ImportProgressStep
            jobId={importJobId}
            onComplete={handleImportComplete}
          />
        ) : null;

      case 'complete':
        return jobStatus ? (
          <ImportCompleteStep
            status={jobStatus}
            entityType={entityType}
            onClose={handleClose}
            onImportMore={resetState}
          />
        ) : null;

      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold">
              Import {entityType.charAt(0).toUpperCase() + entityType.slice(1)}
            </DialogTitle>
            <Button variant="ghost" size="icon" onClick={handleClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Step indicator */}
          <div className="flex items-center gap-2 mt-4">
            {STEP_ORDER.slice(0, -1).map((step, index) => {
              const isActive = step === currentStep;
              const isComplete = index < currentStepIndex;
              const isFuture = index > currentStepIndex;

              return (
                <Fragment key={step}>
                  <div
                    className={cn(
                      'flex items-center gap-2 text-sm',
                      isActive && 'text-primary font-medium',
                      isComplete && 'text-muted-foreground',
                      isFuture && 'text-muted-foreground/50'
                    )}
                  >
                    <div
                      className={cn(
                        'w-6 h-6 rounded-full flex items-center justify-center text-xs',
                        isActive && 'bg-primary text-primary-foreground',
                        isComplete && 'bg-green-500 text-white',
                        isFuture && 'bg-muted text-muted-foreground'
                      )}
                    >
                      {isComplete ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        index + 1
                      )}
                    </div>
                    <span className="hidden sm:inline">{STEP_LABELS[step]}</span>
                  </div>
                  {index < STEP_ORDER.length - 2 && (
                    <div
                      className={cn(
                        'flex-1 h-px max-w-[40px]',
                        isComplete ? 'bg-green-500' : 'bg-muted'
                      )}
                    />
                  )}
                </Fragment>
              );
            })}
          </div>
        </DialogHeader>

        {/* Step content */}
        <div className="flex-1 overflow-y-auto py-4">
          {renderStepContent()}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default UniversalImportModal;
