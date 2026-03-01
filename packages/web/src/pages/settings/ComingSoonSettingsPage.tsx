import { useLocation } from 'react-router-dom';
import { HardHat } from '@phosphor-icons/react';

export default function ComingSoonSettingsPage() {
  const location = useLocation();
  const pageName = location.pathname.split('/').pop()?.replace(/-/g, ' ') || 'Settings';
  const formattedName = pageName.charAt(0).toUpperCase() + pageName.slice(1);

  return (
    <div className="text-center py-16">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
        <HardHat className="h-8 w-8 text-muted-foreground" />
      </div>
      <h1 className="text-xl font-semibold text-foreground mb-2">
        {formattedName}
      </h1>
      <p className="text-muted-foreground max-w-md mx-auto">
        This settings page is coming soon. We're working hard to bring you this feature.
      </p>
    </div>
  );
}
