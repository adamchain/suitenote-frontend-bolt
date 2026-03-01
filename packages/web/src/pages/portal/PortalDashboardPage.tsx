import { Link } from 'react-router-dom';
import { usePortalAuthStore } from '../../stores/portalAuthStore';
import {
  usePortalDashboardSummary,
  usePortalUpcomingEvents,
  usePortalMessages,
  usePortalInvoices,
} from '../../services/portal.api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatCurrency } from '../../lib/utils';
import { format, parseISO } from 'date-fns';
import { ArrowRight, Calendar, ChatCircle, Clock, CurrencyDollar, FileText, WarningCircle } from '@phosphor-icons/react';

export default function PortalDashboardPage() {
  const { profile, hasCapability } = usePortalAuthStore();
  const { data: summary } = usePortalDashboardSummary();
  const { data: eventsData } = usePortalUpcomingEvents();
  const { data: messagesData } = usePortalMessages({ limit: 5 });
  const { data: invoicesData } = usePortalInvoices({ status: 'sent,overdue,partial' });

  const upcomingEvents = eventsData?.events?.slice(0, 3) || [];
  const recentMessages = messagesData?.messages?.slice(0, 3) || [];
  const pendingInvoices = invoicesData?.invoices?.slice(0, 3) || [];

  const firstName = profile?.contact?.attributes?.firstName || 'there';

  return (
    <div className="max-w-6xl mx-auto">
      {/* Welcome Section */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground">Welcome back, {firstName}!</h1>
        <p className="mt-1 text-muted-foreground">Here's what's happening with your account.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {hasCapability('view_schedule') && (
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-muted-foreground">Upcoming Events</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">
                    {summary?.upcomingEvents || 0}
                  </p>
                </div>
                <div className="p-3 bg-primary/10 rounded-xl">
                  <Calendar className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {hasCapability('view_messages') && (
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-muted-foreground">Unread Messages</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">
                    {summary?.unreadMessages || 0}
                  </p>
                </div>
                <div className="p-3 bg-green-500/10 rounded-xl">
                  <ChatCircle className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {hasCapability('view_financials') && (
          <>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">Pending Invoices</p>
                    <p className="mt-1 text-3xl font-bold text-foreground">
                      {summary?.pendingInvoices || 0}
                    </p>
                  </div>
                  <div className="p-3 bg-yellow-500/10 rounded-xl">
                    <FileText className="h-6 w-6 text-yellow-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">Total Due</p>
                    <p className="mt-1 text-3xl font-bold text-foreground">
                      {formatCurrency(summary?.totalDue || 0)}
                    </p>
                  </div>
                  <div className="p-3 bg-red-500/10 rounded-xl">
                    <CurrencyDollar className="h-6 w-6 text-red-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Content Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Events */}
        {hasCapability('view_schedule') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-semibold">Upcoming Events</CardTitle>
              <Link
                to="/portal/schedule"
                className="text-sm text-primary hover:text-primary/80 flex items-center gap-1"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {upcomingEvents.length > 0 ? (
                <div className="space-y-3">
                  {upcomingEvents.map((event) => (
                    <div
                      key={event._id}
                      className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg"
                    >
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Calendar className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">{event.title}</p>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />
                          <span>
                            {format(parseISO(event.startTime), 'MMM d, h:mm a')}
                          </span>
                        </div>
                      </div>
                      <Badge
                        variant={event.status === 'confirmed' ? 'success' : 'warning'}
                      >
                        {event.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-10 w-10 mx-auto mb-2 text-muted-foreground/50" />
                  <p>No upcoming events</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Recent Messages */}
        {hasCapability('view_messages') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-semibold">Recent Messages</CardTitle>
              <Link
                to="/portal/messages"
                className="text-sm text-primary hover:text-primary/80 flex items-center gap-1"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {recentMessages.length > 0 ? (
                <div className="space-y-3">
                  {recentMessages.map((message) => (
                    <Link
                      key={message._id}
                      to={`/portal/messages/${message._id}`}
                      className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                    >
                      <div className="p-2 bg-green-500/10 rounded-lg">
                        <ChatCircle className="h-4 w-4 text-green-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`truncate ${
                            !message.isRead ? 'font-semibold text-foreground' : 'text-muted-foreground'
                          }`}
                        >
                          {message.subject}
                        </p>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {format(parseISO(message.sentAt), 'MMM d, h:mm a')}
                        </p>
                      </div>
                      {!message.isRead && (
                        <div className="w-2 h-2 bg-primary rounded-full mt-2" />
                      )}
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <ChatCircle className="h-10 w-10 mx-auto mb-2 text-muted-foreground/50" />
                  <p>No messages yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Pending Invoices */}
        {hasCapability('view_financials') && (
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-semibold">Pending Invoices</CardTitle>
              <Link
                to="/portal/invoices"
                className="text-sm text-primary hover:text-primary/80 flex items-center gap-1"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {pendingInvoices.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-sm text-muted-foreground border-b border-border">
                        <th className="pb-3 font-semibold">Invoice</th>
                        <th className="pb-3 font-semibold">Due Date</th>
                        <th className="pb-3 font-semibold">Status</th>
                        <th className="pb-3 font-semibold text-right">Amount Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pendingInvoices.map((invoice) => {
                        const isOverdue = new Date(invoice.dueDate) < new Date();
                        return (
                          <tr key={invoice._id} className="text-sm">
                            <td className="py-3">
                              <Link
                                to={`/portal/invoices/${invoice._id}`}
                                className="font-semibold text-primary hover:text-primary/80"
                              >
                                {invoice.invoiceNumber}
                              </Link>
                            </td>
                            <td className="py-3 text-muted-foreground">
                              <div className="flex items-center gap-1">
                                {isOverdue && (
                                  <WarningCircle className="h-4 w-4 text-destructive" />
                                )}
                                {format(parseISO(invoice.dueDate), 'MMM d, yyyy')}
                              </div>
                            </td>
                            <td className="py-3">
                              <Badge
                                variant={
                                  invoice.status === 'overdue'
                                    ? 'danger'
                                    : invoice.status === 'partial'
                                    ? 'warning'
                                    : 'default'
                                }
                              >
                                {invoice.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-right font-semibold text-foreground">
                              {formatCurrency(invoice.amountDue)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CurrencyDollar className="h-10 w-10 mx-auto mb-2 text-muted-foreground/50" />
                  <p>No pending invoices</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
