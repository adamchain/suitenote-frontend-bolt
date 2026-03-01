import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-md border font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline: "text-foreground",
        // Legacy variants for backward compatibility
        success:
          "border-transparent bg-green-500 text-white shadow hover:bg-green-600",
        warning:
          "border-transparent bg-yellow-500 text-white shadow hover:bg-yellow-600",
        danger:
          "border-transparent bg-red-500 text-white shadow hover:bg-red-600",
        info:
          "border-transparent bg-blue-500 text-white shadow hover:bg-blue-600",
        primary:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
      },
      size: {
        sm: "px-1.5 py-0.5 text-[10px]",
        default: "px-2.5 py-0.5 text-xs",
        lg: "px-3 py-1 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant, size }), className)} {...props} />
  )
}

// Legacy status badge component for backward compatibility
function StatusBadge({ status, className, ...props }: { status: string; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const statusVariants: Record<string, BadgeProps['variant']> = {
    active: 'success',
    completed: 'success',
    approved: 'success',
    paid: 'success',
    pending: 'warning',
    processing: 'info',
    in_progress: 'info',
    cancelled: 'danger',
    failed: 'danger',
    rejected: 'danger',
    overdue: 'danger',
    draft: 'secondary',
    inactive: 'secondary',
  };

  const variant = statusVariants[status?.toLowerCase()] || 'default';
  const label = status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Unknown';

  return <Badge variant={variant} className={className} {...props}>{label}</Badge>;
}

// Legacy priority badge component for backward compatibility
function PriorityBadge({ priority, className, ...props }: { priority: string; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const priorityVariants: Record<string, BadgeProps['variant']> = {
    high: 'danger',
    urgent: 'danger',
    critical: 'danger',
    medium: 'warning',
    normal: 'info',
    low: 'secondary',
  };

  const variant = priorityVariants[priority?.toLowerCase()] || 'default';
  const label = priority?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Normal';

  return <Badge variant={variant} className={className} {...props}>{label}</Badge>;
}

export { Badge, badgeVariants, StatusBadge, PriorityBadge }
