import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUp, Check, Users, ChartLineUp, Receipt, Calendar, Headset, ShieldCheck } from '@phosphor-icons/react';
import { PageMeta } from '../components/seo/PageMeta';

export default function SalesPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    phone: '',
    teamSize: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Send email via mailto (opens email client)
    const subject = encodeURIComponent(`Sales Inquiry from ${formData.company || formData.name}`);
    const body = encodeURIComponent(
      `Name: ${formData.name}\n` +
      `Email: ${formData.email}\n` +
      `Company: ${formData.company}\n` +
      `Phone: ${formData.phone}\n` +
      `Team Size: ${formData.teamSize}\n\n` +
      `Message:\n${formData.message}`
    );

    window.location.href = `mailto:mike@suitenote.com?subject=${subject}&body=${body}`;

    setIsSubmitting(false);
    setIsSubmitted(true);
  };

  const benefits = [
    {
      icon: Users,
      title: 'Manage Your Entire Sales Team',
      description: 'Track agent performance, commissions, and pipelines all in one place. Assign leads, monitor progress, and keep everyone accountable.',
    },
    {
      icon: ChartLineUp,
      title: 'Visual Pipeline Management',
      description: 'See every deal at every stage. Drag-and-drop kanban boards make it easy to track progress from lead to closed deal.',
    },
    {
      icon: Receipt,
      title: 'Streamlined Residual Tracking',
      description: 'Track merchant residuals, splits, and payouts. Never miss a payment and always know where your revenue stands.',
    },
    {
      icon: Calendar,
      title: 'Appointment & Follow-up Scheduling',
      description: 'Automated reminders ensure no lead falls through the cracks. Schedule appointments and follow-ups directly from the platform.',
    },
    {
      icon: Headset,
      title: 'Dedicated Onboarding Support',
      description: 'Our team will help you migrate data, train your team, and get up and running fast with personalized onboarding.',
    },
    {
      icon: ShieldCheck,
      title: 'Enterprise-Grade Security',
      description: 'Your merchant data is protected with bank-level encryption. Role-based access ensures team members only see what they need.',
    },
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      <PageMeta
        title="Contact Sales - Suitenote for ISO Sales Teams"
        description="Learn how Suitenote helps ISO sales teams manage leads, track residuals, and close more deals. Contact our sales team today."
        image="/share-image.png"
      />
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative max-w-6xl mx-auto px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors mb-10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        {/* Header */}
        <header className="mb-16 text-center">
          <div className="text-[10px] font-bold tracking-widest text-gray-500 mb-4">[ FOR ISO SALES TEAMS ]</div>
          <h1 className="text-4xl md:text-5xl font-semibold text-white tracking-tight mb-4">
            Built for Payment Professionals
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            Everything your ISO sales team needs to manage leads, track residuals, and close more deals — all in one powerful platform.
          </p>
        </header>

        {/* Benefits Grid */}
        <section className="mb-20">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {benefits.map((benefit) => (
              <div
                key={benefit.title}
                className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition"
              >
                <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center mb-4">
                  <benefit.icon className="h-5 w-5 text-white" />
                </div>
                <h3 className="text-base font-medium text-white mb-2">{benefit.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{benefit.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact Form Section */}
        <section className="max-w-2xl mx-auto">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8 md:p-12">
            {isSubmitted ? (
              <div className="text-center py-8">
                <div className="h-16 w-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
                  <Check className="h-8 w-8 text-green-400" />
                </div>
                <h2 className="text-2xl font-semibold text-white mb-4">Thanks for reaching out!</h2>
                <p className="text-gray-400 mb-6">
                  Your email client should have opened with your message. If it didn't, please email us directly at{' '}
                  <a href="mailto:mike@suitenote.com" className="text-white hover:underline">
                    mike@suitenote.com
                  </a>
                </p>
                <button
                  onClick={() => setIsSubmitted(false)}
                  className="text-sm text-gray-400 hover:text-white transition"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-semibold text-white mb-2 text-center">Contact Sales</h2>
                <p className="text-gray-400 text-center mb-8">
                  Tell us about your team and we'll show you how Suitenote can help you grow.
                </p>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2">Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white/40 transition"
                        placeholder="John Smith"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2">Email *</label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white/40 transition"
                        placeholder="john@company.com"
                      />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2">Company</label>
                      <input
                        type="text"
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white/40 transition"
                        placeholder="Your ISO or company name"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2">Phone</label>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white/40 transition"
                        placeholder="(555) 123-4567"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">Team Size</label>
                    <select
                      value={formData.teamSize}
                      onChange={(e) => setFormData({ ...formData, teamSize: e.target.value })}
                      className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-white/40 transition"
                    >
                      <option value="" className="bg-black">Select team size</option>
                      <option value="1-5" className="bg-black">1-5 sales reps</option>
                      <option value="6-15" className="bg-black">6-15 sales reps</option>
                      <option value="16-50" className="bg-black">16-50 sales reps</option>
                      <option value="50+" className="bg-black">50+ sales reps</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-2">Message</label>
                    <textarea
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      rows={4}
                      className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-white/40 transition resize-none"
                      placeholder="Tell us about your business and what you're looking for..."
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-white text-black px-6 py-3 rounded-lg text-sm font-medium hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? 'Opening email...' : 'Contact Sales'}
                    <ArrowUp className="w-4 h-4 rotate-45" />
                  </button>
                </form>
                <p className="text-center text-xs text-gray-500 mt-6">
                  Or email us directly at{' '}
                  <a href="mailto:mike@suitenote.com" className="text-white hover:underline">
                    mike@suitenote.com
                  </a>
                </p>
              </>
            )}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-sm text-gray-500 hover:text-white transition-colors">
              Suitenote
            </Link>
            <span className="text-gray-700">·</span>
            <Link to="/privacy" className="text-sm text-gray-500 hover:text-white transition-colors">
              Privacy
            </Link>
            <span className="text-gray-700">·</span>
            <Link to="/terms" className="text-sm text-gray-500 hover:text-white transition-colors">
              Terms
            </Link>
          </div>
          <p className="text-xs text-gray-500">© 2026 Suitenote, Inc. All rights reserved.</p>
        </footer>
      </div>
    </div>
  );
}
