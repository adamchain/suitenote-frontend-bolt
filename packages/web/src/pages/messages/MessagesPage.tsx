import { useState, useRef, useEffect } from 'react';
import { useAuthStore } from '../../stores/authStore';
import {
  useChannels,
  useChannel,
  useMessages,
  useSendMessage,
  useCreateChannel,
  useCreateDirectChannel,
  useEditMessage,
  useDeleteMessage,
  useMarkChannelRead,
  useAddChannelMember,
  uploadChatAttachment,
  type ChatChannel,
  type ChatMessage,
} from '../../services/chat.api';
import { toast } from '../../stores/notificationStore';
import { useChatStore } from '../../stores/chatStore';
import { useUsers } from '../../services/settings.api';
import { cn } from '../../lib/utils';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import {
  ModulePage,
  ModuleSidebar,
  SidebarHeader,
  SidebarNav,
  SidebarSection,
  SidebarItem,
  SidebarItemAvatar,
} from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab } from '../../components/page-sections';
import { EmojiPicker } from '../../components/ui/EmojiPicker';
import {
  ArrowLeft,
  ChatCircle,
  DotsThree,
  Hash,
  Lock,
  MagnifyingGlass,
  PaperPlaneTilt,
  Paperclip,
  PencilSimple,
  Smiley,
  Trash,
  UserPlus,
  X,
  File as FileIcon,
} from '@phosphor-icons/react';

// Format timestamp for messages
function formatMessageTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } else if (days === 1) {
    return 'Yesterday';
  } else if (days < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  } else {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
}

// Get initials for avatar
function getInitials(firstName?: string, lastName?: string): string {
  return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase() || '?';
}

// Render message content with clickable links
function renderMessageContent(content: string, isOwnMessage: boolean): React.ReactNode {
  // URL regex pattern that matches http, https, and www URLs
  const urlPattern = /(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi;
  const parts = content.split(urlPattern);

  if (parts.length === 1) {
    return content;
  }

  return parts.map((part, index) => {
    if (urlPattern.test(part)) {
      // Reset regex lastIndex since we're reusing it
      urlPattern.lastIndex = 0;
      const href = part.startsWith('http') ? part : `https://${part}`;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'underline hover:opacity-80',
            isOwnMessage ? 'text-white' : 'text-blue-500'
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

// Get channel display name
function getChannelDisplayName(channel: ChatChannel, currentUserId: string): string {
  if (channel.type === 'direct') {
    const otherMember = channel.members.find(m => m._id !== currentUserId);
    return otherMember ? `${otherMember.firstName} ${otherMember.lastName}` : 'Direct Message';
  }
  return channel.name;
}

type MessageTab = 'all' | 'unread' | 'mentions';

export default function MessagesPage() {
  const { user } = useAuthStore();
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showNewDM, setShowNewDM] = useState(false);
  const [showInviteMembers, setShowInviteMembers] = useState(false);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [activeTab, setActiveTab] = useState<MessageTab>('all');
  const [search, setSearch] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<Array<{ file: File; preview?: string }>>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: channels = [], isLoading: loadingChannels } = useChannels();
  const { data: currentChannel } = useChannel(selectedChannelId || undefined);
  const { data: messages = [], isLoading: loadingMessages } = useMessages(selectedChannelId || undefined);
  const sendMessage = useSendMessage();
  const editMessage = useEditMessage();
  const deleteMessage = useDeleteMessage();
  const markChannelRead = useMarkChannelRead();
  const { markChannelRead: markChannelReadInStore } = useChatStore();

  // Auto-select first channel
  useEffect(() => {
    if (channels.length > 0 && !selectedChannelId) {
      setSelectedChannelId(channels[0]._id);
    }
  }, [channels, selectedChannelId]);

  // Mark channel as read when selected or when messages arrive
  useEffect(() => {
    if (selectedChannelId) {
      markChannelRead.mutate(selectedChannelId);
      markChannelReadInStore(selectedChannelId);
    }
  }, [selectedChannelId, messages.length]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const [isUploading, setIsUploading] = useState(false);

  const handleSendMessage = async () => {
    if ((!messageInput.trim() && pendingAttachments.length === 0) || !selectedChannelId) return;

    if (editingMessage) {
      await editMessage.mutateAsync({
        messageId: editingMessage._id,
        content: messageInput.trim(),
        channelId: selectedChannelId,
      });
      setEditingMessage(null);
    } else {
      try {
        // Upload attachments first if any
        let attachments: Array<{ name: string; url: string; type: string; size: number }> | undefined;

        if (pendingAttachments.length > 0) {
          setIsUploading(true);
          attachments = [];

          for (const attachment of pendingAttachments) {
            try {
              const uploaded = await uploadChatAttachment(attachment.file);
              attachments.push(uploaded);
            } catch (error) {
              console.error('Failed to upload attachment:', error);
              toast.error(`Failed to upload ${attachment.file.name}`);
            }
          }

          // Clean up previews
          pendingAttachments.forEach(a => {
            if (a.preview) URL.revokeObjectURL(a.preview);
          });
          setPendingAttachments([]);
          setIsUploading(false);
        }

        await sendMessage.mutateAsync({
          channelId: selectedChannelId,
          content: messageInput.trim() || (attachments && attachments.length > 0 ? '' : ''),
          attachments: attachments && attachments.length > 0 ? attachments : undefined,
        });
      } catch (error) {
        console.error('Failed to send message:', error);
        setIsUploading(false);
      }
    }
    setMessageInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleEditMessage = (message: ChatMessage) => {
    setEditingMessage(message);
    setMessageInput(message.content);
  };

  const handleDeleteMessage = async (message: ChatMessage) => {
    if (!selectedChannelId) return;
    await deleteMessage.mutateAsync({
      messageId: message._id,
      channelId: selectedChannelId,
    });
  };

  const cancelEdit = () => {
    setEditingMessage(null);
    setMessageInput('');
  };

  // Separate channels and DMs
  const publicChannels = channels.filter(c => c.type === 'public');
  const privateChannels = channels.filter(c => c.type === 'private');
  const directMessages = channels.filter(c => c.type === 'direct');

  // Collapsible section state
  const [channelsExpanded, setChannelsExpanded] = useState(true);
  const [dmsExpanded, setDmsExpanded] = useState(true);

  // Tabs
  const tabs = [
    { id: 'all' as MessageTab, label: 'All', icon: ChatCircle },
    { id: 'unread' as MessageTab, label: 'Unread', icon: ChatCircle },
    { id: 'mentions' as MessageTab, label: 'Mentions', icon: ChatCircle },
  ];

  return (
    <ModulePage
      title="Messages"
      overflowHidden
      tabs={
        <PageHeaderTabs>
          {tabs.map((tab) => (
            <PageHeaderTab key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
    >
      <div className="flex flex-1 min-h-0 overflow-hidden border-t border-border bg-white dark:bg-background text-[#202244] dark:text-foreground">
        {/* Sidebar - using shared ModuleSidebar components */}
        <ModuleSidebar showWhen={!selectedChannelId}>
          <SidebarHeader
            showSearch
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search..."
          />

          <SidebarNav>
            {/* Channels section */}
            <SidebarSection
              title="Channels"
              expanded={channelsExpanded}
              onToggle={() => setChannelsExpanded(!channelsExpanded)}
              showAddButton
              onAdd={() => setShowCreateChannel(true)}
              addTitle="Add channel"
            >
              {loadingChannels ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">Loading...</div>
              ) : publicChannels.length === 0 && privateChannels.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">No channels yet</div>
              ) : (
                <>
                  {publicChannels.map(channel => (
                    <SidebarItem
                      key={channel._id}
                      icon={<Hash className="h-4 w-4" />}
                      label={channel.name}
                      active={selectedChannelId === channel._id}
                      onClick={() => setSelectedChannelId(channel._id)}
                    />
                  ))}
                  {privateChannels.map(channel => (
                    <SidebarItem
                      key={channel._id}
                      icon={<Lock className="h-4 w-4" />}
                      label={channel.name}
                      active={selectedChannelId === channel._id}
                      onClick={() => setSelectedChannelId(channel._id)}
                    />
                  ))}
                </>
              )}
            </SidebarSection>

            {/* Direct Messages section */}
            <SidebarSection
              title="Direct Messages"
              expanded={dmsExpanded}
              onToggle={() => setDmsExpanded(!dmsExpanded)}
              showAddButton
              onAdd={() => setShowNewDM(true)}
              addTitle="New message"
            >
              {directMessages.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">No conversations</div>
              ) : (
                directMessages.map(channel => {
                  const otherMember = channel.members.find(m => m._id !== user?._id);
                  return (
                    <SidebarItemAvatar
                      key={channel._id}
                      initials={getInitials(otherMember?.firstName, otherMember?.lastName)}
                      label={otherMember ? `${otherMember.firstName} ${otherMember.lastName}` : 'Unknown'}
                      active={selectedChannelId === channel._id}
                      onClick={() => setSelectedChannelId(channel._id)}
                    />
                  );
                })
              )}
            </SidebarSection>
          </SidebarNav>
        </ModuleSidebar>

        {/* Main chat area - full width on mobile when channel selected */}
        <div className={cn(
          "flex-1 min-h-0 flex flex-col min-w-0 bg-white dark:bg-background",
          selectedChannelId ? "flex" : "hidden md:flex"
        )}>
          {selectedChannelId && currentChannel ? (
            <>
              {/* Channel header */}
              <header className="page-bar-row flex items-center justify-between border-b border-border flex-shrink-0">
                <div className="flex items-center gap-1.5">
                  {/* Mobile back button */}
                  <button
                    onClick={() => setSelectedChannelId(null)}
                    className="md:hidden flex items-center gap-1 p-2 -ml-2 mr-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors min-h-[44px]"
                    aria-label="Back to channels"
                  >
                    <ArrowLeft className="h-5 w-5" />
                    <span className="text-sm">Back</span>
                  </button>
                  {currentChannel.type === 'direct' ? (
                    <div className="w-6 h-6 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                      <span className="text-xs font-semibold text-blue-400">
                        {getInitials(
                          currentChannel.members.find(m => m._id !== user?._id)?.firstName,
                          currentChannel.members.find(m => m._id !== user?._id)?.lastName
                        )}
                      </span>
                    </div>
                  ) : currentChannel.type === 'private' ? (
                    <Lock className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Hash className="h-4 w-4 text-muted-foreground" />
                  )}
                  <div>
                    <h2 className="text-sm font-semibold text-[#202244] dark:text-foreground">
                      {getChannelDisplayName(currentChannel, user?._id || '')}
                    </h2>
                    {currentChannel.description && (
                      <p className="text-[10px] text-[#202244]/70 dark:text-muted-foreground">{currentChannel.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {/* Member avatars */}
                  {currentChannel.type !== 'direct' && currentChannel.members.length > 0 && (
                    <div className="flex items-center -space-x-1.5 mr-0.5">
                      {currentChannel.members.slice(0, 5).map((member) => (
                        <div
                          key={member._id}
                          className="w-5 h-5 rounded-full bg-blue-500/10 border-2 border-background flex items-center justify-center text-[8px] font-semibold text-blue-600 dark:text-blue-400"
                          title={`${member.firstName} ${member.lastName}`}
                        >
                          {getInitials(member.firstName, member.lastName)}
                        </div>
                      ))}
                      {currentChannel.members.length > 5 && (
                        <div className="w-5 h-5 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[8px] font-medium text-muted-foreground">
                          +{currentChannel.members.length - 5}
                        </div>
                      )}
                    </div>
                  )}
                  {currentChannel.type !== 'direct' && (
                    <button
                      onClick={() => setShowInviteMembers(true)}
                      className="p-1.5 hover:bg-accent rounded text-muted-foreground transition-colors"
                      title="Invite members"
                    >
                      <UserPlus className="h-4 w-4" />
                    </button>
                  )}
                  <button className="p-1.5 hover:bg-accent rounded text-muted-foreground transition-colors">
                    <DotsThree className="h-4 w-4" weight="bold" />
                  </button>
                </div>
              </header>

              {/* Messages area */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4">
                {loadingMessages ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-white/20 border-t-white" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                    <ChatCircle className="h-8 w-8 mb-2 text-foreground/80" />
                    <p className="text-sm font-medium text-foreground">No messages yet</p>
                    <p className="text-xs text-muted-foreground">Be the first to send a message!</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {messages.map((message, index) => {
                      const prevMessage = messages[index - 1];
                      const nextMessage = messages[index + 1];
                      const isOwnMessage = message.senderId._id === user?._id;

                      // Determine if we should show the sender name/avatar (for group chats)
                      const isFirstInGroup = !prevMessage ||
                        prevMessage.senderId._id !== message.senderId._id ||
                        new Date(message.createdAt).getTime() - new Date(prevMessage.createdAt).getTime() > 5 * 60 * 1000;

                      const isLastInGroup = !nextMessage ||
                        nextMessage.senderId._id !== message.senderId._id ||
                        new Date(nextMessage.createdAt).getTime() - new Date(message.createdAt).getTime() > 5 * 60 * 1000;

                      // Show date separator if messages are from different days
                      const showDateSeparator = !prevMessage ||
                        new Date(message.createdAt).toDateString() !== new Date(prevMessage.createdAt).toDateString();

                      // For channel messages, show sender info for others' messages
                      const showSenderInfo = !isOwnMessage && isFirstInGroup && currentChannel.type !== 'direct';

                      return (
                        <div key={message._id}>
                          {/* Date separator */}
                          {showDateSeparator && (
                            <div className="flex items-center justify-center my-2">
                              <span className="px-2 py-0.5 text-[10px] text-muted-foreground bg-card rounded-full">
                                {new Date(message.createdAt).toLocaleDateString([], {
                                  weekday: 'long',
                                  month: 'short',
                                  day: 'numeric'
                                })}
                              </span>
                            </div>
                          )}

                          {/* Message bubble */}
                          <div
                            className={cn(
                              'group flex items-end gap-1.5 max-w-[85%]',
                              isOwnMessage ? 'ml-auto flex-row-reverse' : 'mr-auto',
                              isFirstInGroup ? 'mt-2' : 'mt-0.5'
                            )}
                          >
                            {/* Avatar for others' messages */}
                            {!isOwnMessage && currentChannel.type !== 'direct' && (
                              <div className={cn(
                                'w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-[9px] font-semibold',
                                isLastInGroup
                                  ? 'bg-zinc-200 dark:bg-zinc-700 text-foreground'
                                  : 'invisible'
                              )}>
                                {getInitials(message.senderId.firstName, message.senderId.lastName)}
                              </div>
                            )}

                            <div className={cn(
                              'flex flex-col',
                              isOwnMessage ? 'items-end' : 'items-start'
                            )}>
                              {/* Sender name for group chats */}
                              {showSenderInfo && (
                                <span className="text-[10px] text-muted-foreground mb-0.5 ml-2">
                                  {message.senderId.firstName} {message.senderId.lastName}
                                </span>
                              )}

                              {/* Message bubble */}
                              <div className="relative">
                                <div
                                  className={cn(
                                    'px-2.5 py-1.5 rounded-xl text-xs leading-relaxed break-words',
                                    isOwnMessage
                                      ? 'bg-blue-500 text-white'
                                      : 'bg-muted text-foreground',
                                    // Bubble tail styling
                                    isLastInGroup && isOwnMessage && 'rounded-br-sm',
                                    isLastInGroup && !isOwnMessage && 'rounded-bl-sm'
                                  )}
                                >
                                  {message.content && (
                                    <p className="whitespace-pre-wrap">{renderMessageContent(message.content, isOwnMessage)}</p>
                                  )}

                                  {/* Attachments */}
                                  {message.attachments && message.attachments.length > 0 && (
                                    <div className={cn('flex flex-wrap gap-2', message.content && 'mt-2')}>
                                      {message.attachments.map((attachment, idx) => (
                                        <a
                                          key={idx}
                                          href={attachment.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block"
                                        >
                                          {attachment.type.startsWith('image/') ? (
                                            <img
                                              src={attachment.url}
                                              alt={attachment.name}
                                              className="max-w-[200px] max-h-[200px] rounded-lg object-cover"
                                            />
                                          ) : (
                                            <div className={cn(
                                              'flex items-center gap-2 px-3 py-2 rounded-lg',
                                              isOwnMessage
                                                ? 'bg-blue-600/50 hover:bg-blue-600/70'
                                                : 'bg-background/50 hover:bg-background/70'
                                            )}>
                                              <FileIcon className="h-5 w-5 flex-shrink-0" />
                                              <div className="flex flex-col min-w-0">
                                                <span className="text-sm truncate max-w-[150px]">{attachment.name}</span>
                                                <span className={cn(
                                                  'text-[10px]',
                                                  isOwnMessage ? 'text-blue-100' : 'text-muted-foreground'
                                                )}>
                                                  {(attachment.size / 1024).toFixed(1)} KB
                                                </span>
                                              </div>
                                            </div>
                                          )}
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Message actions */}
                                {isOwnMessage && (
                                  <div className={cn(
                                    'absolute top-1/2 -translate-y-1/2 -left-16 hidden group-hover:flex items-center gap-0.5 bg-card border border-border rounded-lg shadow-lg p-0.5'
                                  )}>
                                    <button
                                      onClick={() => handleEditMessage(message)}
                                      className="p-1.5 hover:bg-zinc-700 rounded text-muted-foreground transition-colors"
                                      title="Edit"
                                    >
                                      <PencilSimple className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteMessage(message)}
                                      className="p-1.5 hover:bg-zinc-700 rounded text-red-400 transition-colors"
                                      title="Delete"
                                    >
                                      <Trash className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Timestamp and edited indicator */}
                              {isLastInGroup && (
                                <span className={cn(
                                  'text-[10px] text-muted-foreground mt-1',
                                  isOwnMessage ? 'mr-1' : 'ml-3'
                                )}>
                                  {formatMessageTime(message.createdAt)}
                                  {message.isEdited && ' · Edited'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Message input */}
              <div className="p-4 border-t border-border bg-white dark:bg-background flex-shrink-0">
                {/* Hidden file input */}
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    const newAttachments = files.map(file => ({
                      file,
                      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
                    }));
                    setPendingAttachments(prev => [...prev, ...newAttachments]);
                    e.target.value = ''; // Reset input
                  }}
                />

                {editingMessage && (
                  <div className="flex items-center justify-between bg-blue-500/10 px-3 py-2 rounded-t-xl border border-b-0 border-blue-500/20 mb-0">
                    <span className="text-sm text-blue-400">Editing message</span>
                    <button onClick={cancelEdit} className="text-blue-400 hover:text-blue-300">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Pending attachments preview */}
                {pendingAttachments.length > 0 && !editingMessage && (
                  <div className="flex flex-wrap gap-2 p-3 bg-muted/30 border border-border/50 rounded-t-xl border-b-0 mb-0">
                    {pendingAttachments.map((attachment, index) => (
                      <div key={index} className="relative group">
                        {attachment.preview ? (
                          <img
                            src={attachment.preview}
                            alt={attachment.file.name}
                            className="h-16 w-16 object-cover rounded-lg border border-border"
                          />
                        ) : (
                          <div className="h-16 w-16 flex flex-col items-center justify-center rounded-lg border border-border bg-muted">
                            <FileIcon className="h-6 w-6 text-muted-foreground" />
                            <span className="text-[10px] text-muted-foreground mt-1 px-1 truncate max-w-full">
                              {attachment.file.name.split('.').pop()?.toUpperCase()}
                            </span>
                          </div>
                        )}
                        <button
                          onClick={() => {
                            if (attachment.preview) URL.revokeObjectURL(attachment.preview);
                            setPendingAttachments(prev => prev.filter((_, i) => i !== index));
                          }}
                          className="absolute -top-1.5 -right-1.5 p-0.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        <span className="absolute bottom-0 left-0 right-0 text-[9px] text-muted-foreground bg-black/50 px-1 truncate rounded-b-lg">
                          {attachment.file.name.length > 12 ? attachment.file.name.slice(0, 12) + '...' : attachment.file.name}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-3">
                  <div className={cn(
                    'flex-1 flex items-end gap-2 bg-muted/50 rounded-xl p-3',
                    editingMessage && 'rounded-t-none',
                    pendingAttachments.length > 0 && !editingMessage && 'rounded-t-none'
                  )}>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-1 hover:bg-accent rounded-lg text-muted-foreground transition-colors flex-shrink-0"
                      title="Attach file"
                    >
                      <Paperclip className="h-5 w-5" />
                    </button>
                    <textarea
                      ref={textareaRef}
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={`Message ${currentChannel.type === 'direct'
                        ? getChannelDisplayName(currentChannel, user?._id || '')
                        : '#' + currentChannel.name
                      }`}
                      rows={1}
                      className="flex-1 bg-transparent resize-none focus:outline-none text-sm text-foreground placeholder-muted-foreground min-h-[24px] max-h-[120px]"
                      style={{ height: 'auto' }}
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = 'auto';
                        target.style.height = Math.min(target.scrollHeight, 120) + 'px';
                      }}
                    />
                    <div className="relative flex-shrink-0">
                      <button
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className={cn(
                          'p-1 hover:bg-accent rounded-lg text-muted-foreground transition-colors',
                          showEmojiPicker && 'bg-accent'
                        )}
                      >
                        <Smiley className="h-5 w-5" />
                      </button>
                      <EmojiPicker
                        isOpen={showEmojiPicker}
                        onClose={() => setShowEmojiPicker(false)}
                        onEmojiSelect={(emoji) => {
                          setMessageInput(prev => prev + emoji);
                          textareaRef.current?.focus();
                        }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={handleSendMessage}
                    disabled={(!messageInput.trim() && pendingAttachments.length === 0) || sendMessage.isPending || isUploading}
                    className={cn(
                      'self-end h-10 w-10 rounded-xl flex items-center justify-center transition-colors flex-shrink-0',
                      (messageInput.trim() || pendingAttachments.length > 0)
                        ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                        : 'bg-muted text-muted-foreground cursor-not-allowed'
                    )}
                  >
                    {isUploading ? (
                      <div className="h-5 w-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    ) : (
                      <PaperPlaneTilt className="h-5 w-5" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-2 px-1">Press Enter to send, Shift+Enter for new line</p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <ChatCircle className="h-10 w-10 mx-auto mb-3 text-foreground/80" />
                <h2 className="text-sm font-semibold text-foreground mb-1">Welcome to Messages</h2>
                <p className="text-xs text-muted-foreground">Select a channel or start a new conversation</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Channel Modal */}
      <CreateChannelModal
        isOpen={showCreateChannel}
        onClose={() => setShowCreateChannel(false)}
      />

      {/* New Direct Message Modal */}
      <NewDMModal
        isOpen={showNewDM}
        onClose={() => setShowNewDM(false)}
        onSelectChannel={(channelId) => {
          setSelectedChannelId(channelId);
          setShowNewDM(false);
        }}
        existingDMs={directMessages}
        currentUserId={user?._id || ''}
      />

      {/* Invite Members Modal */}
      {currentChannel && currentChannel.type !== 'direct' && (
        <InviteMembersModal
          isOpen={showInviteMembers}
          onClose={() => setShowInviteMembers(false)}
          channel={currentChannel}
          currentUserId={user?._id || ''}
        />
      )}
    </ModulePage>
  );
}

// Create Channel Modal Component
function CreateChannelModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'public' | 'private'>('public');
  const createChannel = useCreateChannel();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    await createChannel.mutateAsync({
      name: name.trim().toLowerCase().replace(/\s+/g, '-'),
      description: description.trim() || undefined,
      type,
    });
    setName('');
    setDescription('');
    setType('public');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create a channel" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">
            Channel type
          </label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="type"
                value="public"
                checked={type === 'public'}
                onChange={() => setType('public')}
                className="h-4 w-4 text-foreground border-gray-600 bg-transparent focus:ring-white"
              />
              <Hash className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-gray-300">Public</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="type"
                value="private"
                checked={type === 'private'}
                onChange={() => setType('private')}
                className="h-4 w-4 text-foreground border-gray-600 bg-transparent focus:ring-white"
              />
              <Lock className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-gray-300">Private</span>
            </label>
          </div>
        </div>
        <Input
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. general"
          required
        />
        <Input
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What's this channel about?"
        />
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!name.trim() || createChannel.isPending}
            isLoading={createChannel.isPending}
          >
            Create
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// New Direct Message Modal Component
function NewDMModal({
  isOpen,
  onClose,
  onSelectChannel,
  existingDMs,
  currentUserId,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectChannel: (channelId: string) => void;
  existingDMs: ChatChannel[];
  currentUserId: string;
}) {
  const [search, setSearch] = useState('');
  const { data: usersData } = useUsers();
  const createDirectChannel = useCreateDirectChannel();

  const users = usersData?.users || [];

  // Filter out current user and search
  const filteredUsers = users.filter((u) => {
    if (u._id === currentUserId) return false;
    if (!search) return true;
    const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
    return fullName.includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
  });

  const handleSelectUser = async (userId: string) => {
    // Check if DM already exists with this user
    const existingDM = existingDMs.find((dm) =>
      dm.members.some((m) => m._id === userId)
    );

    if (existingDM) {
      onSelectChannel(existingDM._id);
    } else {
      // Create new DM channel
      const newChannel = await createDirectChannel.mutateAsync(userId);
      onSelectChannel(newChannel._id);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New message" size="md">
      <div className="space-y-4">
        {/* Search input */}
        <div className="relative">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-white/20 bg-transparent text-foreground rounded-lg text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-white focus:border-transparent"
            autoFocus
          />
        </div>

        {/* User list */}
        <div className="max-h-64 overflow-y-auto -mx-4 px-4">
          {filteredUsers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              {search ? 'No users found' : 'No team members available'}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredUsers.map((u) => {
                const hasExistingDM = existingDMs.some((dm) =>
                  dm.members.some((m) => m._id === u._id)
                );
                return (
                  <button
                    key={u._id}
                    onClick={() => handleSelectUser(u._id)}
                    disabled={createDirectChannel.isPending}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/50 transition-colors text-left disabled:opacity-50"
                  >
                    <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center text-sm font-semibold flex-shrink-0">
                      {u.firstName?.charAt(0) || ''}{u.lastName?.charAt(0) || ''}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {u.firstName} {u.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    </div>
                    {hasExistingDM && (
                      <span className="text-xs text-muted-foreground">Existing</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// Invite Members Modal Component
function InviteMembersModal({
  isOpen,
  onClose,
  channel,
  currentUserId,
}: {
  isOpen: boolean;
  onClose: () => void;
  channel: ChatChannel;
  currentUserId: string;
}) {
  const [search, setSearch] = useState('');
  const { data: usersData } = useUsers();
  const addMember = useAddChannelMember();

  const users = usersData?.users || [];

  // Filter out current user and existing members
  const existingMemberIds = channel.members.map(m => m._id);
  const filteredUsers = users.filter((u) => {
    if (u._id === currentUserId) return false;
    if (existingMemberIds.includes(u._id)) return false;
    if (!search) return true;
    const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
    return fullName.includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
  });

  const handleInviteUser = async (userId: string) => {
    await addMember.mutateAsync({
      channelId: channel._id,
      userId,
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Invite to #${channel.name}`} size="md">
      <div className="space-y-4">
        {/* Current members */}
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            Current Members ({channel.members.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {channel.members.map((member) => (
              <div
                key={member._id}
                className="flex items-center gap-1.5 px-2 py-1 bg-muted rounded-full text-xs"
              >
                <div className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center text-[10px] font-semibold">
                  {member.firstName?.charAt(0) || ''}{member.lastName?.charAt(0) || ''}
                </div>
                <span className="text-foreground">
                  {member.firstName} {member.lastName}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Search input */}
        <div className="relative">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search users to invite..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-white/20 bg-transparent text-foreground rounded-lg text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-white focus:border-transparent"
            autoFocus
          />
        </div>

        {/* User list */}
        <div className="max-h-64 overflow-y-auto -mx-4 px-4">
          {filteredUsers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              {search ? 'No users found' : 'All team members are already in this channel'}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredUsers.map((u) => (
                <button
                  key={u._id}
                  onClick={() => handleInviteUser(u._id)}
                  disabled={addMember.isPending}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/50 transition-colors text-left disabled:opacity-50"
                >
                  <div className="w-9 h-9 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center text-sm font-semibold flex-shrink-0">
                    {u.firstName?.charAt(0) || ''}{u.lastName?.charAt(0) || ''}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {u.firstName} {u.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                  <span className="text-xs text-blue-400 font-medium">Invite</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
