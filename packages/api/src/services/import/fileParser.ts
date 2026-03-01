/**
 * File parser for CSV and Excel files
 * Handles multiple formats and auto-detection
 */

import * as XLSX from 'xlsx';

export interface ParsedFile {
  headers: string[];
  rows: Record<string, any>[];
  totalRows: number;
  format: 'csv' | 'xlsx' | 'xls' | 'tsv' | 'unknown';
  sheetName?: string;
  warnings: string[];
}

export interface ParseOptions {
  delimiter?: string;
  hasHeaders?: boolean;
  sheet?: string | number;
  maxRows?: number;
  skipEmptyRows?: boolean;
}

/**
 * Parse a file buffer into structured data
 */
export async function parseFile(
  buffer: Buffer,
  filename: string,
  options: ParseOptions = {}
): Promise<ParsedFile> {
  const format = detectFormat(filename, buffer);
  const warnings: string[] = [];

  const {
    hasHeaders = true,
    maxRows,
    skipEmptyRows = true,
  } = options;

  let headers: string[] = [];
  let rows: Record<string, any>[] = [];
  let sheetName: string | undefined;

  if (format === 'csv' || format === 'tsv') {
    const result = parseCSV(buffer, {
      ...options,
      delimiter: format === 'tsv' ? '\t' : options.delimiter,
    });
    headers = result.headers;
    rows = result.rows;
    if (result.warnings) warnings.push(...result.warnings);
  } else if (format === 'xlsx' || format === 'xls') {
    const result = parseExcel(buffer, options);
    headers = result.headers;
    rows = result.rows;
    sheetName = result.sheetName;
    if (result.warnings) warnings.push(...result.warnings);
  } else {
    // Try CSV as fallback
    try {
      const result = parseCSV(buffer, options);
      headers = result.headers;
      rows = result.rows;
      if (result.warnings) warnings.push(...result.warnings);
      warnings.push('File format not recognized, parsed as CSV');
    } catch (e) {
      throw new Error('Unable to parse file: unsupported format');
    }
  }

  // Filter empty rows if requested
  if (skipEmptyRows) {
    rows = rows.filter(row => {
      return Object.values(row).some(v => v !== null && v !== undefined && String(v).trim() !== '');
    });
  }

  // Limit rows if specified
  if (maxRows && rows.length > maxRows) {
    rows = rows.slice(0, maxRows);
    warnings.push(`Truncated to ${maxRows} rows`);
  }

  // Clean up headers
  headers = headers.map((h, i) => {
    const cleaned = String(h || '').trim();
    return cleaned || `Column ${i + 1}`;
  });

  return {
    headers,
    rows,
    totalRows: rows.length,
    format,
    sheetName,
    warnings,
  };
}

/**
 * Detect file format from filename and content
 */
export function detectFormat(filename: string, buffer?: Buffer): ParsedFile['format'] {
  const ext = filename.toLowerCase().split('.').pop();

  switch (ext) {
    case 'csv':
      return 'csv';
    case 'tsv':
      return 'tsv';
    case 'xlsx':
      return 'xlsx';
    case 'xls':
      return 'xls';
    default:
      // Try to detect from content
      if (buffer) {
        // Check for Excel magic bytes
        if (buffer[0] === 0x50 && buffer[1] === 0x4B) {
          return 'xlsx'; // ZIP-based (xlsx)
        }
        if (buffer[0] === 0xD0 && buffer[1] === 0xCF) {
          return 'xls'; // OLE (old Excel)
        }
        // Check if it looks like CSV
        const sample = buffer.slice(0, 1000).toString('utf8');
        if (sample.includes(',') || sample.includes('\t')) {
          return sample.includes('\t') ? 'tsv' : 'csv';
        }
      }
      return 'unknown';
  }
}

/**
 * Parse CSV/TSV content
 */
function parseCSV(buffer: Buffer, options: ParseOptions = {}): {
  headers: string[];
  rows: Record<string, any>[];
  warnings: string[];
} {
  const content = buffer.toString('utf8');
  const warnings: string[] = [];

  // Detect delimiter if not specified
  const delimiter = options.delimiter || detectDelimiter(content);

  // Split into lines, handling different line endings
  const lines = content
    .split(/\r?\n/)
    .filter(line => line.trim() !== '');

  if (lines.length === 0) {
    return { headers: [], rows: [], warnings: ['File is empty'] };
  }

  // Parse header row
  const headers = options.hasHeaders !== false
    ? parseCSVLine(lines[0], delimiter)
    : [];

  // If no headers, generate them
  const dataStartIndex = options.hasHeaders !== false ? 1 : 0;
  if (headers.length === 0 && lines.length > 0) {
    const firstDataLine = parseCSVLine(lines[0], delimiter);
    for (let i = 0; i < firstDataLine.length; i++) {
      headers.push(`Column ${i + 1}`);
    }
  }

  // Parse data rows
  const rows: Record<string, any>[] = [];
  for (let i = dataStartIndex; i < lines.length; i++) {
    const values = parseCSVLine(lines[i], delimiter);
    const row: Record<string, any> = {};

    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? '';
    }

    rows.push(row);
  }

  return { headers, rows, warnings };
}

/**
 * Parse a single CSV line, handling quoted values
 */
function parseCSVLine(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        // Escaped quote
        current += '"';
        i++;
      } else if (char === '"') {
        // End of quoted value
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        // Start of quoted value
        inQuotes = true;
      } else if (char === delimiter) {
        // End of value
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
  }

  // Don't forget the last value
  values.push(current.trim());

  return values;
}

/**
 * Detect CSV delimiter from content
 */
export function detectDelimiter(content: string): string {
  const firstLine = content.split(/\r?\n/)[0] || '';

  // Count occurrences of common delimiters
  const counts = {
    ',': (firstLine.match(/,/g) || []).length,
    '\t': (firstLine.match(/\t/g) || []).length,
    ';': (firstLine.match(/;/g) || []).length,
    '|': (firstLine.match(/\|/g) || []).length,
  };

  // Return delimiter with highest count
  let maxCount = 0;
  let delimiter = ',';

  for (const [d, count] of Object.entries(counts)) {
    if (count > maxCount) {
      maxCount = count;
      delimiter = d;
    }
  }

  return delimiter;
}

/**
 * Parse Excel file
 */
function parseExcel(buffer: Buffer, options: ParseOptions = {}): {
  headers: string[];
  rows: Record<string, any>[];
  sheetName: string;
  warnings: string[];
} {
  const warnings: string[] = [];

  // Parse workbook
  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    cellDates: true,
    cellNF: false,
    cellText: false,
  });

  // Get sheet
  let sheetName: string;
  if (typeof options.sheet === 'string') {
    if (!workbook.SheetNames.includes(options.sheet)) {
      throw new Error(`Sheet "${options.sheet}" not found`);
    }
    sheetName = options.sheet;
  } else if (typeof options.sheet === 'number') {
    if (options.sheet < 0 || options.sheet >= workbook.SheetNames.length) {
      throw new Error(`Sheet index ${options.sheet} out of range`);
    }
    sheetName = workbook.SheetNames[options.sheet];
  } else {
    // Use first sheet
    sheetName = workbook.SheetNames[0];
    if (workbook.SheetNames.length > 1) {
      warnings.push(`Multiple sheets found, using "${sheetName}"`);
    }
  }

  const sheet = workbook.Sheets[sheetName];

  // Convert to JSON
  const rawData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
    header: options.hasHeaders === false ? 1 : undefined,
    defval: '',
    raw: false, // Convert to strings for consistent handling
  });

  if (rawData.length === 0) {
    return { headers: [], rows: [], sheetName, warnings: ['Sheet is empty'] };
  }

  // Get headers from first row keys
  const headers = Object.keys(rawData[0] || {});

  return {
    headers,
    rows: rawData,
    sheetName,
    warnings,
  };
}

/**
 * Get available sheet names from Excel file
 */
export function getExcelSheetNames(buffer: Buffer): string[] {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  return workbook.SheetNames;
}

/**
 * Preview file content (first N rows)
 */
export async function previewFile(
  buffer: Buffer,
  filename: string,
  rows: number = 5
): Promise<{
  headers: string[];
  sampleRows: Record<string, any>[];
  totalRows: number;
  format: ParsedFile['format'];
}> {
  const parsed = await parseFile(buffer, filename, {
    maxRows: rows + 100, // Parse a bit more to get accurate total
  });

  return {
    headers: parsed.headers,
    sampleRows: parsed.rows.slice(0, rows),
    totalRows: parsed.totalRows,
    format: parsed.format,
  };
}

/**
 * Validate parsed data has required structure
 */
export function validateParsedData(parsed: ParsedFile): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (parsed.headers.length === 0) {
    errors.push('No headers found in file');
  }

  if (parsed.rows.length === 0) {
    errors.push('No data rows found in file');
  }

  // Check for duplicate headers
  const headerSet = new Set<string>();
  const duplicates: string[] = [];
  for (const header of parsed.headers) {
    if (headerSet.has(header)) {
      duplicates.push(header);
    }
    headerSet.add(header);
  }
  if (duplicates.length > 0) {
    errors.push(`Duplicate headers found: ${duplicates.join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
