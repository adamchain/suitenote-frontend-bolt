import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDepartmentTree, useEmployees } from '../../services/hr.api';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { ModulePage } from '../../components/modules/_shared';
import { Input } from '../../components/ui/Form';
import {
  Buildings,
  Users,
  CaretDown,
  CaretRight,
  MagnifyingGlass,
  User,
} from '@phosphor-icons/react';

interface DepartmentNode {
  _id: string;
  name: string;
  code?: string;
  color?: string;
  headId?: { _id: string; firstName: string; lastName: string };
  employeeCount: number;
  children: DepartmentNode[];
}

function DepartmentCard({
  dept,
  level = 0,
  expanded,
  onToggle,
  onSelect,
}: {
  dept: DepartmentNode;
  level?: number;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const hasChildren = dept.children && dept.children.length > 0;
  const isExpanded = expanded.has(dept._id);

  return (
    <div className="relative">
      <Card
        className="cursor-pointer hover:shadow-md transition-all border-l-4"
        style={{ borderLeftColor: dept.color || '#3B82F6' }}
        onClick={() => onSelect(dept._id)}
      >
        <CardContent className="py-4 px-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {hasChildren && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggle(dept._id);
                  }}
                  className="p-1 hover:bg-muted rounded transition-colors"
                >
                  {isExpanded ? (
                    <CaretDown className="h-4 w-4" />
                  ) : (
                    <CaretRight className="h-4 w-4" />
                  )}
                </button>
              )}
              {!hasChildren && <div className="w-6" />}

              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${dept.color || '#3B82F6'}20` }}
              >
                <Buildings className="h-5 w-5" style={{ color: dept.color || '#3B82F6' }} />
              </div>

              <div>
                <h3 className="font-semibold">{dept.name}</h3>
                {dept.code && (
                  <p className="text-xs text-muted-foreground">Code: {dept.code}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              {dept.headId && (
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs">
                    {dept.headId.firstName[0]}{dept.headId.lastName[0]}
                  </div>
                  <span className="text-muted-foreground">
                    {dept.headId.firstName} {dept.headId.lastName}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>{dept.employeeCount}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div className="ml-8 mt-2 space-y-2 relative">
          <div
            className="absolute left-[-20px] top-0 bottom-4 w-px"
            style={{ backgroundColor: `${dept.color || '#3B82F6'}40` }}
          />
          {dept.children.map((child) => (
            <div key={child._id} className="relative">
              <div
                className="absolute left-[-20px] top-6 w-5 h-px"
                style={{ backgroundColor: `${dept.color || '#3B82F6'}40` }}
              />
              <DepartmentCard
                dept={child}
                level={level + 1}
                expanded={expanded}
                onToggle={onToggle}
                onSelect={onSelect}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrgChartPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<'departments' | 'people'>('departments');

  const { data: treeData, isLoading: treeLoading } = useDepartmentTree();
  const { data: employeesData, isLoading: employeesLoading } = useEmployees({ limit: 500 });

  const isLoading = viewMode === 'departments' ? treeLoading : employeesLoading;

  // Filter tree based on search
  const filteredTree = useMemo(() => {
    if (!treeData || !search) return treeData;

    const filterNode = (node: DepartmentNode): DepartmentNode | null => {
      const matchesSearch = node.name.toLowerCase().includes(search.toLowerCase()) ||
        (node.code && node.code.toLowerCase().includes(search.toLowerCase()));

      const filteredChildren = node.children
        .map(filterNode)
        .filter((n): n is DepartmentNode => n !== null);

      if (matchesSearch || filteredChildren.length > 0) {
        return { ...node, children: filteredChildren };
      }
      return null;
    };

    return treeData.map(filterNode).filter((n): n is DepartmentNode => n !== null);
  }, [treeData, search]);

  // Build employee hierarchy
  const employeesByManager = useMemo(() => {
    if (!employeesData?.employees) return new Map<string | null, any[]>();

    const map = new Map<string | null, any[]>();
    employeesData.employees.forEach((emp) => {
      const managerId = (emp as any).managerId?._id || null;
      if (!map.has(managerId)) {
        map.set(managerId, []);
      }
      map.get(managerId)!.push(emp);
    });
    return map;
  }, [employeesData]);

  const topLevelManagers = useMemo(() => {
    return employeesByManager.get(null) || [];
  }, [employeesByManager]);

  const handleToggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    if (!treeData) return;
    const allIds = new Set<string>();
    const collectIds = (nodes: DepartmentNode[]) => {
      nodes.forEach((node) => {
        allIds.add(node._id);
        if (node.children) collectIds(node.children);
      });
    };
    collectIds(treeData);
    setExpanded(allIds);
  };

  const collapseAll = () => {
    setExpanded(new Set());
  };

  const renderEmployeeNode = (employee: any, level = 0) => {
    const directReports = employeesByManager.get(employee._id) || [];
    const hasReports = directReports.length > 0;
    const isExpanded = expanded.has(employee._id);

    return (
      <div key={employee._id} className="relative">
        <Card
          className="cursor-pointer hover:shadow-md transition-all"
          onClick={() => navigate(`/hr/employees/${employee._id}`)}
        >
          <CardContent className="py-3 px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {hasReports && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle(employee._id);
                    }}
                    className="p-1 hover:bg-muted rounded transition-colors"
                  >
                    {isExpanded ? (
                      <CaretDown className="h-4 w-4" />
                    ) : (
                      <CaretRight className="h-4 w-4" />
                    )}
                  </button>
                )}
                {!hasReports && <div className="w-6" />}

                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-medium">
                  {employee.firstName[0]}{employee.lastName[0]}
                </div>

                <div>
                  <h3 className="font-medium text-sm">{employee.firstName} {employee.lastName}</h3>
                  <p className="text-xs text-muted-foreground">{employee.jobTitle || 'No title'}</p>
                </div>
              </div>

              {hasReports && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Users className="h-3 w-3" />
                  <span>{directReports.length} reports</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {hasReports && isExpanded && (
          <div className="ml-8 mt-2 space-y-2">
            {directReports.map((report) => renderEmployeeNode(report, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <ModulePage
      title="Organization Chart"
      actions={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 mr-4">
            <Button size="sm" variant={viewMode === 'departments' ? 'default' : 'outline'} onClick={() => setViewMode('departments')}>
              <Buildings className="h-4 w-4 mr-1" /> Departments
            </Button>
            <Button size="sm" variant={viewMode === 'people' ? 'default' : 'outline'} onClick={() => setViewMode('people')}>
              <User className="h-4 w-4 mr-1" /> People
            </Button>
          </div>
          <Button size="sm" variant="outline" onClick={expandAll}>Expand All</Button>
          <Button size="sm" variant="outline" onClick={collapseAll}>Collapse All</Button>
        </div>
      }
    >
        {/* Search */}
        <div className="mb-6 max-w-md">
          <div className="relative">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={viewMode === 'departments' ? 'Search departments...' : 'Search people...'}
              className="pl-10"
            />
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : viewMode === 'departments' ? (
          filteredTree && filteredTree.length > 0 ? (
            <div className="space-y-2">
              {filteredTree.map((dept) => (
                <DepartmentCard
                  key={dept._id}
                  dept={dept}
                  expanded={expanded}
                  onToggle={handleToggle}
                  onSelect={(_id) => { /* TODO: Department detail page */ }}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Buildings className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No departments found</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => navigate('/hr/departments/new')}
              >
                Add Department
              </Button>
            </div>
          )
        ) : (
          topLevelManagers.length > 0 ? (
            <div className="space-y-2">
              {topLevelManagers.map((emp) => renderEmployeeNode(emp))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No employees found</p>
            </div>
          )
        )}
    </ModulePage>
  );
}
