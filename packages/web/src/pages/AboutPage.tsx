import { Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Envelope } from '@phosphor-icons/react';
import { PageMeta } from '../components/seo/PageMeta';

export default function AboutPage() {
  const team = [
    {
      name: 'Mike B',
      image: '/about-us/mike-B.png',
    },
    {
      name: 'Adam',
      image: '/about-us/adam.png',
    },
    {
      name: 'Mike W',
      image: '/about-us/mike-W.PNG',
    },
    {
      name: 'Karibi',
      image: '/about-us/karibi.png',
    },
    {
      name: 'Kyle',
      image: '/about-us/kyle.png',
    },
  ];

  const locations = [
    {
      city: 'Philadelphia',
      state: 'PA',
      description: 'Headquarters',
    },
    {
      city: 'New York',
      state: 'NY',
      description: 'East Coast Office',
    },
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      <PageMeta
        title="About Us"
        description="Meet the team behind Suitenote. We're building the future of business management from Philadelphia and New York."
        image="/share-images/about.png"
      />
      {/* Star background pattern */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative max-w-5xl mx-auto px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors mb-10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        {/* Header */}
        <header className="mb-16 text-center">
          <h1 className="text-4xl md:text-5xl font-semibold text-white tracking-tight mb-4">About Suitenote</h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            We're building the platform we always wished existed — one that adapts to how you work, not the other way around.
          </p>
        </header>

        {/* Mission Section */}
        <section className="mb-20">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8 md:p-12">
            <h2 className="text-2xl font-semibold text-white mb-4">Our Mission</h2>
            <p className="text-gray-400 leading-relaxed mb-4">
              Every business is unique, but most software forces you into rigid workflows designed for someone else.
              We started Suitenote because we believed there had to be a better way.
            </p>
            <p className="text-gray-400 leading-relaxed">
              Our mission is to give every business — from solo founders to growing teams — access to enterprise-grade
              tools that actually fit how they work. No more cobbling together 10 different apps. No more paying for
              features you don't need. Just one powerful platform, configured for you.
            </p>
          </div>
        </section>

        {/* Team Section */}
        <section className="mb-20">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">Meet the Team</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {team.map((member) => (
              <div key={member.name} className="text-center">
                <div className="relative mb-4 aspect-square overflow-hidden rounded-2xl bg-white/5 border border-white/10">
                  <img
                    src={member.image}
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-sm font-medium text-white">{member.name}</h3>
              </div>
            ))}
          </div>
        </section>

        {/* Office Section */}
        <section className="mb-20">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">Our Office</h2>
          <div className="relative rounded-2xl overflow-hidden border border-white/10">
            <img
              src="/about-us/office.png"
              alt="Suitenote Office"
              className="w-full h-[400px] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-8">
              <p className="text-white font-medium text-lg">Where the magic happens</p>
              <p className="text-gray-400 text-sm mt-1">Our team works together to build the future of business software.</p>
            </div>
          </div>
        </section>

        {/* Locations Section */}
        <section className="mb-20">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">Locations</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {locations.map((location) => (
              <div
                key={location.city}
                className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition"
              >
                <div className="flex items-start gap-4">
                  <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <MapPin className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-white">
                      {location.city}, {location.state}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">{location.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Values Section */}
        <section className="mb-20">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">What We Believe</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: 'Simplicity First',
                description: 'Complex problems deserve elegant solutions. We obsess over removing friction, not adding features.',
              },
              {
                title: 'Your Data, Your Rules',
                description: 'We never sell your data. We never use it to train AI. Your business information belongs to you.',
              },
              {
                title: 'Built to Last',
                description: 'We build software that grows with you. No vendor lock-in, no gotchas, no surprises.',
              },
            ].map((value) => (
              <div key={value.title} className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-base font-medium text-white mb-2">{value.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{value.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact CTA */}
        <section className="text-center">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-8 md:p-12">
            <h2 className="text-2xl font-semibold text-white mb-4">Get in Touch</h2>
            <p className="text-gray-400 mb-6">
              Have questions? Want to learn more? We'd love to hear from you.
            </p>
            <a
              href="mailto:hello@suitenote.com"
              className="inline-flex items-center gap-2 bg-white text-black px-6 py-3 rounded-lg text-sm font-medium hover:bg-gray-200 transition"
            >
              <Envelope className="h-4 w-4" />
              hello@suitenote.com
            </a>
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
