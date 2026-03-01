import { useMemo, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';

interface EmailContentProps {
  html?: string;
  text?: string;
  className?: string;
  variant?: 'inbound' | 'outbound';
}

/**
 * Clean up text content from email to be more readable
 */
function cleanTextContent(text: string): string {
  return text
    // Remove image alt text patterns like "[image: description]" or "Header profile photo"
    .replace(/\[image:[^\]]*\]/gi, '')
    .replace(/\[cid:[^\]]*\]/gi, '')
    // Remove common email image alt text patterns
    .replace(/^(Header|Footer|Logo|Profile|Avatar|Banner|Icon)\s*(photo|image|picture|icon)?\s*$/gim, '')
    // Clean up excessive whitespace
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Safe email content renderer with dark mode support.
 * - Sanitizes HTML to prevent XSS attacks
 * - Forces light text colors in dark mode by overriding inline styles
 * - Falls back to text content if no HTML available
 */
export function EmailContent({ html, text, className = '', variant = 'inbound' }: EmailContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  const sanitizedHtml = useMemo(() => {
    if (!html) return null;

    // Configure DOMPurify to allow safe email HTML
    const clean = DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'div', 'span', 'a', 'b', 'strong', 'i', 'em', 'u',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
        'table', 'thead', 'tbody', 'tr', 'td', 'th',
        'img', 'hr',
      ],
      ALLOWED_ATTR: [
        'href', 'src', 'alt', 'title', 'class', 'id',
        'target', 'rel', 'width', 'height',
        // Allow some style but we'll override colors
        'style',
      ],
      // Open links in new tab for safety
      ADD_ATTR: ['target'],
      ALLOW_DATA_ATTR: false,
    });

    // Add target="_blank" to all links
    const withTargetLinks = clean.replace(
      /<a\s+([^>]*?)>/gi,
      (match, attrs) => {
        if (!attrs.includes('target=')) {
          return `<a ${attrs} target="_blank" rel="noopener noreferrer">`;
        }
        return match;
      }
    );

    return withTargetLinks;
  }, [html]);

  // Handle broken images by hiding them
  useEffect(() => {
    if (!contentRef.current) return;

    const images = contentRef.current.querySelectorAll('img');
    images.forEach((img) => {
      // Hide images that fail to load
      img.onerror = () => {
        img.style.display = 'none';
      };
      // Also hide tiny tracking pixels
      img.onload = () => {
        if (img.naturalWidth <= 1 || img.naturalHeight <= 1) {
          img.style.display = 'none';
        }
      };
    });
  }, [sanitizedHtml]);

  if (!sanitizedHtml && !text) {
    return <p className="text-sm text-muted-foreground italic">(No content)</p>;
  }

  if (!sanitizedHtml) {
    // Clean up the text content for better readability
    const cleanedText = cleanTextContent(text || '');
    if (!cleanedText) {
      return <p className="text-sm text-muted-foreground italic">(No content)</p>;
    }
    return (
      <p className={`text-sm whitespace-pre-wrap ${className}`}>
        {cleanedText}
      </p>
    );
  }

  // The CSS class 'email-content' handles dark mode overrides
  return (
    <div
      ref={contentRef}
      className={`email-content text-sm ${className}`}
      data-variant={variant}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
}

/**
 * CSS styles to be added to global styles (or use Tailwind @apply).
 * These force light text colors in dark mode email content.
 *
 * Add this to your global CSS:
 *
 * .email-content {
 *   // Force readable text in dark mode
 *   color: inherit;
 * }
 * .email-content * {
 *   color: inherit !important;
 *   background-color: transparent !important;
 * }
 * .email-content a {
 *   color: #60a5fa !important; // blue-400
 *   text-decoration: underline;
 * }
 * .email-content[data-variant="outbound"] * {
 *   color: inherit !important;
 * }
 */
