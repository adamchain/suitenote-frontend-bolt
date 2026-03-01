/**
 * Email Header Parser
 *
 * Properly parses email headers accounting for:
 * - RFC 2047 encoding (=?UTF-8?B?...?=)
 * - Header folding (line breaks)
 * - Multiple identity headers (From, Reply-To, Sender)
 * - Quoted names and special characters
 */

import { simpleParser, AddressObject } from 'mailparser';

export interface ParsedEmailAddress {
  email: string;
  name?: string;
}

export interface ParsedEmailIdentity {
  /** The address to use for contact matching (Reply-To if exists, else From) */
  contactEmail: string;
  /** Display name if available */
  displayName?: string;
  /** Original From header email */
  fromEmail: string;
  /** Original From header name */
  fromName?: string;
  /** Reply-To email if different from From */
  replyToEmail?: string;
}

/**
 * Decode RFC 2047 encoded header value
 * Handles formats like: =?UTF-8?B?R21haWwgVGVhbQ==?=
 */
export async function decodeHeader(encodedValue: string): Promise<string> {
  if (!encodedValue) return '';

  // If it doesn't look encoded, return as-is after normalizing whitespace
  if (!encodedValue.includes('=?')) {
    return encodedValue.replace(/\r?\n\s*/g, ' ').trim();
  }

  try {
    // Use mailparser to decode by creating a minimal email
    const fakeEmail = `From: ${encodedValue}\r\n\r\n`;
    const parsed = await simpleParser(fakeEmail);

    if (parsed.from?.value?.[0]) {
      const addr = parsed.from.value[0];
      if (addr.name && addr.address) {
        return `${addr.name} <${addr.address}>`;
      }
      return addr.address || encodedValue;
    }

    return encodedValue.replace(/\r?\n\s*/g, ' ').trim();
  } catch {
    return encodedValue.replace(/\r?\n\s*/g, ' ').trim();
  }
}

/**
 * Parse a single email address from a header value
 * Handles RFC 2047 encoding and various formats
 */
export async function parseEmailAddress(rawHeader: string): Promise<ParsedEmailAddress> {
  if (!rawHeader) return { email: '' };

  try {
    // Create a minimal email to parse the header
    const fakeEmail = `From: ${rawHeader}\r\n\r\n`;
    const parsed = await simpleParser(fakeEmail);

    if (parsed.from?.value?.[0]) {
      const addr = parsed.from.value[0];
      return {
        email: (addr.address || '').toLowerCase().trim(),
        name: addr.name?.trim() || undefined,
      };
    }
  } catch (err) {
    // Fallback to manual parsing if mailparser fails
    console.warn('mailparser failed, using fallback:', err);
  }

  // Fallback: manual parsing with normalization
  const normalized = rawHeader.replace(/\r?\n\s*/g, ' ').trim();

  // Try: Name <email@example.com>
  const angleMatch = normalized.match(/^(.+?)\s*<([^>]+@[^>]+)>$/);
  if (angleMatch) {
    return {
      email: angleMatch[2].toLowerCase().trim(),
      name: angleMatch[1].replace(/^"|"$/g, '').trim() || undefined,
    };
  }

  // Try: <email@example.com>
  const justAngleMatch = normalized.match(/^<([^>]+@[^>]+)>$/);
  if (justAngleMatch) {
    return { email: justAngleMatch[1].toLowerCase().trim() };
  }

  // Just email
  if (normalized.includes('@')) {
    return { email: normalized.toLowerCase().trim() };
  }

  return { email: normalized.toLowerCase().trim() };
}

/**
 * Parse email identity from Gmail message headers
 *
 * IMPORTANT: For contact matching, use Reply-To if it exists, otherwise From.
 * This prevents linking emails to fake system addresses like "Gmail Team".
 */
export async function parseEmailIdentity(
  headers: Array<{ name?: string | null; value?: string | null }>
): Promise<ParsedEmailIdentity> {
  const getHeader = (name: string): string | undefined => {
    return headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || undefined;
  };

  const fromRaw = getHeader('From') || '';
  const replyToRaw = getHeader('Reply-To');

  // Parse From header
  const from = await parseEmailAddress(fromRaw);

  // Parse Reply-To if exists
  let replyTo: ParsedEmailAddress | undefined;
  if (replyToRaw) {
    replyTo = await parseEmailAddress(replyToRaw);
  }

  // Determine which email to use for contact matching
  // Priority: Reply-To > From
  const contactEmail = replyTo?.email || from.email;
  const displayName = replyTo?.name || from.name;

  return {
    contactEmail,
    displayName,
    fromEmail: from.email,
    fromName: from.name,
    replyToEmail: replyTo?.email !== from.email ? replyTo?.email : undefined,
  };
}

/**
 * Extract a clean name for contact creation
 * Falls back to email prefix if no name available
 */
export function extractContactName(
  email: string,
  displayName?: string
): { firstName: string; lastName: string } {
  // If we have a display name, try to split it
  if (displayName) {
    // Remove any email-like patterns from the name
    const cleanName = displayName.replace(/<[^>]+>/g, '').trim();

    if (cleanName) {
      const parts = cleanName.split(/\s+/);
      if (parts.length >= 2) {
        return {
          firstName: parts[0],
          lastName: parts.slice(1).join(' '),
        };
      } else if (parts.length === 1 && parts[0]) {
        return {
          firstName: parts[0],
          lastName: '',
        };
      }
    }
  }

  // Fallback: use email prefix
  const emailPrefix = email.split('@')[0] || 'Unknown';
  // Clean up common email patterns
  const cleanPrefix = emailPrefix
    .replace(/[._-]/g, ' ')
    .replace(/\d+/g, '')
    .trim();

  if (cleanPrefix) {
    const parts = cleanPrefix.split(/\s+/);
    if (parts.length >= 2) {
      return {
        firstName: parts[0].charAt(0).toUpperCase() + parts[0].slice(1),
        lastName: parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' '),
      };
    }
    return {
      firstName: cleanPrefix.charAt(0).toUpperCase() + cleanPrefix.slice(1),
      lastName: '',
    };
  }

  return {
    firstName: emailPrefix,
    lastName: '',
  };
}
