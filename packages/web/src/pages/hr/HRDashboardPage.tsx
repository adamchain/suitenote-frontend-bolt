import { useNavigate } from 'react-router-dom';
import { useEmployeeStats, usePipelineStats, useReviewCycles, useTimeOffRequests } from '../../services/hr.api';
import { ModulePage } from '../../components/modules/_shared';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { StatCardGrid, QuickActionGrid, StatusBreakdown, StatusPipeline } from '../../components/ui';
import { Users, Buildings, Target, CalendarCheck, ChartLineUp, UserPlus, ClockCountdown, ListChecks } from '@phosphor-icons/react';
import type { StatusBreakdownColor } from '../../components/ui/StatusBreakdown';

export default function HRDashboardPage() {
  const navigate = useNavigate();

  const { data: employeeStats, isLoading: statsLoading } = useEmployeeStats();
  const { data: pipelineStats } = usePipelineStats();
  const { data: reviewCyclesData } = useReviewCycles({ status: 'active', limit: 5 });
  const { data: pendingRequests } = useTimeOffRequests({ status: 'pending', limit: 10 });

  const activeReviewCycles = reviewCyclesData?.cycles?.length || 0;
  const pendingTimeOffCount = pendingRequests?.requests?.length || 0;

  // Status color mapping
  const statusColors: Record<string, StatusBreakdownColor> = {
    active: 'green',
    inactive: 'gray',
    on_leave: 'amber',
    terminated: 'red',
    full_time: 'blue',
    part_time: 'purple',
    contractor: 'cyan',
    intern: 'pink',
  };

  // Pipeline stage colors
  const stageColors: StatusBreakdownColor[] = ['blue', 'cyan', 'purple', 'amber', 'green'];

  return (
    <ModulePage
      title="Human Resources"
      subtitle={`${employeeStats?.total ?? 0} employees · ${pipelineStats?.total ?? 0} open reqs · ${activeReviewCycles} reviews · ${pendingTimeOffCount} time off pending`}
    >
        {/* Key Metrics */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-4">Overview</h2>
          <StatCardGrid
            stats={[
              {
                icon: <Users className="h-5 w-5" />,
                iconColor: 'blue',
                label: 'Total Employees',
                value: statsLoading ? '...' : employeeStats?.total || 0,
                subtitle: `${employeeStats?.recentHires || 0} new hires this month`,
                onClick: () => navigate('/hr/employees'),
              },
              {
                icon: <UserPlus className="h-5 w-5" />,
                iconColor: 'amber',
                label: 'Open Requisitions',
                value: pipelineStats?.total || 0,
                subtitle: `${pipelineStats?.activeInterviews || 0} active interviews`,
                onClick: () => navigate('/hr/recruiting'),
              },
              {
                icon: <Target className="h-5 w-5" />,
                iconColor: 'purple',
                label: 'Active Review Cycles',
                value: activeReviewCycles,
                subtitle: 'Performance management',
                onClick: () => navigate('/hr/performance'),
              },
              {
                icon: <CalendarCheck className="h-5 w-5" />,
                iconColor: 'green',
                label: 'Pending Time Off',
                value: pendingTimeOffCount,
                subtitle: 'Requests awaiting approval',
                onClick: () => navigate('/hr/time-off'),
              },
            ]}
            columns={4}
          />
        </div>

        {/* Quick Actions */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <QuickActionGrid
            actions={[
              {
                icon: <UserPlus className="h-5 w-5" />,
                iconColor: 'blue',
                title: 'Add Employee',
                description: 'Create a new employee record',
                onClick: () => navigate('/hr/employees/new'),
              },
              {
                icon: <Buildings className="h-5 w-5" />,
                iconColor: 'purple',
                title: 'View Org Chart',
                description: 'See your organization structure',
                onClick: () => navigate('/hr/org-chart'),
              },
              {
                icon: <ListChecks className="h-5 w-5" />,
                iconColor: 'amber',
                title: 'Recruiting Pipeline',
                description: 'Manage candidates and interviews',
                onClick: () => navigate('/hr/recruiting/pipeline'),
              },
              {
                icon: <Target className="h-5 w-5" />,
                iconColor: 'green',
                title: 'Goals & Reviews',
                description: 'Track performance management',
                onClick: () => navigate('/hr/performance/goals'),
              },
              {
                icon: <ClockCountdown className="h-5 w-5" />,
                iconColor: 'cyan',
                title: 'Time Off Calendar',
                description: 'View team availability',
                onClick: () => navigate('/hr/time-off/calendar'),
              },
              {
                icon: <ChartLineUp className="h-5 w-5" />,
                iconColor: 'indigo',
                title: 'HR Analytics',
                description: 'Workforce insights and reports',
                onClick: () => navigate('/reports'),
              },
            ]}
            columns={3}
          />
        </div>

        {/* Employee Stats by Status */}
        {employeeStats && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Workforce Breakdown</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">By Employment Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <StatusBreakdown
                    items={Object.entries(employeeStats.byStatus || {}).map(([status, count]) => ({
                      status,
                      label: status.replace('_', ' '),
                      count: count as number,
                      color: statusColors[status] || 'gray',
                    }))}
                    showBars
                    showPercentages
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">By Employment Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <StatusBreakdown
                    items={Object.entries(employeeStats.byType || {}).map(([type, count]) => ({
                      status: type,
                      label: type.replace('_', ' '),
                      count: count as number,
                      color: statusColors[type] || 'gray',
                    }))}
                    showBars
                    showPercentages
                  />
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Recruiting Pipeline */}
        {pipelineStats && pipelineStats.total > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Recruiting Pipeline</h2>
            <Card>
              <CardContent className="pt-6">
                <StatusPipeline
                  stages={Object.entries(pipelineStats.byStage || {}).map(([stage, count], index) => ({
                    label: stage.replace('_', ' '),
                    count: count as number,
                    color: stageColors[index % stageColors.length],
                  }))}
                />
              </CardContent>
            </Card>
          </div>
        )}
    </ModulePage>
  );
}
