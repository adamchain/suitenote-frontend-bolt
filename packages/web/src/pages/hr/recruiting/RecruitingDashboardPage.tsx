import { useNavigate } from 'react-router-dom';
import { usePipelineStats, useRequisitions, useCandidates } from '../../../services/hr.api';
import { ModulePage } from '../../../components/modules/_shared';
import { PageHeaderAction } from '../../../components/page-sections';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import {
  Plus,
  Users,
  Briefcase,
  UserPlus,
  ChartBar,
  CaretRight,
  Clock,
} from '@phosphor-icons/react';

const stageColors: Record<string, string> = {
  applied: 'bg-blue-500/20 text-blue-400',
  screening: 'bg-purple-500/20 text-purple-400',
  phone_interview: 'bg-indigo-500/20 text-indigo-400',
  onsite_interview: 'bg-cyan-500/20 text-cyan-400',
  offer: 'bg-green-500/20 text-green-400',
  hired: 'bg-emerald-500/20 text-emerald-400',
  rejected: 'bg-red-500/20 text-red-400',
  withdrawn: 'bg-gray-500/20 text-gray-400',
};

export default function RecruitingDashboardPage() {
  const navigate = useNavigate();

  const { data: pipelineStats, isLoading: statsLoading } = usePipelineStats();
  const { data: requisitionsData } = useRequisitions({ status: 'open', limit: 5 });
  const { data: candidatesData } = useCandidates({ limit: 10 });

  const recentRequisitions = requisitionsData?.requisitions || [];
  const recentCandidates = candidatesData?.candidates || [];

  return (
    <ModulePage
      title="Recruiting"
      subtitle="Manage job openings and candidates"
      actions={
        <>
          <PageHeaderAction variant="outline" onClick={() => navigate('/hr/recruiting/pipeline')} icon={ChartBar}>Pipeline View</PageHeaderAction>
          <PageHeaderAction onClick={() => navigate('/hr/recruiting/pipeline')} icon={Plus}>New Requisition</PageHeaderAction>
        </>
      }
    >
        {/* Pipeline Stats */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-4">Pipeline Overview</h2>
          {statsLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Open Requisitions
                  </CardTitle>
                  <Briefcase className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{pipelineStats?.total || 0}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Candidates
                  </CardTitle>
                  <Users className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {Object.values(pipelineStats?.byStage || {}).reduce((a: number, b: any) => a + b, 0)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Active Interviews
                  </CardTitle>
                  <UserPlus className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{pipelineStats?.activeInterviews || 0}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Offers Pending
                  </CardTitle>
                  <Clock className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{pipelineStats?.byStage?.offer || 0}</div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        {/* Pipeline by Stage */}
        {pipelineStats?.byStage && Object.keys(pipelineStats.byStage).length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Candidates by Stage</h2>
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap gap-4">
                  {Object.entries(pipelineStats.byStage).map(([stage, count]) => (
                    <div
                      key={stage}
                      className={`px-4 py-2 rounded-lg ${stageColors[stage] || 'bg-muted text-muted-foreground'}`}
                    >
                      <div className="text-2xl font-bold">{count as number}</div>
                      <div className="text-sm capitalize">{stage.replace('_', ' ')}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Requisitions */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Open Positions</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/hr/recruiting/pipeline')}
              >
                View All
                <CaretRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
            <Card>
              <CardContent className="pt-4 divide-y divide-border">
                {recentRequisitions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Briefcase className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No open requisitions</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={() => navigate('/hr/recruiting/pipeline')}
                    >
                      Create Requisition
                    </Button>
                  </div>
                ) : (
                  recentRequisitions.map((req: any) => (
                    <div
                      key={req._id}
                      className="py-3 flex items-center justify-between cursor-pointer hover:bg-muted/50 -mx-4 px-4 transition-colors"
                      onClick={() => navigate(`/hr/recruiting/requisitions/${req._id}`)}
                    >
                      <div>
                        <h3 className="font-medium">{req.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {req.departmentId?.name || 'No department'} • {req.location || 'Remote'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary">
                          {req.candidateCount || 0} candidates
                        </Badge>
                        <CaretRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Candidates */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Recent Candidates</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/hr/recruiting/pipeline')}
              >
                View All
                <CaretRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
            <Card>
              <CardContent className="pt-4 divide-y divide-border">
                {recentCandidates.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No candidates yet</p>
                  </div>
                ) : (
                  recentCandidates.map((candidate: any) => (
                    <div
                      key={candidate._id}
                      className="py-3 flex items-center justify-between cursor-pointer hover:bg-muted/50 -mx-4 px-4 transition-colors"
                      onClick={() => navigate(`/hr/recruiting/candidates/${candidate._id}`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                          {candidate.firstName?.[0]}{candidate.lastName?.[0]}
                        </div>
                        <div>
                          <h3 className="font-medium">
                            {candidate.firstName} {candidate.lastName}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {candidate.requisitionId?.title || 'No position'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-0.5 rounded text-xs ${stageColors[candidate.stage] || 'bg-muted text-muted-foreground'}`}>
                          {(candidate.stage || 'applied').replace('_', ' ')}
                        </span>
                        <CaretRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
    </ModulePage>
  );
}
