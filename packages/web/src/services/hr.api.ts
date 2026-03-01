import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type {
  Employee,
  HRDepartment,
  HRJobRequisition,
  HRCandidate,
  HRPerformanceReview,
  HRGoal,
  HRCompetency,
  HRTimeOffPolicy,
  HRTimeOffRequest,
  HRReviewCycle,
} from '@standard/shared';

// ============================================================
// QUERY KEYS
// ============================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QueryParams = Record<string, any>;

export const hrKeys = {
  // Employees
  employees: {
    all: ['hr', 'employees'] as const,
    lists: () => [...hrKeys.employees.all, 'list'] as const,
    list: (params: QueryParams) => [...hrKeys.employees.lists(), params] as const,
    details: () => [...hrKeys.employees.all, 'detail'] as const,
    detail: (id: string) => [...hrKeys.employees.details(), id] as const,
    directReports: (id: string) => [...hrKeys.employees.detail(id), 'directReports'] as const,
    stats: () => [...hrKeys.employees.all, 'stats'] as const,
    orgChart: () => [...hrKeys.employees.all, 'orgChart'] as const,
    search: (q: string) => [...hrKeys.employees.all, 'search', q] as const,
  },
  // Departments
  departments: {
    all: ['hr', 'departments'] as const,
    lists: () => [...hrKeys.departments.all, 'list'] as const,
    list: (params: QueryParams) => [...hrKeys.departments.lists(), params] as const,
    details: () => [...hrKeys.departments.all, 'detail'] as const,
    detail: (id: string) => [...hrKeys.departments.details(), id] as const,
    tree: () => [...hrKeys.departments.all, 'tree'] as const,
    stats: (id: string) => [...hrKeys.departments.detail(id), 'stats'] as const,
  },
  // Recruiting
  recruiting: {
    all: ['hr', 'recruiting'] as const,
    requisitions: {
      all: () => [...hrKeys.recruiting.all, 'requisitions'] as const,
      lists: () => [...hrKeys.recruiting.requisitions.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.recruiting.requisitions.lists(), params] as const,
      detail: (id: string) => [...hrKeys.recruiting.requisitions.all(), 'detail', id] as const,
    },
    candidates: {
      all: () => [...hrKeys.recruiting.all, 'candidates'] as const,
      lists: () => [...hrKeys.recruiting.candidates.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.recruiting.candidates.lists(), params] as const,
      detail: (id: string) => [...hrKeys.recruiting.candidates.all(), 'detail', id] as const,
    },
    pipelineStats: (requisitionId?: string) => [...hrKeys.recruiting.all, 'pipelineStats', requisitionId] as const,
  },
  // Performance
  performance: {
    all: ['hr', 'performance'] as const,
    reviewCycles: {
      all: () => [...hrKeys.performance.all, 'reviewCycles'] as const,
      lists: () => [...hrKeys.performance.reviewCycles.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.performance.reviewCycles.lists(), params] as const,
      detail: (id: string) => [...hrKeys.performance.reviewCycles.all(), 'detail', id] as const,
    },
    reviews: {
      all: () => [...hrKeys.performance.all, 'reviews'] as const,
      lists: () => [...hrKeys.performance.reviews.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.performance.reviews.lists(), params] as const,
      detail: (id: string) => [...hrKeys.performance.reviews.all(), 'detail', id] as const,
    },
    goals: {
      all: () => [...hrKeys.performance.all, 'goals'] as const,
      lists: () => [...hrKeys.performance.goals.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.performance.goals.lists(), params] as const,
      detail: (id: string) => [...hrKeys.performance.goals.all(), 'detail', id] as const,
    },
    competencies: {
      all: () => [...hrKeys.performance.all, 'competencies'] as const,
      lists: () => [...hrKeys.performance.competencies.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.performance.competencies.lists(), params] as const,
    },
  },
  // Time Off
  timeOff: {
    all: ['hr', 'timeOff'] as const,
    policies: {
      all: () => [...hrKeys.timeOff.all, 'policies'] as const,
      lists: () => [...hrKeys.timeOff.policies.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.timeOff.policies.lists(), params] as const,
      detail: (id: string) => [...hrKeys.timeOff.policies.all(), 'detail', id] as const,
    },
    requests: {
      all: () => [...hrKeys.timeOff.all, 'requests'] as const,
      lists: () => [...hrKeys.timeOff.requests.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.timeOff.requests.lists(), params] as const,
      detail: (id: string) => [...hrKeys.timeOff.requests.all(), 'detail', id] as const,
    },
    balances: (employeeId: string) => [...hrKeys.timeOff.all, 'balances', employeeId] as const,
    timeEntries: {
      all: () => [...hrKeys.timeOff.all, 'timeEntries'] as const,
      lists: () => [...hrKeys.timeOff.timeEntries.all(), 'list'] as const,
      list: (params: QueryParams) => [...hrKeys.timeOff.timeEntries.lists(), params] as const,
    },
  },
};

// ============================================================
// EMPLOYEE HOOKS
// ============================================================

export interface EmployeeListParams {
  departmentId?: string;
  managerId?: string;
  locationId?: string;
  employmentStatus?: string;
  employmentType?: string;
  search?: string;
  includeTerminated?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useEmployees(params: EmployeeListParams = {}) {
  return useQuery({
    queryKey: hrKeys.employees.list(params),
    queryFn: () => get<{ employees: Employee[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/employees', params),
  });
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: hrKeys.employees.detail(id),
    queryFn: () => get<Employee>(`/hr/employees/${id}`),
    enabled: !!id,
  });
}

export function useEmployeeStats() {
  return useQuery({
    queryKey: hrKeys.employees.stats(),
    queryFn: () => get<{ total: number; byStatus: Record<string, number>; byType: Record<string, number>; byDepartment: Record<string, number>; recentHires: number; recentTerminations: number }>('/hr/employees/stats'),
  });
}

export function useOrgChart(rootEmployeeId?: string) {
  return useQuery({
    queryKey: hrKeys.employees.orgChart(),
    queryFn: () => get<any>('/hr/employees/org-chart', { rootEmployeeId }),
  });
}

export function useEmployeeSearch(q: string) {
  return useQuery({
    queryKey: hrKeys.employees.search(q),
    queryFn: () => get<Employee[]>('/hr/employees/search', { q }),
    enabled: q.length >= 2,
  });
}

export function useDirectReports(id: string) {
  return useQuery({
    queryKey: hrKeys.employees.directReports(id),
    queryFn: () => get<Employee[]>(`/hr/employees/${id}/direct-reports`),
    enabled: !!id,
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Employee>) => post<Employee>('/hr/employees', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.stats() });
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<Employee>) => patch<Employee>(`/hr/employees/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.detail(variables.id) });
    },
  });
}

export function useChangeEmployeeStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, ...details }: { id: string; status: string; terminationDate?: Date; terminationReason?: string; terminationType?: string; rehireEligible?: boolean }) =>
      patch<Employee>(`/hr/employees/${id}/status`, { status, ...details }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.stats() });
    },
  });
}

export function useBulkCreateEmployees() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (employees: Partial<Employee>[]) => post<{ created: Employee[]; errors: any[] }>('/hr/employees/bulk', { employees }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.employees.stats() });
    },
  });
}

// ============================================================
// DEPARTMENT HOOKS
// ============================================================

export interface DepartmentListParams {
  parentDepartmentId?: string;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useDepartments(params: DepartmentListParams = {}) {
  return useQuery({
    queryKey: hrKeys.departments.list(params),
    queryFn: () => get<{ departments: HRDepartment[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/departments', params),
  });
}

export function useDepartment(id: string) {
  return useQuery({
    queryKey: hrKeys.departments.detail(id),
    queryFn: () => get<HRDepartment>(`/hr/departments/${id}`),
    enabled: !!id,
  });
}

export function useDepartmentTree(rootId?: string) {
  return useQuery({
    queryKey: hrKeys.departments.tree(),
    queryFn: () => get<any[]>('/hr/departments/tree', { rootId }),
  });
}

export function useDepartmentStats(id: string) {
  return useQuery({
    queryKey: hrKeys.departments.stats(id),
    queryFn: () => get<{ employeeCount: number; directEmployees: number; subdepartments: number; headcount: { total: number; byType: Record<string, number>; byStatus: Record<string, number> }; budgetUsage: number }>(`/hr/departments/${id}/stats`),
    enabled: !!id,
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRDepartment>) => post<HRDepartment>('/hr/departments', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.tree() });
    },
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<HRDepartment>) => patch<HRDepartment>(`/hr/departments/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.tree() });
    },
  });
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del(`/hr/departments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.departments.tree() });
    },
  });
}

// ============================================================
// RECRUITING HOOKS
// ============================================================

export interface RequisitionListParams {
  status?: string | string[];
  departmentId?: string;
  recruiterId?: string;
  priority?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useRequisitions(params: RequisitionListParams = {}) {
  return useQuery({
    queryKey: hrKeys.recruiting.requisitions.list(params),
    queryFn: () => get<{ requisitions: HRJobRequisition[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/recruiting/requisitions', params),
  });
}

export function useRequisition(id: string) {
  return useQuery({
    queryKey: hrKeys.recruiting.requisitions.detail(id),
    queryFn: () => get<HRJobRequisition>(`/hr/recruiting/requisitions/${id}`),
    enabled: !!id,
  });
}

export function usePipelineStats(requisitionId?: string) {
  return useQuery({
    queryKey: hrKeys.recruiting.pipelineStats(requisitionId),
    queryFn: () => get<{ byStage: Record<string, number>; total: number; newThisWeek: number; activeInterviews: number; offersExtended: number }>('/hr/recruiting/pipeline/stats', { requisitionId }),
  });
}

export function useCreateRequisition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRJobRequisition>) => post<HRJobRequisition>('/hr/recruiting/requisitions', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.requisitions.lists() });
    },
  });
}

export function useUpdateRequisition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<HRJobRequisition>) => patch<HRJobRequisition>(`/hr/recruiting/requisitions/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.requisitions.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.requisitions.detail(variables.id) });
    },
  });
}

export function useChangeRequisitionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => patch<HRJobRequisition>(`/hr/recruiting/requisitions/${id}/status`, { status }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.requisitions.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.requisitions.detail(variables.id) });
    },
  });
}

// Candidates
export interface CandidateListParams {
  requisitionId?: string;
  stage?: string | string[];
  recruiterId?: string;
  source?: string;
  search?: string;
  addToTalentPool?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useCandidates(params: CandidateListParams = {}) {
  return useQuery({
    queryKey: hrKeys.recruiting.candidates.list(params),
    queryFn: () => get<{ candidates: HRCandidate[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/recruiting/candidates', params),
  });
}

export function useCandidate(id: string) {
  return useQuery({
    queryKey: hrKeys.recruiting.candidates.detail(id),
    queryFn: () => get<HRCandidate>(`/hr/recruiting/candidates/${id}`),
    enabled: !!id,
  });
}

export function useCreateCandidate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRCandidate>) => post<HRCandidate>('/hr/recruiting/candidates', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.pipelineStats() });
    },
  });
}

export function useUpdateCandidate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<HRCandidate>) => patch<HRCandidate>(`/hr/recruiting/candidates/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.detail(variables.id) });
    },
  });
}

export function useMoveCandidateStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage, rejectionReason, rejectionNotes, withdrawalReason }: { id: string; stage: string; rejectionReason?: string; rejectionNotes?: string; withdrawalReason?: string }) =>
      patch<HRCandidate>(`/hr/recruiting/candidates/${id}/stage`, { stage, rejectionReason, rejectionNotes, withdrawalReason }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.pipelineStats() });
    },
  });
}

export function useScheduleInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; scheduledAt: Date; duration: number; type: string; interviewerIds: string[]; location?: string; meetingLink?: string; notes?: string }) =>
      post<HRCandidate>(`/hr/recruiting/candidates/${id}/interviews`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.detail(variables.id) });
    },
  });
}

export function useSubmitInterviewFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, index, ...data }: { id: string; index: number; rating: number; recommendation: string; strengths?: string[]; concerns?: string[]; notes?: string }) =>
      post<HRCandidate>(`/hr/recruiting/candidates/${id}/interviews/${index}/feedback`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.detail(variables.id) });
    },
  });
}

export function useCreateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; salary: number; bonus?: number; equity?: number; startDate: Date; expirationDate: Date; offerLetterFileId?: string; notes?: string }) =>
      post<HRCandidate>(`/hr/recruiting/candidates/${id}/offer`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.pipelineStats() });
    },
  });
}

export function useRespondToOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, response, declineReason }: { id: string; response: 'accepted' | 'declined'; declineReason?: string }) =>
      patch<HRCandidate>(`/hr/recruiting/candidates/${id}/offer/response`, { response, declineReason }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.candidates.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: hrKeys.recruiting.pipelineStats() });
    },
  });
}

// ============================================================
// PERFORMANCE HOOKS
// ============================================================

export interface ReviewCycleListParams {
  status?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useReviewCycles(params: ReviewCycleListParams = {}) {
  return useQuery({
    queryKey: hrKeys.performance.reviewCycles.list(params),
    queryFn: () => get<{ cycles: HRReviewCycle[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/performance/review-cycles', params),
  });
}

export function useReviewCycle(id: string) {
  return useQuery({
    queryKey: hrKeys.performance.reviewCycles.detail(id),
    queryFn: () => get<HRReviewCycle>(`/hr/performance/review-cycles/${id}`),
    enabled: !!id,
  });
}

export function useCreateReviewCycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRReviewCycle>) => post<HRReviewCycle>('/hr/performance/review-cycles', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviewCycles.lists() });
    },
  });
}

export function useLaunchReviewCycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<HRReviewCycle>(`/hr/performance/review-cycles/${id}/launch`, {}),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviewCycles.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviewCycles.detail(id) });
    },
  });
}

// Reviews
export interface ReviewListParams {
  reviewCycleId?: string;
  employeeId?: string;
  reviewerId?: string;
  status?: string | string[];
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useReviews(params: ReviewListParams = {}) {
  return useQuery({
    queryKey: hrKeys.performance.reviews.list(params),
    queryFn: () => get<{ reviews: HRPerformanceReview[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/performance/reviews', params),
  });
}

export function useReview(id: string) {
  return useQuery({
    queryKey: hrKeys.performance.reviews.detail(id),
    queryFn: () => get<HRPerformanceReview>(`/hr/performance/reviews/${id}`),
    enabled: !!id,
  });
}

export function useSubmitSelfReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, selfReview, competencyRatings, goalRatings }: { id: string; selfReview: any; competencyRatings?: any[]; goalRatings?: any[] }) =>
      post<HRPerformanceReview>(`/hr/performance/reviews/${id}/self-review`, { selfReview, competencyRatings, goalRatings }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviews.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviews.detail(variables.id) });
    },
  });
}

export function useSubmitManagerReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, managerReview, competencyRatings, goalRatings, recommendations }: { id: string; managerReview: any; competencyRatings?: any[]; goalRatings?: any[]; recommendations?: any }) =>
      post<HRPerformanceReview>(`/hr/performance/reviews/${id}/manager-review`, { managerReview, competencyRatings, goalRatings, recommendations }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviews.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviews.detail(variables.id) });
    },
  });
}

export function useAcknowledgeReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, comments }: { id: string; comments?: string }) =>
      post<HRPerformanceReview>(`/hr/performance/reviews/${id}/acknowledge`, { comments }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviews.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.reviews.detail(variables.id) });
    },
  });
}

// Goals
export interface GoalListParams {
  employeeId?: string;
  departmentId?: string;
  status?: string | string[];
  reviewCycleId?: string;
  type?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useGoals(params: GoalListParams = {}) {
  return useQuery({
    queryKey: hrKeys.performance.goals.list(params),
    queryFn: () => get<{ goals: HRGoal[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/performance/goals', params),
  });
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: hrKeys.performance.goals.detail(id),
    queryFn: () => get<HRGoal>(`/hr/performance/goals/${id}`),
    enabled: !!id,
  });
}

export function useCreateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRGoal>) => post<HRGoal>('/hr/performance/goals', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.goals.lists() });
    },
  });
}

export function useUpdateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<HRGoal>) => patch<HRGoal>(`/hr/performance/goals/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.goals.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.goals.detail(variables.id) });
    },
  });
}

export function useAddGoalCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, progress, notes, keyResultUpdates }: { id: string; progress: number; notes?: string; keyResultUpdates?: any[] }) =>
      post<HRGoal>(`/hr/performance/goals/${id}/check-ins`, { progress, notes, keyResultUpdates }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.goals.detail(variables.id) });
    },
  });
}

// Competencies
export interface CompetencyListParams {
  category?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export function useCompetencies(params: CompetencyListParams = {}) {
  return useQuery({
    queryKey: hrKeys.performance.competencies.list(params),
    queryFn: () => get<{ competencies: HRCompetency[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/performance/competencies', params),
  });
}

export function useCreateCompetency() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRCompetency>) => post<HRCompetency>('/hr/performance/competencies', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.performance.competencies.lists() });
    },
  });
}

// ============================================================
// TIME OFF HOOKS
// ============================================================

export interface TimeOffPolicyListParams {
  type?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export function useTimeOffPolicies(params: TimeOffPolicyListParams = {}) {
  return useQuery({
    queryKey: hrKeys.timeOff.policies.list(params),
    queryFn: () => get<{ policies: HRTimeOffPolicy[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/time-off/policies', params),
  });
}

export function useTimeOffPolicy(id: string) {
  return useQuery({
    queryKey: hrKeys.timeOff.policies.detail(id),
    queryFn: () => get<HRTimeOffPolicy>(`/hr/time-off/policies/${id}`),
    enabled: !!id,
  });
}

export function useCreateTimeOffPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRTimeOffPolicy>) => post<HRTimeOffPolicy>('/hr/time-off/policies', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.policies.lists() });
    },
  });
}

export function useUpdateTimeOffPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<HRTimeOffPolicy>) => patch<HRTimeOffPolicy>(`/hr/time-off/policies/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.policies.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.policies.detail(variables.id) });
    },
  });
}

// Time Off Requests
export interface TimeOffRequestListParams {
  employeeId?: string;
  policyId?: string;
  status?: string | string[];
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function useTimeOffRequests(params: TimeOffRequestListParams = {}) {
  return useQuery({
    queryKey: hrKeys.timeOff.requests.list(params),
    queryFn: () => get<{ requests: HRTimeOffRequest[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/time-off/requests', params),
  });
}

export function useTimeOffRequest(id: string) {
  return useQuery({
    queryKey: hrKeys.timeOff.requests.detail(id),
    queryFn: () => get<HRTimeOffRequest>(`/hr/time-off/requests/${id}`),
    enabled: !!id,
  });
}

export function useCreateTimeOffRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { employeeId: string; policyId: string; startDate: Date; endDate: Date; totalHours: number; reason?: string; notes?: string }) =>
      post<HRTimeOffRequest>('/hr/time-off/requests', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.lists() });
    },
  });
}

export function useApproveTimeOffRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, comments }: { id: string; comments?: string }) =>
      post<HRTimeOffRequest>(`/hr/time-off/requests/${id}/approve`, { comments }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.detail(variables.id) });
    },
  });
}

export function useRejectTimeOffRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      post<HRTimeOffRequest>(`/hr/time-off/requests/${id}/reject`, { reason }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.detail(variables.id) });
    },
  });
}

export function useCancelTimeOffRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<HRTimeOffRequest>(`/hr/time-off/requests/${id}/cancel`, {}),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.lists() });
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.requests.detail(id) });
    },
  });
}

// Balances
export function useTimeOffBalances(employeeId: string) {
  return useQuery({
    queryKey: hrKeys.timeOff.balances(employeeId),
    queryFn: () => get<any[]>(`/hr/time-off/balances/${employeeId}`),
    enabled: !!employeeId,
  });
}

export function useAdjustTimeOffBalance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, policyId, adjustment, reason }: { employeeId: string; policyId: string; adjustment: number; reason: string }) =>
      post<any>(`/hr/time-off/balances/${employeeId}/adjust`, { policyId, adjustment, reason }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.balances(variables.employeeId) });
    },
  });
}

// Time Entries
export interface TimeEntryListParams {
  employeeId?: string;
  startDate?: Date;
  endDate?: Date;
  status?: string;
  type?: string;
  page?: number;
  limit?: number;
}

export function useTimeEntries(params: TimeEntryListParams = {}) {
  return useQuery({
    queryKey: hrKeys.timeOff.timeEntries.list(params),
    queryFn: () => get<{ entries: any[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/hr/time-off/time-entries', params),
  });
}

export function useCreateTimeEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { employeeId: string; date: Date; hours: number; type?: string; projectId?: string; taskId?: string; description?: string; billable?: boolean }) =>
      post<any>('/hr/time-off/time-entries', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.timeEntries.lists() });
    },
  });
}

export function useSubmitTimeEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entryIds: string[]) => post<any>('/hr/time-off/time-entries/submit', { entryIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.timeEntries.lists() });
    },
  });
}

export function useApproveTimeEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entryIds: string[]) => post<any>('/hr/time-off/time-entries/approve', { entryIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.timeEntries.lists() });
    },
  });
}

export function useRejectTimeEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryIds, reason }: { entryIds: string[]; reason: string }) =>
      post<any>('/hr/time-off/time-entries/reject', { entryIds, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: hrKeys.timeOff.timeEntries.lists() });
    },
  });
}
