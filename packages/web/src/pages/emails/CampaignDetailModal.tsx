import { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import {
  useCampaignStats,
  useCampaignRecipients,
  useSendCampaign,
  useCancelCampaign,
  useDeleteCampaign,
  type Campaign,
} from '../../services/campaigns.api';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import { CheckCircle, Cursor, Eye, Megaphone, PaperPlaneTilt, Trash, Users, XCircle } from '@phosphor-icons/react';

interface CampaignDetailModalProps {
  campaign: Campaign;
  isOpen: boolean;
  onClose: () => void;
}

function getStatusBadge(status: string) {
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

function getRecipientStatusBadge(status: string) {
  switch (status) {
    case 'sent':
      return <Badge variant="info" size="sm">Sent</Badge>;
    case 'delivered':
      return <Badge variant="success" size="sm">Delivered</Badge>;
    case 'opened':
      return <Badge variant="success" size="sm">Opened</Badge>;
    case 'clicked':
      return <Badge variant="success" size="sm">Clicked</Badge>;
    case 'failed':
    case 'bounced':
      return <Badge variant="danger" size="sm">Failed</Badge>;
    case 'pending':
      return <Badge variant="warning" size="sm">Pending</Badge>;
    default:
      return <Badge variant="secondary" size="sm">{status}</Badge>;
  }
}

export function CampaignDetailModal({ campaign, isOpen, onClose }: CampaignDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'recipients'>('overview');
  const [recipientPage, setRecipientPage] = useState(1);

  const { data: stats } = useCampaignStats(campaign._id);
  const { data: recipientsData, isLoading: loadingRecipients } = useCampaignRecipients(campaign._id, {
    page: recipientPage,
    limit: 20,
  });

  const sendCampaign = useSendCampaign();
  const cancelCampaign = useCancelCampaign();
  const deleteCampaign = useDeleteCampaign();

  const recipients = recipientsData?.recipients || [];
  const totalRecipients = recipientsData?.meta?.total || 0;

  const handleSend = async () => {
    if (!confirm('Are you sure you want to send this campaign now?')) return;
    try {
      await sendCampaign.mutateAsync(campaign._id);
      toast.success('Campaign is being sent');
    } catch (error: any) {
      toast.error(error.message || 'Failed to send campaign');
    }
  };

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this campaign?')) return;
    try {
      await cancelCampaign.mutateAsync(campaign._id);
      toast.success('Campaign cancelled');
    } catch (error: any) {
      toast.error(error.message || 'Failed to cancel campaign');
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this campaign? This cannot be undone.')) return;
    try {
      await deleteCampaign.mutateAsync(campaign._id);
      toast.success('Campaign deleted');
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete campaign');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={campaign.name} size="xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 rounded-lg">
            <Megaphone className="h-6 w-6 text-primary-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{campaign.name}</h2>
            <p className="text-sm text-gray-500">{campaign.subject}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {getStatusBadge(campaign.status)}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 mb-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('overview')}
          className={cn(
            'pb-2 text-sm font-medium border-b-2 -mb-px',
            activeTab === 'overview'
              ? 'border-primary-500 text-primary-500'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('recipients')}
          className={cn(
            'pb-2 text-sm font-medium border-b-2 -mb-px',
            activeTab === 'recipients'
              ? 'border-primary-500 text-primary-500'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          )}
        >
          Recipients ({totalRecipients})
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Stats SquaresFour */}
          {(campaign.status === 'sent' || campaign.status === 'sending') && stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <PaperPlaneTilt className="h-6 w-6 mx-auto text-primary-500 mb-2" />
                  <p className="text-2xl font-bold text-gray-900">{stats.sent}</p>
                  <p className="text-xs text-gray-500">Sent</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <CheckCircle className="h-6 w-6 mx-auto text-green-500 mb-2" />
                  <p className="text-2xl font-bold text-gray-900">{stats.delivered}</p>
                  <p className="text-xs text-gray-500">Delivered ({stats.deliveryRate.toFixed(1)}%)</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <Eye className="h-6 w-6 mx-auto text-purple-500 mb-2" />
                  <p className="text-2xl font-bold text-gray-900">{stats.opened}</p>
                  <p className="text-xs text-gray-500">Opened ({stats.openRate.toFixed(1)}%)</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <Cursor className="h-6 w-6 mx-auto text-orange-500 mb-2" />
                  <p className="text-2xl font-bold text-gray-900">{stats.clicked}</p>
                  <p className="text-xs text-gray-500">Clicked ({stats.clickRate.toFixed(1)}%)</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Campaign Details */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-medium text-gray-900 mb-3">Campaign Details</h3>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-gray-500">Status</dt>
                  <dd className="font-medium text-gray-900 mt-1">{getStatusBadge(campaign.status)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Created</dt>
                  <dd className="font-medium text-gray-900 mt-1">
                    {new Date(campaign.createdAt).toLocaleDateString()}
                  </dd>
                </div>
                {campaign.scheduledFor && (
                  <div>
                    <dt className="text-gray-500">Scheduled For</dt>
                    <dd className="font-medium text-gray-900 mt-1">
                      {new Date(campaign.scheduledFor).toLocaleString()}
                    </dd>
                  </div>
                )}
                {campaign.sentAt && (
                  <div>
                    <dt className="text-gray-500">Sent At</dt>
                    <dd className="font-medium text-gray-900 mt-1">
                      {new Date(campaign.sentAt).toLocaleString()}
                    </dd>
                  </div>
                )}
                <div className="col-span-2">
                  <dt className="text-gray-500">Audience Filters</dt>
                  <dd className="font-medium text-gray-900 mt-1">
                    {campaign.audienceFilters.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {campaign.audienceFilters.map((filter, idx) => (
                          <Badge key={idx} variant="secondary">
                            {filter.field} {filter.operator} {String(filter.value || '')}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      'All contacts with email'
                    )}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {/* Email Preview */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-medium text-gray-900 mb-3">Email Content</h3>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-gray-100 px-4 py-2 border-b border-gray-200">
                  <p className="text-sm text-gray-600">
                    <strong>Subject:</strong> {campaign.subject}
                  </p>
                </div>
                <div
                  className="p-4 prose prose-sm max-w-none max-h-64 overflow-y-auto"
                  dangerouslySetInnerHTML={{ __html: campaign.body || '' }}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recipients Tab */}
      {activeTab === 'recipients' && (
        <div>
          {loadingRecipients ? (
            <div className="p-8 text-center text-gray-500">Loading recipients...</div>
          ) : recipients.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="h-12 w-12 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500">No recipients yet</p>
            </div>
          ) : (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Recipient
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Opens
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Clicks
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {recipients.map((recipient) => (
                    <tr key={recipient._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {recipient.firstName} {recipient.lastName}
                          </p>
                          <p className="text-xs text-gray-500">{recipient.email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {getRecipientStatusBadge(recipient.status)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {recipient.openCount}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {recipient.clickCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {totalRecipients > 20 && (
                <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                  <p className="text-sm text-gray-500">
                    Showing {(recipientPage - 1) * 20 + 1} - {Math.min(recipientPage * 20, totalRecipients)} of {totalRecipients}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={recipientPage <= 1}
                      onClick={() => setRecipientPage(recipientPage - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={recipientPage * 20 >= totalRecipients}
                      onClick={() => setRecipientPage(recipientPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-between gap-3 pt-6 mt-6 border-t">
        <div>
          {campaign.status === 'draft' && (
            <Button
              variant="danger"
              onClick={handleDelete}
              isLoading={deleteCampaign.isPending}
              leftIcon={<Trash className="h-4 w-4" />}
            >
              Delete
            </Button>
          )}
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {campaign.status === 'draft' && (
            <Button
              onClick={handleSend}
              isLoading={sendCampaign.isPending}
              leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
              className="bg-white text-black hover:bg-white/90"
            >
              Send Now
            </Button>
          )}
          {campaign.status === 'scheduled' && (
            <Button
              variant="outline"
              onClick={handleCancel}
              isLoading={cancelCampaign.isPending}
              leftIcon={<XCircle className="h-4 w-4" />}
            >
              Cancel
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
