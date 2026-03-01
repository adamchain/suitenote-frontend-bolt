/**
 * Custom Express server for serving the SPA with OG meta tag support.
 *
 * This server:
 * 1. Serves static files from packages/web/dist
 * 2. Detects social media crawlers accessing /forms/public/:orgId/:formId
 * 3. Redirects crawlers to the API's /og endpoint for proper meta tags
 * 4. Serves index.html for all other routes (SPA fallback)
 */
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || '4173';
const distPath = path.join(process.cwd(), 'packages/web/dist');
const apiUrl = process.env.VITE_API_URL || process.env.API_URL || 'https://api.suitenote.com';

// List of known social media crawler user agents
const crawlerUserAgents = [
  'facebookexternalhit',
  'Facebot',
  'Twitterbot',
  'LinkedInBot',
  'Pinterest',
  'Slackbot',
  'WhatsApp',
  'TelegramBot',
  'Discordbot',
  'Googlebot',
  'bingbot',
  'Applebot',
  'Embedly',
  'outbrain',
  'vkShare',
  'W3C_Validator',
  'redditbot',
  'Mediapartners-Google',
];

// Check if the request is from a social media crawler
function isCrawler(userAgent) {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return crawlerUserAgents.some(crawler => ua.includes(crawler.toLowerCase()));
}

// Handle /forms/public/:organizationId/:formId routes
app.get('/forms/public/:organizationId/:formId', (req, res, next) => {
  const userAgent = req.headers['user-agent'] || '';

  if (isCrawler(userAgent)) {
    // Redirect crawlers to the API's OG endpoint
    const ogUrl = `${apiUrl}/api/v1/public/forms/${req.params.organizationId}/${req.params.formId}/og`;
    console.log(`[Crawler detected] Redirecting ${userAgent.substring(0, 50)} to ${ogUrl}`);
    return res.redirect(302, ogUrl);
  }

  // For regular users, serve the SPA
  next();
});

// Serve static files with proper caching
app.use(express.static(distPath, {
  maxAge: '1y',
  etag: true,
  index: false, // Don't serve index.html for directory requests
  setHeaders: (res, filePath) => {
    // Set no-cache for HTML files
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// SPA fallback - serve index.html for all non-file routes
app.get('*', (req, res) => {
  const requestPath = req.path;

  // Don't serve index.html for asset requests (js, css, images, etc.)
  // These should 404 if they don't exist (e.g., old chunks after deployment)
  const assetExtensions = ['.js', '.css', '.map', '.json', '.woff', '.woff2', '.ttf', '.eot', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp'];
  const isAssetRequest = assetExtensions.some(ext => requestPath.endsWith(ext));

  if (isAssetRequest) {
    // Return 404 for missing assets instead of index.html
    // This prevents the "MIME type text/html" error for missing chunks
    return res.status(404).send('Asset not found');
  }

  const indexPath = path.join(distPath, 'index.html');

  if (fs.existsSync(indexPath)) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Not found');
  }
});

const server = app.listen(port, () => {
  console.log(`
========================================
  Suitenote Web Server
========================================
  Port: ${port}
  Static files: ${distPath}
  API URL: ${apiUrl}
  OG redirect enabled for crawlers
========================================
  `);
});

// Graceful shutdown handlers
function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });

  // Force exit after 10 seconds
  setTimeout(() => {
    console.log('Forcing exit after timeout');
    process.exit(0);
  }, 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
