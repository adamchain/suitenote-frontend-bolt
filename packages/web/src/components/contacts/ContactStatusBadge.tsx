import { cn } from '../../lib/utils';

interface ContactStatusBadgeProps {
  status: string;
  className?: string;
}

// Status colors - can be extended based on lifecycle config
const statusColors: Record<string, { bg: string; text: string }> = {
  lead: { bg: 'bg-primary-100', text: 'text-blue-800' },
  prospect: { bg: 'bg-purple-100', text: 'text-purple-800' },
  active: { bg: 'bg-green-100', text: 'text-green-800' },
  onboarding: { bg: 'bg-yellow-100', text: 'text-yellow-800' },
  inactive: { bg: 'bg-gray-100', text: 'text-gray-800' },
  churned: { bg: 'bg-red-100', text: 'text-red-800' },
  // Default for any other status
  default: { bg: 'bg-gray-100', text: 'text-gray-700' },
};

export function ContactStatusBadge({ status, className }: ContactStatusBadgeProps) {
  const colors = statusColors[status.toLowerCase()] || statusColors.default;
  const displayStatus = status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold',
        colors.bg,
        colors.text,
        className
      )}
    >
      {displayStatus}
    </span>
  );
}
