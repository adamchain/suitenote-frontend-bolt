import { useState, useRef, useEffect } from 'react';
import { usePortalConfig, useUpdatePortalConfig, usePortalUsers, usePortalStats, useCreatePortalUser, useUpdatePortalUserStatus, useResendAccessCode, useDeletePortalUser } from '../../services/portalConfig.api';
import type { UpdatePortalConfigInput } from '../../services/portalConfig.api';
import { toast } from '../../stores/notificationStore';
import { useContacts } from '../../services/contacts.api';
import { useRoles } from '../../services/settings.api';
import { ArrowsClockwise, CaretDown, Check, Copy, DotsThree, Envelope, Eye, Gear, Globe, Key, Link as LinkIcon, MagnifyingGlass, Moon, Palette, Phone, Plus, Power, Question, Shield, Sparkle, Sun, Trash, UserPlus, Users, WarningCircle } from '@phosphor-icons/react';

type TabId = 'general' | 'features' | 'branding' | 'login' | 'support' | 'notifications' | 'security' | 'users';

const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'general', label: 'General', icon: Globe },
  { id: 'features', label: 'Features', icon: Gear },
  { id: 'branding', label: 'Branding', icon: Palette },
  { id: 'login', label: 'Login Page', icon: Eye },
  { id: 'support', label: 'Support & Legal', icon: Question },
  { id: 'notifications', label: 'Notifications', icon: Envelope },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'users', label: 'Portal Users', icon: Users },
];

export default function PortalSettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>('general');
  const { data: config, isLoading } = usePortalConfig();
  const updateConfig = useUpdatePortalConfig();
  const { data: stats } = usePortalStats();

  const handleUpdate = async (input: UpdatePortalConfigInput) => {
    try {
      await updateConfig.mutateAsync(input);
      toast.success('Portal settings updated');
    } catch (error) {
      toast.error('Failed to update settings');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <ArrowsClockwise className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Client Portal</h1>
        <p className="text-muted-foreground mt-1">
          Configure the client-facing portal where contacts can access their documents, schedule, invoices, and more.
        </p>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-card rounded-lg border border-border p-4">
            <div className="text-2xl font-bold text-foreground">{stats.totalUsers}</div>
            <div className="text-sm text-muted-foreground">Total Users</div>
          </div>
          <div className="bg-card rounded-lg border border-border p-4">
            <div className="text-2xl font-bold text-green-500">{stats.activeUsers}</div>
            <div className="text-sm text-muted-foreground">Active</div>
          </div>
          <div className="bg-card rounded-lg border border-border p-4">
            <div className="text-2xl font-bold text-amber-500">{stats.pendingUsers}</div>
            <div className="text-sm text-muted-foreground">Pending</div>
          </div>
          <div className="bg-card rounded-lg border border-border p-4">
            <div className="text-2xl font-bold text-primary">{stats.loginsTodayCount}</div>
            <div className="text-sm text-muted-foreground">Logins Today</div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-border mb-6 overflow-x-auto">
        <nav className="flex space-x-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="bg-card rounded-lg border border-border">
        {activeTab === 'general' && config && (
          <GeneralTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'features' && config && (
          <FeaturesTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'branding' && config && (
          <BrandingTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'login' && config && (
          <LoginPageTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'support' && config && (
          <SupportTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'notifications' && config && (
          <NotificationsTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'security' && config && (
          <SecurityTab config={config} onUpdate={handleUpdate} />
        )}
        {activeTab === 'users' && <UsersTab />}
      </div>
    </div>
  );
}

// General Tab
function GeneralTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const [slug, setSlug] = useState(config.subdomain || '');
  const [copied, setCopied] = useState(false);

  // Build the portal URL - use slug in path
  const baseUrl = window.location.origin;
  const portalUrl = slug
    ? `${baseUrl}/portal/${slug}`
    : `${baseUrl}/portal`;

  const copyUrl = () => {
    navigator.clipboard.writeText(portalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Enable Portal */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">Enable Client Portal</h3>
          <p className="text-sm text-muted-foreground">Allow contacts to access their portal</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => onUpdate({ enabled: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
        </label>
      </div>

      <hr className="border-border" />

      {/* Portal URL */}
      <div>
        <h3 className="font-semibold text-foreground mb-2">Portal URL</h3>
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-muted border border-border rounded-lg px-4 py-2 text-foreground font-mono text-sm">
            {portalUrl}
          </div>
          <button
            onClick={copyUrl}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
            title="Copy URL"
          >
            {copied ? <Check className="h-5 w-5 text-green-600" /> : <Copy className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Portal Slug */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Portal URL Slug
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground font-mono">{baseUrl}/portal/</span>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            placeholder="your-company"
            className="flex-1 bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent font-mono"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">
          Only lowercase letters, numbers, and hyphens allowed. This is the URL your clients will use to access their portal.
        </p>
        {slug !== (config.subdomain || '') && (
          <button
            onClick={() => onUpdate({ subdomain: slug || undefined })}
            className="mt-3 px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-gray-100"
          >
            Save URL
          </button>
        )}
      </div>
    </div>
  );
}

// Features Tab
function FeaturesTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const features = [
    { key: 'documents', label: 'Documents', description: 'Allow viewing and downloading documents' },
    { key: 'schedule', label: 'Schedule', description: 'Show upcoming and past appointments' },
    { key: 'messages', label: 'Messages', description: 'Enable messaging with your team' },
    { key: 'invoices', label: 'Invoices', description: 'View and pay invoices online' },
    { key: 'assets', label: 'Assets', description: 'View assigned assets and equipment' },
    { key: 'forms', label: 'Forms', description: 'Submit forms and intake documents' },
  ];

  return (
    <div className="p-6 space-y-4">
      <p className="text-muted-foreground mb-4">
        Choose which features are available to your clients in the portal.
      </p>
      {features.map((feature) => (
        <div key={feature.key} className="flex items-center justify-between py-3 border-b border-border last:border-0">
          <div>
            <h4 className="font-medium text-foreground">{feature.label}</h4>
            <p className="text-sm text-muted-foreground">{feature.description}</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={config.features?.[feature.key] ?? true}
              onChange={(e) => onUpdate({ features: { [feature.key]: e.target.checked } })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
          </label>
        </div>
      ))}
    </div>
  );
}

// Branding Tab
function BrandingTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const [welcomeTitle, setWelcomeTitle] = useState(config.branding?.welcomeTitle || '');
  const [welcomeMessage, setWelcomeMessage] = useState(config.branding?.welcomeMessage || '');
  const [accentColor, setAccentColor] = useState(config.branding?.accentColor || '#106ebe');
  const [footerText, setFooterText] = useState(config.branding?.footerText || '');

  const theme = config.branding?.theme || 'dark';

  return (
    <div className="p-6 space-y-6">
      {/* Theme Selection */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-3">
          Portal Theme
        </label>
        <div className="flex gap-3">
          <button
            onClick={() => onUpdate({ branding: { theme: 'dark' } })}
            className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${
              theme === 'dark'
                ? 'border-primary bg-primary/10'
                : 'border-border hover:border-primary/50'
            }`}
          >
            <Moon className={`h-5 w-5 ${theme === 'dark' ? 'text-primary' : 'text-muted-foreground'}`} />
            <span className={`font-medium ${theme === 'dark' ? 'text-primary' : 'text-foreground'}`}>Dark</span>
          </button>
          <button
            onClick={() => onUpdate({ branding: { theme: 'light' } })}
            className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${
              theme === 'light'
                ? 'border-primary bg-primary/10'
                : 'border-border hover:border-primary/50'
            }`}
          >
            <Sun className={`h-5 w-5 ${theme === 'light' ? 'text-primary' : 'text-muted-foreground'}`} />
            <span className={`font-medium ${theme === 'light' ? 'text-primary' : 'text-foreground'}`}>Light</span>
          </button>
          <button
            onClick={() => onUpdate({ branding: { theme: 'auto' } })}
            className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-lg border-2 transition-all ${
              theme === 'auto'
                ? 'border-primary bg-primary/10'
                : 'border-border hover:border-primary/50'
            }`}
          >
            <Sparkle className={`h-5 w-5 ${theme === 'auto' ? 'text-primary' : 'text-muted-foreground'}`} />
            <span className={`font-medium ${theme === 'auto' ? 'text-primary' : 'text-foreground'}`}>Auto</span>
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">Auto theme matches the client's system preference</p>
      </div>

      <hr className="border-border" />

      {/* Accent Color */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Accent Color
        </label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={accentColor}
            onChange={(e) => setAccentColor(e.target.value)}
            className="w-12 h-10 rounded-lg cursor-pointer border border-border"
          />
          <input
            type="text"
            value={accentColor}
            onChange={(e) => setAccentColor(e.target.value)}
            onBlur={() => onUpdate({ branding: { accentColor } })}
            className="w-32 bg-muted border border-border rounded-lg px-3 py-2 text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            onClick={() => onUpdate({ branding: { accentColor } })}
            className="px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-gray-100"
          >
            Apply
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Used for buttons, links, and highlights</p>
      </div>

      <hr className="border-border" />

      {/* Welcome Title */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Welcome Title
        </label>
        <input
          type="text"
          value={welcomeTitle}
          onChange={(e) => setWelcomeTitle(e.target.value)}
          onBlur={() => onUpdate({ branding: { welcomeTitle } })}
          placeholder="Welcome to Your Portal"
          className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <p className="text-xs text-muted-foreground mt-1.5">Shown on the portal dashboard</p>
      </div>

      {/* Welcome Message */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Welcome Message
        </label>
        <textarea
          value={welcomeMessage}
          onChange={(e) => setWelcomeMessage(e.target.value)}
          onBlur={() => onUpdate({ branding: { welcomeMessage } })}
          placeholder="Access your documents, schedule, and more..."
          rows={3}
          className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
        />
      </div>

      <hr className="border-border" />

      {/* Footer Text */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Custom Footer Text
        </label>
        <input
          type="text"
          value={footerText}
          onChange={(e) => setFooterText(e.target.value)}
          onBlur={() => onUpdate({ branding: { footerText } })}
          placeholder="© 2025 Your Company. All rights reserved."
          className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Show Powered By */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium text-foreground">Show "Powered by Suitenote"</h4>
          <p className="text-sm text-muted-foreground">Display branding in the footer</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.branding?.showPoweredBy ?? true}
            onChange={(e) => onUpdate({ branding: { showPoweredBy: e.target.checked } })}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
        </label>
      </div>
    </div>
  );
}

// Login Page Tab
function LoginPageTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const [loginHeadline, setLoginHeadline] = useState(config.branding?.loginHeadline || '');
  const [loginSubheadline, setLoginSubheadline] = useState(config.branding?.loginSubheadline || '');
  const [loginBackgroundUrl, setLoginBackgroundUrl] = useState(config.branding?.loginBackgroundUrl || '');
  const [loginLogoUrl, setLoginLogoUrl] = useState(config.branding?.loginLogoUrl || '');

  return (
    <div className="p-6 space-y-6">
      <p className="text-muted-foreground mb-4">
        Customize the login page that your clients see when accessing the portal.
      </p>

      {/* Login Logo URL */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Login Logo URL
        </label>
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="url"
              value={loginLogoUrl}
              onChange={(e) => setLoginLogoUrl(e.target.value)}
              onBlur={() => onUpdate({ branding: { loginLogoUrl } })}
              placeholder="https://example.com/logo.png"
              className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          {loginLogoUrl && (
            <img src={loginLogoUrl} alt="Preview" className="h-10 w-10 rounded-lg object-contain bg-muted p-1" />
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Custom logo for the login page (recommended: 128x128px)</p>
      </div>

      {/* Login Headline */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Login Headline
        </label>
        <input
          type="text"
          value={loginHeadline}
          onChange={(e) => setLoginHeadline(e.target.value)}
          onBlur={() => onUpdate({ branding: { loginHeadline } })}
          placeholder="Client Portal"
          className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <p className="text-xs text-muted-foreground mt-1.5">Main heading on the login page</p>
      </div>

      {/* Login Subheadline */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Login Subheadline
        </label>
        <input
          type="text"
          value={loginSubheadline}
          onChange={(e) => setLoginSubheadline(e.target.value)}
          onBlur={() => onUpdate({ branding: { loginSubheadline } })}
          placeholder="Enter your email to receive an access code"
          className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <hr className="border-border" />

      {/* Background Image URL */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Background Image URL
        </label>
        <div className="relative">
          <LinkIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <input
            type="url"
            value={loginBackgroundUrl}
            onChange={(e) => setLoginBackgroundUrl(e.target.value)}
            onBlur={() => onUpdate({ branding: { loginBackgroundUrl } })}
            placeholder="https://example.com/background.jpg"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Optional background image for the login page</p>
        {loginBackgroundUrl && (
          <div className="mt-3 rounded-lg overflow-hidden border border-border">
            <img src={loginBackgroundUrl} alt="Background preview" className="w-full h-32 object-cover" />
          </div>
        )}
      </div>

      {/* Logo Position */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-3">
          Logo Position
        </label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="logoPosition"
              checked={config.branding?.logoPosition === 'left'}
              onChange={() => onUpdate({ branding: { logoPosition: 'left' } })}
              className="text-primary focus:ring-ring"
            />
            <span className="text-foreground">Left</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="logoPosition"
              checked={config.branding?.logoPosition !== 'left'}
              onChange={() => onUpdate({ branding: { logoPosition: 'center' } })}
              className="text-primary focus:ring-ring"
            />
            <span className="text-foreground">Center</span>
          </label>
        </div>
      </div>
    </div>
  );
}

// Support & Legal Tab
function SupportTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const [supportEmail, setSupportEmail] = useState(config.branding?.supportEmail || '');
  const [supportPhone, setSupportPhone] = useState(config.branding?.supportPhone || '');
  const [supportUrl, setSupportUrl] = useState(config.branding?.supportUrl || '');
  const [termsUrl, setTermsUrl] = useState(config.branding?.termsUrl || '');
  const [privacyUrl, setPrivacyUrl] = useState(config.branding?.privacyUrl || '');

  return (
    <div className="p-6 space-y-6">
      <p className="text-muted-foreground mb-4">
        Provide support contact information and legal links for your clients.
      </p>

      {/* Support Email */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Support Email
        </label>
        <div className="relative">
          <Envelope className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="email"
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            onBlur={() => onUpdate({ branding: { supportEmail } })}
            placeholder="support@yourcompany.com"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Displayed in the portal footer and help sections</p>
      </div>

      {/* Support Phone */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Support Phone
        </label>
        <div className="relative">
          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="tel"
            value={supportPhone}
            onChange={(e) => setSupportPhone(e.target.value)}
            onBlur={() => onUpdate({ branding: { supportPhone } })}
            placeholder="+1 (555) 123-4567"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {/* Support URL */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Help Center URL
        </label>
        <div className="relative">
          <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="url"
            value={supportUrl}
            onChange={(e) => setSupportUrl(e.target.value)}
            onBlur={() => onUpdate({ branding: { supportUrl } })}
            placeholder="https://help.yourcompany.com"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Link to your help center or knowledge base</p>
      </div>

      <hr className="border-border" />

      <h3 className="font-semibold text-foreground">Legal Links</h3>

      {/* Terms URL */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Terms of Service URL
        </label>
        <div className="relative">
          <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="url"
            value={termsUrl}
            onChange={(e) => setTermsUrl(e.target.value)}
            onBlur={() => onUpdate({ branding: { termsUrl } })}
            placeholder="https://yourcompany.com/terms"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {/* Privacy URL */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Privacy Policy URL
        </label>
        <div className="relative">
          <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="url"
            value={privacyUrl}
            onChange={(e) => setPrivacyUrl(e.target.value)}
            onBlur={() => onUpdate({ branding: { privacyUrl } })}
            placeholder="https://yourcompany.com/privacy"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>
    </div>
  );
}

// Notifications Tab
function NotificationsTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const notifications = [
    { key: 'sendWelcomeEmail', label: 'Welcome Email', description: 'Send email when portal user is created' },
    { key: 'sendPasswordResetEmail', label: 'Access Code Email', description: 'Send email when access code is resent' },
    { key: 'notifyOnNewDocument', label: 'New Document', description: 'Notify when a new document is uploaded' },
    { key: 'notifyOnNewInvoice', label: 'New Invoice', description: 'Notify when a new invoice is created' },
    { key: 'notifyOnEventReminder', label: 'Event Reminder', description: 'Send reminders for upcoming events' },
    { key: 'notifyOnMessage', label: 'New Message', description: 'Notify when a new message is received' },
  ];

  return (
    <div className="p-6 space-y-4">
      <p className="text-muted-foreground mb-4">
        Configure which email notifications are sent to portal users.
      </p>
      {notifications.map((notification) => (
        <div key={notification.key} className="flex items-center justify-between py-3 border-b border-border last:border-0">
          <div>
            <h4 className="font-medium text-foreground">{notification.label}</h4>
            <p className="text-sm text-muted-foreground">{notification.description}</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={config.notifications?.[notification.key] ?? true}
              onChange={(e) => onUpdate({ notifications: { [notification.key]: e.target.checked } })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
          </label>
        </div>
      ))}
    </div>
  );
}

// Security Tab
function SecurityTab({ config, onUpdate }: { config: any; onUpdate: (input: UpdatePortalConfigInput) => void }) {
  const [sessionTimeout, setSessionTimeout] = useState(config.sessionTimeoutMinutes || 480);

  return (
    <div className="p-6 space-y-6">
      {/* Access Code Info */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <h4 className="font-medium text-blue-900 mb-1">Access Code Authentication</h4>
        <p className="text-sm text-primary">
          Portal users authenticate using 4-digit access codes sent via email. Access codes expire after 24 hours and can be resent from the Users tab.
        </p>
      </div>

      {/* Session Timeout */}
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Session Timeout (minutes)
        </label>
        <input
          type="number"
          value={sessionTimeout}
          onChange={(e) => setSessionTimeout(parseInt(e.target.value, 10) || 480)}
          onBlur={() => onUpdate({ sessionTimeoutMinutes: sessionTimeout })}
          min={15}
          max={10080}
          className="w-32 bg-muted border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <p className="text-xs text-muted-foreground mt-1">
          How long until inactive users are logged out (15 min to 7 days)
        </p>
      </div>

      <hr className="border-border" />

      {/* Allow Self Registration */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium text-foreground">Allow Self Registration</h4>
          <p className="text-sm text-muted-foreground">Allow contacts to create their own portal accounts</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.allowSelfRegistration}
            onChange={(e) => onUpdate({ allowSelfRegistration: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
        </label>
      </div>

      {/* Auto Create on Contact Create */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium text-foreground">Auto-create Portal Account</h4>
          <p className="text-sm text-muted-foreground">Automatically create portal account when a contact is added</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={config.autoCreateOnContactCreate}
            onChange={(e) => onUpdate({ autoCreateOnContactCreate: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
        </label>
      </div>
    </div>
  );
}

// Users Tab
function UsersTab() {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState<string | null>(null);

  const { data: usersData, isLoading } = usePortalUsers();
  const updateStatus = useUpdatePortalUserStatus();
  const resendCode = useResendAccessCode();
  const deleteUser = useDeletePortalUser();

  const handleStatusChange = async (userId: string, newStatus: 'active' | 'inactive') => {
    try {
      await updateStatus.mutateAsync({ id: userId, status: newStatus });
      toast.success(`User ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
    } catch {
      toast.error('Failed to update user status');
    }
    setShowActionsMenu(null);
  };

  const handleResendCode = async (userId: string) => {
    try {
      const result = await resendCode.mutateAsync(userId);
      if (result.emailSent) {
        toast.success('Access code email sent');
      } else {
        toast.success(`New access code: ${result.accessCode}`);
      }
    } catch {
      toast.error('Failed to resend access code');
    }
    setShowActionsMenu(null);
  };

  const handleDelete = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this portal user?')) return;
    try {
      await deleteUser.mutateAsync(userId);
      toast.success('Portal user deleted');
    } catch {
      toast.error('Failed to delete user');
    }
    setShowActionsMenu(null);
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <p className="text-muted-foreground">
          Manage portal access for your contacts.
        </p>
        <button
          onClick={() => setShowInviteModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-gray-100"
        >
          <UserPlus className="h-4 w-4" />
          Invite to Portal
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <ArrowsClockwise className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : usersData?.users.length === 0 ? (
        <div className="text-center py-12">
          <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">No portal users yet</h3>
          <p className="text-muted-foreground mb-4">Invite contacts to give them portal access.</p>
          <button
            onClick={() => setShowInviteModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Invite First Contact
          </button>
        </div>
      ) : (
        <div className="overflow-hidden border border-border rounded-lg">
          <table className="w-full">
            <thead className="bg-muted border-b border-border">
              <tr>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Contact</th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Email</th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Role</th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Status</th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Last Login</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {usersData?.users.map((user) => (
                <tr key={user.id} className="hover:bg-muted">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">
                      {user.contact?.attributes?.firstName} {user.contact?.attributes?.lastName}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">{user.portalRole?.name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      user.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : user.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-muted text-foreground'
                    }`}>
                      {user.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-sm">
                    {user.lastLoginAt
                      ? new Date(user.lastLoginAt).toLocaleDateString()
                      : 'Never'}
                  </td>
                  <td className="px-4 py-3 relative">
                    <button
                      onClick={() => setShowActionsMenu(showActionsMenu === user.id ? null : user.id)}
                      className="p-1 text-muted-foreground hover:text-muted-foreground rounded"
                    >
                      <DotsThree className="h-5 w-5" />
                    </button>
                    {showActionsMenu === user.id && (
                      <div className="absolute right-4 top-full mt-1 w-48 bg-card border border-border rounded-lg shadow-lg z-10">
                        <button
                          onClick={() => handleStatusChange(user.id, user.status === 'active' ? 'inactive' : 'active')}
                          className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted rounded-t-lg"
                        >
                          <Power className="h-4 w-4" />
                          {user.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleResendCode(user.id)}
                          className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted"
                        >
                          <Key className="h-4 w-4" />
                          Resend Access Code
                        </button>
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 rounded-b-lg"
                        >
                          <Trash className="h-4 w-4" />
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showInviteModal && (
        <InviteContactModal onClose={() => setShowInviteModal(false)} />
      )}
    </div>
  );
}

// Invite Contact Modal
function InviteContactModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [contactId, setContactId] = useState('');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [result, setResult] = useState<{ accessCode: string; welcomeEmailSent: boolean } | null>(null);
  const [contactSearch, setContactSearch] = useState('');
  const [showContactDropdown, setShowContactDropdown] = useState(false);
  const contactDropdownRef = useRef<HTMLDivElement>(null);

  const { data: contactsData } = useContacts({ limit: 500 });
  const { data: rolesData } = useRoles();
  const createUser = useCreatePortalUser();

  const portalRoles = rolesData?.filter((r: { isPortalRole?: boolean }) => r.isPortalRole) || [];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (contactDropdownRef.current && !contactDropdownRef.current.contains(event.target as Node)) {
        setShowContactDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter contacts based on search
  const filteredContacts = contactsData?.contacts.filter(contact => {
    if (!contactSearch) return true;
    const searchLower = contactSearch.toLowerCase();
    const fName = (contact.attributes?.firstName || '').toLowerCase();
    const lName = (contact.attributes?.lastName || '').toLowerCase();
    const contactEmail = (contact.attributes?.email || '').toLowerCase();
    return fName.includes(searchLower) || lName.includes(searchLower) || contactEmail.includes(searchLower);
  }) || [];

  const handleSelectContact = (contact: typeof filteredContacts[0]) => {
    setContactId(contact._id);
    setContactSearch(`${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim());
    setShowContactDropdown(false);
    // Auto-fill email
    if (contact.attributes?.email && !email) {
      setEmail(contact.attributes.email);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate based on mode
    if (mode === 'existing' && !contactId) {
      toast.error('Please select a contact');
      return;
    }
    if (mode === 'new' && (!email || !firstName)) {
      toast.error('Email and first name are required');
      return;
    }
    if (!email) {
      toast.error('Email is required');
      return;
    }

    try {
      const response = await createUser.mutateAsync({
        contactId: mode === 'existing' ? contactId : undefined,
        email,
        firstName: mode === 'new' ? firstName : undefined,
        lastName: mode === 'new' ? lastName : undefined,
        portalRoleId: roleId || undefined,
        sendWelcomeEmail,
      });
      setResult({
        accessCode: response.accessCode,
        welcomeEmailSent: response.welcomeEmailSent,
      });
      toast.success('Portal user created');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create portal user');
    }
  };

  const selectedContact = contactsData?.contacts.find(c => c._id === contactId);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg shadow-xl w-full max-w-md mx-4 border border-border">
        <div className="p-6 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground">Invite to Portal</h2>
          <p className="text-sm text-muted-foreground mt-1">Send a portal invite to a contact or new email</p>
        </div>

        {result ? (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
              <Check className="h-5 w-5 text-green-500" />
              <span className="text-green-400">Portal user created successfully!</span>
            </div>

            {!result.welcomeEmailSent && (
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <WarningCircle className="h-5 w-5 text-amber-500" />
                  <span className="font-medium text-amber-400">Welcome email not sent</span>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  Share these credentials with the user:
                </p>
                <div className="bg-muted rounded p-3 text-sm">
                  <div className="text-foreground">Email: {email}</div>
                  <div className="mt-2 text-foreground">Access Code:</div>
                  <div className="text-2xl font-bold tracking-[0.5em] text-center py-2 text-foreground">{result.accessCode}</div>
                  <div className="text-xs text-amber-500">Expires in 24 hours</div>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-gray-100"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Mode toggle */}
            <div className="flex gap-2 p-1 bg-muted rounded-lg">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors ${
                  mode === 'existing'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Existing Contact
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors ${
                  mode === 'new'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                New Email
              </button>
            </div>

            {mode === 'existing' ? (
              /* Existing contact search */
              <div ref={contactDropdownRef} className="relative">
                <label className="block text-sm font-medium text-foreground mb-1">
                  Contact *
                </label>
                <div className="relative">
                  <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={contactSearch}
                    onChange={(e) => {
                      setContactSearch(e.target.value);
                      setShowContactDropdown(true);
                      if (!e.target.value) setContactId('');
                    }}
                    onFocus={() => setShowContactDropdown(true)}
                    placeholder="Search contacts by name or email..."
                    className="w-full bg-muted border border-border rounded-lg pl-10 pr-10 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                  />
                  <CaretDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
                {showContactDropdown && (
                  <div className="absolute z-10 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredContacts.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-muted-foreground">
                        {contactSearch ? 'No contacts found' : 'Start typing to search contacts'}
                      </div>
                    ) : (
                      filteredContacts.slice(0, 50).map((contact) => (
                        <button
                          key={contact._id}
                          type="button"
                          onClick={() => handleSelectContact(contact)}
                          className={`w-full px-4 py-2 text-left hover:bg-muted flex flex-col ${
                            contactId === contact._id ? 'bg-primary/10' : ''
                          }`}
                        >
                          <span className="text-sm font-medium text-foreground">
                            {contact.attributes?.firstName} {contact.attributes?.lastName}
                          </span>
                          {contact.attributes?.email && (
                            <span className="text-xs text-muted-foreground">{contact.attributes.email}</span>
                          )}
                        </button>
                      ))
                    )}
                    {filteredContacts.length > 50 && (
                      <div className="px-4 py-2 text-xs text-muted-foreground border-t border-border">
                        Showing 50 of {filteredContacts.length} results. Type more to narrow down.
                      </div>
                    )}
                  </div>
                )}
                {contactId && selectedContact && !showContactDropdown && (
                  <input type="hidden" name="contactId" value={contactId} required />
                )}
              </div>
            ) : (
              /* New contact fields */
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="John"
                      className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Doe"
                      className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground -mt-2">
                  A new contact will be created automatically
                </p>
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Email *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="user@example.com"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Portal Role
              </label>
              <select
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              >
                <option value="">Default Role</option>
                {portalRoles.map((role: { _id: string; name: string }) => (
                  <option key={role._id} value={role._id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="sendWelcomeEmail"
                checked={sendWelcomeEmail}
                onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                className="rounded border-border text-primary focus:ring-ring"
              />
              <label htmlFor="sendWelcomeEmail" className="text-sm text-foreground">
                Send welcome email with access code
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border mt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-border rounded-lg text-sm font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createUser.isPending}
                className="px-4 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-gray-100 disabled:opacity-50"
              >
                {createUser.isPending ? 'Sending...' : 'Send Invite'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
