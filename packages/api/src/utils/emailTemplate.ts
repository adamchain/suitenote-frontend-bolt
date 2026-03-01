/**
 * Centralized Email Template Utility
 *
 * Provides consistent, modern email templates matching the app's white-mode design.
 * Features:
 * - Clean white background design
 * - Suitenote logo in header
 * - Consistent typography and spacing
 * - Mobile-responsive tables
 */

export interface EmailTemplateOptions {
  /** Main content of the email (HTML) */
  content: string;
  /** Optional title displayed in header */
  title?: string;
  /** Optional subtitle/description */
  subtitle?: string;
  /** Optional primary CTA button */
  ctaButton?: {
    text: string;
    url: string;
  };
  /** Optional secondary links */
  secondaryLinks?: Array<{
    text: string;
    url: string;
  }>;
  /** Optional footer text (defaults to Suitenote branding) */
  footerText?: string;
  /** Organization name for personalization */
  organizationName?: string;
  /** Primary color for buttons (defaults to Suitenote blue) */
  primaryColor?: string;
}

// Suitenote brand colors
const COLORS = {
  primary: '#2563eb', // Blue
  primaryDark: '#1d4ed8',
  background: '#ffffff',
  surface: '#f8fafc',
  border: '#e2e8f0',
  text: '#1e293b',
  textSecondary: '#64748b',
  textMuted: '#94a3b8',
  success: '#16a34a',
  warning: '#f59e0b',
  error: '#dc2626',
};

// Logo URL (using a hosted version or inline SVG)
const LOGO_URL = 'https://suitenote.com/logo-dark.png';

/**
 * Wraps email content in a consistent, branded template
 */
export function wrapEmailTemplate(options: EmailTemplateOptions): string {
  const {
    content,
    title,
    subtitle,
    ctaButton,
    secondaryLinks,
    footerText,
    organizationName,
    primaryColor = COLORS.primary,
  } = options;

  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${title || 'Suitenote'}</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td {font-family: Arial, Helvetica, sans-serif !important;}
  </style>
  <![endif]-->
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: ${COLORS.surface}; color: ${COLORS.text}; -webkit-font-smoothing: antialiased;">
  <!-- Wrapper Table -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.surface};">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <!-- Main Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: ${COLORS.background}; border-radius: 16px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1); overflow: hidden;">

          <!-- Header with Logo -->
          <tr>
            <td style="padding: 32px 40px 24px 40px; text-align: center; border-bottom: 1px solid ${COLORS.border};">
              <img src="${LOGO_URL}" alt="Suitenote" width="140" style="display: block; margin: 0 auto; height: auto;" />
            </td>
          </tr>

          <!-- Title Section -->
          ${title ? `
          <tr>
            <td style="padding: 32px 40px 0 40px;">
              <h1 style="margin: 0; font-size: 24px; font-weight: 600; color: ${COLORS.text}; text-align: center; line-height: 1.3;">
                ${title}
              </h1>
              ${subtitle ? `
              <p style="margin: 12px 0 0 0; font-size: 16px; color: ${COLORS.textSecondary}; text-align: center; line-height: 1.5;">
                ${subtitle}
              </p>
              ` : ''}
            </td>
          </tr>
          ` : ''}

          <!-- Main Content -->
          <tr>
            <td style="padding: 24px 40px 32px 40px;">
              ${content}
            </td>
          </tr>

          <!-- CTA Button -->
          ${ctaButton ? `
          <tr>
            <td style="padding: 0 40px 32px 40px; text-align: center;">
              <a href="${ctaButton.url}" target="_blank" style="display: inline-block; background-color: ${primaryColor}; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600; transition: background-color 0.2s;">
                ${ctaButton.text}
              </a>
            </td>
          </tr>
          ` : ''}

          <!-- Secondary Links -->
          ${secondaryLinks && secondaryLinks.length > 0 ? `
          <tr>
            <td style="padding: 0 40px 24px 40px; text-align: center;">
              ${secondaryLinks.map(link => `
                <a href="${link.url}" target="_blank" style="color: ${primaryColor}; text-decoration: none; font-size: 14px; margin: 0 12px;">
                  ${link.text}
                </a>
              `).join('')}
            </td>
          </tr>
          ` : ''}

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; background-color: ${COLORS.surface}; border-top: 1px solid ${COLORS.border};">
              <p style="margin: 0; font-size: 13px; color: ${COLORS.textMuted}; text-align: center; line-height: 1.6;">
                ${footerText || `Sent by <a href="https://suitenote.com" style="color: ${COLORS.textSecondary}; text-decoration: none;">Suitenote</a>${organizationName ? ` on behalf of ${organizationName}` : ''}`}
              </p>
              <p style="margin: 8px 0 0 0; font-size: 12px; color: ${COLORS.textMuted}; text-align: center;">
                &copy; ${year} Suitenote. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Creates a simple info box for highlighting important information
 */
export function createInfoBox(content: string, type: 'info' | 'success' | 'warning' | 'error' = 'info'): string {
  const colors = {
    info: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af' },
    success: { bg: '#f0fdf4', border: '#bbf7d0', text: '#166534' },
    warning: { bg: '#fffbeb', border: '#fde68a', text: '#92400e' },
    error: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b' },
  };

  const { bg, border, text } = colors[type];

  return `
    <div style="background-color: ${bg}; border: 1px solid ${border}; border-radius: 8px; padding: 16px 20px; margin: 16px 0;">
      <p style="margin: 0; font-size: 14px; color: ${text}; line-height: 1.5;">
        ${content}
      </p>
    </div>
  `;
}

/**
 * Creates a key-value details table
 */
export function createDetailsTable(items: Array<{ label: string; value: string }>): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.surface}; border-radius: 8px; overflow: hidden; margin: 16px 0;">
      ${items.map((item, index) => `
        <tr>
          <td style="padding: 12px 16px; font-size: 14px; color: ${COLORS.textSecondary}; width: 40%; border-bottom: ${index < items.length - 1 ? `1px solid ${COLORS.border}` : 'none'};">
            ${item.label}
          </td>
          <td style="padding: 12px 16px; font-size: 14px; color: ${COLORS.text}; font-weight: 500; border-bottom: ${index < items.length - 1 ? `1px solid ${COLORS.border}` : 'none'};">
            ${item.value}
          </td>
        </tr>
      `).join('')}
    </table>
  `;
}

/**
 * Creates a styled paragraph
 */
export function createParagraph(text: string): string {
  return `<p style="margin: 0 0 16px 0; font-size: 16px; color: ${COLORS.text}; line-height: 1.6;">${text}</p>`;
}

/**
 * Creates a greeting line
 */
export function createGreeting(name?: string): string {
  const greeting = name ? `Hi ${name},` : 'Hi there,';
  return `<p style="margin: 0 0 16px 0; font-size: 16px; color: ${COLORS.text}; line-height: 1.6;">${greeting}</p>`;
}

/**
 * Creates a divider line
 */
export function createDivider(): string {
  return `<hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 24px 0;" />`;
}

/**
 * Creates a button (for inline use in content)
 */
export function createButton(text: string, url: string, variant: 'primary' | 'secondary' | 'outline' = 'primary'): string {
  const styles = {
    primary: `background-color: ${COLORS.primary}; color: #ffffff; border: none;`,
    secondary: `background-color: ${COLORS.textSecondary}; color: #ffffff; border: none;`,
    outline: `background-color: transparent; color: ${COLORS.primary}; border: 2px solid ${COLORS.primary};`,
  };

  return `
    <a href="${url}" target="_blank" style="display: inline-block; ${styles[variant]} text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; text-align: center;">
      ${text}
    </a>
  `;
}

/**
 * Creates a row of buttons
 */
export function createButtonRow(buttons: Array<{ text: string; url: string; variant?: 'primary' | 'secondary' | 'outline' }>): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 16px 0;">
      <tr>
        ${buttons.map((btn, i) => `
          <td style="padding-right: ${i < buttons.length - 1 ? '12px' : '0'};">
            ${createButton(btn.text, btn.url, btn.variant || 'primary')}
          </td>
        `).join('')}
      </tr>
    </table>
  `;
}

export const emailTemplate = {
  wrap: wrapEmailTemplate,
  infoBox: createInfoBox,
  detailsTable: createDetailsTable,
  paragraph: createParagraph,
  greeting: createGreeting,
  divider: createDivider,
  button: createButton,
  buttonRow: createButtonRow,
  colors: COLORS,
};
