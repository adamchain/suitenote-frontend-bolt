/**
 * File Upload Step
 * User uploads their CSV/Excel file
 */

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/Button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  ImportEntityType,
  SourcePlatform,
  FileUploadResult,
  useUploadFile,
} from '@/services/import.api';
import {
  Upload,
  AlertCircle,
  ArrowLeft,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileUploadStepProps {
  entityType: ImportEntityType;
  sourcePlatform?: SourcePlatform;
  onUploadComplete: (result: FileUploadResult, data: Record<string, any>[]) => void;
  onBack: () => void;
}

// Export instructions by platform
const EXPORT_INSTRUCTIONS: Partial<Record<SourcePlatform, string[]>> = {
  salesforce: [
    'Go to Setup → Data → Data Export',
    'Select the object type you want to export (Contacts, Opportunities, etc.)',
    'Choose the fields to include',
    'Click "Export Now" and download the CSV file',
  ],
  monday: [
    'Open the board you want to export',
    'Click the three-dot menu (⋮) in the top right',
    'Select "More actions" → "Export board to Excel"',
    'Download the .xlsx file',
  ],
  hubspot: [
    'Go to Contacts/Deals/Tasks',
    'Click "Actions" → "Export"',
    'Select properties to include',
    'Choose CSV format and export',
  ],
  zoho: [
    'Go to the module you want to export (Contacts, Deals, etc.)',
    'Click the wrench icon → "Export"',
    'Select "All Records" and CSV format',
    'Click "Export" and download',
  ],
  pipedrive: [
    'Go to Contacts → People or Deals',
    'Click "..." menu → "Export data"',
    'Select fields and CSV format',
    'Download the file',
  ],
  asana: [
    'Open your project',
    'Click the dropdown arrow next to project name',
    'Select "Export/Print" → "CSV"',
    'Download the exported file',
  ],
  quickbooks: [
    'Go to Sales → Customers (or relevant section)',
    'Click "Export" or run a report',
    'Export to Excel format',
    'Download the file',
  ],
};

export function FileUploadStep({
  entityType,
  sourcePlatform,
  onUploadComplete,
  onBack,
}: FileUploadStepProps) {
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const uploadFile = useUploadFile();

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setUploadedFile(file);
      setError(null);

      try {
        const result = await uploadFile.mutateAsync({
          file,
          entityType,
          sourcePlatform,
        });

        // Parse the file locally to get all data
        // The API only returns sample rows, so we need to parse the full file
        const reader = new FileReader();
        reader.onload = async (e) => {
          const content = e.target?.result as string;
          const lines = content.split(/\r?\n/).filter(line => line.trim());

          if (lines.length < 2) {
            setError('File appears to be empty or has no data rows');
            return;
          }

          // Parse CSV (simple parser - real implementation would handle quoted values)
          const delimiter = content.includes('\t') ? '\t' : ',';
          const headers = parseCSVLine(lines[0], delimiter);
          const data: Record<string, any>[] = [];

          for (let i = 1; i < lines.length; i++) {
            const values = parseCSVLine(lines[i], delimiter);
            const row: Record<string, any> = {};
            for (let j = 0; j < headers.length; j++) {
              row[headers[j]] = values[j] || '';
            }
            data.push(row);
          }

          onUploadComplete(result, data);
        };

        reader.readAsText(file);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to upload file');
      }
    },
    [entityType, sourcePlatform, uploadFile, onUploadComplete]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'text/tab-separated-values': ['.tsv'],
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const instructions = sourcePlatform ? EXPORT_INSTRUCTIONS[sourcePlatform] : null;

  return (
    <div className="space-y-6">
      {/* Export instructions */}
      {instructions && (
        <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-4">
          <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
            How to export from {sourcePlatform}
          </h4>
          <ol className="list-decimal list-inside space-y-1 text-sm text-blue-800 dark:text-blue-200">
            {instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Upload area */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
          isDragActive && 'border-primary bg-primary/5',
          !isDragActive && 'border-muted-foreground/25 hover:border-primary/50',
          uploadFile.isPending && 'pointer-events-none opacity-50'
        )}
      >
        <input {...getInputProps()} />

        {uploadFile.isPending ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground">Processing file...</p>
          </div>
        ) : uploadedFile && !error ? (
          <div className="flex flex-col items-center gap-2">
            <CheckCircle2 className="h-10 w-10 text-green-500" />
            <p className="font-medium">{uploadedFile.name}</p>
            <p className="text-sm text-muted-foreground">
              {(uploadedFile.size / 1024).toFixed(1)} KB
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-10 w-10 text-muted-foreground" />
            <p className="font-medium">
              {isDragActive ? 'Drop the file here' : 'Drag & drop your file here'}
            </p>
            <p className="text-sm text-muted-foreground">
              or click to browse
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Supported formats: CSV, Excel (.xlsx, .xls), TSV • Max size: 10MB
            </p>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Navigation */}
      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
      </div>
    </div>
  );
}

// Simple CSV line parser
function parseCSVLine(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
  }

  values.push(current.trim());
  return values;
}

export default FileUploadStep;
