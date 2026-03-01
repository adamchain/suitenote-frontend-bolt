import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTimeOffRequests, useDepartments } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Form';
import { PageSectionPage, PageHeader } from '../../../components/page-sections';
import { Card, CardContent } from '../../../components/ui/Card';
import {
  CaretLeft,
  CaretRight,
  Plus,
  ListBullets,
} from '@phosphor-icons/react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const getStatusColor = (status: string): string => {
  switch (status) {
    case 'approved':
      return 'bg-success/20 border-success text-success';
    case 'pending':
      return 'bg-warning/20 border-warning text-warning';
    case 'rejected':
      return 'bg-danger/20 border-danger text-danger';
    default:
      return 'bg-muted border-border text-muted-foreground';
  }
};

export default function TimeOffCalendarPage() {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [departmentFilter, setDepartmentFilter] = useState('');

  const { data: departmentsData } = useDepartments({ isActive: true, limit: 100 });

  // Get date range for the current month view
  const { startDate, endDate } = useMemo(() => {
    const start = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const end = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    return { startDate: start, endDate: end };
  }, [currentDate]);

  const { data, isLoading } = useTimeOffRequests({
    status: 'approved',
    startDate: startDate,
    endDate: endDate,
    limit: 500,
  });

  const requests = data?.requests || [];

  // Build calendar grid
  const calendarDays = useMemo(() => {
    const days: Array<{ date: Date; isCurrentMonth: boolean; requests: any[] }> = [];
    const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

    // Add days from previous month
    const startDayOfWeek = firstDay.getDay();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const date = new Date(firstDay);
      date.setDate(date.getDate() - i - 1);
      days.push({ date, isCurrentMonth: false, requests: [] });
    }

    // Add days of current month
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), d);
      days.push({ date, isCurrentMonth: true, requests: [] });
    }

    // Add days from next month to complete the grid
    const remainingDays = 42 - days.length;
    for (let i = 1; i <= remainingDays; i++) {
      const date = new Date(lastDay);
      date.setDate(date.getDate() + i);
      days.push({ date, isCurrentMonth: false, requests: [] });
    }

    // Assign requests to days
    requests.forEach((request: any) => {
      const reqStart = new Date(request.startDate);
      const reqEnd = new Date(request.endDate);

      days.forEach((day) => {
        const dayTime = day.date.getTime();
        if (dayTime >= reqStart.setHours(0, 0, 0, 0) && dayTime <= reqEnd.setHours(23, 59, 59, 999)) {
          day.requests.push(request);
        }
      });
    });

    return days;
  }, [currentDate, requests]);

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const departmentOptions = [
    { value: '', label: 'All Departments' },
    ...(departmentsData?.departments || []).map(d => ({
      value: d._id,
      label: d.name,
    })),
  ];

  const isToday = (date: Date) => {
    const today = new Date();
    return date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear();
  };

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <PageHeader
        title="Time Off Calendar"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/hr/time-off')}>
              <ListBullets className="h-4 w-4 mr-2" />
              List View
            </Button>
            <Button onClick={() => navigate('/hr/time-off')}>
              <Plus className="h-4 w-4 mr-2" />
              New Request
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        {/* Calendar Controls */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={goToPreviousMonth}>
                <CaretLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={goToNextMonth}>
                <CaretRight className="h-4 w-4" />
              </Button>
            </div>
            <h2 className="text-xl font-semibold">
              {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <Button size="sm" variant="outline" onClick={goToToday}>
              Today
            </Button>
          </div>

          <div className="w-48">
            <Select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              options={departmentOptions}
            />
          </div>
        </div>

        {/* Calendar Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              {/* Day headers */}
              <div className="grid grid-cols-7 border-b border-border">
                {DAYS.map((day) => (
                  <div
                    key={day}
                    className="px-2 py-3 text-center text-sm font-medium text-muted-foreground"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar days */}
              <div className="grid grid-cols-7">
                {calendarDays.map((day, index) => (
                  <div
                    key={index}
                    className={`min-h-[120px] border-b border-r border-border p-2 ${
                      !day.isCurrentMonth ? 'bg-muted/30' : ''
                    } ${index % 7 === 6 ? 'border-r-0' : ''}`}
                  >
                    <div
                      className={`text-sm font-medium mb-1 ${
                        isToday(day.date)
                          ? 'w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center'
                          : day.isCurrentMonth
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {day.date.getDate()}
                    </div>

                    {/* Requests for this day */}
                    <div className="space-y-1">
                      {day.requests.slice(0, 3).map((request: any) => (
                        <div
                          key={request._id}
                          onClick={() => navigate(`/hr/time-off/${request._id}`)}
                          className={`text-xs px-2 py-1 rounded border cursor-pointer truncate ${getStatusColor(request.status)}`}
                          title={`${request.employeeId?.firstName} ${request.employeeId?.lastName} - ${request.timeOffPolicyId?.name}`}
                        >
                          {request.employeeId?.firstName} {request.employeeId?.lastName?.[0]}.
                        </div>
                      ))}
                      {day.requests.length > 3 && (
                        <div className="text-xs text-muted-foreground px-2">
                          +{day.requests.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Legend */}
        <div className="flex items-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-success/20 border border-success"></div>
            <span className="text-sm text-muted-foreground">Approved</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-warning/20 border border-warning"></div>
            <span className="text-sm text-muted-foreground">Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-danger/20 border border-danger"></div>
            <span className="text-sm text-muted-foreground">Rejected</span>
          </div>
        </div>
      </div>
    </PageSectionPage>
  );
}
