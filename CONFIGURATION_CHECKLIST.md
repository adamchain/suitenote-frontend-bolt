# Suitenote Configuration Checklist

This document outlines all features and integrations that require configuration, their current status, and setup instructions.

---

## Table of Contents

1. [Core Infrastructure](#core-infrastructure)
2. [Authentication & Security](#authentication--security)
3. [Email Services](#email-services)
4. [SMS Services](#sms-services)
5. [Payment Processing](#payment-processing)
6. [File Storage](#file-storage)
7. [E-Signatures](#e-signatures)
8. [Google Integrations](#google-integrations)
9. [Accounting Integration](#accounting-integration)
10. [AI Features](#ai-features)
11. [Webhooks & Callbacks](#webhooks--callbacks)
12. [Deployment & CORS](#deployment--cors)
13. [Background Jobs](#background-jobs)
14. [Known TODOs & Incomplete Features](#known-todos--incomplete-features)
15. [Portal Package](#portal-package)

---

## Core Infrastructure

### MongoDB Database
| Item | Status | Required |
|------|--------|----------|
| `MONGODB_URI` | Needs production setup | **Yes** |

**Setup:**
- Production requires MongoDB Atlas or self-hosted MongoDB cluster
- Ensure connection string includes authentication credentials
- Set up database indexes for performance (auto-created by Mongoose)

### Redis Cache
| Item | Status | Required |
|------|--------|----------|
| `REDIS_URL` | Optional | No |

**Notes:**
- App runs without Redis (graceful degradation)
- Required for job queue (BullMQ) if background job scaling is needed
- Caching layer for improved performance

---

## Authentication & Security

### JWT Configuration
| Item | Status | Required |
|------|--------|----------|
| `JWT_SECRET` | Needs unique production value | **Yes** |
| `JWT_REFRESH_SECRET` | Needs unique production value | **Yes** |

**Setup:**
```bash
# Generate secure secrets
openssl rand -base64 64
```

**Current Settings (in code):**
- Access token expiry: 7 days
- Refresh token expiry: 30 days

---

## Email Services

### Postmark (Primary Email Provider)
| Item | Status | Required |
|------|--------|----------|
| `POSTMARK_SERVER_TOKEN` | Configured (check if production key) | **Yes** for email |
| `POSTMARK_FROM_EMAIL` | Set to `adam@recordedmail.com` | **Yes** |

**Configuration Needed:**
1. [ ] Verify Postmark server token is for production
2. [ ] Update `POSTMARK_FROM_EMAIL` to production sender domain
3. [ ] Configure Postmark sender signatures (verify domain)
4. [ ] Set up email authentication (SPF, DKIM, DMARC)

**Features Using Postmark:**
- User notifications
- Invoice emails
- Appointment reminders
- Broadcast campaigns
- Workflow automation emails

### SendGrid (Legacy - Optional)
| Item | Status | Required |
|------|--------|----------|
| `SENDGRID_API_KEY` | Not configured | No |
| `SENDGRID_FROM_EMAIL` | Not configured | No |

**Note:** SendGrid is marked as legacy. Postmark is the primary provider.

---

## SMS Services

### Twilio
| Item | Status | Required |
|------|--------|----------|
| `TWILIO_ACCOUNT_SID` | Needs configuration | For SMS features |
| `TWILIO_AUTH_TOKEN` | Needs configuration | For SMS features |
| `TWILIO_PHONE_NUMBER` | Needs configuration | For SMS features |
| `TWILIO_VERIFY_SERVICE_SID` | Needs configuration | For phone OTP |

**Configuration Needed:**
1. [ ] Create Twilio account
2. [ ] Purchase phone number for SMS
3. [ ] Set up Twilio Verify service for OTP
4. [ ] Configure environment variables

**Features Using Twilio:**
- SMS notifications
- Phone OTP authentication
- Appointment reminders via SMS
- Broadcast SMS campaigns

**Fallback Behavior:** When not configured, SMS operations log to console but don't send.

---

## Payment Processing

### Stripe
| Item | Status | Required |
|------|--------|----------|
| `STRIPE_SECRET_KEY` | Needs configuration | For payments |
| `STRIPE_WEBHOOK_SECRET` | Needs configuration | For payment webhooks |
| `STRIPE_PUBLISHABLE_KEY` | Not in env example | For frontend |

**Configuration Needed:**
1. [ ] Create Stripe account (or use existing)
2. [ ] Get API keys from Stripe Dashboard
3. [ ] Set up webhook endpoint in Stripe Dashboard
4. [ ] Configure webhook events to listen for:
   - `checkout.session.completed`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`

**Webhook URL:** `https://your-api-domain.com/api/v1/stripe/webhook`

**Features Using Stripe:**
- Invoice payments via portal
- Stripe Checkout sessions
- Payment Intent (embedded payments)
- Multi-tenant: Orgs can connect their own Stripe accounts

**Frontend Configuration:**
- Add `STRIPE_PUBLISHABLE_KEY` to frontend env

---

## File Storage

### Google Cloud Storage
| Item | Status | Required |
|------|--------|----------|
| `GCS_PROJECT_ID` | Set to `superb-leaf-486816-p7` | **Yes** for files |
| `GCS_BUCKET_NAME` | Set to `suitenote-feb2026` | **Yes** |
| `GCS_PRIVATE_KEY` | Needs configuration | **Yes** |
| `GCS_CLIENT_EMAIL` | Needs configuration | **Yes** |

**Configuration Needed:**
1. [ ] Create GCP project (or verify existing)
2. [ ] Create Cloud Storage bucket
3. [ ] Create service account with Storage Object Admin role
4. [ ] Generate service account key (JSON)
5. [ ] Extract `private_key` and `client_email` from JSON
6. [ ] Set up CORS for bucket (for direct uploads)
7. [ ] Configure bucket lifecycle rules (optional)

**Features Using GCS:**
- File uploads
- Document storage
- E-signature document storage
- Profile images

---

## E-Signatures

### DocuSeal
| Item | Status | Required |
|------|--------|----------|
| `DOCUSEAL_API_KEY` | Configured (hardcoded default) | For e-signatures |
| `DOCUSEAL_BASE_URL` | Set to `https://api.docuseal.com` | **Yes** |

**Current Configuration:**
- API key appears hardcoded in config (should be env var)
- Using DocuSeal cloud API

**Configuration Needed:**
1. [ ] Verify DocuSeal API key is for production account
2. [ ] Move hardcoded API key to environment variable
3. [ ] Set up DocuSeal webhook for completion events
4. [ ] Configure DocuSeal branding (optional)

**Webhook URL:** `https://your-api-domain.com/api/v1/docuseal/webhook` (needs route creation)

**Features Using DocuSeal:**
- Document templates
- Signature requests
- Embedded signing
- Submission tracking

---

## Google Integrations

### Gmail OAuth
| Item | Status | Required |
|------|--------|----------|
| `GOOGLE_CLIENT_ID` | Needs configuration | For Gmail integration |
| `GOOGLE_CLIENT_SECRET` | Needs configuration | For Gmail integration |
| `GOOGLE_REDIRECT_URI` | Default: `http://localhost:3001/api/v1/email/google/callback` | **Yes** |

**Configuration Needed:**
1. [ ] Create Google Cloud project
2. [ ] Enable Gmail API
3. [ ] Configure OAuth consent screen
4. [ ] Create OAuth 2.0 credentials (Web application)
5. [ ] Add authorized redirect URIs:
   - Development: `http://localhost:3001/api/v1/email/google/callback`
   - Production: `https://your-api-domain.com/api/v1/email/google/callback`
6. [ ] Request production verification (for > 100 users)

**OAuth Scopes Used:**
- `https://www.googleapis.com/auth/gmail.modify`
- `https://www.googleapis.com/auth/userinfo.email`
- `openid`

**Features Using Gmail:**
- Email sync
- Send emails via Gmail
- Thread management
- Contact email history

**Known TODO:**
- Token revocation on disconnect not implemented (line 187 in googleEmail.routes.ts)

---

## Accounting Integration

### QuickBooks
| Item | Status | Required |
|------|--------|----------|
| `QUICKBOOKS_CLIENT_ID` | Needs configuration | For QuickBooks |
| `QUICKBOOKS_CLIENT_SECRET` | Needs configuration | For QuickBooks |
| `QUICKBOOKS_REDIRECT_URI` | Needs configuration | For QuickBooks |
| `QUICKBOOKS_ENVIRONMENT` | Default: `sandbox` | Set to `production` for live |

**Configuration Needed:**
1. [ ] Create Intuit Developer account
2. [ ] Create app in developer portal
3. [ ] Get OAuth credentials
4. [ ] Set up redirect URI in Intuit dashboard
5. [ ] Configure production environment when ready

**Features Using QuickBooks:**
- Profit & Loss reports
- Balance Sheet reports
- Cash Flow reports
- Accounts Receivable/Payable aging
- Invoice sync
- Bill tracking

---

## AI Features

### OpenAI
| Item | Status | Required |
|------|--------|----------|
| `OPENAI_API_KEY` | Optional (empty default) | For AI features |
| `OPENAI_MODEL` | Default: `gpt-4o` | Optional |

**Configuration Needed:**
1. [ ] Create OpenAI account
2. [ ] Generate API key
3. [ ] Set usage limits/billing

**Features Using OpenAI:**
- AI chat/assistant
- Setup assistance
- (Potentially more AI features)

---

## Webhooks & Callbacks

### Postmark Webhooks
**Webhook URL:** `https://your-api-domain.com/api/v1/webhooks/postmark`

**Events to Configure:**
- [ ] Delivery
- [ ] Open
- [ ] Click
- [ ] Bounce
- [ ] SpamComplaint

**Inbound Email Webhook:** `https://your-api-domain.com/api/v1/webhooks/postmark/inbound`

**Configuration Needed:**
1. [ ] Go to Postmark dashboard → Servers → Streams → Webhooks
2. [ ] Add webhook URL
3. [ ] Select events to track
4. [ ] For inbound: Configure inbound domain processing

### Stripe Webhooks
**Webhook URL:** `https://your-api-domain.com/api/v1/stripe/webhook`

**Events to Configure:**
- [ ] `checkout.session.completed`
- [ ] `payment_intent.succeeded`
- [ ] `payment_intent.payment_failed`

### DocuSeal Webhooks
**Status:** Route may need to be created

**Events to Handle:**
- `submission.completed`
- `submission.expired`
- `submitter.completed`
- `submitter.opened`

---

## Deployment & CORS

### Environment URLs
| Item | Current Value | Production Value |
|------|---------------|------------------|
| `NODE_ENV` | `development` | `production` |
| `PORT` | `3001` | As needed |
| `API_URL` | `http://localhost:3001` | Production API URL |
| `WEB_APP_URL` | `http://localhost:3000` | Production Web URL |
| `PORTAL_APP_URL` | `http://localhost:3002` | Production Portal URL |

### CORS Configuration
| Item | Status | Required |
|------|--------|----------|
| `CORS_ORIGINS` | Not set (uses defaults) | Production domains |
| `RAILWAY_PUBLIC_DOMAIN` | Auto-detected on Railway | Automatic |

**Configuration Needed:**
1. [ ] Set `WEB_APP_URL` to production frontend URL
2. [ ] Set `PORTAL_APP_URL` to production portal URL
3. [ ] Add any additional origins to `CORS_ORIGINS` (comma-separated)

### Railway Deployment
**Files:**
- `railway-api.toml` - API service config
- `railway-web.toml` - Web service config
- `nixpacks.toml` - Build environment

**Configuration Needed:**
1. [ ] Set all environment variables in Railway dashboard
2. [ ] Configure custom domains
3. [ ] Set up health check monitoring

---

## Background Jobs

### Scheduler (Cron Jobs)
| Job | Frequency | Status |
|-----|-----------|--------|
| Scheduled Campaigns | Every 1 minute | Active |
| Overdue Invoices | Every 15 minutes | Active |
| Scheduled Workflows | Every 5 minutes | Active |
| Workflow Steps | Every 30 seconds | Active |
| Contact Imports | Every 5 seconds | Active |
| Appointment Reminders | Every 15 minutes | Active |

**No additional configuration needed** - Jobs start automatically with the API server.

---

## Known TODOs & Incomplete Features

### Code TODOs Found:

1. **Tax Calculation** (`appointment.service.ts:166`)
   - Tax amount hardcoded to 0
   - Needs: Organization tax settings configuration

2. **Follow-up Emails** (`appointment.service.ts:625`)
   - Follow-up email job queue not implemented
   - Needs: Email queue implementation

3. **Workflow Triggers** (`forms.service.ts:429`)
   - Form submission workflow triggers not implemented
   - Needs: Workflow automation on form submit

4. **Utilization Rate** (`serviceProvider.service.ts:493`)
   - Service provider utilization hardcoded to 0
   - Needs: Calculation based on working hours

5. **Google Token Revocation** (`googleEmail.routes.ts:187`)
   - Disconnect doesn't revoke Google token
   - Needs: Token revocation API call

### Features Needing Attention:

| Feature | Status | Notes |
|---------|--------|-------|
| Tax configuration | Not implemented | Hardcoded to 0 |
| Follow-up emails | Not implemented | Queue job needed |
| Form → Workflow triggers | Not implemented | Automation gap |
| Provider utilization | Not implemented | Analytics gap |
| Google token revocation | Not implemented | Security concern |

---

## Portal Package

### Status: Placeholder

The `packages/portal` directory exists but appears minimal:
- Contains basic `src/` directory
- No package.json visible in scan
- Frontend is handling portal via `/portal/*` routes

**Configuration Needed:**
1. [ ] Determine if separate portal build is needed
2. [ ] If yes, set up portal package.json
3. [ ] Configure portal deployment

---

## Configuration Priority Checklist

### Critical (Required for basic operation):
- [ ] `MONGODB_URI` - Production database
- [ ] `JWT_SECRET` - Unique production value
- [ ] `JWT_REFRESH_SECRET` - Unique production value
- [ ] `POSTMARK_SERVER_TOKEN` - Verify production key
- [ ] `POSTMARK_FROM_EMAIL` - Production domain
- [ ] `GCS_PRIVATE_KEY` - File storage
- [ ] `GCS_CLIENT_EMAIL` - File storage
- [ ] `WEB_APP_URL` - CORS/redirects
- [ ] `API_URL` - Self-reference

### High Priority (Core features):
- [ ] `STRIPE_SECRET_KEY` - Payments
- [ ] `STRIPE_WEBHOOK_SECRET` - Payment webhooks
- [ ] `DOCUSEAL_API_KEY` - Move to env var (currently hardcoded)
- [ ] Postmark webhook setup
- [ ] Stripe webhook setup

### Medium Priority (Enhanced features):
- [ ] `TWILIO_*` - SMS notifications
- [ ] `GOOGLE_*` - Gmail integration
- [ ] `QUICKBOOKS_*` - Accounting sync
- [ ] `OPENAI_API_KEY` - AI features

### Low Priority (Optional):
- [ ] `REDIS_URL` - Caching/job queue
- [ ] `SENDGRID_*` - Legacy email

---

## Environment Variable Template

```bash
# === REQUIRED ===
NODE_ENV=production
PORT=3001
API_URL=https://api.yourdomain.com

# Database
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/suitenote

# Authentication
JWT_SECRET=<generate-64-char-secret>
JWT_REFRESH_SECRET=<generate-64-char-secret>

# Email (Postmark)
POSTMARK_SERVER_TOKEN=<your-postmark-token>
POSTMARK_FROM_EMAIL=noreply@yourdomain.com

# File Storage (Google Cloud)
GCS_PROJECT_ID=your-project-id
GCS_BUCKET_NAME=your-bucket-name
GCS_PRIVATE_KEY=<service-account-private-key>
GCS_CLIENT_EMAIL=service-account@project.iam.gserviceaccount.com

# CORS / Frontend URLs
WEB_APP_URL=https://app.yourdomain.com
PORTAL_APP_URL=https://portal.yourdomain.com
CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# === HIGH PRIORITY ===
# Payments (Stripe)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PUBLISHABLE_KEY=pk_live_...

# E-Signatures (DocuSeal)
DOCUSEAL_API_KEY=<your-docuseal-api-key>
DOCUSEAL_BASE_URL=https://api.docuseal.com

# === MEDIUM PRIORITY ===
# SMS (Twilio)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
TWILIO_VERIFY_SERVICE_SID=

# Gmail Integration
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=https://api.yourdomain.com/api/v1/email/google/callback

# QuickBooks
QUICKBOOKS_CLIENT_ID=
QUICKBOOKS_CLIENT_SECRET=
QUICKBOOKS_REDIRECT_URI=https://api.yourdomain.com/api/v1/quickbooks/callback
QUICKBOOKS_ENVIRONMENT=production

# AI Features
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o

# === OPTIONAL ===
# Redis (for caching/job queue)
REDIS_URL=redis://...

# Legacy Email
SENDGRID_API_KEY=
SENDGRID_FROM_EMAIL=
```

---

## Next Steps

1. **Immediate:** Set up production database and authentication secrets
2. **This Week:** Configure email (Postmark domain verification) and file storage
3. **Before Launch:** Set up Stripe payments and webhooks
4. **Post-Launch:** Configure SMS, Gmail, QuickBooks, and AI features as needed
