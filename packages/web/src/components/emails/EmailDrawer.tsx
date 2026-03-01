import { useState, useEffect, useRef } from 'react';
import { RightDrawer, DrawerSection } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { EmailContent } from '../ui/EmailContent';
import { useGmailThread, useGmailStatus, useSendGmail } from '../../services/emails.api';
import { toast } from '../../stores/notificationStore';
import { PaperPlane, User, Clock, ArrowBendUpLeft } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

interface EmailDrawerProps {
  threadId: string | null;
  onClose: () => void;
  onReplySuccess?: () => void;
}

export function EmailDrawer({ threadId, onClose, onReplySuccess }: EmailDrawerProps) {
  const { data: gmailStatus } = useGmailStatus();
  const { data: threadData, isLoading, refetch } = useGmailThread(threadId || '');
  const sendGmail = useSendGmail();
  const [replyBody, setReplyBody] = useState('');
  const [showReply, setShowReply] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when thread loads to show most recent messages
  useEffect(() => {
    if (threadData && messagesContainerRef.current) {
      // Small delay to ensure DOM is rendered
      requestAnimationFrame(() => {
        if (messagesContainerRef.current) {
          messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
        }
      });
    }
  }, [threadData]);

  const handleReply = async () => {
    if (!threadId || !threadData || !replyBody.trim()) return;

    const connectedEmail = gmailStatus?.email?.toLowerCase();
    const allParticipants = new Set<string>();

    threadData.messages.forEach(msg => {
      if (msg.from && msg.from.toLowerCase() !== connectedEmail) {
        allParticipants.add(msg.from);
      }
      if (msg.to) {
        const toEmails = msg.to.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
        toEmails.forEach(email => {
          if (email.toLowerCase() !== connectedEmail) {
            allParticipants.add(email);
          }
        });
      }
    });

    const replyTo = Array.from(allParticipants).join(', ') || threadData.messages[0]?.from;
    const subject = threadData.messages[0]?.subject || '';

    const htmlBody = replyBody
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');

    try {
      await sendGmail.mutateAsync({
        to: replyTo,
        subject: subject.startsWith('Re:') ? subject : `Re: ${subject}`,
        body: htmlBody,
        threadId: threadId,
        contactId: threadData.contact?._id,
      });
      toast.success('Reply sent!');
      setReplyBody('');
      setShowReply(false);
      refetch();
      onReplySuccess?.();
    } catch {
      toast.error('Failed to send reply');
    }
  };

  const firstMessage = threadData?.messages[0];
  const subject = firstMessage?.subject || 'No Subject';

  return (
    <RightDrawer
      open={!!threadId}
      onOpenChange={(open) => !open && onClose()}
      title={subject}
      subtitle={threadData?.contact
        ? `${threadData.contact.attributes.firstName} ${threadData.contact.attributes.lastName}`
        : firstMessage?.fromName || firstMessage?.from
      }
      isLoading={isLoading}
      width="wide"
      actions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowReply(!showReply)}
          leftIcon={<ArrowBendUpLeft className="h-4 w-4" />}
        >
          Reply
        </Button>
      }
    >
      {threadData && (
        <div className="flex flex-col h-full">
          {/* Thread metadata */}
          <DrawerSection className="border-b border-border">
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>{new Date(firstMessage?.receivedAt || firstMessage?.createdAt || '').toLocaleString()}</span>
              </div>
              {threadData.messages.length > 1 && (
                <Badge variant="secondary">{threadData.messages.length} messages</Badge>
              )}
              {threadData.contact && (
                <a
                  href={`/contacts/${threadData.contact._id}`}
                  className="flex items-center gap-1.5 text-primary hover:underline"
                >
                  <User className="h-4 w-4" />
                  View Contact
                </a>
              )}
            </div>
          </DrawerSection>

          {/* Messages */}
          <div ref={messagesContainerRef} className="flex-1 overflow-y-auto">
            {threadData.messages.map((message, index) => {
              const isOutbound = message.direction === 'outbound';
              const isLatest = index === threadData.messages.length - 1;

              return (
                <div
                  key={message._id}
                  className={cn(
                    'border-b border-border/50',
                    isLatest && 'border-b-0'
                  )}
                >
                  {/* Message header */}
                  <div className="px-6 py-3 bg-muted/30 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold',
                        isOutbound
                          ? 'bg-primary/10 text-primary'
                          : 'bg-muted text-muted-foreground'
                      )}>
                        {isOutbound ? 'Me' : (message.fromName?.[0] || message.from[0]).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {isOutbound ? 'You' : message.fromName || message.from}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(message.receivedAt || message.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {!isOutbound && (
                      <span className="text-xs text-muted-foreground">
                        to {message.to}
                      </span>
                    )}
                  </div>

                  {/* Message body */}
                  <div className="px-6 py-4">
                    <EmailContent
                      html={message.htmlBody}
                      text={message.textBody}
                      variant={isOutbound ? 'outbound' : 'inbound'}
                      className="text-sm"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Reply input */}
          {showReply && (
            <div className="p-4 border-t border-border bg-muted/30 shrink-0">
              <textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write a reply..."
                rows={4}
                className="w-full bg-background border border-border rounded-lg p-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    handleReply();
                  }
                }}
                autoFocus
              />
              <div className="flex items-center justify-between mt-3">
                <p className="text-xs text-muted-foreground">Press ⌘+Enter to send</p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowReply(false);
                      setReplyBody('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleReply}
                    isLoading={sendGmail.isPending}
                    disabled={!replyBody.trim()}
                    leftIcon={<PaperPlane className="h-4 w-4" />}
                  >
                    Send
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </RightDrawer>
  );
}

export default EmailDrawer;
