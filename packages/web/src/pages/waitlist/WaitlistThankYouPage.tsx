import { Link } from 'react-router-dom';
import { Check, Envelope, ArrowRight } from '@phosphor-icons/react';

export default function WaitlistThankYouPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Header */}
      <header className="relative z-50 bg-black/60 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <img src="/logo.png" alt="Suitenote" className="h-6 w-auto max-w-[120px] object-contain brightness-0 invert" />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-md text-center">
          {/* Success Icon */}
          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-8 shadow-lg shadow-white/20">
            <Check className="w-10 h-10 text-black" weight="bold" />
          </div>

          <h1 className="text-3xl font-bold text-white mb-4">You're on the list!</h1>

          <p className="text-gray-400 text-lg mb-8">
            Thank you for your interest in Suitenote. We'll reach out as soon as we're ready to welcome you aboard.
          </p>

          {/* Email notification box */}
          <div className="bg-white/5 rounded-2xl border border-white/10 p-6 mb-8">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mx-auto mb-4">
              <Envelope className="w-6 h-6 text-white" />
            </div>
            <p className="text-gray-300 text-sm">
              We've sent a confirmation email to your inbox. Keep an eye out for updates from our team.
            </p>
          </div>

          {/* What's next */}
          <div className="text-left bg-white/5 rounded-2xl border border-white/10 p-6 mb-8">
            <h2 className="text-sm font-semibold text-white mb-4">What happens next?</h2>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 bg-white/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-medium text-white">1</span>
                </div>
                <p className="text-sm text-gray-400">
                  We'll review your application and assess the best onboarding approach for your team.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 bg-white/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-medium text-white">2</span>
                </div>
                <p className="text-sm text-gray-400">
                  Once a spot opens up, you'll receive an email with your exclusive access link.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-6 h-6 bg-white/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-medium text-white">3</span>
                </div>
                <p className="text-sm text-gray-400">
                  Our team will help you get set up and migrate your existing data seamlessly.
                </p>
              </li>
            </ul>
          </div>

          {/* Return home button */}
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 h-11 px-6 bg-white/10 text-white text-sm font-medium rounded-xl hover:bg-white/20 transition-colors"
          >
            Return to Home
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-4 text-center">
        <p className="text-xs text-gray-600">
          Questions?{' '}
          <a href="mailto:hello@suitenote.com" className="text-gray-500 hover:text-white transition-colors">
            Contact our team
          </a>
        </p>
      </footer>
    </div>
  );
}
