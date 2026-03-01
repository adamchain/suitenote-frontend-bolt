/**
 * Data transformation functions for import processing
 */

// Date parsing with multiple format support
export function parseDate(value: string | Date | number | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;

  const strValue = String(value).trim();
  if (!strValue) return null;

  // Handle numeric timestamps
  if (typeof value === 'number' || /^\d+$/.test(strValue)) {
    const num = Number(strValue);
    // Excel serial date (days since 1899-12-30)
    if (num > 25569 && num < 50000) {
      return new Date((num - 25569) * 86400 * 1000);
    }
    // Unix timestamp in seconds
    if (num > 0 && num < 2000000000) {
      return new Date(num * 1000);
    }
    // Unix timestamp in milliseconds
    if (num > 1000000000000) {
      return new Date(num);
    }
  }

  // Common date formats to try
  const formats = [
    // ISO format
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?/,
    // US format MM/DD/YYYY
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
    // US format MM-DD-YYYY
    /^(\d{1,2})-(\d{1,2})-(\d{4})$/,
    // EU format DD/MM/YYYY
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
    // Written format: Jan 1, 2024
    /^([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4})$/,
  ];

  // Try native Date parsing first
  const parsed = new Date(strValue);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }

  return null;
}

// Detect date format from samples
export function detectDateFormat(samples: string[]): string {
  const validSamples = samples.filter(s => s && String(s).trim());
  if (validSamples.length === 0) return 'unknown';

  // Check for ISO format
  if (validSamples.every(s => /^\d{4}-\d{2}-\d{2}/.test(String(s)))) {
    return 'iso';
  }

  // Check for US format (MM/DD/YYYY)
  if (validSamples.every(s => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(s)))) {
    // Determine if US or EU by checking if first number > 12
    const hasHighFirst = validSamples.some(s => {
      const match = String(s).match(/^(\d{1,2})\//);
      return match && parseInt(match[1]) > 12;
    });
    return hasHighFirst ? 'eu' : 'us';
  }

  return 'auto';
}

// Currency parsing
export function parseCurrency(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;

  const strValue = String(value).trim();
  if (!strValue) return 0;

  // Remove currency symbols and thousand separators
  const cleaned = strValue
    .replace(/[$€£¥₹]/g, '')
    .replace(/,/g, '')
    .replace(/\s/g, '')
    .trim();

  // Handle parentheses for negative (accounting format)
  const isNegative = /^\(.*\)$/.test(cleaned);
  const numStr = cleaned.replace(/[()]/g, '');

  const num = parseFloat(numStr);
  if (isNaN(num)) return 0;

  return isNegative ? -num : num;
}

// Detect currency format
export function detectCurrencyFormat(samples: string[]): { symbol: string; position: 'before' | 'after' } {
  const validSamples = samples.filter(s => s && String(s).trim());

  let symbol = '$';
  let position: 'before' | 'after' = 'before';

  for (const sample of validSamples) {
    const str = String(sample);
    if (str.startsWith('$')) { symbol = '$'; position = 'before'; break; }
    if (str.startsWith('€')) { symbol = '€'; position = 'before'; break; }
    if (str.startsWith('£')) { symbol = '£'; position = 'before'; break; }
    if (str.endsWith('€')) { symbol = '€'; position = 'after'; break; }
  }

  return { symbol, position };
}

// Phone number normalization
export function normalizePhone(value: string | null | undefined, countryCode?: string): string {
  if (!value) return '';

  const strValue = String(value).trim();
  if (!strValue) return '';

  // Remove all non-digit characters except leading +
  let digits = strValue.replace(/[^\d+]/g, '');

  // If starts with +, keep it
  const hasPlus = digits.startsWith('+');
  digits = digits.replace(/\+/g, '');

  // If US number (10 digits), format nicely
  if (digits.length === 10 && (!countryCode || countryCode === 'US')) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  // If 11 digits starting with 1, it's US with country code
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }

  // Return with + if it had one
  return hasPlus ? `+${digits}` : digits;
}

// Phone number for matching (digits only)
export function getPhoneDigits(value: string | null | undefined): string {
  if (!value) return '';
  return String(value).replace(/\D/g, '');
}

// Full name parsing
export function parseFullName(value: string | null | undefined): { firstName: string; lastName: string } {
  if (!value) return { firstName: '', lastName: '' };

  const strValue = String(value).trim();
  if (!strValue) return { firstName: '', lastName: '' };

  // Handle "Last, First" format
  if (strValue.includes(',')) {
    const parts = strValue.split(',').map(p => p.trim());
    return {
      firstName: parts[1] || '',
      lastName: parts[0] || ''
    };
  }

  // Handle "First Last" or "First Middle Last"
  const parts = strValue.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }

  if (parts.length === 2) {
    return { firstName: parts[0], lastName: parts[1] };
  }

  // Multiple parts: first is firstName, rest is lastName
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ')
  };
}

// Email normalization and validation
export function normalizeEmail(value: string | null | undefined): string {
  if (!value) return '';
  return String(value).trim().toLowerCase();
}

export function isValidEmail(value: string | null | undefined): boolean {
  if (!value) return false;
  const email = normalizeEmail(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Boolean parsing
export function parseBoolean(value: string | number | boolean | null | undefined): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;

  const strValue = String(value).toLowerCase().trim();
  return ['true', 'yes', 'y', '1', 'on', 'active', 'enabled'].includes(strValue);
}

// Number parsing
export function parseNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;

  const strValue = String(value).trim().replace(/,/g, '');
  if (!strValue) return null;

  const num = parseFloat(strValue);
  return isNaN(num) ? null : num;
}

// Percentage parsing (handles both 0.5 and 50%)
export function parsePercentage(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    // If it's less than 1, assume it's already decimal
    return value <= 1 ? value * 100 : value;
  }

  const strValue = String(value).trim();
  const hasPercent = strValue.includes('%');
  const num = parseFloat(strValue.replace('%', ''));

  if (isNaN(num)) return null;

  // If it has % sign or is > 1, treat as percentage
  // If <= 1 and no % sign, treat as decimal and convert
  if (hasPercent || num > 1) {
    return num;
  }
  return num * 100;
}

// URL normalization
export function normalizeUrl(value: string | null | undefined): string {
  if (!value) return '';

  let url = String(value).trim();
  if (!url) return '';

  // Add https:// if no protocol
  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }

  return url;
}

// Split multi-value string (comma, semicolon, or pipe separated)
export function splitMultiValue(value: string | null | undefined, delimiter?: string): string[] {
  if (!value) return [];

  const strValue = String(value).trim();
  if (!strValue) return [];

  // Auto-detect delimiter if not specified
  const delim = delimiter || (
    strValue.includes(';') ? ';' :
    strValue.includes('|') ? '|' : ','
  );

  return strValue
    .split(delim)
    .map(v => v.trim())
    .filter(v => v.length > 0);
}

// Merge multiple fields into one
export function mergeFields(values: (string | null | undefined)[], separator: string = ' '): string {
  return values
    .filter(v => v !== null && v !== undefined && String(v).trim())
    .map(v => String(v).trim())
    .join(separator);
}

// Clean and normalize string
export function cleanString(value: string | null | undefined): string {
  if (!value) return '';
  return String(value)
    .trim()
    .replace(/\s+/g, ' '); // Normalize whitespace
}

// Normalize header name for matching
export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') // Remove special chars
    .trim();
}
