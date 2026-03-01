import { useNavigate } from 'react-router-dom';
import { useReviewCycles, useGoals } from '../../../services/hr.api';
import { ModulePage } from '../../../components/modules/_shared';
import { PageHeaderAction } from '../../../components/page-sections';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { formatDate } from '../../../lib/utils';
import {
  Plus,
  Target,
  ChartLineUp,
  CaretRight,
  ClipboardText,
  Calendar,
  CheckCircle,
} from '@phosphor-icons/react';

const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'completed':
    case 'achieved':
      return 'success';
    case 'active':
    case 'in_progress':
    case 'on_track':
      return 'primary';
    case 'at_risk':
      return 'warning';
    case 'missed':
    case 'cancelled':
      return 'danger';
    default:
      return 'secondary';
  }
};

export default function PerformanceDashboardPage() {
  const navigate = useNavigate();

  const { data: reviewCyclesData, isLoading: cyclesLoading } = useReviewCycles({ status: 'active', limit: 5 });
  const { data: goalsData, isLoading: goalsLoading } = useGoals({ status: 'in_progress', limit: 10 });

  const activeCycles = reviewCyclesData?.cycles || [];
  const activeGoals = goalsData?.goals || [];

  // Calculate stats
  const totalGoals = activeGoals.length;
  const onTrackGoals = activeGoals.filter((g: any) => g.progress >= 50).length;

  return (
    <ModulePage
      title="Performance Management"
      subtitle="Goals, reviews, and talent development"
      actions={
        <>
          <PageHeaderAction variant="outline" onClick={() => navigate('/hr/performance/goals')} icon={Target}>View Goals</PageHeaderAction>
          <PageHeaderAction onClick={() => navigate('/hr/performance/goals')} icon={Plus}>Manage Goals</PageHeaderAction>
        </>
      }
    >
        {/* Stats Overview */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-4">Overview</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate('/hr/performance/goals')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Active Review Cycles
                </CardTitle>
                <ClipboardText className="h-5 w-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activeCycles.length}</div>
              </CardContent>
            </Card>

            <Card
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate('/hr/performance/goals')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Active Goals
                </CardTitle>
                <Target className="h-5 w-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalGoals}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {onTrackGoals} on track ({totalGoals > 0 ? Math.round((onTrackGoals / totalGoals) * 100) : 0}%)
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Pending Reviews
                </CardTitle>
                <Calendar className="h-5 w-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {activeCycles.reduce((acc: number, c: any) => acc + (c.pendingCount || 0), 0)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Completed Reviews
                </CardTitle>
                <CheckCircle className="h-5 w-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {activeCycles.reduce((acc: number, c: any) => acc + (c.completedCount || 0), 0)}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Active Review Cycles */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Active Review Cycles</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/hr/performance/goals')}
              >
                View All
                <CaretRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
            <Card>
              <CardContent className="pt-4 divide-y divide-border">
                {cyclesLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                  </div>
                ) : activeCycles.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ClipboardText className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No active review cycles</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={() => navigate('/hr/performance/goals')}
                    >
                      Create Review Cycle
                    </Button>
                  </div>
                ) : (
                  activeCycles.map((cycle: any) => (
                    <div
                      key={cycle._id}
                      className="py-3 flex items-center justify-between cursor-pointer hover:bg-muted/50 -mx-4 px-4 transition-colors"
                      onClick={() => navigate(`/hr/performance/reviews/${cycle._id}`)}
                    >
                      <div>
                        <h3 className="font-medium">{cycle.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(cycle.startDate)} - {formatDate(cycle.endDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={getStatusVariant(cycle.status)}>
                          {cycle.status}
                        </Badge>
                        <CaretRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Active Goals */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Goals in Progress</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/hr/performance/goals')}
              >
                View All
                <CaretRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
            <Card>
              <CardContent className="pt-4 divide-y divide-border">
                {goalsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                  </div>
                ) : activeGoals.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Target className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No active goals</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={() => navigate('/hr/performance/goals')}
                    >
                      Create Goal
                    </Button>
                  </div>
                ) : (
                  activeGoals.slice(0, 5).map((goal: any) => (
                    <div
                      key={goal._id}
                      className="py-3 cursor-pointer hover:bg-muted/50 -mx-4 px-4 transition-colors"
                      onClick={() => navigate(`/hr/performance/goals/${goal._id}`)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Target className="h-4 w-4 text-primary" />
                          <h3 className="font-medium text-sm">{goal.title}</h3>
                        </div>
                        <Badge variant={getStatusVariant(goal.status)}>
                          {goal.status?.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${goal.progress || 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-10">
                          {goal.progress || 0}%
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {goal.employeeId?.firstName} {goal.employeeId?.lastName} • Due {formatDate(goal.dueDate)}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Card
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate('/hr/performance/goals')}
            >
              <CardContent className="flex items-center gap-4 pt-6">
                <div className="rounded-lg bg-primary/10 p-3">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">Manage Goals</h3>
                  <p className="text-sm text-muted-foreground">Track and update goals</p>
                </div>
              </CardContent>
            </Card>

            <Card
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate('/hr/performance/goals')}
            >
              <CardContent className="flex items-center gap-4 pt-6">
                <div className="rounded-lg bg-primary/10 p-3">
                  <ClipboardText className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">Review Cycles</h3>
                  <p className="text-sm text-muted-foreground">Manage performance reviews</p>
                </div>
              </CardContent>
            </Card>

            <Card
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate('/reports')}
            >
              <CardContent className="flex items-center gap-4 pt-6">
                <div className="rounded-lg bg-primary/10 p-3">
                  <ChartLineUp className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">Analytics</h3>
                  <p className="text-sm text-muted-foreground">Performance insights</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
    </ModulePage>
  );
}
