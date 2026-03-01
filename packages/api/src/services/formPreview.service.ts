import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { storageService } from './storage.service';
import type { FormSchemaDoc, FormFieldDefinition } from '../models/schemas/formSchema.schema';
import type { ReactNode } from 'react';

// Cache for the font
let fontCache: ArrayBuffer | null = null;

async function loadFont(): Promise<ArrayBuffer> {
  if (fontCache) return fontCache;

  // Fetch Inter font from Google Fonts CDN
  const response = await fetch(
    'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hjp-Ek-_EeA.woff'
  );
  fontCache = await response.arrayBuffer();
  return fontCache;
}

interface FormPreviewOptions {
  form: FormSchemaDoc;
  organizationName?: string;
  logoUrl?: string;
  width?: number;
  height?: number;
}

// Helper to create React-like elements for Satori
function h(
  type: string,
  props: Record<string, unknown> | null,
  ...children: (ReactNode | string | null | undefined)[]
): ReactNode {
  return {
    type,
    props: {
      ...props,
      children: children.length === 1 ? children[0] : children.filter(Boolean),
    },
  } as unknown as ReactNode;
}

function getPlaceholderForType(type: string): string {
  switch (type) {
    case 'email':
      return 'email@example.com';
    case 'phone':
      return '(555) 555-5555';
    case 'date':
      return 'Select a date';
    case 'datetime':
      return 'Select date and time';
    case 'number':
      return 'Enter a number';
    case 'textarea':
      return 'Enter your message...';
    case 'select':
      return 'Select an option';
    case 'multiselect':
      return 'Select options';
    case 'checkbox':
      return 'Check to confirm';
    case 'signature':
      return 'Sign here';
    case 'file':
      return 'Upload a file';
    default:
      return 'Enter your response';
  }
}

function renderField(field: FormFieldDefinition): ReactNode {
  return h(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      },
    },
    // Field label
    h(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        },
      },
      h(
        'span',
        {
          style: {
            fontSize: '14px',
            fontWeight: 500,
            color: '#374151',
          },
        },
        field.label
      ),
      field.required
        ? h(
            'span',
            {
              style: {
                fontSize: '14px',
                color: '#ef4444',
              },
            },
            '*'
          )
        : null
    ),
    // Field input placeholder
    h(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          padding: '12px 16px',
          background: '#f9fafb',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          minHeight: field.type === 'textarea' ? '80px' : '44px',
        },
      },
      h(
        'span',
        {
          style: {
            fontSize: '14px',
            color: '#9ca3af',
          },
        },
        field.placeholder || getPlaceholderForType(field.type)
      )
    )
  );
}

/**
 * Generate a preview image for a form
 * Returns the URL of the uploaded image
 */
export async function generateFormPreviewImage(options: FormPreviewOptions): Promise<string> {
  const { form, organizationName, logoUrl, width = 1200, height = 630 } = options;

  // Load font
  const fontData = await loadFont();

  // Get first 4 fields for preview
  const previewFields = [...form.fields]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 4);

  // Build the element tree
  const element = h(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: 'linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 50%, #d5dbe3 100%)',
        padding: '48px',
        fontFamily: 'Inter',
      },
    },
    // Header with org info
    h(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          marginBottom: '24px',
        },
      },
      logoUrl
        ? h('img', {
            src: logoUrl,
            style: {
              height: '40px',
              width: 'auto',
            },
          })
        : null,
      organizationName
        ? h(
            'span',
            {
              style: {
                fontSize: '16px',
                color: '#6b7280',
                fontWeight: 500,
                textTransform: 'uppercase' as const,
                letterSpacing: '0.05em',
              },
            },
            organizationName
          )
        : null
    ),
    // Form card
    h(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          background: 'white',
          borderRadius: '24px',
          padding: '40px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)',
          border: '1px solid rgba(0, 0, 0, 0.05)',
        },
      },
      // Form title
      h(
        'div',
        {
          style: {
            fontSize: '36px',
            fontWeight: 700,
            color: '#111827',
            marginBottom: form.description ? '12px' : '32px',
          },
        },
        form.name
      ),
      // Form description
      form.description
        ? h(
            'div',
            {
              style: {
                fontSize: '18px',
                color: '#6b7280',
                marginBottom: '32px',
                lineHeight: 1.5,
              },
            },
            form.description.length > 120
              ? form.description.substring(0, 117) + '...'
              : form.description
          )
        : null,
      // Preview fields
      h(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          },
        },
        ...previewFields.map(renderField)
      ),
      // More fields indicator
      form.fields.length > 4
        ? h(
            'div',
            {
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: '16px',
                padding: '8px',
              },
            },
            h(
              'span',
              {
                style: {
                  fontSize: '14px',
                  color: '#9ca3af',
                },
              },
              `+ ${form.fields.length - 4} more fields`
            )
          )
        : null
    ),
    // Footer with Suitenote branding
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'center',
          marginTop: '24px',
        },
      },
      h(
        'span',
        {
          style: {
            fontSize: '14px',
            color: '#9ca3af',
          },
        },
        'Powered by Suitenote'
      )
    )
  );

  // Generate SVG using satori
  const svg = await satori(element, {
    width,
    height,
    fonts: [
      {
        name: 'Inter',
        data: fontData,
        weight: 400,
        style: 'normal',
      },
      {
        name: 'Inter',
        data: fontData,
        weight: 500,
        style: 'normal',
      },
      {
        name: 'Inter',
        data: fontData,
        weight: 700,
        style: 'normal',
      },
    ],
  });

  // Convert SVG to PNG
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: width,
    },
  });
  const pngData = resvg.render();
  const pngBuffer = pngData.asPng();

  // Upload to storage using the storage service (handles Firebase Storage properly)
  const fileName = `${form._id}-${Date.now()}.png`;
  const result = await storageService.uploadBuffer(
    pngBuffer,
    fileName,
    {
      folder: `form-previews/${form.organizationId}`,
      contentType: 'image/png',
      makePublic: true,
    }
  );

  return result.publicUrl;
}

export const formPreviewService = {
  generateFormPreviewImage,
};
