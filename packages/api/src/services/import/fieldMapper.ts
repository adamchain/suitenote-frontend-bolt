/**
 * Intelligent field mapping engine
 * Auto-detects and suggests field mappings based on column headers
 */

import { FieldMappingConfig, SourcePlatform, ImportEntityType } from '../../models/schemas/importJob.schema';
import { getFieldDefinitions, EntityFieldDefinitions, FieldDefinition } from './fieldDefinitions';
import { normalizeHeader } from './transforms';

export interface MappingSuggestion {
  sourceField: string;
  targetField: string;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
  transform?: FieldMappingConfig['transform'];
  transformConfig?: Record<string, any>;
}

export interface DetectionSummary {
  totalColumns: number;
  mappedColumns: number;
  unmappedColumns: number;
  suggestions: MappingSuggestion[];
  unmappedHeaders: string[];
  requiredFieldsMissing: string[];
  warnings: string[];
}

// Platform-specific header mappings (for platforms with known export formats)
const platformSpecificMappings: Partial<Record<SourcePlatform, Record<string, Record<string, string>>>> = {
  salesforce: {
    contacts: {
      'firstname': 'firstName',
      'lastname': 'lastName',
      'email': 'email',
      'phone': 'phone',
      'mailingstreet': 'street1',
      'mailingcity': 'city',
      'mailingstate': 'state',
      'mailingpostalcode': 'postalCode',
      'mailingcountry': 'country',
      'title': 'title',
      'accountname': 'company',
      'description': 'notes',
    },
    deals: {
      'opportunityname': 'name',
      'name': 'name',
      'amount': 'value',
      'stagename': 'stage',
      'closedate': 'closeDate',
      'probability': 'probability',
      'leadsource': 'source',
      'description': 'description',
      'owneralias': 'assignedTo',
    },
    leads: {
      'firstname': 'firstName',
      'lastname': 'lastName',
      'company': 'company',
      'email': 'email',
      'phone': 'phone',
      'leadsource': 'source',
      'status': 'status',
      'industry': 'industry',
    },
    tasks: {
      'subject': 'title',
      'description': 'description',
      'activitydate': 'dueDate',
      'status': 'status',
      'priority': 'priority',
      'owneralias': 'assignedTo',
    },
  },
  hubspot: {
    contacts: {
      'firstname': 'firstName',
      'lastname': 'lastName',
      'email': 'email',
      'phone': 'phone',
      'company': 'company',
      'jobtitle': 'title',
      'address': 'street1',
      'city': 'city',
      'state': 'state',
      'zip': 'postalCode',
      'country': 'country',
    },
    deals: {
      'dealname': 'name',
      'amount': 'value',
      'dealstage': 'stage',
      'closedate': 'closeDate',
      'dealowner': 'assignedTo',
      'pipeline': 'source',
    },
  },
  monday: {
    tasks: {
      'name': 'title',
      'item': 'title',
      'status': 'status',
      'date': 'dueDate',
      'duedate': 'dueDate',
      'person': 'assignedTo',
      'owner': 'assignedTo',
      'notes': 'description',
      'text': 'description',
    },
    contacts: {
      'name': 'fullName',
      'email': 'email',
      'phone': 'phone',
      'company': 'company',
    },
  },
  asana: {
    tasks: {
      'taskname': 'title',
      'name': 'title',
      'duedate': 'dueDate',
      'due': 'dueDate',
      'assignee': 'assignedTo',
      'section': 'category',
      'column': 'category',
      'notes': 'description',
      'description': 'description',
      'completed': 'status',
    },
  },
  pipedrive: {
    contacts: {
      'personname': 'fullName',
      'name': 'fullName',
      'email': 'email',
      'phone': 'phone',
      'organization': 'company',
    },
    deals: {
      'dealtitle': 'name',
      'title': 'name',
      'value': 'value',
      'stage': 'stage',
      'expectedclosedate': 'closeDate',
      'owner': 'assignedTo',
    },
  },
  zoho: {
    contacts: {
      'firstname': 'firstName',
      'lastname': 'lastName',
      'email': 'email',
      'phone': 'phone',
      'accountname': 'company',
      'title': 'title',
      'mailingstreet': 'street1',
      'mailingcity': 'city',
      'mailingstate': 'state',
      'mailingzip': 'postalCode',
      'mailingcountry': 'country',
    },
    deals: {
      'dealname': 'name',
      'amount': 'value',
      'stage': 'stage',
      'closingdate': 'closeDate',
      'dealowner': 'assignedTo',
    },
    leads: {
      'firstname': 'firstName',
      'lastname': 'lastName',
      'company': 'company',
      'email': 'email',
      'phone': 'phone',
      'leadsource': 'source',
      'leadstatus': 'status',
    },
  },
  quickbooks: {
    contacts: {
      'customername': 'fullName',
      'displayname': 'fullName',
      'givenname': 'firstName',
      'familyname': 'lastName',
      'primaryemailaddress': 'email',
      'primaryphonefreefrom': 'phone',
      'companyname': 'company',
      'billaddr': 'street1',
      'billcity': 'city',
      'billstate': 'state',
      'billpostalcode': 'postalCode',
      'billcountry': 'country',
    },
    invoices: {
      'docnumber': 'invoiceNumber',
      'txndate': 'issueDate',
      'duedate': 'dueDate',
      'customername': 'contactName',
      'totalamt': 'amount',
      'balance': 'amount',
    },
    services: {
      'name': 'name',
      'description': 'description',
      'unitprice': 'price',
      'type': 'category',
      'active': 'active',
    },
  },
};

// Status value mappings by platform
export const statusMappings: Record<string, Record<string, Record<string, string>>> = {
  tasks: {
    monday: {
      'working on it': 'in_progress',
      'done': 'completed',
      'stuck': 'blocked',
      '': 'pending',
    },
    asana: {
      'incomplete': 'pending',
      'complete': 'completed',
      'true': 'completed',
      'false': 'pending',
    },
    salesforce: {
      'not started': 'pending',
      'in progress': 'in_progress',
      'completed': 'completed',
      'waiting on someone else': 'blocked',
      'deferred': 'pending',
    },
  },
  deals: {
    salesforce: {
      'prospecting': 'lead',
      'qualification': 'qualified',
      'needs analysis': 'qualified',
      'value proposition': 'proposal',
      'proposal/price quote': 'proposal',
      'negotiation/review': 'credit_review',
      'closed won': 'closed_won',
      'closed lost': 'closed_lost',
    },
    hubspot: {
      'appointment scheduled': 'lead',
      'qualified to buy': 'qualified',
      'presentation scheduled': 'proposal',
      'decision maker bought-in': 'credit_review',
      'contract sent': 'documentation',
      'closed won': 'closed_won',
      'closed lost': 'closed_lost',
    },
    pipedrive: {
      'lead in': 'lead',
      'contact made': 'qualified',
      'proposal made': 'proposal',
      'negotiations started': 'credit_review',
      'won': 'closed_won',
      'lost': 'closed_lost',
    },
  },
};

// Priority mappings
export const priorityMappings: Record<string, Record<string, string>> = {
  asana: {
    'low': 'low',
    'medium': 'normal',
    'high': 'high',
  },
  monday: {
    'low': 'low',
    'medium': 'normal',
    'high': 'high',
    'critical': 'urgent',
  },
  salesforce: {
    'low': 'low',
    'normal': 'normal',
    'high': 'high',
  },
};

/**
 * Generate field mapping suggestions for given headers
 */
export function suggestFieldMappings(
  headers: string[],
  entityType: ImportEntityType,
  sourcePlatform?: SourcePlatform
): DetectionSummary {
  const fieldDefs = getFieldDefinitions(entityType);
  const suggestions: MappingSuggestion[] = [];
  const mappedTargets = new Set<string>();
  const unmappedHeaders: string[] = [];

  // First pass: Try platform-specific mappings if available
  if (sourcePlatform && platformSpecificMappings[sourcePlatform]?.[entityType]) {
    const platformMappings = platformSpecificMappings[sourcePlatform]![entityType];

    for (const header of headers) {
      const normalizedHeader = normalizeHeader(header);
      const targetField = platformMappings[normalizedHeader];

      if (targetField && !mappedTargets.has(targetField)) {
        suggestions.push({
          sourceField: header,
          targetField,
          confidence: 'high',
          reason: `Matched ${sourcePlatform} export format`,
          transform: getTransformForField(fieldDefs[targetField]),
        });
        mappedTargets.add(targetField);
      }
    }
  }

  // Second pass: Match by aliases
  for (const header of headers) {
    // Skip if already mapped
    if (suggestions.some(s => s.sourceField === header)) continue;

    const normalizedHeader = normalizeHeader(header);
    let bestMatch: { field: string; confidence: 'high' | 'medium' | 'low'; reason: string } | null = null;

    for (const [fieldName, fieldDef] of Object.entries(fieldDefs)) {
      // Skip if this target is already mapped
      if (mappedTargets.has(fieldName)) continue;

      // Check exact alias match
      const exactMatch = fieldDef.aliases.some(
        alias => normalizeHeader(alias) === normalizedHeader
      );

      if (exactMatch) {
        bestMatch = {
          field: fieldName,
          confidence: 'high',
          reason: 'Exact header match',
        };
        break;
      }

      // Check partial alias match
      const partialMatch = fieldDef.aliases.some(alias => {
        const normalizedAlias = normalizeHeader(alias);
        return normalizedHeader.includes(normalizedAlias) ||
               normalizedAlias.includes(normalizedHeader);
      });

      if (partialMatch && !bestMatch) {
        bestMatch = {
          field: fieldName,
          confidence: 'medium',
          reason: 'Partial header match',
        };
      }

      // Check if header contains the field name
      if (normalizedHeader.includes(normalizeHeader(fieldName)) && !bestMatch) {
        bestMatch = {
          field: fieldName,
          confidence: 'low',
          reason: 'Contains field name',
        };
      }
    }

    if (bestMatch) {
      suggestions.push({
        sourceField: header,
        targetField: bestMatch.field,
        confidence: bestMatch.confidence,
        reason: bestMatch.reason,
        transform: getTransformForField(fieldDefs[bestMatch.field]),
      });
      mappedTargets.add(bestMatch.field);
    } else {
      unmappedHeaders.push(header);
    }
  }

  // Check for missing required fields
  const requiredFields = Object.entries(fieldDefs)
    .filter(([_, def]) => def.required)
    .map(([name]) => name);

  const requiredFieldsMissing = requiredFields.filter(f => !mappedTargets.has(f));

  // Generate warnings
  const warnings: string[] = [];
  if (requiredFieldsMissing.length > 0) {
    warnings.push(`Missing required fields: ${requiredFieldsMissing.join(', ')}`);
  }
  if (unmappedHeaders.length > headers.length / 2) {
    warnings.push('More than half of columns could not be auto-mapped');
  }

  return {
    totalColumns: headers.length,
    mappedColumns: suggestions.length,
    unmappedColumns: unmappedHeaders.length,
    suggestions,
    unmappedHeaders,
    requiredFieldsMissing,
    warnings,
  };
}

/**
 * Get the appropriate transform type for a field
 */
function getTransformForField(fieldDef?: FieldDefinition): FieldMappingConfig['transform'] {
  if (!fieldDef?.type) return 'none';

  switch (fieldDef.type) {
    case 'date':
      return 'date';
    case 'currency':
      return 'currency';
    case 'phone':
      return 'phone';
    case 'email':
      return 'email';
    case 'boolean':
      return 'boolean';
    case 'lookup':
    case 'user_lookup':
    case 'contact_lookup':
      return 'lookup';
    default:
      return 'none';
  }
}

/**
 * Convert suggestions to field mapping config
 */
export function suggestionsToFieldMapping(suggestions: MappingSuggestion[]): Map<string, FieldMappingConfig> {
  const mapping = new Map<string, FieldMappingConfig>();

  for (const suggestion of suggestions) {
    mapping.set(suggestion.sourceField, {
      sourceField: suggestion.sourceField,
      targetField: suggestion.targetField,
      transform: suggestion.transform || 'none',
      transformConfig: suggestion.transformConfig,
    });
  }

  return mapping;
}

/**
 * Map a status value using platform-specific mappings
 */
export function mapStatusValue(
  value: string,
  entityType: string,
  sourcePlatform?: SourcePlatform
): string {
  if (!value) return '';

  const normalizedValue = value.toLowerCase().trim();

  // Try platform-specific mapping
  if (sourcePlatform && statusMappings[entityType]?.[sourcePlatform]) {
    const mapped = statusMappings[entityType][sourcePlatform][normalizedValue];
    if (mapped) return mapped;
  }

  // Try all platform mappings for this entity type
  if (statusMappings[entityType]) {
    for (const platformMappings of Object.values(statusMappings[entityType])) {
      const mapped = platformMappings[normalizedValue];
      if (mapped) return mapped;
    }
  }

  // Return original value if no mapping found
  return value;
}

/**
 * Map a priority value using platform-specific mappings
 */
export function mapPriorityValue(value: string, sourcePlatform?: SourcePlatform): string {
  if (!value) return 'normal';

  const normalizedValue = value.toLowerCase().trim();

  // Try platform-specific mapping
  if (sourcePlatform && priorityMappings[sourcePlatform]) {
    const mapped = priorityMappings[sourcePlatform][normalizedValue];
    if (mapped) return mapped;
  }

  // Try all platform mappings
  for (const platformMappings of Object.values(priorityMappings)) {
    const mapped = platformMappings[normalizedValue];
    if (mapped) return mapped;
  }

  // Common mappings
  const commonMappings: Record<string, string> = {
    'low': 'low',
    'normal': 'normal',
    'medium': 'normal',
    'high': 'high',
    'urgent': 'urgent',
    'critical': 'urgent',
    '1': 'low',
    '2': 'normal',
    '3': 'high',
    '4': 'urgent',
  };

  return commonMappings[normalizedValue] || 'normal';
}
