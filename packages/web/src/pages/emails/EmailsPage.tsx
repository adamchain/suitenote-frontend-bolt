import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { FilterBar } from '../../components/ui/FilterBar';
import { EmailContent } from '../../components/ui/EmailContent';
import { RightDrawer, DrawerSection } from '../../components/ui/RightDrawer';
import { ListRow } from '../../components/ui/ListRow';
import { EmailDrawer } from '../../components/emails';
import { useEmailUsage, useEmailTemplates, useGmailStatus, useConnectGmail, useDisconnectGmail, useSyncGmail, useSendGmail, useGmailThreads, useGmailSent, useMarkAllEmailsAsRead, useUpdateEmailSignature, usePinThread, type GmailSentEmail } from '../../services/emails.api';
import { useQueryClient } from '@tanstack/react-query';
import { useCampaigns, type Campaign } from '../../services/campaigns.api';
import { useEmailLists, useDeleteEmailList, type EmailList } from '../../services/emailLists.api';
import { ComposeEmailModal } from './ComposeEmailModal';
import { CreateCampaignModal } from './CreateCampaignModal';
import { CampaignDetailModal } from './CampaignDetailModal';
import { EmailListModal } from './EmailListModal';
import {
  ModulePage,
  ModuleSidebar,
  SidebarNav,
  SidebarSection,
  SidebarItem,
  SidebarDivider,
} from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import {
  Envelope,
  Megaphone,
  PaperPlaneTilt,
  Plus,
  Gear,
  CheckCircle,
  Warning,
  SignOut,
  Tray,
  ArrowsClockwise,
  UsersThree,
  Trash,
  MagnifyingGlass,
  X,
  Circle,
  PushPin,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import { getStatusClasses } from '../../lib/statusConfig';

type TabId = 'inbox' | 'compose' | 'sent' | 'lists' | 'campaigns' | 'settings';

const TABS: { id: TabId; label: string; icon: typeof Envelope }[] = [
  { id: 'inbox', label: 'Inbox', icon: Tray },
  { id: 'compose', label: 'Compose', icon: Envelope },
  { id: 'sent', label: 'Sent', icon: PaperPlaneTilt },
  { id: 'lists', label: 'Lists', icon: UsersThree },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'settings', label: 'Settings', icon: Gear },
];

function getCampaignStatusBadge(status: string) {
  switch (status) {
    case 'draft':
      return <Badge variant="secondary">Draft</Badge>;
    case 'scheduled':
      return <Badge variant="warning">Scheduled</Badge>;
    case 'sending':
      return <Badge variant="info">Sending</Badge>;
    case 'sent':
      return <Badge variant="success">Sent</Badge>;
    case 'paused':
      return <Badge variant="warning">Paused</Badge>;
    case 'cancelled':
      return <Badge variant="danger">Cancelled</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

// Format relative time like Gmail
function formatRelativeTime(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const emailDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (emailDate.getTime() === today.getTime()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (emailDate.getTime() === yesterday.getTime()) {
    return 'Yesterday';
  }

  const thisYear = now.getFullYear() === date.getFullYear();
  if (thisYear) {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function EmailsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabId>('inbox');
  const [composeOpen, setComposeOpen] = useState(false);
  const [createCampaignOpen, setCreateCampaignOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [emailListModalOpen, setEmailListModalOpen] = useState(false);
  const [selectedEmailList, setSelectedEmailList] = useState<EmailList | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [defaultRecipient, setDefaultRecipient] = useState<{ type: 'external'; email: string; name?: string } | undefined>();
  const [composeEmailList, setComposeEmailList] = useState<EmailList | null>(null);
  const [listsExpanded, setListsExpanded] = useState(true);
  const [campaignsExpanded, setCampaignsExpanded] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const queryClient = useQueryClient();
  const markAllAsRead = useMarkAllEmailsAsRead();

  // Mark all inbound emails as read when viewing inbox
  useEffect(() => {
    if (activeTab === 'inbox') {
      markAllAsRead.mutate(undefined, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['inbound-emails', 'unread-count'] });
        },
      });
    }
  }, [activeTab]);

  // Check for Gmail connection success from callback
  useEffect(() => {
    const gmailParam = searchParams.get('gmail');
    if (gmailParam === 'connected') {
      toast.success('Gmail connected successfully!');
      setActiveTab('settings');
      searchParams.delete('gmail');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Handle tab parameter from URL
  useEffect(() => {
    const tab = searchParams.get('tab') as TabId | null;
    const toEmail = searchParams.get('to');
    const toName = searchParams.get('name');

    if (tab === 'compose' && toEmail) {
      setDefaultRecipient({
        type: 'external',
        email: toEmail,
        name: toName || undefined,
      });
      setComposeOpen(true);
      searchParams.delete('tab');
      searchParams.delete('to');
      searchParams.delete('name');
      setSearchParams(searchParams, { replace: true });
    } else if (tab === 'compose') {
      setComposeOpen(true);
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    } else if (tab && TABS.some(t => t.id === tab)) {
      setActiveTab(tab);
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data: usage } = useEmailUsage();
  const { data: campaignsData, isLoading: loadingCampaigns } = useCampaigns({ page: 1, limit: 100 });
  const { data: emailLists = [] } = useEmailLists();

  const campaigns = campaignsData?.campaigns || [];

  const filteredCampaigns = campaigns.filter((campaign) => {
    if (statusFilter && campaign.status !== statusFilter) return false;
    if (searchTerm) {
      return campaign.name.toLowerCase().includes(searchTerm.toLowerCase());
    }
    return true;
  });

  return (
    <ModulePage
      title="Emails"
      titleExtra={usage && (
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          <span className="font-medium">{usage.emails.toLocaleString()}</span>
          <span className="text-muted-foreground"> / {usage.emailLimit.toLocaleString()}</span>
        </span>
      )}
      overflowHidden
      onPanelMenuClick={() => setMobileSidebarOpen(true)}
      actions={
        <PageHeaderAction onClick={() => {
          if (activeTab === 'campaigns') setCreateCampaignOpen(true);
          else if (activeTab === 'lists') { setSelectedEmailList(null); setEmailListModalOpen(true); }
          else setComposeOpen(true);
        }} icon={Plus}>
          {activeTab === 'campaigns' ? 'New Campaign' : activeTab === 'lists' ? 'New List' : 'Compose'}
        </PageHeaderAction>
      }
    >
      <div className="flex flex-1 min-h-0 overflow-hidden border-t border-border bg-white dark:bg-background text-[#202244] dark:text-foreground">
        {/* Left panel - using shared ModuleSidebar components */}
        <ModuleSidebar
          mobileOverlay
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        >
          <SidebarNav>
            {/* Inbox, Compose, Sent */}
            <div className="mb-3 px-2">
              {TABS.filter(t => ['inbox', 'compose', 'sent'].includes(t.id)).map((tab) => (
                <SidebarItem
                  key={tab.id}
                  icon={<tab.icon className="h-4 w-4" />}
                  label={tab.label}
                  active={activeTab === tab.id}
                  onClick={() => { setActiveTab(tab.id); setStatusFilter(''); setSearchTerm(''); setMobileSidebarOpen(false); }}
                />
              ))}
            </div>

            {/* Lists section */}
            <SidebarSection
              title="Lists"
              expanded={listsExpanded}
              onToggle={() => setListsExpanded(!listsExpanded)}
              showAddButton
              onAdd={() => { setActiveTab('lists'); setSelectedEmailList(null); setEmailListModalOpen(true); }}
              addTitle="New list"
            >
              <SidebarItem
                icon={<UsersThree className="h-4 w-4" />}
                label="All lists"
                active={activeTab === 'lists'}
                onClick={() => { setActiveTab('lists'); setStatusFilter(''); setSearchTerm(''); setMobileSidebarOpen(false); }}
              />
              {emailLists.map((list) => (
                <SidebarItem
                  key={list._id}
                  label={list.name}
                  title={list.name}
                  onClick={() => {
                    setActiveTab('lists');
                    setSelectedEmailList(list);
                    setEmailListModalOpen(true);
                    setMobileSidebarOpen(false);
                  }}
                />
              ))}
            </SidebarSection>

            {/* Campaigns section */}
            <SidebarSection
              title="Campaigns"
              expanded={campaignsExpanded}
              onToggle={() => setCampaignsExpanded(!campaignsExpanded)}
              showAddButton
              onAdd={() => { setActiveTab('campaigns'); setCreateCampaignOpen(true); }}
              addTitle="New campaign"
            >
              <SidebarItem
                icon={<Megaphone className="h-4 w-4" />}
                label="All campaigns"
                active={activeTab === 'campaigns'}
                onClick={() => { setActiveTab('campaigns'); setStatusFilter(''); setSearchTerm(''); setMobileSidebarOpen(false); }}
              />
              {campaigns.slice(0, 20).map((campaign) => (
                <SidebarItem
                  key={campaign._id}
                  label={campaign.name}
                  title={campaign.name}
                  onClick={() => {
                    setActiveTab('campaigns');
                    setSelectedCampaign(campaign);
                    setMobileSidebarOpen(false);
                  }}
                />
              ))}
              {campaigns.length > 20 && (
                <span className="block px-2 py-1.5 text-xs text-muted-foreground">+{campaigns.length - 20} more</span>
              )}
            </SidebarSection>

            <SidebarDivider />

            {/* Settings */}
            <div className="px-2">
              <SidebarItem
                icon={<Gear className="h-4 w-4" />}
                label="Settings"
                active={activeTab === 'settings'}
                onClick={() => { setActiveTab('settings'); setStatusFilter(''); setSearchTerm(''); setMobileSidebarOpen(false); }}
              />
            </div>
          </SidebarNav>
        </ModuleSidebar>

        {/* Main content - match Messages/Calendar layout */}
        <div className="flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden bg-white dark:bg-background">
          {activeTab === 'inbox' && <InboxPanel />}
          {activeTab === 'compose' && <ComposePanel onCompose={() => setComposeOpen(true)} />}
          {activeTab === 'sent' && <SentEmailsPanel />}
          {activeTab === 'lists' && (
            <div className="h-full overflow-y-auto p-5">
              <EmailListsPanel
                onCreateList={() => { setSelectedEmailList(null); setEmailListModalOpen(true); }}
                onEditList={(list) => { setSelectedEmailList(list); setEmailListModalOpen(true); }}
                onSendToList={(list) => { setComposeEmailList(list); setComposeOpen(true); }}
              />
            </div>
          )}
          {activeTab === 'campaigns' && (
            <div className="h-full overflow-y-auto p-5">
              <CampaignsPanel
                campaigns={filteredCampaigns}
                loading={loadingCampaigns}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                onCreateCampaign={() => setCreateCampaignOpen(true)}
                onViewCampaign={setSelectedCampaign}
              />
            </div>
          )}
          {activeTab === 'settings' && (
            <div className="h-full overflow-y-auto p-5">
              <SettingsPanel />
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <ComposeEmailModal
        isOpen={composeOpen}
        onClose={() => {
          setComposeOpen(false);
          setDefaultRecipient(undefined);
          setComposeEmailList(null);
        }}
        defaultRecipient={defaultRecipient}
        defaultEmailList={composeEmailList || undefined}
      />

      <CreateCampaignModal
        isOpen={createCampaignOpen}
        onClose={() => setCreateCampaignOpen(false)}
      />

      {selectedCampaign && (
        <CampaignDetailModal
          campaign={selectedCampaign}
          isOpen={!!selectedCampaign}
          onClose={() => setSelectedCampaign(null)}
        />
      )}

      <EmailListModal
        isOpen={emailListModalOpen}
        onClose={() => { setEmailListModalOpen(false); setSelectedEmailList(null); }}
        list={selectedEmailList}
      />
    </ModulePage>
  );
}

// Compose Panel - Quick compose form
function ComposePanel({ onCompose }: { onCompose: () => void }) {
  const { data: templates } = useEmailTemplates('email', true);
  const { data: gmailStatus } = useGmailStatus();

  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <div className="bg-background rounded-xl border border-border/50 p-8">
          {gmailStatus?.connected ? (
            <div className="text-center">
              <div className="h-16 w-16 mx-auto rounded-2xl flex items-center justify-center mb-5 bg-gradient-to-br from-red-500/20 to-orange-500/20">
                <img src="/gmail-icon.png" alt="Gmail" className="h-10 w-10 rounded-lg" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Send via Gmail</h3>
              <p className="text-sm text-muted-foreground mb-2 max-w-sm mx-auto">
                Compose and send emails directly from your Gmail account.
              </p>
              <p className="text-xs text-green-600 dark:text-emerald-400 mb-6">
                Sending as: {gmailStatus.email}
              </p>
              <Button size="lg" onClick={onCompose} leftIcon={<Envelope className="h-5 w-5" />}>
                Compose Email
              </Button>
            </div>
          ) : (
            <div className="text-center">
              <div className="h-16 w-16 mx-auto rounded-2xl flex items-center justify-center mb-5 bg-muted opacity-50">
                <img src="/gmail-icon.png" alt="Gmail" className="h-10 w-10 rounded-lg" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Connect Gmail to Send Emails</h3>
              <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                Connect your Gmail account to compose and send emails directly from the app.
              </p>
              <Button
                onClick={() => window.location.href = '/emails?tab=settings'}
                variant="outline"
                leftIcon={<Gear className="h-4 w-4" />}
              >
                Connect Gmail
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Gmail-like Inbox Panel with compact rows
function InboxPanel() {
  const { data: gmailStatus } = useGmailStatus();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 50;
  const { data: threadsData, isLoading, refetch, isFetching } = useGmailThreads({ page, limit });
  const syncGmail = useSyncGmail();
  const pinThread = usePinThread();
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);

  const total = threadsData?.total || 0;
  const totalPages = Math.ceil(total / limit);
  const startIndex = (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 30000);
    return () => clearInterval(interval);
  }, [refetch]);

  const handleSync = async () => {
    try {
      const result = await syncGmail.mutateAsync({ maxResults: 200, query: 'newer_than:14d' });
      toast.success(`Synced ${result.synced} emails${result.newContacts > 0 ? `, created ${result.newContacts} new contacts` : ''}`);
      refetch();
    } catch {
      toast.error('Failed to sync emails');
    }
  };

  const handlePin = async (e: React.MouseEvent, threadId: string, currentlyPinned: boolean) => {
    e.stopPropagation();
    try {
      await pinThread.mutateAsync({ threadId, pinned: !currentlyPinned });
    } catch {
      toast.error('Failed to pin email');
    }
  };

  // If Gmail not connected, show connect prompt
  if (!gmailStatus?.connected) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto rounded-2xl flex items-center justify-center mb-5 bg-gradient-to-br from-red-500/20 to-orange-500/20">
            <img src="/gmail-icon.png" alt="Gmail" className="h-12 w-12 rounded-lg" />
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">Connect Gmail to see your inbox</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Connect your Gmail account to sync emails, automatically create contacts, and manage your inbox.
          </p>
          <Button
            size="lg"
            onClick={() => window.location.href = '/emails?tab=settings'}
            leftIcon={<Gear className="h-5 w-5" />}
          >
            Go to Settings
          </Button>
        </div>
      </div>
    );
  }

  const threads = threadsData?.threads || [];

  // Filter threads by search query
  const filteredThreads = threads.filter(thread => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const subject = (thread.subject || '').toLowerCase();
    const snippet = (thread.snippet || '').toLowerCase();
    const from = (thread.lastMessage?.from || '').toLowerCase();
    const fromName = (thread.lastMessage?.fromName || '').toLowerCase();
    const contactName = thread.contact
      ? `${thread.contact.attributes.firstName || ''} ${thread.contact.attributes.lastName || ''}`.toLowerCase()
      : '';
    return subject.includes(query) || snippet.includes(query) || from.includes(query) || fromName.includes(query) || contactName.includes(query);
  });

  return (
    <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-background text-[#202244] dark:text-foreground">
      {/* Toolbar */}
      <div className="page-bar-row border-b border-border flex items-center gap-2 shrink-0 bg-white dark:bg-background">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search emails..."
            className="w-full pl-9 pr-9 h-8 text-sm border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground placeholder:text-muted-foreground"
            style={{ backgroundColor: 'var(--search-bg)' }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {isFetching && !isLoading && (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-border border-t-primary" />
          )}
          <button
            onClick={handleSync}
            disabled={syncGmail.isPending}
            className="flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-lg border border-border bg-background hover:bg-muted transition-colors disabled:opacity-50"
          >
            <ArrowsClockwise className={cn('h-3.5 w-3.5', syncGmail.isPending && 'animate-spin')} />
            Sync
          </button>
        </div>

        {/* Pagination info and controls */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {searchQuery
              ? `${filteredThreads.length} of ${threads.length}`
              : total > 0
                ? `${startIndex}-${endIndex} of ${total}`
                : '0 conversations'}
          </span>
          {totalPages > 1 && !searchQuery && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || isFetching}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Previous page"
              >
                <CaretLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || isFetching}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Next page"
              >
                <CaretRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Email list - Gmail-like compact rows */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
          </div>
        ) : threads.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground px-4">
            <Tray className="h-12 w-12 mb-3 opacity-30" />
            <p className="text-sm font-medium text-foreground">No emails yet</p>
            <p className="text-xs text-center mt-1 mb-4">Click sync to fetch your emails from Gmail</p>
            <Button size="sm" onClick={handleSync} isLoading={syncGmail.isPending}>
              Sync Now
            </Button>
          </div>
        ) : filteredThreads.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <MagnifyingGlass className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm font-medium text-foreground">No results</p>
            <p className="text-xs text-muted-foreground">Try a different search</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredThreads.map((thread) => {
              const senderName = thread.contact
                ? `${thread.contact.attributes.firstName || ''} ${thread.contact.attributes.lastName || ''}`.trim()
                : thread.lastMessage.fromName || thread.lastMessage.from.split('@')[0];
              const hasAttachment = false; // TODO: Check for attachments
              const isUnread = thread.hasUnread || false;
              const isPinned = thread.pinned || false;

              return (
                <div
                  key={thread.threadId}
                  onClick={() => setSelectedThreadId(thread.threadId)}
                  className={cn(
                    'flex items-center h-8 px-2 cursor-pointer transition-colors group',
                    'hover:bg-muted/50',
                    selectedThreadId === thread.threadId && 'bg-primary/5',
                    isPinned && 'bg-amber-500/5'
                  )}
                >
                  {/* Pin icon */}
                  <button
                    onClick={(e) => handlePin(e, thread.threadId, isPinned)}
                    className={cn(
                      'w-6 flex-shrink-0 flex justify-center p-0.5 rounded transition-colors',
                      isPinned
                        ? 'text-amber-500'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                    title={isPinned ? 'Unpin' : 'Pin'}
                  >
                    <PushPin className="h-3.5 w-3.5" weight={isPinned ? 'fill' : 'regular'} />
                  </button>

                  {/* Unread indicator */}
                  <div className="w-1 flex-shrink-0 flex justify-center">
                    {isUnread && <Circle className="h-2 w-2 text-primary" weight="fill" />}
                  </div>

                  {/* Sender - fixed width */}
                  <div className={cn(
                    'w-44 flex-shrink-0 truncate text-sm pr-3',
                    isUnread ? 'font-semibold text-foreground' : 'text-foreground'
                  )}>
                    {senderName}
                  </div>

                  {/* Subject + snippet - flexible */}
                  <div className="flex-1 min-w-0 flex items-center gap-2 pr-3">
                    <span className={cn(
                      'truncate text-sm',
                      isUnread ? 'font-semibold text-foreground' : 'text-foreground'
                    )}>
                      {thread.subject || '(no subject)'}
                    </span>
                    <span className="text-muted-foreground text-sm">—</span>
                    <span className="truncate text-sm text-muted-foreground flex-1">
                      {thread.snippet || ''}
                    </span>
                  </div>

                  {/* Message count */}
                  {thread.messageCount > 1 && (
                    <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded flex-shrink-0 mr-2">
                      {thread.messageCount}
                    </span>
                  )}

                  {/* Attachment indicator */}
                  {hasAttachment && (
                    <Paperclip className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0 mr-2" />
                  )}

                  {/* Date - fixed width */}
                  <div className={cn(
                    'w-20 text-right text-xs flex-shrink-0',
                    isUnread ? 'font-semibold text-foreground' : 'text-muted-foreground'
                  )}>
                    {formatRelativeTime(new Date(thread.lastMessageAt))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Email Drawer */}
      <EmailDrawer
        threadId={selectedThreadId}
        onClose={() => setSelectedThreadId(null)}
        onReplySuccess={() => refetch()}
      />
    </div>
  );
}

// Sent Emails Panel - Gmail-like compact rows
function SentEmailsPanel() {
  const { data: gmailStatus } = useGmailStatus();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 50;
  const { data: sentData, isLoading, isFetching, refetch } = useGmailSent({ page, limit });
  const [selectedEmail, setSelectedEmail] = useState<GmailSentEmail | null>(null);

  const total = sentData?.total || 0;
  const totalPages = Math.ceil(total / limit);
  const startIndex = (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 30000);
    return () => clearInterval(interval);
  }, [refetch]);

  if (!gmailStatus?.connected) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto rounded-2xl flex items-center justify-center mb-5 bg-gradient-to-br from-red-500/20 to-orange-500/20">
            <img src="/gmail-icon.png" alt="Gmail" className="h-12 w-12 rounded-lg" />
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">Connect Gmail to see sent emails</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Connect your Gmail account to view emails you've sent.
          </p>
          <Button
            size="lg"
            onClick={() => window.location.href = '/emails?tab=settings'}
            leftIcon={<Gear className="h-5 w-5" />}
          >
            Go to Settings
          </Button>
        </div>
      </div>
    );
  }

  const emails = sentData?.emails || [];

  // Filter by search
  const filteredEmails = emails.filter(email => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const to = (email.to || '').toLowerCase();
    const subject = (email.subject || '').toLowerCase();
    const body = (email.textBody || '').toLowerCase();
    const contactName = email.contactId
      ? `${email.contactId.attributes.firstName || ''} ${email.contactId.attributes.lastName || ''}`.toLowerCase()
      : '';
    return to.includes(query) || subject.includes(query) || body.includes(query) || contactName.includes(query);
  });

  return (
    <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-background text-[#202244] dark:text-foreground">
      {/* Toolbar */}
      <div className="page-bar-row border-b border-border flex items-center gap-2 shrink-0 bg-white dark:bg-background">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sent emails..."
            className="w-full pl-9 pr-9 h-8 text-sm border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground placeholder:text-muted-foreground"
            style={{ backgroundColor: 'var(--search-bg)' }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {isFetching && !isLoading && (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-border border-t-primary" />
          )}
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <ArrowsClockwise className={cn('h-4 w-4', isFetching && 'animate-spin')} />
          </button>
        </div>

        {/* Pagination info and controls */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {searchQuery
              ? `${filteredEmails.length} of ${emails.length}`
              : total > 0
                ? `${startIndex}-${endIndex} of ${total}`
                : '0 sent'}
          </span>
          {totalPages > 1 && !searchQuery && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || isFetching}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Previous page"
              >
                <CaretLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || isFetching}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Next page"
              >
                <CaretRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Email list - Gmail-like compact rows */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
          </div>
        ) : emails.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <PaperPlaneTilt className="h-12 w-12 mb-3 opacity-30" />
            <p className="text-sm font-medium text-foreground">No sent emails</p>
            <p className="text-xs mt-1">Emails you send will appear here</p>
          </div>
        ) : filteredEmails.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <MagnifyingGlass className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm font-medium text-foreground">No results</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredEmails.map((email) => {
              const recipientName = email.contactId
                ? `${email.contactId.attributes.firstName || ''} ${email.contactId.attributes.lastName || ''}`.trim()
                : email.to.split('@')[0];

              return (
                <div
                  key={email._id}
                  onClick={() => setSelectedEmail(email)}
                  className={cn(
                    'flex items-center h-8 px-2 cursor-pointer transition-colors group',
                    'hover:bg-muted/50',
                    selectedEmail?._id === email._id && 'bg-primary/5'
                  )}
                >
                  {/* "To" label */}
                  <span className="text-xs text-muted-foreground w-6 flex-shrink-0">To:</span>

                  {/* Recipient - fixed width */}
                  <div className="w-44 flex-shrink-0 truncate text-sm text-foreground pr-3">
                    {recipientName}
                  </div>

                  {/* Subject + snippet - flexible */}
                  <div className="flex-1 min-w-0 flex items-center gap-2 pr-3">
                    <span className="truncate text-sm text-foreground">
                      {email.subject || '(no subject)'}
                    </span>
                    <span className="text-muted-foreground text-sm">—</span>
                    <span className="truncate text-sm text-muted-foreground flex-1">
                      {email.textBody?.substring(0, 100) || ''}
                    </span>
                  </div>

                  {/* Date - fixed width */}
                  <div className="w-20 text-right text-xs text-muted-foreground flex-shrink-0">
                    {formatRelativeTime(new Date(email.receivedAt || email.createdAt))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sent Email Drawer */}
      <RightDrawer
        open={!!selectedEmail}
        onOpenChange={(open) => !open && setSelectedEmail(null)}
        title={selectedEmail?.subject || 'Sent Email'}
        subtitle={selectedEmail ? `To: ${selectedEmail.to}` : undefined}
        width="wide"
      >
        {selectedEmail && (
          <div className="flex flex-col h-full">
            <DrawerSection>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground w-12">From:</span>
                  <span className="text-foreground">{selectedEmail.from}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground w-12">To:</span>
                  <span className="text-foreground">{selectedEmail.to}</span>
                </div>
                {selectedEmail.cc && (
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-12">Cc:</span>
                    <span className="text-foreground">{selectedEmail.cc}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground w-12">Date:</span>
                  <span className="text-foreground">
                    {new Date(selectedEmail.receivedAt || selectedEmail.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            </DrawerSection>

            {selectedEmail.contactId && (
              <DrawerSection>
                <div className="p-3 bg-muted/50 rounded-lg border border-border/50">
                  <p className="text-xs text-muted-foreground">
                    Sent to contact:{' '}
                    <a href={`/contacts/${selectedEmail.contactId._id}`} className="font-medium text-primary hover:underline">
                      {selectedEmail.contactId.attributes.firstName} {selectedEmail.contactId.attributes.lastName}
                    </a>
                  </p>
                </div>
              </DrawerSection>
            )}

            <DrawerSection title="Content" className="flex-1 overflow-y-auto">
              <EmailContent
                html={selectedEmail.htmlBody}
                text={selectedEmail.textBody}
                variant="outbound"
                className="text-foreground"
              />
            </DrawerSection>
          </div>
        )}
      </RightDrawer>
    </div>
  );
}

// Campaigns Panel
function CampaignsPanel({
  campaigns,
  loading,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onCreateCampaign,
  onViewCampaign,
}: {
  campaigns: Campaign[];
  loading: boolean;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onCreateCampaign: () => void;
  onViewCampaign: (campaign: Campaign) => void;
}) {
  const statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'draft', label: 'Draft' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'sending', label: 'Sending' },
    { value: 'sent', label: 'Sent' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <div className="space-y-4">
      <FilterBar>
        <FilterBar.Search
          value={searchTerm}
          onChange={onSearchChange}
          placeholder="Search campaigns..."
        />
        <FilterBar.Select
          value={statusFilter}
          onChange={onStatusFilterChange}
          options={statusOptions}
        />
      </FilterBar>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-background rounded-xl border border-border/50 py-16">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-4 bg-gradient-to-br from-purple-500/20 to-pink-500/20">
              <Megaphone className="h-8 w-8 text-purple-500" />
            </div>
            <p className="text-lg font-semibold text-foreground">No campaigns yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-6">
              Create a campaign to send emails to multiple contacts
            </p>
            <Button onClick={onCreateCampaign} leftIcon={<Plus className="h-4 w-4" />}>
              Create Campaign
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {campaigns.map((campaign) => (
            <div
              key={campaign._id}
              onClick={() => onViewCampaign(campaign)}
              className="bg-background rounded-xl border border-border/50 p-5 cursor-pointer hover:border-primary/30 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-foreground truncate">{campaign.name}</h3>
                  <p className="text-sm text-muted-foreground truncate mt-1">{campaign.subject}</p>
                </div>
                {getCampaignStatusBadge(campaign.status)}
              </div>

              {campaign.status === 'sent' && campaign.statistics && (
                <div className="grid grid-cols-3 gap-2 text-center border-t border-border/50 pt-4 mt-4">
                  <div>
                    <p className="text-xl font-semibold text-foreground">{campaign.statistics.sent}</p>
                    <p className="text-xs text-muted-foreground">Sent</p>
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-green-500">{campaign.statistics.opened}</p>
                    <p className="text-xs text-muted-foreground">Opened</p>
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-primary">{campaign.statistics.clicked}</p>
                    <p className="text-xs text-muted-foreground">Clicked</p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between mt-4 pt-4 border-t border-border/50 text-xs text-muted-foreground">
                <span>
                  {campaign.scheduledFor
                    ? `Scheduled: ${new Date(campaign.scheduledFor).toLocaleDateString()}`
                    : `Created: ${new Date(campaign.createdAt).toLocaleDateString()}`}
                </span>
                {campaign.audienceCount && (
                  <span>{campaign.audienceCount} recipients</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Email Lists Panel
function EmailListsPanel({
  onCreateList,
  onEditList,
  onSendToList,
}: {
  onCreateList: () => void;
  onEditList: (list: EmailList) => void;
  onSendToList: (list: EmailList) => void;
}) {
  const { data: lists, isLoading } = useEmailLists();
  const deleteList = useDeleteEmailList();

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      await deleteList.mutateAsync(id);
      toast.success('Email list deleted');
    } catch {
      toast.error('Failed to delete list');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
      </div>
    );
  }

  if (!lists || lists.length === 0) {
    return (
      <div className="bg-background rounded-xl border border-border/50 py-16">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-4 bg-gradient-to-br from-blue-500/20 to-cyan-500/20">
            <UsersThree className="h-8 w-8 text-blue-500" />
          </div>
          <p className="text-lg font-semibold text-foreground">No email lists yet</p>
          <p className="text-sm text-muted-foreground mt-1 mb-6">
            Create lists to organize contacts for campaigns
          </p>
          <Button onClick={onCreateList} leftIcon={<Plus className="h-4 w-4" />}>
            Create List
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {lists.map((list) => (
        <div
          key={list._id}
          className="bg-background rounded-xl border border-border/50 p-5 hover:border-primary/30 hover:shadow-sm transition-all cursor-pointer"
          onClick={() => onEditList(list)}
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${list.color}20` }}
              >
                <UsersThree className="h-5 w-5" style={{ color: list.color }} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">{list.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {list.memberCount} {list.memberCount === 1 ? 'member' : 'members'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSendToList(list);
                }}
                className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                title="Send email to list"
              >
                <Envelope className="h-4 w-4" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(list._id, list.name);
                }}
                className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
              >
                <Trash className="h-4 w-4" />
              </button>
            </div>
          </div>

          {list.description && (
            <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{list.description}</p>
          )}

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-4 border-t border-border/50">
            <span>Created {new Date(list.createdAt).toLocaleDateString()}</span>
            {list.isDynamic && (
              <Badge variant="secondary" className="text-[10px]">Dynamic</Badge>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// Settings Panel
function SettingsPanel() {
  const { data: gmailStatus, isLoading: loadingStatus, refetch } = useGmailStatus();
  const connectGmail = useConnectGmail();
  const disconnectGmail = useDisconnectGmail();
  const updateEmailSignature = useUpdateEmailSignature();
  const [signature, setSignature] = useState('');
  const [signatureLoaded, setSignatureLoaded] = useState(false);

  useEffect(() => {
    if (gmailStatus?.emailSignature && !signatureLoaded) {
      const rawSignature = gmailStatus.emailSignature.replace(/<br\s*\/?>/gi, '\n');
      setSignature(rawSignature);
      setSignatureLoaded(true);
    } else if (gmailStatus?.connected && !gmailStatus?.emailSignature && !signatureLoaded) {
      setSignatureLoaded(true);
    }
  }, [gmailStatus, signatureLoaded]);

  const handleSaveSignature = async () => {
    try {
      const htmlSignature = signature.replace(/\n/g, '<br>');
      await updateEmailSignature.mutateAsync(htmlSignature);
      toast.success('Email signature saved');
    } catch {
      toast.error('Failed to save signature');
    }
  };

  const handleConnect = async () => {
    try {
      const redirectUrl = `${window.location.origin}/emails`;
      const result = await connectGmail.mutateAsync(redirectUrl);
      window.location.href = result.authUrl;
    } catch {
      toast.error('Failed to start Gmail connection');
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Gmail?')) return;
    try {
      await disconnectGmail.mutateAsync();
      toast.success('Gmail disconnected');
      refetch();
    } catch {
      toast.error('Failed to disconnect Gmail');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* Gmail Integration Card */}
      <div className="bg-background rounded-xl border border-border/50 overflow-hidden">
        <div className="px-6 py-5 border-b border-border/50">
          <h2 className="text-base font-semibold text-foreground">Email Integrations</h2>
          <p className="text-sm text-muted-foreground mt-1">Connect your email account to send and receive emails</p>
        </div>

        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-500/20 to-orange-500/20 flex items-center justify-center flex-shrink-0">
              <img src="/gmail-icon.png" alt="Gmail" className="h-10 w-10 rounded-lg" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">Gmail</h3>
                {loadingStatus ? (
                  <Badge variant="secondary">Checking...</Badge>
                ) : gmailStatus?.connected ? (
                  <Badge variant="success" className="flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="secondary">Not connected</Badge>
                )}
              </div>

              {gmailStatus?.connected ? (
                <div className="mt-2 space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Connected as <span className="text-foreground font-medium">{gmailStatus.email}</span>
                  </p>
                  {gmailStatus.connectedAt && (
                    <p className="text-xs text-muted-foreground">
                      Connected {new Date(gmailStatus.connectedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mt-1">
                  Connect your Gmail account to send and receive emails
                </p>
              )}

              <div className="mt-4">
                {gmailStatus?.connected ? (
                  <Button
                    variant="outline"
                    onClick={handleDisconnect}
                    isLoading={disconnectGmail.isPending}
                    leftIcon={<SignOut className="h-4 w-4" />}
                  >
                    Disconnect
                  </Button>
                ) : (
                  <Button
                    onClick={handleConnect}
                    isLoading={connectGmail.isPending}
                    leftIcon={<img src="/gmail-icon.png" alt="" className="h-4 w-4 rounded" />}
                  >
                    Connect Gmail
                  </Button>
                )}
              </div>
            </div>
          </div>

          {!gmailStatus?.connected && (
            <div className="mt-6 p-4 bg-blue-500/5 border border-blue-500/20 rounded-xl">
              <div className="flex gap-3">
                <Warning className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium">What happens when you connect?</p>
                  <ul className="mt-2 text-sm text-muted-foreground space-y-1 list-disc list-inside">
                    <li>Send emails directly from this app</li>
                    <li>Receive and track replies automatically</li>
                    <li>Emails are linked to contact records</li>
                    <li>Your credentials are stored securely</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Email Signature Card */}
      <div className="bg-background rounded-xl border border-border/50 overflow-hidden">
        <div className="px-6 py-5 border-b border-border/50">
          <h2 className="text-base font-semibold text-foreground">Email Signature</h2>
          <p className="text-sm text-muted-foreground mt-1">Add a signature that will be appended to your emails</p>
        </div>

        <div className="p-6">
          <textarea
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            rows={5}
            placeholder="Enter your email signature..."
            className="w-full px-4 py-3 bg-muted/50 border-0 rounded-xl text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
          />
          <p className="text-xs text-muted-foreground mt-2">
            You can use HTML tags for formatting
          </p>
          <div className="mt-4">
            <Button
              onClick={handleSaveSignature}
              isLoading={updateEmailSignature.isPending}
            >
              Save Signature
            </Button>
          </div>

          {signature && (
            <div className="mt-5 pt-5 border-t border-border/50">
              <p className="text-xs text-muted-foreground mb-2">Preview:</p>
              <div className="p-4 bg-muted/30 rounded-xl">
                <p className="text-muted-foreground text-sm">--</p>
                <div
                  className="text-sm text-foreground mt-1"
                  dangerouslySetInnerHTML={{ __html: signature.replace(/\n/g, '<br>') }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
