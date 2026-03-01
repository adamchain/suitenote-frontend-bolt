import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  usePortalMessages,
  usePortalMessage,
  useMarkMessageRead,
} from '../../services/portal.api';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, ChatCircle, Clock, Paperclip, User } from '@phosphor-icons/react';

function MessageList() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const { data, isLoading } = usePortalMessages({
    isRead: filter === 'unread' ? false : undefined,
  });

  const messages = data?.messages || [];

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Messages</h1>
        <p className="mt-1 text-muted-foreground">View messages from your provider</p>
      </div>

      {/* Filter Toggle */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-1 mb-6 inline-flex">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
            filter === 'all'
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          All Messages
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
            filter === 'unread'
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Unread
        </button>
      </div>

      {/* Messages List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        </div>
      ) : messages.length > 0 ? (
        <div className="space-y-3">
          {messages.map((message) => (
            <div
              key={message._id}
              onClick={() => navigate(`/portal/messages/${message._id}`)}
              className="cursor-pointer"
            >
              <Card
                className={`hover:shadow-md transition-shadow ${
                  !message.isRead ? 'border-l-4 border-l-primary' : ''
                }`}
              >
                <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`p-2 rounded-lg ${
                      !message.isRead ? 'bg-primary/10' : 'bg-muted'
                    }`}
                  >
                    <ChatCircle
                      className={`h-5 w-5 ${
                        !message.isRead ? 'text-primary' : 'text-muted-foreground'
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3
                        className={`truncate ${
                          !message.isRead
                            ? 'font-semibold text-foreground'
                            : 'font-semibold text-muted-foreground'
                        }`}
                      >
                        {message.subject}
                      </h3>
                      {!message.isRead && (
                        <div className="w-2 h-2 bg-primary rounded-full ml-2 flex-shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                      {message.sender && (
                        <span>
                          From: {message.sender.firstName} {message.sender.lastName}
                        </span>
                      )}
                      <span className="text-border">|</span>
                      <span>{format(parseISO(message.sentAt), 'MMM d, yyyy h:mm a')}</span>
                    </div>
                    {message.attachments && message.attachments.length > 0 && (
                      <div className="flex items-center gap-1 mt-2 text-sm text-muted-foreground">
                        <Paperclip className="h-4 w-4" />
                        <span>{message.attachments.length} attachment(s)</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
              </Card>
            </div>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <ChatCircle className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No messages</h3>
            <p className="text-muted-foreground">
              {filter === 'unread'
                ? "You've read all your messages"
                : "You don't have any messages yet"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function MessageDetail({ messageId }: { messageId: string }) {
  const navigate = useNavigate();
  const { data, isLoading } = usePortalMessage(messageId);
  const markReadMutation = useMarkMessageRead();

  const message = data?.message;

  // Mark as read when viewing
  useEffect(() => {
    if (message && !message.isRead) {
      markReadMutation.mutate(messageId);
    }
  }, [message, messageId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
      </div>
    );
  }

  if (!message) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <ChatCircle className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">Message not found</h3>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <Button
        variant="ghost"
        onClick={() => navigate('/portal/messages')}
        className="mb-4"
        leftIcon={<ArrowLeft className="h-4 w-4" />}
      >
        Back to Messages
      </Button>

      <Card>
        <CardContent className="p-6">
          {/* Header */}
          <div className="border-b border-border pb-4 mb-4">
            <h1 className="text-xl font-semibold text-foreground">{message.subject}</h1>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
              {message.sender && (
                <div className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  <span>
                    {message.sender.firstName} {message.sender.lastName}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>{format(parseISO(message.sentAt), 'MMMM d, yyyy h:mm a')}</span>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="prose prose-sm max-w-none">
            <div
              className="text-muted-foreground whitespace-pre-wrap"
              dangerouslySetInnerHTML={{ __html: message.body }}
            />
          </div>

          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="mt-6 pt-4 border-t border-border">
              <h4 className="text-sm font-semibold text-foreground mb-3">Attachments</h4>
              <div className="space-y-2">
                {message.attachments.map((attachment, index) => (
                  <a
                    key={index}
                    href={attachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                  >
                    <Paperclip className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-primary hover:text-primary/80">
                      {attachment.name}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PortalMessagesPage() {
  const { messageId } = useParams();

  if (messageId) {
    return <MessageDetail messageId={messageId} />;
  }

  return <MessageList />;
}
