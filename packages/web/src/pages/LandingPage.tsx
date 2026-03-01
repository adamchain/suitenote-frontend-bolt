import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, AddressBook, Calendar, CalendarCheck, CheckSquare, ChatCircle, ChartBar, ChartLineUp, CurrencyDollar, Envelope, FileText, FolderOpen, Gear, GitBranch, Users, Lightning, Receipt, Globe, Cube, Sun, Moon, Desktop, Package, PencilSimple, SquaresFour, VideoCamera, Wrench } from '@phosphor-icons/react';
import { PageMeta } from '../components/seo/PageMeta';

// Types needed by other pages (login, onboarding)
export interface DemoConfiguration {
  businessName: string;
  industry: string;
  modules: Array<{ moduleId: string; singularLabel: string; pluralLabel: string; icon?: string }>;
  contactTypes: Array<{ name: string; label: string; states: string[] }>;
  forms: Array<{ name: string; category: string; fields: Array<{ key: string; label: string; type: string; required?: boolean }> }>;
  documentTypes: Array<{ name: string; label: string; description?: string }>;
  workflows: Array<{ name: string; description?: string; triggerType?: string; steps?: unknown[] }>;
  customModules: Array<{ name: string; singularLabel: string; pluralLabel: string; description?: string; fields?: unknown[] }>;
  createdAt: string;
}

export default function LandingPage() {
  const navigate = useNavigate();
  const [businessDescription, setBusinessDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (businessDescription.trim()) {
      navigate('/onboarding', { state: { description: businessDescription.trim() } });
    }
  };

  return (
    <div className="min-h-screen bg-black text-white overflow-x-hidden">
      <PageMeta
        title="Suitenote - All-in-One Business Management Platform"
        description="The all-in-one platform to manage your business. CRM, invoicing, scheduling, documents, workflows, and more - all in one place."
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

      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-black/60 backdrop-blur-md border-b border-white/10 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center">
              <img src="/logo.png" alt="Suitenote" className="h-6 w-auto max-w-[120px] object-contain brightness-0 invert" />
            </Link>
            <div className="hidden md:flex items-center gap-6 text-[10px] font-medium tracking-widest text-gray-400">
              <a href="#features" className="hover:text-white transition">FEATURES</a>
              <a href="#modules" className="hover:text-white transition">MODULES</a>
              <a href="#workflows" className="hover:text-white transition">WORKFLOWS</a>
              <Link to="/pricing" className="hover:text-white transition">PRICING</Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="text-[10px] font-bold tracking-widest text-gray-400 hover:text-white transition"
            >
              SIGN IN
            </Link>
            <Link
              to="/onboarding"
              className="border border-white/20 px-4 py-1.5 text-[10px] font-bold tracking-widest hover:bg-white hover:text-black transition"
            >
              GET STARTED
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-10">
        {/* Giant outline text background */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[20vw] font-black whitespace-nowrap pointer-events-none select-none"
          style={{
            color: 'transparent',
            WebkitTextStroke: '1px rgba(255, 255, 255, 0.05)',
          }}
        >
          Suitenote
        </div>

        {/* Main input */}
        <div className="w-full max-w-3xl relative mb-16 z-10">
          <h1 className="text-center text-3xl md:text-3xl font-medium leading-tight mb-4">
            The platform of your dreams,
            <br />
            configured in minutes.
          </h1>
          <p className="text-center text-sm text-gray-400 leading-relaxed mb-8">
            It's not AI, it's a library of enterprise-grade features.
          </p>
          <form onSubmit={handleSubmit}>
            <div className="relative">
              <input
                type="text"
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
                placeholder="Describe your business..."
                className="w-full bg-black/40 border border-white/20 rounded-2xl py-6 px-8 text-lg focus:outline-none focus:border-white/40 transition placeholder:text-gray-500"
              />
              <button
                type="submit"
                disabled={!businessDescription.trim()}
                className={`absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-xl transition ${
                  businessDescription.trim()
                    ? 'bg-white text-black hover:bg-gray-200'
                    : 'bg-white/10 text-white/40'
                }`}
              >
                <ArrowUp className="w-4 h-4" weight="bold" />
              </button>
            </div>
          </form>
        </div>

        {/* Bottom hero content */}
        <div className="absolute bottom-16 left-8 right-8 flex flex-col md:flex-row items-end md:items-center justify-between z-10">
          <div className="mb-8 md:mb-0">
            <ArrowUp className="w-5 h-5 text-white/30 rotate-180" />
          </div>
          <div className="max-w-xl text-center md:text-left">
            <p className="text-sm text-gray-400 leading-relaxed mb-6">
              Your complete business operating system. CRM, Tasks, Calendar, Documents, Invoices, Workflows — configured precisely for your industry.
            </p>
            <div className="flex flex-wrap gap-4 justify-center md:justify-start">
              <Link
                to="/onboarding"
                className="bg-white text-black px-6 py-2.5 text-[10px] font-bold tracking-widest flex items-center gap-2 hover:bg-gray-200 transition"
              >
                GET STARTED
                <ArrowUp className="w-3 h-3 rotate-45" />
              </Link>
              <Link
                to="/login"
                className="border border-white/20 px-6 py-2.5 text-[10px] font-bold tracking-widest flex items-center gap-2 hover:bg-white/10 transition"
              >
                SIGN IN
                <ArrowUp className="w-3 h-3 rotate-45" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Intelligent Business Section */}
      <section id="features" className="py-32 px-8 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-12 mb-16">
          <h2 className="text-4xl md:text-5xl font-medium leading-tight">
            Run your entire
            <br />
            business in one place
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed self-end">
            Contacts, deals, tasks, documents, invoices, and workflows — everything connected. No more switching between apps or losing context.
          </p>
        </div>

        {/* App mockup placeholder */}
        <div className="relative mb-12">
          <div className="w-full rounded-3xl border border-white/10 bg-background overflow-hidden">
            {/* Mock app header */}
            <div className="h-10 border-b border-white/10 flex items-center px-4 gap-3">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <div className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <div className="w-2.5 h-2.5 rounded-full bg-white/20" />
              </div>
              <div className="flex-1 flex justify-center">
                <div className="px-3 py-1 rounded-lg bg-white/5 text-[10px] text-gray-500">suitenote.com/dashboard</div>
              </div>
            </div>
            {/* Mock app content */}
            <div className="flex h-[400px]">
              {/* Sidebar */}
              <div className="w-48 border-r border-white/10 p-3">
                <div className="space-y-1">
                  {[
                    { icon: Cube, label: 'Dashboard', active: false },
                    { icon: AddressBook, label: 'CRM', active: true },
                    { icon: CheckSquare, label: 'Tasks', active: false },
                    { icon: Calendar, label: 'Calendar', active: false },
                    { icon: ChatCircle, label: 'Messages', active: false },
                    { icon: FileText, label: 'Documents', active: false },
                    { icon: Receipt, label: 'Invoices', active: false },
                  ].map(({ icon: Icon, label, active }) => (
                    <div
                      key={label}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs ${
                        active ? 'bg-white/10 text-white' : 'text-gray-500'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </div>
                  ))}
                </div>
              </div>
              {/* Main content */}
              <div className="flex-1 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-medium">Pipeline</h3>
                  <div className="px-3 py-1.5 bg-white text-black text-[10px] font-bold tracking-widest rounded">+ ADD LEAD</div>
                </div>
                <div className="flex gap-4">
                  {[
                    { stage: 'New', color: 'border-blue-500/50 bg-blue-500/10', count: 4 },
                    { stage: 'Contacted', color: 'border-amber-500/50 bg-amber-500/10', count: 2 },
                    { stage: 'Qualified', color: 'border-purple-500/50 bg-purple-500/10', count: 3 },
                    { stage: 'Won', color: 'border-green-500/50 bg-green-500/10', count: 1 },
                  ].map(({ stage, color, count }) => (
                    <div key={stage} className={`flex-1 rounded-xl border ${color} p-3`}>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-medium">{stage}</span>
                        <span className="text-xs text-gray-500">{count}</span>
                      </div>
                      <div className="space-y-2">
                        {Array.from({ length: Math.min(count, 2) }).map((_, i) => (
                          <div key={i} className="bg-black/40 rounded-lg p-2 border border-white/5">
                            <div className="h-2 w-16 bg-white/20 rounded mb-1" />
                            <div className="h-1.5 w-10 bg-white/10 rounded" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Platform buttons */}
        <div className="flex flex-wrap justify-center gap-4">
          <Link
            to="/onboarding"
            className="bg-white text-black px-6 py-2 rounded-full text-[10px] font-bold tracking-widest flex items-center gap-2"
          >
            GET STARTED
            <ArrowUp className="w-3 h-3 rotate-45" />
          </Link>
          <button
            onClick={() => document.getElementById('default-modules')?.scrollIntoView({ behavior: 'smooth' })}
            className="border border-white/20 px-6 py-2 rounded-full text-[10px] font-bold tracking-widest flex items-center gap-2 hover:bg-white/10 transition"
          >
            SEE DEFAULT FEATURES
            <ArrowUp className="w-3 h-3 rotate-45" />
          </button>
        </div>
      </section>

      {/* Feature Deep Dive Section */}
      <section id="modules" className="py-32 px-8 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-12 mb-24">
          <h2 className="text-4xl md:text-5xl font-medium leading-tight">
            Stop switching tabs
          </h2>
          <p className="text-gray-400 text-sm leading-relaxed self-end">
            Modules are the building blocks of your system. Enable what you need, disable what you don't. Nothing is hard-coded.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {/* CRM */}
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-medium mb-3 flex items-center gap-2">
                <AddressBook className="w-5 h-5" />
                CRM & Pipeline
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Track contacts, deals, and revenue. Custom pipeline stages. Lifecycle states. Activity tracking and notes.
              </p>
            </div>
            <div className="bg-[#111] border border-white/10 rounded-2xl p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-xs font-bold text-blue-400">JD</div>
                <div>
                  <div className="text-xs font-medium">John Doe</div>
                  <div className="text-[10px] text-gray-500">Qualified Lead</div>
                </div>
              </div>
              <div className="text-[10px] text-gray-400">Deal value: $12,500</div>
              <div className="mt-2 h-1 bg-gray-800 rounded-full overflow-hidden">
                <div className="w-3/4 h-full bg-blue-500 rounded-full" />
              </div>
            </div>
          </div>

          {/* Tasks */}
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-medium mb-3 flex items-center gap-2">
                <CheckSquare className="w-5 h-5" />
                Tasks & Operations
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Manage work across your team. Assign tasks, set due dates, track completion. Link to contacts and deals.
              </p>
            </div>
            <div className="bg-[#111] border border-white/10 rounded-2xl p-4 space-y-2">
              {['Follow up with client', 'Send proposal', 'Schedule demo'].map((task, i) => (
                <div key={task} className="flex items-center gap-3 text-xs">
                  <div className={`w-4 h-4 rounded border ${i === 0 ? 'bg-green-500 border-green-500' : 'border-white/20'}`} />
                  <span className={i === 0 ? 'text-gray-500 line-through' : ''}>{task}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-medium mb-3 flex items-center gap-2">
                <ChatCircle className="w-5 h-5" />
                Message Channels
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Team communication built in. Create channels for projects, departments, or topics. No external tools needed.
              </p>
            </div>
            <div className="bg-[#111] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-[10px] font-bold text-purple-400">AS</div>
                <div className="flex-1">
                  <div className="text-[10px] text-gray-500">Anna Smith</div>
                  <div className="text-xs">Updated the client proposal</div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center text-[10px] font-bold text-green-400">MJ</div>
                <div className="flex-1">
                  <div className="text-[10px] text-gray-500">Mike Jones</div>
                  <div className="text-xs">Looks great, let's send it</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflows Section */}
      <section id="workflows" className="border-t border-white/10">
        <div className="grid md:grid-cols-2 border-b border-white/10">
          {/* Left: Content */}
          <div className="p-12 md:p-20 flex flex-col justify-center border-r border-white/10">
            <h2 className="text-4xl md:text-5xl font-medium mb-2">
              Automate with
            </h2>
            <h3 className="text-4xl md:text-5xl font-medium text-gray-500 mb-10">
              Workflows
            </h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-10 max-w-md">
              When something happens, trigger actions. Send emails, create tasks, update fields, notify users. No code required.
            </p>
            <Link
              to="/onboarding"
              className="border border-white/20 px-8 py-3 text-[10px] font-bold tracking-widest flex items-center gap-2 w-fit hover:bg-white/10 transition"
            >
              GET STARTED
              <ArrowUp className="w-3 h-3 rotate-45" />
            </Link>
          </div>
          {/* Right: Visual */}
          <div className="p-12 md:p-20 flex items-center justify-center bg-[#050505]">
            <div className="w-full max-w-sm space-y-4">
              <div className="bg-black border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Lightning className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold">New Lead Workflow</span>
                </div>
                <div className="space-y-2 text-[10px] text-gray-400">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                    TRIGGER: Contact created
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                    ACTION: Send welcome email
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />
                    ACTION: Create follow-up task
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-black border border-white/10 rounded-xl p-3 text-[8px]">
                    <div className="flex items-center gap-1 mb-1">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                      STEP {i}
                    </div>
                    <div className="text-gray-500">Complete</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* More features row */}
        <div className="grid md:grid-cols-2 border-b border-white/10">
          <div className="p-12 md:p-20 flex flex-col justify-center border-r border-white/10">
            <h2 className="text-4xl md:text-5xl font-medium mb-2">
              Custom modules for
            </h2>
            <h3 className="text-4xl md:text-5xl font-medium text-gray-500 mb-10">
              Any business
            </h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-10 max-w-md">
              Create modules for anything: Equipment, Leases, Work Orders, Subscriptions, Properties. Define your own fields and relationships.
            </p>
            <Link
              to="/onboarding"
              className="border border-white/20 px-8 py-3 text-[10px] font-bold tracking-widest flex items-center gap-2 w-fit hover:bg-white/10 transition"
            >
              GET STARTED
              <ArrowUp className="w-3 h-3 rotate-45" />
            </Link>
          </div>
          <div className="p-12 md:p-20 flex items-center justify-center bg-[#050505]">
            <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
              {[
                { icon: AddressBook, label: 'Contacts' },
                { icon: Cube, label: 'Properties' },
                { icon: FileText, label: 'Leases' },
                { icon: Gear, label: 'Equipment' },
                { icon: Users, label: 'Tenants' },
                { icon: Receipt, label: 'Invoices' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="bg-black border border-white/10 rounded-xl p-3 flex items-center gap-2">
                  <Icon className="w-4 h-4 text-gray-400" />
                  <span className="text-xs">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Email campaigns */}
        <div className="grid md:grid-cols-2">
          <div className="p-12 md:p-20 flex flex-col justify-center border-r border-white/10">
            <h2 className="text-4xl md:text-5xl font-medium mb-2">
              Engage with
            </h2>
            <h3 className="text-4xl md:text-5xl font-medium text-gray-500 mb-10">
              Email Campaigns
            </h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-10 max-w-md">
              Send automated email sequences. Use templates with variables. Track delivery, opens, and clicks. Trigger from workflows.
            </p>
            <Link
              to="/onboarding"
              className="border border-white/20 px-8 py-3 text-[10px] font-bold tracking-widest flex items-center gap-2 w-fit hover:bg-white/10 transition"
            >
              GET STARTED
              <ArrowUp className="w-3 h-3 rotate-45" />
            </Link>
          </div>
          <div className="p-12 md:p-20 flex items-center justify-center bg-[#050505] relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/20 blur-3xl" />
            <div className="w-full max-w-sm relative">
              <div className="bg-black border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-4">
                  <Envelope className="w-4 h-4" />
                  <span className="text-xs font-bold">Welcome Sequence</span>
                </div>
                <div className="space-y-2">
                  {['Email 1: Welcome', 'Email 2: Getting started', 'Email 3: First offer'].map((email, i) => (
                    <div key={email} className="flex items-center justify-between text-[10px]">
                      <span className="text-gray-400">{email}</span>
                      <span className={i < 2 ? 'text-green-400' : 'text-gray-500'}>{i < 2 ? 'Sent' : 'Scheduled'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Light & Dark Mode Section */}
      <section className="py-32 px-8 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          {/* Left: Content */}
          <div>
            <div className="text-[10px] font-bold tracking-widest text-gray-500 mb-4">[ APPEARANCE ]</div>
            <h2 className="text-4xl md:text-5xl font-medium mb-6">
              Light, dark, or
              <br />
              <span className="text-gray-500">follow your device</span>
            </h2>
            <p className="text-gray-400 text-sm leading-relaxed mb-8 max-w-md">
              Work in any environment. Choose light mode for bright spaces, dark mode for late nights, or let Suitenote automatically match your system preferences.
            </p>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10">
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="text-xs">Light</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10">
                <Moon className="w-4 h-4 text-blue-400" />
                <span className="text-xs">Dark</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10">
                <Desktop className="w-4 h-4 text-gray-400" />
                <span className="text-xs">System</span>
              </div>
            </div>
          </div>
          {/* Right: Visual */}
          <div className="relative">
            <div className="flex gap-4">
              {/* Light mode preview */}
              <div className="flex-1 rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xl">
                <div className="h-6 border-b border-gray-100 flex items-center px-3 gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-red-400" />
                  <div className="w-2 h-2 rounded-full bg-yellow-400" />
                  <div className="w-2 h-2 rounded-full bg-green-400" />
                </div>
                <div className="p-3">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-6 h-6 rounded bg-gray-100" />
                    <div className="h-2 w-16 bg-gray-200 rounded" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-2 w-full bg-gray-100 rounded" />
                    <div className="h-2 w-3/4 bg-gray-100 rounded" />
                    <div className="h-2 w-5/6 bg-gray-100 rounded" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <div className="h-6 w-16 bg-gray-900 rounded text-[8px] flex items-center justify-center text-white">Action</div>
                    <div className="h-6 w-16 bg-gray-100 rounded" />
                  </div>
                </div>
              </div>
              {/* Dark mode preview */}
              <div className="flex-1 rounded-2xl border border-white/10 bg-background overflow-hidden shadow-xl">
                <div className="h-6 border-b border-white/10 flex items-center px-3 gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-white/20" />
                  <div className="w-2 h-2 rounded-full bg-white/20" />
                  <div className="w-2 h-2 rounded-full bg-white/20" />
                </div>
                <div className="p-3">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-6 h-6 rounded bg-white/10" />
                    <div className="h-2 w-16 bg-white/20 rounded" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-2 w-full bg-white/10 rounded" />
                    <div className="h-2 w-3/4 bg-white/10 rounded" />
                    <div className="h-2 w-5/6 bg-white/10 rounded" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <div className="h-6 w-16 bg-white rounded text-[8px] flex items-center justify-center text-black">Action</div>
                    <div className="h-6 w-16 bg-white/10 rounded" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* All Modules Grid */}
      <section id="default-modules" className="py-32 px-8 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <div className="text-[10px] font-bold tracking-widest text-gray-500 mb-4">[ INCLUDED MODULES ]</div>
          <h2 className="text-4xl md:text-5xl font-medium">A library of enterprise-grade modules</h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[
            { icon: CalendarCheck, label: 'Appointments', desc: 'Online booking & scheduling' },
            { icon: Package, label: 'Assets', desc: 'Track properties and equipment' },
            { icon: Calendar, label: 'Calendar', desc: 'Schedule and appointments' },
            { icon: Globe, label: 'Client Portal', desc: 'Client-facing portal' },
            { icon: Users, label: 'Contacts', desc: 'Manage people and clients' },
            { icon: ChartLineUp, label: 'CRM', desc: 'Sales pipeline and deals' },
            { icon: SquaresFour, label: 'Dashboard', desc: 'Overview and quick access' },
            { icon: Envelope, label: 'Emails', desc: 'Email inbox and outbox' },
            { icon: PencilSimple, label: 'E-Signatures', desc: 'Send documents for e-signature' },
            { icon: FolderOpen, label: 'Files', desc: 'Store and organize files' },
            { icon: CurrencyDollar, label: 'Financials', desc: 'Financial overview' },
            { icon: FileText, label: 'Forms', desc: 'Create and manage forms' },
            { icon: Receipt, label: 'Invoices', desc: 'Billing and payments' },
            { icon: VideoCamera, label: 'Meetings', desc: 'Schedule and track meetings' },
            { icon: ChatCircle, label: 'Messages', desc: 'Internal team messaging' },
            { icon: ChartBar, label: 'Reports', desc: 'Analytics and dashboards' },
            { icon: CheckSquare, label: 'Tasks', desc: 'To-dos and assignments' },
            { icon: Wrench, label: 'Tools', desc: 'Productivity tools' },
            { icon: GitBranch, label: 'Workflows', desc: 'Automate business processes' },
            { icon: Cube, label: 'Custom', desc: 'Build your own modules' },
          ].map(({ icon: Icon, label, desc }) => (
            <div
              key={label}
              className="bg-white/5 border border-white/10 rounded-2xl p-5 hover:bg-white/10 hover:border-white/20 transition group"
            >
              <Icon className="w-6 h-6 mb-3 text-gray-400 group-hover:text-white transition" />
              <h3 className="text-sm font-medium mb-1">{label}</h3>
              <p className="text-[10px] text-gray-500">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Get Started Section */}
      <section className="py-32 px-8">
        <div className="max-w-2xl mx-auto">
          <div className="rounded-2xl border border-white/10 overflow-hidden bg-black/40 p-8 md:p-12 text-center">
            <h3 className="text-2xl md:text-3xl font-semibold text-white mb-2">Get started today</h3>
            <p className="text-sm text-gray-400 mb-6">Start your 14-day free trial. No credit card required to begin.</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/onboarding"
                className="inline-flex items-center justify-center gap-2 px-8 py-3 text-[10px] font-bold tracking-widest transition rounded-lg bg-white text-black hover:bg-gray-200"
              >
                START FREE TRIAL
                <ArrowUp className="w-3 h-3 rotate-45" />
              </Link>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center gap-2 px-8 py-3 text-[10px] font-bold tracking-widest transition rounded-lg border border-white/20 hover:bg-white/10"
              >
                VIEW PRICING
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Office Section */}
      <section className="py-32 px-8 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="text-[10px] font-bold tracking-widest text-gray-500 mb-4">[ HEADQUARTERS ]</div>
          <h2 className="text-4xl md:text-5xl font-medium mb-4">Built in Philadelphia</h2>
          <p className="text-gray-400 text-sm max-w-xl mx-auto">
            With offices in Philadelphia and New York, we're building the future of business software on the East Coast.
          </p>
        </div>
        <div className="relative rounded-3xl overflow-hidden border border-white/10">
          <img
            src="/about-us/office.png"
            alt="Suitenote Office"
            className="w-full h-[500px] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-8 md:p-12">
            <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6">
              <div>
                <p className="text-white font-medium text-xl mb-2">Where ideas become reality</p>
                <p className="text-gray-400 text-sm max-w-md">
                  Our team works side by side to build software that adapts to how you work.
                </p>
              </div>
              <Link
                to="/about"
                className="border border-white/20 px-6 py-2.5 text-[10px] font-bold tracking-widest flex items-center gap-2 hover:bg-white/10 transition shrink-0"
              >
                MEET THE TEAM
                <ArrowUp className="w-3 h-3 rotate-45" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-16 px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-12">
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">PRODUCT</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><a href="#features" className="hover:text-white transition">Features</a></li>
              <li><a href="#modules" className="hover:text-white transition">Modules</a></li>
              <li><a href="#workflows" className="hover:text-white transition">Workflows</a></li>
              <li><Link to="/pricing" className="hover:text-white transition">Pricing</Link></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">SALES</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><Link to="/sales" className="hover:text-white transition">Contact Sales</Link></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">COMPANY</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><Link to="/about" className="hover:text-white transition">About</Link></li>
              <li><a href="mailto:careers@suitenote.com" className="hover:text-white transition">Careers</a></li>
              <li><a href="mailto:hello@suitenote.com" className="hover:text-white transition">Contact</a></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold tracking-widest text-gray-500">LEGAL</h4>
            <ul className="space-y-3 text-xs text-gray-400">
              <li><Link to="/privacy" className="hover:text-white transition">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white transition">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-16 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
          <img src="/logo.png" alt="Suitenote" className="h-5 w-auto max-w-[100px] object-contain brightness-0 invert opacity-50" />
          <p className="text-[10px] text-gray-500">© 2026 Suitenote, Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
