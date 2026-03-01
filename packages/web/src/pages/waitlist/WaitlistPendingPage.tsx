import { Link } from 'react-router-dom';
import { Clock, Envelope, ArrowLeft } from '@phosphor-icons/react';

export default function WaitlistPendingPage() {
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
          {/* Clock Icon */}
          <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-8">
            <Clock className="w-10 h-10 text-white" weight="fill" />
          </div>

          <h1 className="text-3xl font-bold text-white mb-4">You're on the waitlist</h1>

          <p className="text-gray-400 text-lg mb-8">
            We're working hard to get you access. Your spot is saved and we'll email you as soon as it's your turn.
          </p>

          {/* Status box */}
          <div className="bg-white/5 rounded-2xl border border-white/10 p-6 mb-8">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mx-auto mb-4">
              <Envelope className="w-6 h-6 text-white" />
            </div>
            <p className="text-gray-300 text-sm">
              Check your inbox for a confirmation email. We'll notify you at that address when access becomes available.
            </p>
          </div>

          {/* FAQ */}
          <div className="text-left space-y-4 mb-8">
            <div className="bg-white/5 rounded-xl border border-white/10 p-4">
              <h3 className="text-sm font-semibold text-white mb-1">How long is the wait?</h3>
              <p className="text-sm text-gray-400">
                We're onboarding users in batches to ensure the best experience. Most users get access within a few days.
              </p>
            </div>
            <div className="bg-white/5 rounded-xl border border-white/10 p-4">
              <h3 className="text-sm font-semibold text-white mb-1">Can I skip the line?</h3>
              <p className="text-sm text-gray-400">
                Reach out to our team if you have urgent needs. We'll do our best to accommodate you.
              </p>
            </div>
          </div>

          {/* Back to home button */}
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 h-11 px-6 bg-white/10 text-white text-sm font-medium rounded-xl hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Home
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-4 text-center">
        <p className="text-xs text-gray-600">
          Need help?{' '}
          <a href="mailto:hello@suitenote.com" className="text-gray-500 hover:text-white transition-colors">
            Contact our team
          </a>
        </p>
      </footer>
    </div>
  );
}
