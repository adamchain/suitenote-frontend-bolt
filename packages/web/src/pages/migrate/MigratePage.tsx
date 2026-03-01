/**
 * Migrate Page
 * Main migration hub for importing data from other platforms
 */

import { useState } from 'react';
import { ModulePage } from '@/components/modules/_shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { UniversalImportModal } from '@/components/import';
import { ImportEntityType, usePlatforms, useImportJobs } from '@/services/import.api';
import {
  Upload,
  Users,
  Briefcase,
  CheckSquare,
  UserPlus,
  Tag,
  Box,
  Cloud,
  FileSpreadsheet,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

// Entity type configurations
const ENTITY_CONFIGS: Record<ImportEntityType, {
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}> = {
  contacts: {
    name: 'Contacts',
    description: 'Import customers, clients, or any contact records',
    icon: <Users className="h-6 w-6" />,
    color: 'text-blue-500',
  },
  leads: {
    name: 'Leads',
    description: 'Import sales leads and prospects',
    icon: <UserPlus className="h-6 w-6" />,
    color: 'text-green-500',
  },
  deals: {
    name: 'Deals',
    description: 'Import opportunities and sales pipeline',
    icon: <Briefcase className="h-6 w-6" />,
    color: 'text-purple-500',
  },
  tasks: {
    name: 'Tasks',
    description: 'Import tasks, to-dos, and work items',
    icon: <CheckSquare className="h-6 w-6" />,
    color: 'text-orange-500',
  },
  services: {
    name: 'Services',
    description: 'Import service catalog and offerings',
    icon: <Tag className="h-6 w-6" />,
    color: 'text-pink-500',
  },
  assets: {
    name: 'Assets',
    description: 'Import equipment, properties, or inventory',
    icon: <Box className="h-6 w-6" />,
    color: 'text-cyan-500',
  },
};

// Platform logos/icons
const PLATFORM_ICONS: Record<string, React.ReactNode> = {
  salesforce: <Cloud className="h-5 w-5 text-blue-500" />,
  monday: <div className="h-5 w-5 rounded bg-red-500 flex items-center justify-center text-white font-bold text-[10px]">M</div>,
  hubspot: <div className="h-5 w-5 rounded bg-orange-500 flex items-center justify-center text-white font-bold text-[10px]">H</div>,
  csv: <FileSpreadsheet className="h-5 w-5 text-green-600" />,
};

export function MigratePage() {
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedEntityType, setSelectedEntityType] = useState<ImportEntityType>('contacts');

  const { data: platforms } = usePlatforms();
  const { data: recentJobs } = useImportJobs({ limit: 5 });

  const handleStartImport = (entityType: ImportEntityType) => {
    setSelectedEntityType(entityType);
    setImportModalOpen(true);
  };

  const handleImportComplete = () => {
    // Refresh jobs list
  };

  return (
    <ModulePage title="Import Data">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Hero section */}
          <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent rounded-lg p-6 border">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-primary/10 rounded-lg">
                <Upload className="h-8 w-8 text-primary" />
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-semibold">Migrate from any platform</h2>
                <p className="text-muted-foreground mt-1 max-w-2xl">
                  Already using another system? Export your data and import it here.
                  We'll automatically detect and map your fields for a seamless transition.
                </p>
                <div className="flex items-center gap-2 mt-4">
                  {platforms?.platforms.slice(0, 5).map((platform) => (
                    <div
                      key={platform.id}
                      className="flex items-center gap-1 px-2 py-1 bg-muted rounded text-xs"
                    >
                      {PLATFORM_ICONS[platform.id]}
                      <span>{platform.name}</span>
                    </div>
                  ))}
                  <span className="text-xs text-muted-foreground">+ more</span>
                </div>
              </div>
            </div>
          </div>

          {/* Entity type cards */}
          <div>
            <h3 className="text-lg font-medium mb-4">What would you like to import?</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Object.entries(ENTITY_CONFIGS) as [ImportEntityType, typeof ENTITY_CONFIGS[ImportEntityType]][]).map(
                ([entityType, config]) => (
                  <Card
                    key={entityType}
                    className="cursor-pointer hover:border-primary/50 hover:shadow-md transition-all"
                    onClick={() => handleStartImport(entityType)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-3">
                        <div className={cn('p-2 rounded-lg bg-muted', config.color)}>
                          {config.icon}
                        </div>
                        <div>
                          <CardTitle className="text-base">{config.name}</CardTitle>
                          <CardDescription className="text-xs">
                            {config.description}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <Button variant="ghost" className="w-full justify-between">
                        Import {config.name}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                )
              )}
            </div>
          </div>

          {/* Recent imports */}
          {recentJobs && recentJobs.jobs.length > 0 && (
            <div>
              <h3 className="text-lg font-medium mb-4">Recent Imports</h3>
              <Card>
                <CardContent className="p-0">
                  <div className="divide-y">
                    {recentJobs.jobs.map((job) => (
                      <div
                        key={job.id}
                        className="flex items-center justify-between p-4"
                      >
                        <div className="flex items-center gap-3">
                          {job.status === 'completed' && (
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                          )}
                          {job.status === 'failed' && (
                            <XCircle className="h-5 w-5 text-red-500" />
                          )}
                          {(job.status === 'pending' || job.status === 'processing') && (
                            <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                          )}
                          <div>
                            <p className="font-medium">
                              {ENTITY_CONFIGS[job.type]?.name || job.type} Import
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {job.successCount.toLocaleString()} imported
                              {job.failureCount > 0 && `, ${job.failureCount} failed`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge
                            variant={
                              job.status === 'completed'
                                ? 'default'
                                : job.status === 'failed'
                                ? 'destructive'
                                : 'secondary'
                            }
                          >
                            {job.status}
                          </Badge>
                          <span className="text-sm text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Help section */}
          <div className="bg-muted/50 rounded-lg p-6">
            <h3 className="font-medium mb-2">Need help exporting?</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Each platform has a different export process. When you start an import,
              we'll show you step-by-step instructions for your source platform.
            </p>
            <div className="text-sm">
              <p className="font-medium mb-2">Supported formats:</p>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>CSV (Comma-separated values)</li>
                <li>Excel (.xlsx, .xls)</li>
                <li>TSV (Tab-separated values)</li>
              </ul>
            </div>
          </div>
        </div>

      {/* Import Modal */}
      <UniversalImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        entityType={selectedEntityType}
        onComplete={handleImportComplete}
      />
    </ModulePage>
  );
}

export default MigratePage;
