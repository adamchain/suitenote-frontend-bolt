import { Link } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { PageMeta } from '../components/seo/PageMeta';

export default function PrivacyPage() {
  return (
    <div id="top" className="min-h-screen bg-black text-white">
      <PageMeta
        title="Privacy Policy"
        description="Learn how Suitenote protects your data and respects your privacy. Your business data belongs to you."
        image="/share-images/privacy.png"
      />
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors mb-10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <header className="mb-12">
          <h1 className="text-3xl font-semibold text-white tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-gray-500 mt-2">Suitenote, Inc. · Effective Date: February 2026</p>
        </header>

        <article className="prose prose-invert prose-sm max-w-none space-y-10">
          {/* Section 1 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">1. Overview</h2>
            <p className="text-gray-400 leading-relaxed">
              This Privacy Policy explains how <strong className="text-white">Suitenote, Inc.</strong> ("Suitenote," "we," "our," or "us") collects, uses, stores, shares, and protects information when you use the Suitenote website, platform, software, APIs, and related services (collectively, the "Service").
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              We respect your privacy and are committed to protecting your data. <strong className="text-white">Your business data belongs to you.</strong> We act as a data processor on your behalf for the Customer Data you store in our Service.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              By using the Service, you consent to the collection, use, and processing of your information as described in this Privacy Policy.
            </p>
          </section>

          {/* Section 2 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">2. Information We Collect</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.1 Account Information</h3>
            <p className="text-gray-400 leading-relaxed">When you create an account, we collect:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Email address</li>
              <li>Phone number (used for authentication via SMS OTP)</li>
              <li>First and last name</li>
              <li>Organization/company name</li>
              <li>Industry type</li>
              <li>Role within the organization</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.2 Customer Data (Provided by You)</h3>
            <p className="text-gray-400 leading-relaxed">
              You may upload, create, or store the following types of data in the Service ("Customer Data"):
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Contacts:</strong> Names, email addresses, phone numbers, physical addresses, custom fields, lifecycle states, tags, and notes</li>
              <li><strong className="text-gray-300">Documents & Files:</strong> Uploaded files (up to 50MB each), folder structures, document metadata, and file types</li>
              <li><strong className="text-gray-300">Messages:</strong> Email content, SMS content, in-app messages, message templates, and broadcast campaign data</li>
              <li><strong className="text-gray-300">Financial Data:</strong> Invoices, line items, payment records, quotes, and pricing information</li>
              <li><strong className="text-gray-300">Tasks:</strong> Task descriptions, due dates, assignments, notes, and completion status</li>
              <li><strong className="text-gray-300">Calendar Events:</strong> Appointments, event details, attendees, and scheduling data</li>
              <li><strong className="text-gray-300">Forms & Submissions:</strong> Form field data, intake submissions, and form responses</li>
              <li><strong className="text-gray-300">Workflows:</strong> Workflow configurations, trigger conditions, and automation rules</li>
              <li><strong className="text-gray-300">Custom Module Records:</strong> Data stored in custom modules you create</li>
              <li><strong className="text-gray-300">E-Signatures:</strong> Signed documents, signature audit trails, and submitter information</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              <strong className="text-white">We process Customer Data only to provide the Service.</strong> You retain full ownership of your Customer Data.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.3 Usage Information (Automatically Collected)</h3>
            <p className="text-gray-400 leading-relaxed">When you use the Service, we automatically collect:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>IP address</li>
              <li>Device type, operating system, and browser information</li>
              <li>Pages accessed and features used</li>
              <li>Session duration and timestamps</li>
              <li>Referral URLs and UTM parameters</li>
              <li>Error logs and performance data</li>
              <li>Login timestamps and activity logs</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.4 Communications Data</h3>
            <p className="text-gray-400 leading-relaxed">If you use our messaging features, we process:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Email addresses of senders and recipients</li>
              <li>Phone numbers for SMS communications</li>
              <li>Message content, subject lines, and body text</li>
              <li>Delivery status (sent, delivered, failed, bounced, read)</li>
              <li>Message timestamps and metadata</li>
              <li>External service IDs (Postmark, Twilio)</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3 text-sm">
              <em>Note: We do not listen to, transcribe, or analyze the content of your messages except as necessary to deliver them or diagnose delivery issues at your request.</em>
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.5 Payment Information</h3>
            <p className="text-gray-400 leading-relaxed">
              Payments are processed by our third-party payment processor, <strong className="text-white">Stripe</strong>. We receive and store:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Card brand (Visa, Mastercard, etc.)</li>
              <li>Last 4 digits of the card number</li>
              <li>Billing address (if provided)</li>
              <li>Payment transaction IDs</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              <strong className="text-white">We do not store full credit card numbers, CVV codes, or complete payment card data.</strong> All sensitive payment data is handled directly by Stripe in accordance with PCI-DSS requirements.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.6 Integration Data</h3>
            <p className="text-gray-400 leading-relaxed">If you connect third-party integrations, we may receive and store:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Google (Gmail, Calendar):</strong> OAuth tokens, email addresses, calendar events, and synced data</li>
              <li><strong className="text-gray-300">QuickBooks:</strong> OAuth tokens, realm ID, and financial data you choose to sync</li>
              <li><strong className="text-gray-300">Stripe:</strong> Account IDs and webhook data for payment processing</li>
              <li><strong className="text-gray-300">Twilio:</strong> Message delivery status and phone number verification data</li>
              <li><strong className="text-gray-300">DocuSeal:</strong> Document signing status and submitter information</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.7 Form Submission Data</h3>
            <p className="text-gray-400 leading-relaxed">For form submissions (including intake forms), we collect:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>All form field values submitted</li>
              <li>Submitter identification (contact, user, or external)</li>
              <li>IP address</li>
              <li>User agent (browser information)</li>
              <li>Referrer URL</li>
              <li>UTM parameters (source, medium, campaign)</li>
              <li>Submission timestamp</li>
            </ul>
          </section>

          {/* Section 3 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">3. How We Use Information</h2>
            <p className="text-gray-400 leading-relaxed">We use the information we collect to:</p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.1 Provide and Operate the Service</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Create and manage your account</li>
              <li>Authenticate users via phone OTP</li>
              <li>Store and process your Customer Data</li>
              <li>Execute workflows and automations you configure</li>
              <li>Send messages on your behalf via email and SMS</li>
              <li>Process payments and manage subscriptions</li>
              <li>Sync data with connected integrations</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.2 Improve and Develop the Service</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Analyze usage patterns to improve features</li>
              <li>Identify and fix bugs and performance issues</li>
              <li>Develop new features and functionality</li>
              <li>Conduct internal analytics and research</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.3 Communicate with You</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Send transactional emails (welcome, password reset, verification codes)</li>
              <li>Provide customer support</li>
              <li>Send service announcements and updates</li>
              <li>Notify you of security incidents or data breaches</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.4 Ensure Security and Compliance</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Detect and prevent fraud, abuse, and security threats</li>
              <li>Maintain audit logs for compliance and security purposes</li>
              <li>Enforce our Terms of Service and Acceptable Use Policy</li>
              <li>Comply with legal obligations and respond to lawful requests</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.5 What We Do NOT Do</h3>
            <p className="text-gray-400 leading-relaxed">
              <strong className="text-white">We do NOT:</strong>
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Sell your personal data or Customer Data to third parties</li>
              <li>Use your Customer Data for advertising purposes</li>
              <li>Share your data with advertisers or data brokers</li>
              <li>Train public AI models on your private Customer Data</li>
              <li>Access your data for reasons other than providing the Service (unless required by law or with your consent)</li>
            </ul>
          </section>

          {/* Section 4 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">4. AI Processing</h2>
            <p className="text-gray-400 leading-relaxed">
              Suitenote includes AI-assisted features powered by OpenAI and other AI providers. When you use AI features:
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.1 Data Processing</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Data you submit to AI features (prompts, messages, documents) may be sent to AI service providers</li>
              <li>AI processing is used to generate responses, suggestions, or content you request</li>
              <li>We use OpenAI's API with data privacy settings enabled where available</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.2 AI Training</h3>
            <p className="text-gray-400 leading-relaxed">
              <strong className="text-white">We do not use your private Customer Data to train public AI models.</strong> Your data is processed only to generate outputs for your specific requests.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.3 Third-Party AI Providers</h3>
            <p className="text-gray-400 leading-relaxed">
              Data sent to AI providers is subject to their privacy policies. We currently use:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">OpenAI:</strong> Subject to OpenAI's API data usage policy (no training on API data by default)</li>
            </ul>
          </section>

          {/* Section 5 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">5. Cookies and Tracking Technologies</h2>
            <p className="text-gray-400 leading-relaxed">We use cookies and similar technologies to:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Essential Cookies:</strong> Maintain login sessions and security tokens</li>
              <li><strong className="text-gray-300">Preference Cookies:</strong> Remember your settings and preferences</li>
              <li><strong className="text-gray-300">Security Cookies:</strong> Detect fraud and prevent unauthorized access</li>
              <li><strong className="text-gray-300">Analytics:</strong> Understand how users interact with the Service</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">5.1 Managing Cookies</h3>
            <p className="text-gray-400 leading-relaxed">
              You can disable cookies through your browser settings. However, disabling essential cookies may prevent the Service from functioning properly.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">5.2 Do Not Track</h3>
            <p className="text-gray-400 leading-relaxed">
              We do not currently respond to "Do Not Track" browser signals. We honor opt-out requests through account settings and direct requests.
            </p>
          </section>

          {/* Section 6 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">6. Data Sharing and Disclosure</h2>
            <p className="text-gray-400 leading-relaxed">
              We share data only in the following circumstances:
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.1 Service Providers</h3>
            <p className="text-gray-400 leading-relaxed">
              We share data with trusted third-party service providers who assist us in operating the Service:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Cloud Infrastructure:</strong> Google Cloud Platform (hosting and storage)</li>
              <li><strong className="text-gray-300">Email Delivery:</strong> Postmark (transactional and marketing emails)</li>
              <li><strong className="text-gray-300">SMS Delivery:</strong> Twilio (SMS messages and phone verification)</li>
              <li><strong className="text-gray-300">Payment Processing:</strong> Stripe (subscription billing and payments)</li>
              <li><strong className="text-gray-300">E-Signatures:</strong> DocuSeal (electronic signature services)</li>
              <li><strong className="text-gray-300">AI Services:</strong> OpenAI (AI-assisted features)</li>
              <li><strong className="text-gray-300">Database:</strong> MongoDB Atlas (data storage)</li>
              <li><strong className="text-gray-300">Caching:</strong> Redis (session management and caching)</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              These providers are contractually obligated to protect your data and use it only for the purposes we specify.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.2 Your Integrations</h3>
            <p className="text-gray-400 leading-relaxed">
              When you connect third-party integrations (Google, QuickBooks, etc.), data is shared with those services as necessary to provide the integration functionality you requested.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.3 Legal Requirements</h3>
            <p className="text-gray-400 leading-relaxed">We may disclose information when required to:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Comply with applicable laws, regulations, or legal processes</li>
              <li>Respond to valid subpoenas, court orders, or government requests</li>
              <li>Protect the rights, property, or safety of Suitenote, our users, or the public</li>
              <li>Enforce our Terms of Service or investigate potential violations</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.4 Business Transfers</h3>
            <p className="text-gray-400 leading-relaxed">
              In the event of a merger, acquisition, bankruptcy, or sale of assets, your data may be transferred to the acquiring entity. We will notify you of any such transfer and any choices you may have.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.5 With Your Consent</h3>
            <p className="text-gray-400 leading-relaxed">
              We may share data with third parties when you have given explicit consent.
            </p>

            <div className="mt-4 p-4 rounded-lg bg-green-500/10 border border-green-500/20">
              <p className="text-green-400 font-medium">We do NOT sell your personal data or Customer Data to advertisers, data brokers, or any third parties.</p>
            </div>
          </section>

          {/* Section 7 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">7. Data Retention</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.1 Active Accounts</h3>
            <p className="text-gray-400 leading-relaxed">
              We retain your data for as long as your account is active and as needed to provide the Service.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.2 Account Closure</h3>
            <p className="text-gray-400 leading-relaxed">Upon account termination:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Customer Data is retained for up to 60 days for potential recovery</li>
              <li>After the retention period, Customer Data is permanently deleted</li>
              <li>Some data may be retained longer as required by law (e.g., billing records, audit logs)</li>
              <li>Anonymized or aggregated data may be retained indefinitely for analytics</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.3 Backup Data</h3>
            <p className="text-gray-400 leading-relaxed">
              Backup copies of data may persist in our systems for a limited time after deletion for disaster recovery purposes.
            </p>
          </section>

          {/* Section 8 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">8. Data Security</h2>
            <p className="text-gray-400 leading-relaxed">
              We implement industry-standard security measures to protect your data:
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">8.1 Technical Safeguards</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Encryption in Transit:</strong> All data transmitted between your browser and our servers is encrypted using TLS/HTTPS</li>
              <li><strong className="text-gray-300">Encryption at Rest:</strong> Sensitive data is encrypted at rest in our databases</li>
              <li><strong className="text-gray-300">Password Security:</strong> Passwords are hashed using bcrypt with salt</li>
              <li><strong className="text-gray-300">OTP Security:</strong> One-time passwords are hashed and expire after use</li>
              <li><strong className="text-gray-300">Access Controls:</strong> Role-based access control (RBAC) with 40+ granular capabilities</li>
              <li><strong className="text-gray-300">Rate Limiting:</strong> Authentication endpoints are rate-limited to prevent abuse</li>
              <li><strong className="text-gray-300">Session Management:</strong> Automatic logout after 30 minutes of inactivity</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">8.2 Organizational Safeguards</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Limited employee access to production data</li>
              <li>Audit logging of all administrative actions</li>
              <li>Regular security reviews and updates</li>
              <li>Incident response procedures</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">8.3 Infrastructure Security</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Hosted on Google Cloud Platform with enterprise-grade security</li>
              <li>Regular backups and disaster recovery capabilities</li>
              <li>Infrastructure monitoring and alerting</li>
            </ul>

            <p className="text-gray-400 leading-relaxed mt-3 text-sm italic">
              No internet-based service can guarantee absolute security. While we implement robust security measures, you should also take steps to protect your account credentials and data.
            </p>
          </section>

          {/* Section 9 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">9. Your Rights and Choices</h2>
            <p className="text-gray-400 leading-relaxed">
              Depending on your jurisdiction, you may have the following rights regarding your personal data:
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.1 Access</h3>
            <p className="text-gray-400 leading-relaxed">
              You can access most of your data directly through the Service. For additional data access requests, contact us at <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a>.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.2 Correction</h3>
            <p className="text-gray-400 leading-relaxed">
              You can update your account information and Customer Data directly through the Service.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.3 Deletion</h3>
            <p className="text-gray-400 leading-relaxed">
              You can delete individual records through the Service. To delete your entire account and all associated data, contact us or use the account closure feature.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.4 Export</h3>
            <p className="text-gray-400 leading-relaxed">
              You can export your Customer Data through the Service's export features or by contacting support.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.5 Opt-Out</h3>
            <p className="text-gray-400 leading-relaxed">
              You can opt out of non-essential communications through your account settings or by clicking "unsubscribe" in marketing emails.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.6 Exercising Your Rights</h3>
            <p className="text-gray-400 leading-relaxed">
              To exercise any of these rights, contact us at <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a>. We will respond to verified requests within the timeframes required by applicable law (typically 30-45 days).
            </p>
          </section>

          {/* Section 10 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">10. California Privacy Rights (CCPA/CPRA)</h2>
            <p className="text-gray-400 leading-relaxed">
              If you are a California resident, you have additional rights under the California Consumer Privacy Act (CCPA) and California Privacy Rights Act (CPRA):
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">10.1 Your California Rights</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Right to Know:</strong> Request disclosure of personal information collected, used, and shared</li>
              <li><strong className="text-gray-300">Right to Delete:</strong> Request deletion of your personal information</li>
              <li><strong className="text-gray-300">Right to Correct:</strong> Request correction of inaccurate personal information</li>
              <li><strong className="text-gray-300">Right to Opt-Out of Sale:</strong> We do not sell personal information</li>
              <li><strong className="text-gray-300">Right to Non-Discrimination:</strong> We will not discriminate against you for exercising your rights</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">10.2 Categories of Personal Information</h3>
            <p className="text-gray-400 leading-relaxed">
              In the past 12 months, we may have collected the following categories of personal information:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Identifiers (name, email, phone number)</li>
              <li>Commercial information (subscription and payment history)</li>
              <li>Internet activity (usage data, logs)</li>
              <li>Professional information (company name, role)</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">10.3 No Sale of Personal Information</h3>
            <p className="text-gray-400 leading-relaxed">
              <strong className="text-white">We do not sell, rent, or share your personal information for monetary consideration.</strong> We do not engage in "selling" as defined by the CCPA/CPRA.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">10.4 Contact for California Requests</h3>
            <p className="text-gray-400 leading-relaxed">
              To submit a CCPA/CPRA request, contact us at <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a> with "California Privacy Request" in the subject line.
            </p>
          </section>

          {/* Section 11 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">11. European Privacy Rights (GDPR)</h2>
            <p className="text-gray-400 leading-relaxed">
              If you are located in the European Economic Area (EEA), United Kingdom, or Switzerland, you have additional rights under the General Data Protection Regulation (GDPR):
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.1 Legal Basis for Processing</h3>
            <p className="text-gray-400 leading-relaxed">We process your personal data based on:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">Contract:</strong> To perform our contract with you (providing the Service)</li>
              <li><strong className="text-gray-300">Legitimate Interest:</strong> To operate and improve the Service, ensure security</li>
              <li><strong className="text-gray-300">Consent:</strong> Where you have given explicit consent</li>
              <li><strong className="text-gray-300">Legal Obligation:</strong> To comply with applicable laws</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.2 Your GDPR Rights</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Right of access</li>
              <li>Right to rectification</li>
              <li>Right to erasure ("right to be forgotten")</li>
              <li>Right to restriction of processing</li>
              <li>Right to data portability</li>
              <li>Right to object to processing</li>
              <li>Right to withdraw consent</li>
              <li>Right to lodge a complaint with a supervisory authority</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.3 International Data Transfers</h3>
            <p className="text-gray-400 leading-relaxed">
              Your data may be transferred to and processed in the United States. We implement appropriate safeguards for international transfers, including Standard Contractual Clauses where required.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.4 Data Protection Officer</h3>
            <p className="text-gray-400 leading-relaxed">
              For GDPR-related inquiries, contact us at <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a>.
            </p>
          </section>

          {/* Section 12 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">12. Children's Privacy</h2>
            <p className="text-gray-400 leading-relaxed">
              Suitenote is designed for business use and is <strong className="text-white">not intended for users under 18 years of age</strong>.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              We do not knowingly collect personal information from children under 18. If we become aware that we have collected data from a child under 18, we will take steps to delete that information promptly.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              If you believe we have collected information from a child under 18, please contact us at <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a>.
            </p>
          </section>

          {/* Section 13 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">13. International Users</h2>
            <p className="text-gray-400 leading-relaxed">
              Suitenote is operated from the United States. If you access the Service from outside the United States, your data will be transferred to, stored, and processed in the United States and possibly other countries.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              By using the Service, you consent to the transfer and processing of your data in the United States, which may have different data protection laws than your country of residence.
            </p>
          </section>

          {/* Section 14 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">14. Changes to This Privacy Policy</h2>
            <p className="text-gray-400 leading-relaxed">
              We may update this Privacy Policy from time to time to reflect changes in our practices, technologies, legal requirements, or other factors.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              When we make material changes, we will:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Update the "Effective Date" at the top of this policy</li>
              <li>Post the updated policy on our website</li>
              <li>Notify you via email or in-product notification for significant changes</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              Your continued use of the Service after any changes constitutes acceptance of the revised Privacy Policy.
            </p>
          </section>

          {/* Section 15 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">15. Contact Us</h2>
            <p className="text-gray-400 leading-relaxed">
              If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us:
            </p>
            <div className="mt-4 p-4 rounded-lg bg-white/5 border border-white/10">
              <p className="text-white font-medium">Suitenote, Inc.</p>
              <p className="text-gray-400 mt-2">Privacy Inquiries: <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a></p>
              <p className="text-gray-400">Legal: <a href="mailto:legal@suitenote.com" className="text-blue-400 hover:text-blue-300">legal@suitenote.com</a></p>
              <p className="text-gray-400">General Support: <a href="mailto:support@suitenote.com" className="text-blue-400 hover:text-blue-300">support@suitenote.com</a></p>
            </div>
            <p className="text-gray-400 leading-relaxed mt-4">
              We will respond to privacy inquiries within 30 days (or as required by applicable law).
            </p>
          </section>
        </article>

        <footer className="mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-sm text-gray-500 hover:text-white transition-colors">
              Suitenote
            </Link>
            <span className="text-gray-700">·</span>
            <Link to="/terms" className="text-sm text-gray-500 hover:text-white transition-colors">
              Terms of Service
            </Link>
          </div>
          <p className="text-xs text-gray-500">© 2026 Suitenote, Inc. All rights reserved.</p>
        </footer>

        <div className="mt-8">
          <a href="#top" className="text-xs text-gray-500 hover:text-white transition-colors">
            Back to top
          </a>
        </div>
      </div>
    </div>
  );
}
