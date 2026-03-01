/**
 * Source Selection Step
 * User selects which platform they're importing from
 */

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  SourcePlatform,
  usePlatforms,
} from '@/services/import.api';
import {
  FileSpreadsheet,
  Cloud,
  ArrowRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SourceSelectStepProps {
  onSelect: (platform: SourcePlatform) => void;
  onSkip: () => void;
}

// Platform icons (using simple representations)
const PLATFORM_ICONS: Record<string, React.ReactNode> = {
  salesforce: <Cloud className="h-8 w-8 text-blue-500" />,
  monday: <div className="h-8 w-8 rounded bg-red-500 flex items-center justify-center text-white font-bold text-sm">M</div>,
  hubspot: <div className="h-8 w-8 rounded bg-orange-500 flex items-center justify-center text-white font-bold text-sm">H</div>,
  zoho: <div className="h-8 w-8 rounded bg-red-600 flex items-center justify-center text-white font-bold text-sm">Z</div>,
  pipedrive: <div className="h-8 w-8 rounded bg-green-500 flex items-center justify-center text-white font-bold text-sm">P</div>,
  asana: <div className="h-8 w-8 rounded bg-pink-500 flex items-center justify-center text-white font-bold text-sm">A</div>,
  notion: <div className="h-8 w-8 rounded bg-gray-900 flex items-center justify-center text-white font-bold text-sm">N</div>,
  quickbooks: <div className="h-8 w-8 rounded bg-green-600 flex items-center justify-center text-white font-bold text-sm">QB</div>,
  csv: <FileSpreadsheet className="h-8 w-8 text-green-600" />,
};

export function SourceSelectStep({
  onSelect,
  onSkip,
}: SourceSelectStepProps) {
  const { data, isLoading } = usePlatforms();
  const platforms = data?.platforms || [];

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-lg font-medium">Where is your data coming from?</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Select your source platform for optimized field mapping, or skip to upload a generic CSV/Excel file.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-3 gap-4">
          {[...Array(9)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {platforms.map((platform) => (
            <Card
              key={platform.id}
              className={cn(
                'p-4 cursor-pointer transition-all hover:border-primary hover:shadow-md',
                'flex flex-col items-center justify-center gap-2'
              )}
              onClick={() => onSelect(platform.id)}
            >
              {PLATFORM_ICONS[platform.id] || (
                <div className="h-8 w-8 rounded bg-gray-300 flex items-center justify-center text-gray-600 font-bold text-sm">
                  ?
                </div>
              )}
              <span className="text-sm font-medium">{platform.name}</span>
            </Card>
          ))}
        </div>
      )}

      <div className="flex justify-center pt-4">
        <Button variant="outline" onClick={onSkip}>
          Skip - I have a CSV/Excel file
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>

      <div className="bg-muted/50 rounded-lg p-4 text-sm">
        <p className="font-medium mb-2">Export Instructions</p>
        <p className="text-muted-foreground">
          After selecting a platform, we'll show you step-by-step instructions for exporting your data.
          Most platforms allow you to export to CSV or Excel format.
        </p>
      </div>
    </div>
  );
}

export default SourceSelectStep;
