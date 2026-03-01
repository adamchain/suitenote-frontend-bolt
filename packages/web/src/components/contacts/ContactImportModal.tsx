import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Modal, ModalFooter } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Select, Input } from '../ui/Form';
import { DataTable } from '../ui/DataTable';
import { Badge } from '../ui/Badge';
import { cn } from '../../lib/utils';
import { useContactLifecycleConfigs, useCreateContactLifecycleConfig } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import type { ColumnDef } from '@tanstack/react-table';
import { CaretRight, CheckCircle, FileText, Plus, Upload, WarningCircle } from '@phosphor-icons/react';

interface ContactImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (contacts: ImportedContact[]) => Promise<void>;
}

interface ParsedRow {
  [key: string]: string;
}

interface ImportedContact {
  contactType: string;
  status?: string;
  attributes: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: {
      street1: string;
      street2?: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
  };
}

type ImportStep = 'upload' | 'mapping' | 'preview' | 'importing' | 'complete';

const CONTACT_FIELDS = [
  { value: '', label: 'Skip this column' },
  { value: 'fullName', label: 'Full Name (will split into First/Last)' },
  { value: 'firstName', label: 'First Name', required: true },
  { value: 'lastName', label: 'Last Name', required: true },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'company', label: 'Company' },
  { value: 'street1', label: 'Street Address' },
  { value: 'street2', label: 'Street Address 2' },
  { value: 'city', label: 'City' },
  { value: 'state', label: 'State' },
  { value: 'postalCode', label: 'Postal Code' },
  { value: 'country', label: 'Country' },
];

// Parse full name into first and last name
function parseFullName(fullName: string): { firstName: string; lastName: string } {
  const trimmed = fullName.trim();
  if (!trimmed) return { firstName: '', lastName: '' };

  // Handle "Last, First" format
  if (trimmed.includes(',')) {
    const [last, first] = trimmed.split(',').map((s) => s.trim());
    return { firstName: first || '', lastName: last || '' };
  }

  // Handle "First Last" or "First Middle Last" format
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  } else if (parts.length === 2) {
    return { firstName: parts[0], lastName: parts[1] };
  } else {
    // Multiple parts: first word is first name, rest is last name
    return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
  }
}

export function ContactImportModal({ isOpen, onClose, onImport }: ContactImportModalProps) {
  const [step, setStep] = useState<ImportStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvData, setCsvData] = useState<ParsedRow[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [contactType, setContactType] = useState('');
  const [importedContacts, setImportedContacts] = useState<ImportedContact[]>([]);
  const [importProgress, setImportProgress] = useState({ success: 0, failed: 0, total: 0 });
  const [errors, setErrors] = useState<string[]>([]);

  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const createLifecycleConfigMutation = useCreateContactLifecycleConfig();
  const contactTypes = lifecycleConfigs ? [...new Set(lifecycleConfigs.map((c) => c.contactType))] : [];
  const [showNewTypeInput, setShowNewTypeInput] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');

  const resetState = () => {
    setStep('upload');
    setFile(null);
    setCsvHeaders([]);
    setCsvData([]);
    setColumnMapping({});
    setContactType('');
    setImportedContacts([]);
    setImportProgress({ success: 0, failed: 0, total: 0 });
    setErrors([]);
    setShowNewTypeInput(false);
    setNewTypeName('');
  };

  const handleCreateContactType = async () => {
    if (!newTypeName.trim()) return;

    const typeName = newTypeName.trim().toLowerCase().replace(/\s+/g, '_');

    try {
      await createLifecycleConfigMutation.mutateAsync({
        contactType: typeName,
        states: [
          { name: 'new', label: 'New', order: 1, isInitial: true, isFinal: false, allowedTransitions: ['active'] },
          { name: 'active', label: 'Active', order: 2, isInitial: false, isFinal: false, allowedTransitions: ['inactive'] },
          { name: 'inactive', label: 'Inactive', order: 3, isInitial: false, isFinal: true, allowedTransitions: ['active'] },
        ],
      });
      setContactType(typeName);
      setShowNewTypeInput(false);
      setNewTypeName('');
      toast.success(`Contact type "${typeName}" created`);
    } catch (error) {
      toast.error('Failed to create contact type');
    }
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const parseCSV = (text: string): { headers: string[]; data: ParsedRow[] } => {
    const lines = text.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length === 0) return { headers: [], data: [] };

    // Parse header row
    const headers = parseCSVLine(lines[0]);

    // Parse data rows
    const data: ParsedRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      if (values.length === headers.length) {
        const row: ParsedRow = {};
        headers.forEach((header, index) => {
          row[header] = values[index];
        });
        data.push(row);
      }
    }

    return { headers, data };
  };

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());

    return result;
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const { headers, data } = parseCSV(text);
      setCsvHeaders(headers);
      setCsvData(data);

      // Auto-map columns based on header names
      // IMPORTANT: Each field can only be mapped once - first match wins
      const autoMapping: Record<string, string> = {};
      const usedFields = new Set<string>();

      headers.forEach((header) => {
        const normalizedHeader = header.toLowerCase().replace(/[^a-z0-9]/g, '');
        let mappedField: string | null = null;

        // Check for full name variations first
        if (
          normalizedHeader === 'name' ||
          normalizedHeader === 'fullname' ||
          normalizedHeader === 'contactname' ||
          normalizedHeader === 'customername' ||
          normalizedHeader === 'clientname'
        ) {
          mappedField = 'fullName';
        }
        // First name variations
        else if (
          normalizedHeader.includes('firstname') ||
          normalizedHeader === 'first' ||
          normalizedHeader === 'fname' ||
          normalizedHeader === 'givenname'
        ) {
          mappedField = 'firstName';
        }
        // Last name variations
        else if (
          normalizedHeader.includes('lastname') ||
          normalizedHeader === 'last' ||
          normalizedHeader === 'lname' ||
          normalizedHeader === 'surname' ||
          normalizedHeader === 'familyname'
        ) {
          mappedField = 'lastName';
        }
        // Email - only map the primary email column (avoid email2, email3, etc.)
        else if (
          (normalizedHeader === 'email' || normalizedHeader === 'emailaddress' || normalizedHeader === 'email1' || normalizedHeader === 'evalue') &&
          !normalizedHeader.includes('2') && !normalizedHeader.includes('3') && !normalizedHeader.includes('4')
        ) {
          mappedField = 'email';
        }
        // Phone - only map the primary phone column (avoid phone2, phone3, mobile, cell, etc.)
        else if (
          (normalizedHeader === 'phone' || normalizedHeader === 'phone1' || normalizedHeader === 'phonenumber' || normalizedHeader === 'telephone') &&
          !normalizedHeader.includes('2') && !normalizedHeader.includes('3') && !normalizedHeader.includes('4')
        ) {
          mappedField = 'phone';
        }
        // Company
        else if (
          normalizedHeader === 'company' ||
          normalizedHeader === 'organization' ||
          normalizedHeader === 'companyname' ||
          normalizedHeader === 'organizationname'
        ) {
          mappedField = 'company';
        }
        // Postal code
        else if (normalizedHeader === 'zip' || normalizedHeader === 'zipcode' || normalizedHeader === 'postalcode') {
          mappedField = 'postalCode';
        }
        // Street address
        else if (
          (normalizedHeader === 'address' || normalizedHeader === 'street' || normalizedHeader === 'address1' || normalizedHeader === 'street1' || normalizedHeader === 'streetaddress') &&
          !normalizedHeader.includes('2')
        ) {
          mappedField = 'street1';
        }
        // City
        else if (normalizedHeader === 'city' || normalizedHeader === 'town') {
          mappedField = 'city';
        }
        // State
        else if (normalizedHeader === 'state' || normalizedHeader === 'province' || normalizedHeader === 'region') {
          mappedField = 'state';
        }
        // Country
        else if (normalizedHeader === 'country') {
          mappedField = 'country';
        }

        // Only assign if field hasn't been used yet (prevents duplicates)
        if (mappedField && !usedFields.has(mappedField)) {
          autoMapping[header] = mappedField;
          usedFields.add(mappedField);
        }
        // Otherwise leave unmapped (user can manually map if needed)
      });
      setColumnMapping(autoMapping);
      setStep('mapping');
    };
    reader.readAsText(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.csv'],
    },
    maxFiles: 1,
  });

  const validateMapping = (): boolean => {
    const mappedFields = Object.values(columnMapping).filter(Boolean);
    const hasFirstName = mappedFields.includes('firstName');
    const hasLastName = mappedFields.includes('lastName');
    const hasFullName = mappedFields.includes('fullName');
    const hasEmail = mappedFields.includes('email');
    const hasPhone = mappedFields.includes('phone');

    // Require at least some identifying information
    if (!hasFullName && !hasFirstName && !hasLastName && !hasEmail && !hasPhone) {
      setErrors(['Map at least one column: Name, Email, or Phone']);
      return false;
    }

    if (!contactType) {
      setErrors(['Please select a contact type']);
      return false;
    }

    setErrors([]);
    return true;
  };

  const processContacts = (): ImportedContact[] => {
    return csvData
      .map((row) => {
        const contact: ImportedContact = {
          contactType,
          attributes: {
            firstName: '',
            lastName: '',
          },
        };

        // First, check for fullName field and parse it
        Object.entries(columnMapping).forEach(([csvColumn, field]) => {
          if (field === 'fullName' && row[csvColumn]?.trim()) {
            const { firstName, lastName } = parseFullName(row[csvColumn]);
            contact.attributes.firstName = firstName;
            contact.attributes.lastName = lastName;
          }
        });

        // Map basic fields (firstName/lastName will override fullName if both are mapped)
        Object.entries(columnMapping).forEach(([csvColumn, field]) => {
          if (!field || !row[csvColumn] || field === 'fullName') return;

          const value = row[csvColumn].trim();
          if (!value) return;

          if (['firstName', 'lastName', 'email', 'phone', 'company'].includes(field)) {
            (contact.attributes as unknown as Record<string, string>)[field] = value;
          }
        });

        // Map address fields
        const addressFields = ['street1', 'street2', 'city', 'state', 'postalCode', 'country'];
        const hasAddressData = Object.entries(columnMapping).some(
          ([csvColumn, field]) => addressFields.includes(field) && row[csvColumn]?.trim()
        );

        if (hasAddressData) {
          contact.attributes.address = {
            street1: '',
            city: '',
            state: '',
            postalCode: '',
            country: 'USA',
          };

          Object.entries(columnMapping).forEach(([csvColumn, field]) => {
            if (addressFields.includes(field) && row[csvColumn]?.trim()) {
              (contact.attributes.address as Record<string, string>)[field] = row[csvColumn].trim();
            }
          });
        }

        return contact;
      })
      // Filter out contacts with no useful data at all
      .filter((contact) => {
        const { firstName, lastName, email, phone } = contact.attributes;
        return firstName || lastName || email || phone;
      });
  };

  const handlePreview = () => {
    if (!validateMapping()) return;
    const contacts = processContacts();
    setImportedContacts(contacts);
    setStep('preview');
  };

  const handleImport = async () => {
    setStep('importing');
    setImportProgress({ success: 0, failed: 0, total: importedContacts.length });

    try {
      await onImport(importedContacts);
      setImportProgress((prev) => ({ ...prev, success: importedContacts.length }));
      setStep('complete');
    } catch (error) {
      setErrors(['Import failed. Please try again.']);
      setStep('preview');
    }
  };

  const previewColumns: ColumnDef<ImportedContact>[] = [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <span>
          {row.original.attributes.firstName} {row.original.attributes.lastName}
        </span>
      ),
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => row.original.attributes.email || '-',
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => row.original.attributes.phone || '-',
    },
    {
      accessorKey: 'company',
      header: 'Company',
      cell: ({ row }) => row.original.attributes.company || '-',
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Contacts"
      description={
        step === 'upload'
          ? 'Upload a CSV file to import contacts'
          : step === 'mapping'
          ? 'Map your CSV columns to contact fields'
          : step === 'preview'
          ? 'Review contacts before importing'
          : step === 'importing'
          ? 'Importing contacts...'
          : 'Import complete'
      }
      size="xl"
    >
      {/* Progress indicator */}
      <div className="flex items-center justify-center mb-6">
        {['upload', 'mapping', 'preview', 'complete'].map((s, i) => (
          <div key={s} className="flex items-center">
            <div
              className={cn(
                'w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold',
                step === s || ['mapping', 'preview', 'importing', 'complete'].indexOf(step) > i
                  ? 'bg-blue-600 text-foreground'
                  : 'bg-muted text-muted-foreground'
              )}
            >
              {i + 1}
            </div>
            {i < 3 && (
              <div
                className={cn(
                  'w-12 h-0.5 mx-1',
                  ['mapping', 'preview', 'importing', 'complete'].indexOf(step) > i
                    ? 'bg-blue-600'
                    : 'bg-muted'
                )}
              />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Upload */}
      {step === 'upload' && (
        <div
          {...getRootProps()}
          className={cn(
            'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
            isDragActive ? 'border-blue-500 bg-blue-500/10' : 'border-border hover:border-zinc-600'
          )}
        >
          <input {...getInputProps()} />
          <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-lg font-semibold text-foreground">
            {isDragActive ? 'Drop your CSV file here' : 'Drag & drop a CSV file here'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">or click to select a file</p>
          <p className="mt-4 text-xs text-muted-foreground">
            Supported format: CSV (.csv)
          </p>
        </div>
      )}

      {/* Step 2: Column Mapping */}
      {step === 'mapping' && (
        <div className="space-y-4">
          {file && (
            <div className="flex items-center gap-2 p-3 bg-background border border-border rounded-lg">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">{file.name}</span>
              <Badge variant="secondary">{csvData.length} rows</Badge>
            </div>
          )}

          <div className="mb-4">
            <label className="block text-sm font-semibold text-foreground mb-1">
              Contact Type <span className="text-red-500">*</span>
            </label>
            {!showNewTypeInput ? (
              <div className="flex gap-2">
                <Select
                  placeholder="Select contact type..."
                  options={contactTypes.map((type) => ({
                    value: type,
                    label: type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, ' '),
                  }))}
                  value={contactType}
                  onChange={(e) => setContactType(e.target.value)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowNewTypeInput(true)}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  New TextT
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  placeholder="Enter new contact type name..."
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  className="flex-1"
                  autoFocus
                />
                <Button
                  type="button"
                  onClick={handleCreateContactType}
                  isLoading={createLifecycleConfigMutation.isPending}
                  disabled={!newTypeName.trim()}
                >
                  Create
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowNewTypeInput(false);
                    setNewTypeName('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            )}
            {showNewTypeInput && (
              <p className="mt-1 text-xs text-muted-foreground">
                This will create a new contact type with default lifecycle states (New → Active → Inactive)
              </p>
            )}
          </div>

          <div className="border border-border rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-background">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">
                    CSV Column
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">
                    Sample Data
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">
                    Maps To
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {csvHeaders.map((header) => (
                  <tr key={header}>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground">{header}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {csvData[0]?.[header] || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        options={CONTACT_FIELDS}
                        value={columnMapping[header] || ''}
                        onChange={(e) =>
                          setColumnMapping((prev) => ({ ...prev, [header]: e.target.value }))
                        }
                        className="w-48"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {errors.length > 0 && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <div className="flex items-center gap-2 text-red-400">
                <WarningCircle className="h-4 w-4" />
                <span className="text-sm font-semibold">Please fix the following errors:</span>
              </div>
              <ul className="mt-2 text-sm text-red-400/80 list-disc list-inside">
                {errors.map((error, i) => (
                  <li key={i}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          <ModalFooter>
            <Button variant="outline" onClick={() => setStep('upload')}>
              Back
            </Button>
            <Button onClick={handlePreview} rightIcon={<CaretRight className="h-4 w-4" />}>
              Preview Import
            </Button>
          </ModalFooter>
        </div>
      )}

      {/* Step 3: Preview */}
      {step === 'preview' && (
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
            <WarningCircle className="h-5 w-5 text-blue-400" />
            <p className="text-sm text-blue-400">
              <strong>{importedContacts.length}</strong> contacts will be imported as{' '}
              <strong className="capitalize">{contactType}</strong>
            </p>
          </div>

          <div className="max-h-64 overflow-auto">
            <DataTable
              data={importedContacts.slice(0, 50)}
              columns={previewColumns}
              enablePagination={false}
              enableSorting={false}
            />
          </div>

          {importedContacts.length > 50 && (
            <p className="text-sm text-muted-foreground text-center">
              Showing first 50 of {importedContacts.length} contacts
            </p>
          )}

          <ModalFooter>
            <Button variant="outline" onClick={() => setStep('mapping')}>
              Back
            </Button>
            <Button onClick={handleImport}>Import {importedContacts.length} Contacts</Button>
          </ModalFooter>
        </div>
      )}

      {/* Step 4: Importing */}
      {step === 'importing' && (
        <div className="py-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4" />
          <p className="text-lg font-semibold text-foreground">Importing contacts...</p>
          <p className="text-sm text-muted-foreground mt-1">Please wait while we process your import</p>
        </div>
      )}

      {/* Step 5: Complete */}
      {step === 'complete' && (
        <div className="py-8 text-center">
          <div className="h-12 w-12 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="h-6 w-6 text-green-400" />
          </div>
          <p className="text-lg font-semibold text-foreground">Import Complete!</p>
          <p className="text-sm text-muted-foreground mt-1">
            Successfully imported {importProgress.success} contacts
          </p>

          <ModalFooter className="justify-center">
            <Button onClick={handleClose}>Done</Button>
          </ModalFooter>
        </div>
      )}
    </Modal>
  );
}
