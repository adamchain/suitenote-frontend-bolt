import dotenv from 'dotenv';
import path from 'path';

// Load .env from packages/api directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  // Server
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),
  apiUrl: process.env.API_URL || 'http://localhost:3001',
  webUrl: process.env.WEB_APP_URL || 'http://localhost:3000',

  // Database
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/standard_software',

  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production',
    accessTokenExpiry: '1h',   // Short-lived access token (1 hour)
    refreshTokenExpiry: '7d',  // Refresh token valid for 7 days
  },

  // Session
  session: {
    inactivityTimeoutMinutes: parseInt(process.env.SESSION_INACTIVITY_TIMEOUT || '30', 10), // Auto-logout after 30 min inactivity
  },

  // SendGrid (legacy)
  sendgrid: {
    apiKey: process.env.SENDGRID_API_KEY || '',
    fromEmail: process.env.SENDGRID_FROM_EMAIL || 'noreply@example.com',
  },

  // Postmark (Email)
  postmark: {
    serverToken: process.env.POSTMARK_SERVER_TOKEN || '',
    fromEmail: process.env.POSTMARK_FROM_EMAIL || 'adam@recordedmail.com',
  },

  // Twilio
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
    verifyServiceSid: process.env.TWILIO_VERIFY_SERVICE_SID || '',
  },

  // Stripe
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    subscriptionWebhookSecret: process.env.STRIPE_SUBSCRIPTION_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    // Price IDs (set after running setupStripeProducts.ts)
    prices: {
      launch: {
        monthly: process.env.STRIPE_PRICE_LAUNCH_MONTHLY || '',
        annual: process.env.STRIPE_PRICE_LAUNCH_ANNUAL || '',
      },
      business: {
        monthly: process.env.STRIPE_PRICE_BUSINESS_MONTHLY || '',
        annual: process.env.STRIPE_PRICE_BUSINESS_ANNUAL || '',
      },
      enterprise: {
        monthly: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY || '',
        annual: process.env.STRIPE_PRICE_ENTERPRISE_ANNUAL || '',
      },
    },
  },

  // DocuSeal (e-signatures)
  docuseal: {
    apiKey: process.env.DOCUSEAL_API_KEY || '7dHGQnacgeNvUtgiuWH8T6o8YdoFRFbXsNjjYPUiYEv',
    baseUrl: process.env.DOCUSEAL_BASE_URL || 'https://api.docuseal.com',
  },

  // Google Cloud Storage
  gcs: {
    projectId: process.env.GCS_PROJECT_ID || 'superb-leaf-486816-p7',
    bucketName: process.env.GCS_BUCKET_NAME || 'suitenote-feb2026',
    privateKey: process.env.GCS_PRIVATE_KEY || '',
    clientEmail: process.env.GCS_CLIENT_EMAIL || '',
  },

  // QuickBooks
  quickbooks: {
    clientId: process.env.QUICKBOOKS_CLIENT_ID || '',
    clientSecret: process.env.QUICKBOOKS_CLIENT_SECRET || '',
    redirectUri: process.env.QUICKBOOKS_REDIRECT_URI || '',
    environment: (process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox') as 'sandbox' | 'production',
  },

  // Google OAuth (Gmail)
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/api/v1/email/google/callback',
    calendarRedirectUri: process.env.GOOGLE_CALENDAR_REDIRECT_URI || 'http://localhost:3001/api/v1/calendar/google/callback',
  },

  // CORS
  cors: {
    origins: [
      process.env.WEB_APP_URL || 'http://localhost:3000',
      process.env.PORTAL_APP_URL || 'http://localhost:3002',
      // Also allow Railway domains
      ...(process.env.RAILWAY_PUBLIC_DOMAIN ? [`https://${process.env.RAILWAY_PUBLIC_DOMAIN}`] : []),
      // Extra origins (comma-separated), e.g. https://www.suitenote.com,https://suitenote.com
      ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean) : []),
    ].filter(Boolean) as string[],
  },
};

// Validate required config in production
export function validateConfig(): void {
  if (config.env === 'production') {
    const required = [
      'JWT_SECRET',
      'JWT_REFRESH_SECRET',
      'MONGODB_URI',
    ];

    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
      console.error(`WARNING: Missing required environment variables: ${missing.join(', ')}`);
      console.error('The application may not function correctly without these variables.');
      // Don't throw - let the app start for health checks
    }
  }
}
