import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useEmployee, useChangeEmployeeStatus } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../../components/ui/Tabs';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PageLoader } from '../../../components/ui/LoadingSpinner';
import { PageSectionPage, PageHeader } from '../../../components/page-sections';
import { formatDate } from '../../../lib/utils';
import { toast } from '../../../stores/notificationStore';
import {
  Buildings,
  Envelope,
  MapPin,
  PencilSimple,
  Phone,
  Trash,
  User,
  Briefcase,
  CurrencyDollar,
  Clock,
  FileText,
  Target,
  GraduationCap,
} from '@phosphor-icons/react';

const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'active':
      return 'success';
    case 'inactive':
    case 'terminated':
      return 'danger';
    case 'on_leave':
      return 'warning';
    case 'pending':
      return 'info';
    default:
      return 'secondary';
  }
};

const getTypeVariant = (type: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (type) {
    case 'full_time':
      return 'primary';
    case 'part_time':
      return 'info';
    case 'contractor':
      return 'warning';
    case 'intern':
      return 'secondary';
    default:
      return 'default';
  }
};

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: employee, isLoading } = useEmployee(id!);
  const changeStatusMutation = useChangeEmployeeStatus();

  if (isLoading) {
    return <PageLoader />;
  }

  if (!employee) {
    return (
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-lg font-semibold">Employee not found</h2>
            <p className="mt-2 text-sm text-muted-foreground">The employee you're looking for doesn't exist.</p>
            <Button onClick={() => navigate('/hr/employees')} className="mt-4">
              Back to Employees
            </Button>
          </div>
        </div>
      </PageSectionPage>
    );
  }

  const handleTerminate = async () => {
    try {
      await changeStatusMutation.mutateAsync({ id: employee._id, status: 'terminated' });
      toast.success('Employee terminated');
      navigate('/hr/employees');
    } catch {
      toast.error('Failed to terminate employee');
    }
  };

  const department = (employee as any).departmentId;

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <PageHeader
        title={`${employee.firstName} ${employee.lastName}`}
        titleExtra={
          <div className="flex items-center gap-2">
            <Badge variant={getStatusVariant(employee.employmentStatus || '')}>
              {(employee.employmentStatus || '').replace('_', ' ')}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {employee.jobTitle || 'No job title'} • {department?.name || 'No department'}
            </span>
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => navigate(`/hr/employees/${employee._id}/edit`)}
            >
              <PencilSimple className="h-4 w-4 mr-2" />
              Edit
            </Button>
            <Button
              variant="danger"
              onClick={() => setShowDeleteDialog(true)}
            >
              <Trash className="h-4 w-4 mr-2" />
              Terminate
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <Tabs defaultValue="overview">
                <div className="border-b border-border px-4 pt-4">
                  <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="employment">Employment</TabsTrigger>
                    <TabsTrigger value="compensation">Compensation</TabsTrigger>
                    <TabsTrigger value="documents">Documents</TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent value="overview" className="p-4">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3">Personal Information</h3>
                      <dl className="space-y-3">
                        <div>
                          <dt className="text-xs text-muted-foreground">Full Name</dt>
                          <dd className="text-sm">{employee.firstName} {employee.middleName} {employee.lastName}</dd>
                        </div>
                        {employee.dateOfBirth && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Date of Birth</dt>
                            <dd className="text-sm">{formatDate(employee.dateOfBirth)}</dd>
                          </div>
                        )}
                        {employee.gender && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Gender</dt>
                            <dd className="text-sm capitalize">{employee.gender}</dd>
                          </div>
                        )}
                        {employee.nationality && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Nationality</dt>
                            <dd className="text-sm">{employee.nationality}</dd>
                          </div>
                        )}
                      </dl>
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3">Emergency Contact</h3>
                      {employee.emergencyContacts?.[0]?.name ? (
                        <dl className="space-y-3">
                          <div>
                            <dt className="text-xs text-muted-foreground">Name</dt>
                            <dd className="text-sm">{employee.emergencyContacts[0].name}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Relationship</dt>
                            <dd className="text-sm">{employee.emergencyContacts[0].relationship}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Phone</dt>
                            <dd className="text-sm">{employee.emergencyContacts[0].phone}</dd>
                          </div>
                        </dl>
                      ) : (
                        <p className="text-sm text-muted-foreground">No emergency contact on file</p>
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="employment" className="p-4">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3">Position Details</h3>
                      <dl className="space-y-3">
                        <div>
                          <dt className="text-xs text-muted-foreground">Job Title</dt>
                          <dd className="text-sm">{employee.jobTitle || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Department</dt>
                          <dd className="text-sm">{department?.name || '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Employment Type</dt>
                          <dd>
                            <Badge variant={getTypeVariant(employee.employmentType || '')}>
                              {(employee.employmentType || '').replace('_', ' ')}
                            </Badge>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Employment Status</dt>
                          <dd>
                            <Badge variant={getStatusVariant(employee.employmentStatus || '')}>
                              {(employee.employmentStatus || '').replace('_', ' ')}
                            </Badge>
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3">Dates</h3>
                      <dl className="space-y-3">
                        <div>
                          <dt className="text-xs text-muted-foreground">Hire Date</dt>
                          <dd className="text-sm">{employee.hireDate ? formatDate(employee.hireDate) : '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Start Date</dt>
                          <dd className="text-sm">{employee.startDate ? formatDate(employee.startDate) : '—'}</dd>
                        </div>
                        {employee.terminationDate && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Termination Date</dt>
                            <dd className="text-sm">{formatDate(employee.terminationDate)}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </div>

                  {/* Manager info */}
                  {(employee as any).managerId && (
                    <div className="mt-6 pt-6 border-t border-border">
                      <h3 className="text-sm font-medium text-muted-foreground mb-3">Reports To</h3>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm">
                          {(employee as any).managerId.firstName?.[0]}{(employee as any).managerId.lastName?.[0]}
                        </div>
                        <div>
                          <div className="text-sm font-medium">
                            {(employee as any).managerId.firstName} {(employee as any).managerId.lastName}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="compensation" className="p-4">
                  {employee.compensation ? (
                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-3">Salary Information</h3>
                        <dl className="space-y-3">
                          <div>
                            <dt className="text-xs text-muted-foreground">Base Salary</dt>
                            <dd className="text-sm">
                              {employee.compensation.currency} {((employee.compensation.baseSalary || 0) / 100).toLocaleString()}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Pay Frequency</dt>
                            <dd className="text-sm capitalize">{employee.compensation.payFrequency?.replace('_', ' ') || '—'}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Effective Date</dt>
                            <dd className="text-sm">
                              {employee.compensation.effectiveDate ? formatDate(employee.compensation.effectiveDate) : '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-3">Additional Compensation</h3>
                        <dl className="space-y-3">
                          {employee.compensation.payType && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Pay Type</dt>
                              <dd className="text-sm capitalize">{employee.compensation.payType.replace('_', ' ')}</dd>
                            </div>
                          )}
                          {employee.compensation.hourlyRate && (
                            <div>
                              <dt className="text-xs text-muted-foreground">Hourly Rate</dt>
                              <dd className="text-sm">{employee.compensation.currency} {(employee.compensation.hourlyRate / 100).toFixed(2)}/hr</dd>
                            </div>
                          )}
                        </dl>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <CurrencyDollar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p className="text-sm">No compensation information on file</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="documents" className="p-4">
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm">No documents attached to this employee</p>
                  </div>
                </TabsContent>
              </Tabs>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Button variant="outline" className="flex-col h-auto py-4" onClick={() => navigate(`/hr/time-off?employeeId=${employee._id}`)}>
                    <Clock className="h-5 w-5 mb-2" />
                    <span className="text-xs">Time Off</span>
                  </Button>
                  <Button variant="outline" className="flex-col h-auto py-4" onClick={() => navigate(`/hr/performance?employeeId=${employee._id}`)}>
                    <Target className="h-5 w-5 mb-2" />
                    <span className="text-xs">Performance</span>
                  </Button>
                  <Button variant="outline" className="flex-col h-auto py-4" onClick={() => navigate(`/hr/learning?employeeId=${employee._id}`)}>
                    <GraduationCap className="h-5 w-5 mb-2" />
                    <span className="text-xs">Training</span>
                  </Button>
                  <Button variant="outline" className="flex-col h-auto py-4" onClick={() => navigate(`/hr/employees/${employee._id}/edit`)}>
                    <PencilSimple className="h-5 w-5 mb-2" />
                    <span className="text-xs">Edit Profile</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-4">
                  {employee.email && (
                    <div>
                      <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Work Email</dt>
                      <dd className="mt-1 flex items-center text-sm">
                        <Envelope className="h-4 w-4 mr-2 text-muted-foreground" />
                        <a href={`mailto:${employee.email}`} className="hover:text-primary">
                          {employee.email}
                        </a>
                      </dd>
                    </div>
                  )}

                  {employee.workEmail && (
                    <div>
                      <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Work Email 2</dt>
                      <dd className="mt-1 flex items-center text-sm">
                        <Envelope className="h-4 w-4 mr-2 text-muted-foreground" />
                        <a href={`mailto:${employee.workEmail}`} className="hover:text-primary">
                          {employee.workEmail}
                        </a>
                      </dd>
                    </div>
                  )}

                  {employee.workPhone && (
                    <div>
                      <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Work Phone</dt>
                      <dd className="mt-1 flex items-center text-sm">
                        <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                        <a href={`tel:${employee.workPhone}`} className="hover:text-primary">
                          {employee.workPhone}
                        </a>
                      </dd>
                    </div>
                  )}

                  {employee.phone && (
                    <div>
                      <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Mobile Phone</dt>
                      <dd className="mt-1 flex items-center text-sm">
                        <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                        <a href={`tel:${employee.phone}`} className="hover:text-primary">
                          {employee.phone}
                        </a>
                      </dd>
                    </div>
                  )}

                  {employee.homeAddress?.street1 && (
                    <div>
                      <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Address</dt>
                      <dd className="mt-1 flex items-start text-sm">
                        <MapPin className="h-4 w-4 mr-2 mt-0.5 text-muted-foreground" />
                        <span>
                          {employee.homeAddress.street1}
                          {employee.homeAddress.street2 && <>, {employee.homeAddress.street2}</>}
                          <br />
                          {employee.homeAddress.city}, {employee.homeAddress.state} {employee.homeAddress.postalCode}
                          {employee.homeAddress.country && <><br />{employee.homeAddress.country}</>}
                        </span>
                      </dd>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>

            {/* Work Location */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Buildings className="h-4 w-4" />
                  Work Location
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3">
                  <div className="flex justify-between">
                    <dt className="text-sm text-muted-foreground">Work Type</dt>
                    <dd className="text-sm capitalize">{employee.isRemote ? 'remote' : 'office'}</dd>
                  </div>
                  {employee.remoteWorkLocation && (
                    <div className="flex justify-between">
                      <dt className="text-sm text-muted-foreground">Location</dt>
                      <dd className="text-sm">{employee.remoteWorkLocation}</dd>
                    </div>
                  )}
                  {employee.workSchedule?.timezone && (
                    <div className="flex justify-between">
                      <dt className="text-sm text-muted-foreground">Timezone</dt>
                      <dd className="text-sm">{employee.workSchedule.timezone}</dd>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>

            {/* Details */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Briefcase className="h-4 w-4" />
                  Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3">
                  {employee.employeeNumber && (
                    <div className="flex justify-between">
                      <dt className="text-sm text-muted-foreground">Employee #</dt>
                      <dd className="text-sm font-mono">{employee.employeeNumber}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-sm text-muted-foreground">Created</dt>
                    <dd className="text-sm">{formatDate(employee.createdAt)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-muted-foreground">Updated</dt>
                    <dd className="text-sm">{formatDate(employee.updatedAt)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-muted-foreground">ID</dt>
                    <dd className="text-xs text-muted-foreground font-mono truncate max-w-[150px]">{employee._id}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handleTerminate}
        title="Terminate Employee"
        message="Are you sure you want to terminate this employee? Their status will be changed to terminated."
        confirmText="Terminate"
        variant="danger"
        isLoading={changeStatusMutation.isPending}
      />
    </PageSectionPage>
  );
}
