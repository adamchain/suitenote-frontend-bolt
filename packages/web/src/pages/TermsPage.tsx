import { Link } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { PageMeta } from '../components/seo/PageMeta';

export default function TermsPage() {
  return (
    <div id="top" className="min-h-screen bg-black text-white">
      <PageMeta
        title="Terms of Service"
        description="Read the Terms of Service for using Suitenote's all-in-one business management platform. Learn about your rights and responsibilities."
        image="/share-images/terms.png"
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
          <h1 className="text-3xl font-semibold text-white tracking-tight">Terms of Service</h1>
          <p className="text-sm text-gray-500 mt-2">Suitenote, Inc. · Effective Date: February 2026</p>
        </header>

        <article className="prose prose-invert prose-sm max-w-none space-y-10">
          {/* Section 1 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">1. Agreement to Terms</h2>
            <p className="text-gray-400 leading-relaxed">
              Welcome to <strong className="text-white">Suitenote</strong> ("Suitenote," "we," "our," or "us"). These Terms of Service ("Terms") govern your access to and use of the Suitenote website, platform, software, APIs, mobile applications, and all related services (collectively, the "Service").
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              By creating an account, accessing, or using the Service, you agree to be legally bound by these Terms. If you do not agree, you may not use the Service.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">You represent that:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>You are at least 18 years old</li>
              <li>You have authority to bind the business or organization you represent</li>
              <li>You will comply with all applicable laws and regulations</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              If you are using Suitenote on behalf of a company or organization, <strong className="text-white">that entity is the legal "Customer"</strong> and accepts these Terms.
            </p>
          </section>

          {/* Section 2 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">2. Description of Service</h2>
            <p className="text-gray-400 leading-relaxed">
              Suitenote is a comprehensive cloud-based business operations platform designed for small and mid-size businesses. The Service includes the following modules and capabilities:
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.1 Core Modules</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li><strong className="text-gray-300">CRM & Contact Management</strong> — Contact database, custom lifecycle states, contact types, relationship tracking, pipeline management, deal tracking, and lead scoring</li>
              <li><strong className="text-gray-300">Tasks & Operations</strong> — Task creation and assignment, due dates, priority levels, notes, and completion tracking linked to contacts and deals</li>
              <li><strong className="text-gray-300">Calendar & Scheduling</strong> — Event management, availability rules, appointment booking, Google Calendar integration, and resource scheduling</li>
              <li><strong className="text-gray-300">Documents & File Storage</strong> — File uploads (up to 50MB per file), folder organization, document versioning, and cloud storage via Google Cloud Storage</li>
              <li><strong className="text-gray-300">Messaging & Communication</strong> — Email messaging (via Postmark), SMS messaging (via Twilio), in-app notifications, message templates, and broadcast campaigns</li>
              <li><strong className="text-gray-300">Invoicing & Payments</strong> — Invoice creation, payment tracking, Stripe integration, quotes and proposals, and automated payment reminders</li>
              <li><strong className="text-gray-300">E-Signatures</strong> — Electronic document signing via DocuSeal integration, signature tracking, and audit logs</li>
              <li><strong className="text-gray-300">Workflow Automation</strong> — Trigger-based workflows with 24+ trigger types and 20+ action types including conditional logic, delays, and A/B testing</li>
              <li><strong className="text-gray-300">Forms & Intake</strong> — Custom form creation, intake form submissions, field validation, and UTM tracking</li>
              <li><strong className="text-gray-300">Client Portal</strong> — External user portal access with role-based permissions for document viewing, invoice payment, and appointment booking</li>
              <li><strong className="text-gray-300">Team Collaboration</strong> — Chat channels (public and private), direct messaging, team management, and user roles</li>
              <li><strong className="text-gray-300">Custom Modules</strong> — Create custom data modules with custom fields and relationships for your specific business needs</li>
              <li><strong className="text-gray-300">Reporting & Analytics</strong> — Dashboards, usage analytics, revenue reporting, activity logs, and data exports</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">2.2 Third-Party Integrations</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Google Calendar (two-way sync)</li>
              <li>Gmail (OAuth 2.0 email integration)</li>
              <li>Stripe (payment processing)</li>
              <li>Twilio (SMS and phone verification)</li>
              <li>Postmark (email delivery)</li>
              <li>DocuSeal (e-signatures)</li>
              <li>QuickBooks Online (accounting)</li>
              <li>OpenAI (AI-assisted features)</li>
            </ul>

            <p className="text-gray-400 leading-relaxed mt-4">
              We may add, remove, or modify features at any time. Significant changes to core functionality will be communicated with reasonable notice.
            </p>
          </section>

          {/* Section 3 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">3. Account Registration and Security</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.1 Registration Requirements</h3>
            <p className="text-gray-400 leading-relaxed">You must:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Provide accurate and complete registration information</li>
              <li>Maintain and promptly update your account information</li>
              <li>Maintain the security and confidentiality of your credentials</li>
              <li>Notify us immediately of any unauthorized access or security breach</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.2 Account Responsibility</h3>
            <p className="text-gray-400 leading-relaxed">You are responsible for:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>All actions taken under your account</li>
              <li>All users you invite to your organization ("Authorized Users")</li>
              <li>Ensuring Authorized Users comply with these Terms</li>
              <li>Managing user roles, permissions, and access levels appropriately</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              You must not share account credentials outside your organization or allow unauthorized persons to access your account.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">3.3 Authentication</h3>
            <p className="text-gray-400 leading-relaxed">
              Suitenote uses phone-based OTP (one-time password) authentication via Twilio Verify. You consent to receiving verification codes via SMS. Standard messaging rates may apply.
            </p>
          </section>

          {/* Section 4 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">4. Acceptable Use Policy</h2>
            <p className="text-gray-400 leading-relaxed">
              You agree NOT to use Suitenote for any of the following prohibited activities:
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.1 Illegal Activity</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Violate any applicable local, state, national, or international law or regulation</li>
              <li>Facilitate fraud, scams, money laundering, or deceptive practices</li>
              <li>Store, transmit, or distribute illegal content</li>
              <li>Engage in activities that would expose Suitenote to legal liability</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.2 Communications Abuse</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Send spam, unsolicited bulk messages, or unlawful marketing communications</li>
              <li>Violate the CAN-SPAM Act, TCPA, or similar telecommunications regulations</li>
              <li>Harass, threaten, defame, or impersonate others</li>
              <li>Send messages to recipients who have not consented to receive them</li>
              <li>Violate Do-Not-Call registry requirements</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.3 Platform Abuse</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Attempt to hack, reverse engineer, decompile, or disrupt the Service</li>
              <li>Upload malware, viruses, or harmful code</li>
              <li>Circumvent security controls, rate limits, or access restrictions</li>
              <li>Use automated scripts or bots to access the Service without authorization</li>
              <li>Interfere with other users' access to or use of the Service</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">4.4 Sensitive Data Restrictions</h3>
            <p className="text-gray-400 leading-relaxed">
              Unless you have proper authorization, legal basis, and appropriate safeguards in place, you may not store or process:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Protected health information (PHI) subject to HIPAA</li>
              <li>Financial account credentials or full payment card numbers</li>
              <li>Government-issued identification numbers (SSN, passport numbers, etc.)</li>
              <li>Biometric data</li>
              <li>Data subject to specific regulatory requirements (PCI-DSS, etc.) unless compliant measures are in place</li>
            </ul>
            <p className="text-gray-400 leading-relaxed mt-3">
              <strong className="text-white">We reserve the right to suspend or terminate accounts immediately for violations of this Acceptable Use Policy.</strong>
            </p>
          </section>

          {/* Section 5 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">5. Communications Compliance</h2>
            <p className="text-gray-400 leading-relaxed">
              If you use Suitenote's email, SMS, or messaging features (including broadcast campaigns and automated messages):
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">5.1 Your Compliance Obligations</h3>
            <p className="text-gray-400 leading-relaxed">You are solely responsible for compliance with:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>The Telephone Consumer Protection Act (TCPA)</li>
              <li>The CAN-SPAM Act</li>
              <li>State-specific telemarketing and communications regulations</li>
              <li>GDPR and other international privacy regulations (for international communications)</li>
              <li>Do-Not-Call and Do-Not-Email registry requirements</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">5.2 Required Consents</h3>
            <p className="text-gray-400 leading-relaxed">You represent and warrant that you have:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Obtained proper consent from recipients before sending marketing communications</li>
              <li>Implemented appropriate opt-out mechanisms</li>
              <li>Maintained records of consent as required by law</li>
              <li>Honored unsubscribe requests promptly</li>
            </ul>

            <p className="text-gray-400 leading-relaxed mt-3">
              <strong className="text-white">Suitenote provides technology infrastructure only.</strong> We are not the sender, caller, or originator of your communications. You bear full responsibility for the content and compliance of messages sent through the Service.
            </p>
          </section>

          {/* Section 6 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">6. AI-Generated Content</h2>
            <p className="text-gray-400 leading-relaxed">
              Suitenote may provide AI-assisted features powered by OpenAI and other providers, including workflow suggestions, content generation, and setup assistance.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.1 Acknowledgments</h3>
            <p className="text-gray-400 leading-relaxed">You acknowledge and agree that:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>AI-generated output may be inaccurate, incomplete, or inappropriate</li>
              <li>AI features do not provide legal, medical, financial, or professional advice</li>
              <li>You are solely responsible for reviewing and validating AI output before use</li>
              <li>AI features may be modified, limited, or discontinued at any time</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">6.2 No Guarantees</h3>
            <p className="text-gray-400 leading-relaxed">
              We make no guarantees regarding the accuracy, reliability, completeness, or suitability of AI-generated content. <strong className="text-white">You use AI features at your own risk.</strong>
            </p>
          </section>

          {/* Section 7 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">7. Fees, Billing, and Payment</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.1 Subscription Fees</h3>
            <p className="text-gray-400 leading-relaxed">
              Access to certain features requires a paid subscription. Fees are described on our website and in your order form.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.2 Billing Terms</h3>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Subscription fees are billed in advance on a monthly or annual basis</li>
              <li>Subscriptions automatically renew unless cancelled before the renewal date</li>
              <li>All fees are non-refundable except as required by applicable law</li>
              <li>You are responsible for all applicable taxes (excluding our income taxes)</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.3 Price Changes</h3>
            <p className="text-gray-400 leading-relaxed">
              We may change subscription pricing with at least 30 days' notice. Continued use of the Service after a price change constitutes acceptance of the new pricing.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">7.4 Non-Payment</h3>
            <p className="text-gray-400 leading-relaxed">
              We may suspend or restrict access to the Service for non-payment. Failure to pay may result in <strong className="text-white">permanent deletion of your data</strong> after a reasonable retention period (typically 60 days after account suspension).
            </p>
          </section>

          {/* Section 8 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">8. Data Ownership and License</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">8.1 Your Data</h3>
            <p className="text-gray-400 leading-relaxed">
              <strong className="text-white">You retain all ownership rights to your data.</strong> This includes contacts, documents, messages, files, invoices, tasks, custom records, and all other business data you upload or create in the Service ("Customer Data").
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">8.2 License to Suitenote</h3>
            <p className="text-gray-400 leading-relaxed">
              You grant Suitenote a limited, non-exclusive, worldwide license to host, store, process, transmit, and display your Customer Data solely as necessary to provide, maintain, and improve the Service.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">8.3 Data Use Restrictions</h3>
            <p className="text-gray-400 leading-relaxed">
              <strong className="text-white">We do NOT sell your Customer Data.</strong> We do not use your Customer Data to train public AI models. We do not share your Customer Data with third parties except as necessary to provide the Service or as required by law.
            </p>
          </section>

          {/* Section 9 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">9. Data Retention and Deletion</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.1 During Active Subscription</h3>
            <p className="text-gray-400 leading-relaxed">
              Your Customer Data is retained for the duration of your active subscription and is available for export at any time through the Service.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.2 Upon Termination</h3>
            <p className="text-gray-400 leading-relaxed">Upon account termination or cancellation:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Your access to the Service ends immediately</li>
              <li>Your Customer Data may be retained for up to 60 days for recovery purposes</li>
              <li>After the retention period, Customer Data may be permanently and irreversibly deleted</li>
              <li>Certain data may be retained longer as required by law or for legitimate business purposes (e.g., billing records, audit logs)</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">9.3 Export Responsibility</h3>
            <p className="text-gray-400 leading-relaxed">
              <strong className="text-white">You are responsible for exporting your Customer Data before closing your account.</strong> We recommend exporting your data before requesting account closure.
            </p>
          </section>

          {/* Section 10 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">10. Third-Party Integrations</h2>
            <p className="text-gray-400 leading-relaxed">
              Suitenote integrates with third-party services including but not limited to Google, Stripe, Twilio, Postmark, DocuSeal, QuickBooks, and OpenAI.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">10.1 Third-Party Terms</h3>
            <p className="text-gray-400 leading-relaxed">
              Your use of third-party integrations is governed by those providers' own terms of service and privacy policies. You are responsible for reviewing and complying with applicable third-party terms.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">10.2 No Liability for Third Parties</h3>
            <p className="text-gray-400 leading-relaxed">We are not responsible for:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Third-party service availability, downtime, or performance</li>
              <li>Third-party data handling, security, or privacy practices</li>
              <li>Changes to third-party services, APIs, or pricing</li>
              <li>Data loss or corruption caused by third-party services</li>
            </ul>
          </section>

          {/* Section 11 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">11. Intellectual Property</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.1 Suitenote Ownership</h3>
            <p className="text-gray-400 leading-relaxed">
              Suitenote and its licensors own all right, title, and interest in the Service, including all software, code, design, user interface, documentation, branding, trademarks, and platform architecture.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.2 Restrictions</h3>
            <p className="text-gray-400 leading-relaxed">You may not:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Copy, modify, or create derivative works of the Service</li>
              <li>Reverse engineer, decompile, or disassemble the Service</li>
              <li>Resell, sublicense, or white-label the Service without written permission</li>
              <li>Remove or alter any proprietary notices or branding</li>
              <li>Use Suitenote's name, logo, or trademarks without authorization</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">11.3 Feedback</h3>
            <p className="text-gray-400 leading-relaxed">
              If you provide feedback, suggestions, or ideas about the Service, you grant us an unrestricted, perpetual, irrevocable license to use that feedback for any purpose without compensation to you.
            </p>
          </section>

          {/* Section 12 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">12. Beta Features and Experimental Services</h2>
            <p className="text-gray-400 leading-relaxed">
              We may offer beta, preview, or experimental features ("Beta Features") for testing and evaluation.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">12.1 Beta Feature Terms</h3>
            <p className="text-gray-400 leading-relaxed">Beta Features:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>May contain bugs, errors, or incomplete functionality</li>
              <li>May change significantly or be discontinued without notice</li>
              <li>Have no uptime, support, or performance guarantees</li>
              <li>Should not be relied upon for production or critical business operations</li>
            </ul>
          </section>

          {/* Section 13 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">13. Service Availability</h2>
            <p className="text-gray-400 leading-relaxed">
              We strive to maintain high availability but do not guarantee uninterrupted, error-free service.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">13.1 No Uptime Guarantee</h3>
            <p className="text-gray-400 leading-relaxed">We are not liable for:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Planned or unplanned service outages</li>
              <li>Network failures or connectivity issues</li>
              <li>Cloud infrastructure provider downtime (e.g., Google Cloud, AWS)</li>
              <li>Third-party service interruptions</li>
              <li>Force majeure events</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">13.2 Maintenance</h3>
            <p className="text-gray-400 leading-relaxed">
              We may perform scheduled and emergency maintenance that temporarily affects Service availability. We will provide reasonable notice for planned maintenance when possible.
            </p>
          </section>

          {/* Section 14 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">14. Termination</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">14.1 Termination by You</h3>
            <p className="text-gray-400 leading-relaxed">
              You may cancel your subscription and close your account at any time through your account settings or by contacting support. Cancellation takes effect at the end of your current billing period.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">14.2 Termination by Suitenote</h3>
            <p className="text-gray-400 leading-relaxed">We may suspend or terminate your account for:</p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Violation of these Terms or Acceptable Use Policy</li>
              <li>Non-payment of fees</li>
              <li>Illegal activity or security threats</li>
              <li>Extended inactivity (with prior notice)</li>
              <li>Discontinuation of the Service (with reasonable notice)</li>
            </ul>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">14.3 Effect of Termination</h3>
            <p className="text-gray-400 leading-relaxed">
              Upon termination, your right to access and use the Service ceases immediately. Sections of these Terms that by their nature should survive termination (including Intellectual Property, Disclaimer of Warranties, Limitation of Liability, and Indemnification) shall survive.
            </p>
          </section>

          {/* Section 15 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">15. Disclaimer of Warranties</h2>
            <p className="text-gray-400 leading-relaxed uppercase text-xs tracking-wide">
              THE SERVICE IS PROVIDED <strong className="text-white">"AS IS"</strong> AND <strong className="text-white">"AS AVAILABLE"</strong> WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3 uppercase text-xs tracking-wide">
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE DISCLAIM ALL WARRANTIES, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, AND ANY WARRANTIES ARISING FROM COURSE OF DEALING OR USAGE OF TRADE.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3 uppercase text-xs tracking-wide">
              WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, ERROR-FREE, SECURE, OR FREE OF VIRUSES OR OTHER HARMFUL COMPONENTS.
            </p>
          </section>

          {/* Section 16 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">16. Limitation of Liability</h2>
            <p className="text-gray-400 leading-relaxed uppercase text-xs tracking-wide">
              TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-2 mt-3 uppercase text-xs tracking-wide">
              <li>SUITENOTE SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, REVENUE, DATA, BUSINESS OPPORTUNITIES, GOODWILL, OR ANTICIPATED SAVINGS</li>
              <li>SUITENOTE'S TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATED TO THESE TERMS OR THE SERVICE SHALL NOT EXCEED THE AMOUNTS PAID BY YOU TO SUITENOTE IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM</li>
              <li>THESE LIMITATIONS APPLY REGARDLESS OF THE THEORY OF LIABILITY (CONTRACT, TORT, STRICT LIABILITY, OR OTHERWISE) AND EVEN IF SUITENOTE HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES</li>
            </ul>
          </section>

          {/* Section 17 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">17. Indemnification</h2>
            <p className="text-gray-400 leading-relaxed">
              You agree to indemnify, defend, and hold harmless Suitenote, Inc., its officers, directors, employees, agents, and affiliates from and against any and all claims, damages, losses, liabilities, costs, and expenses (including reasonable attorneys' fees) arising out of or related to:
            </p>
            <ul className="list-disc pl-6 text-gray-400 space-y-1 mt-2">
              <li>Your use of the Service</li>
              <li>Your Customer Data</li>
              <li>Your communications sent through the Service</li>
              <li>Your violation of these Terms</li>
              <li>Your violation of any applicable law or third-party rights</li>
              <li>Actions of your Authorized Users</li>
            </ul>
          </section>

          {/* Section 18 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">18. Governing Law and Dispute Resolution</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">18.1 Governing Law</h3>
            <p className="text-gray-400 leading-relaxed">
              These Terms are governed by and construed in accordance with the laws of the <strong className="text-white">State of Delaware</strong>, without regard to its conflict of law principles.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">18.2 Dispute Resolution</h3>
            <p className="text-gray-400 leading-relaxed">
              Any dispute arising out of or relating to these Terms or the Service shall be resolved through binding arbitration administered by the American Arbitration Association in accordance with its Commercial Arbitration Rules. The arbitration shall be conducted in the State of Delaware. The arbitrator's decision shall be final and binding.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">18.3 Class Action Waiver</h3>
            <p className="text-gray-400 leading-relaxed">
              You agree that any arbitration or proceeding shall be conducted only on an individual basis and not in a class, consolidated, or representative action.
            </p>
          </section>

          {/* Section 19 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">19. General Provisions</h2>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">19.1 Entire Agreement</h3>
            <p className="text-gray-400 leading-relaxed">
              These Terms, together with our Privacy Policy and any applicable order forms, constitute the entire agreement between you and Suitenote regarding the Service.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">19.2 Severability</h3>
            <p className="text-gray-400 leading-relaxed">
              If any provision of these Terms is found to be unenforceable, the remaining provisions shall continue in full force and effect.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">19.3 Waiver</h3>
            <p className="text-gray-400 leading-relaxed">
              Our failure to enforce any right or provision of these Terms shall not constitute a waiver of that right or provision.
            </p>

            <h3 className="text-base font-medium text-gray-300 mt-4 mb-2">19.4 Assignment</h3>
            <p className="text-gray-400 leading-relaxed">
              You may not assign or transfer these Terms without our prior written consent. We may assign these Terms in connection with a merger, acquisition, or sale of assets.
            </p>
          </section>

          {/* Section 20 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">20. Changes to Terms</h2>
            <p className="text-gray-400 leading-relaxed">
              We may update these Terms from time to time. We will notify you of material changes by posting the updated Terms on our website and, where appropriate, by email or in-product notification.
            </p>
            <p className="text-gray-400 leading-relaxed mt-3">
              Your continued use of the Service after the effective date of any changes constitutes acceptance of the revised Terms. If you do not agree to the revised Terms, you must stop using the Service.
            </p>
          </section>

          {/* Section 21 */}
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">21. Contact Information</h2>
            <p className="text-gray-400 leading-relaxed">
              For questions about these Terms or the Service, please contact us:
            </p>
            <div className="mt-4 p-4 rounded-lg bg-white/5 border border-white/10">
              <p className="text-white font-medium">Suitenote, Inc.</p>
              <p className="text-gray-400 mt-2">Legal: <a href="mailto:legal@suitenote.com" className="text-blue-400 hover:text-blue-300">legal@suitenote.com</a></p>
              <p className="text-gray-400">Support: <a href="mailto:support@suitenote.com" className="text-blue-400 hover:text-blue-300">support@suitenote.com</a></p>
              <p className="text-gray-400">Privacy: <a href="mailto:privacy@suitenote.com" className="text-blue-400 hover:text-blue-300">privacy@suitenote.com</a></p>
            </div>
          </section>
        </article>

        <footer className="mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-sm text-gray-500 hover:text-white transition-colors">
              Suitenote
            </Link>
            <span className="text-gray-700">·</span>
            <Link to="/privacy" className="text-sm text-gray-500 hover:text-white transition-colors">
              Privacy Policy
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
