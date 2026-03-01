import { Helmet } from 'react-helmet-async';

interface PageMetaProps {
  title: string;
  description: string;
  image?: string; // Path like "/share-images/about.png" or full URL
  url?: string;   // Auto-detected from window.location if not provided
  type?: string;  // Defaults to 'website'
}

const BASE_URL = 'https://www.suitenote.com';
const DEFAULT_IMAGE = '/share-image.png';

export function PageMeta({
  title,
  description,
  image,
  url,
  type = 'website'
}: PageMetaProps) {
  // Build full image URL
  const imagePath = image || DEFAULT_IMAGE;
  const fullImage = imagePath.startsWith('http')
    ? imagePath
    : `${BASE_URL}${imagePath}`;

  // Build full page URL
  const fullUrl = url || (typeof window !== 'undefined' ? window.location.href : BASE_URL);

  // Build title (append Suitenote if not already included)
  const fullTitle = title.includes('Suitenote') ? title : `${title} | Suitenote`;

  return (
    <Helmet>
      {/* Page title */}
      <title>{fullTitle}</title>
      <meta name="description" content={description} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={fullImage} />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={fullUrl} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={fullImage} />
    </Helmet>
  );
}
