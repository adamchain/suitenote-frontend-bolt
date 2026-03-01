import { useEffect, useState } from 'react';
import { cn } from '../../lib/utils';

interface PageTransitionLoaderProps {
  /** Whether the loader is visible */
  isLoading?: boolean;
  /** Optional message to display below the animation */
  message?: string;
  /** Whether to show full screen overlay or inline */
  fullScreen?: boolean;
  /** Optional className for the container */
  className?: string;
}

/**
 * PageTransitionLoader - An animated dot grid loader matching the landing page style
 * Used for page transitions, organization switching, and initial app loading
 */
export function PageTransitionLoader({
  isLoading = true,
  message,
  fullScreen = true,
  className,
}: PageTransitionLoaderProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (isLoading) {
      setMounted(true);
    } else {
      const timer = setTimeout(() => setMounted(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  if (!mounted) return null;

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center transition-opacity duration-300 overflow-hidden',
        fullScreen && 'fixed inset-0 z-[9999] bg-background',
        isLoading ? 'opacity-100' : 'opacity-0',
        className
      )}
    >
      {/* Animated dot grid background */}
      <div
        className="absolute inset-0 dot-grid-animated"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, hsl(var(--foreground) / 0.3) 1px, transparent 0)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Secondary offset grid for depth */}
      <div
        className="absolute inset-0 dot-grid-overlay-animated"
        style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, hsl(var(--primary) / 0.5) 1px, transparent 0)',
          backgroundSize: '48px 48px',
          backgroundPosition: '24px 24px',
        }}
      />

      {/* Central glow pulse */}
      <div
        className="absolute w-96 h-96 rounded-full animate-glow-pulse pointer-events-none"
        style={{
          background: 'radial-gradient(circle, hsl(var(--primary) / 0.25) 0%, transparent 70%)',
        }}
      />

      {/* Center logo - subtle and transparent */}
      <img
        src="/page-loader-icon.png"
        alt=""
        className="absolute w-16 h-16 object-contain animate-logo-pulse pointer-events-none opacity-30 dark:opacity-[0.12] dark:invert dark:brightness-200"
      />

      {/* Loading message */}
      {message && (
        <p className="relative z-10 mt-8 text-sm text-muted-foreground animate-fade-in bg-background/80 px-4 py-2 rounded-full backdrop-blur-sm">
          {message}
        </p>
      )}
    </div>
  );
}

/**
 * Simple inline loader variant for smaller loading states
 */
export function InlineWireLoader({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div className="relative w-24 h-24 overflow-hidden rounded-xl">
        {/* Mini dot grid */}
        <div
          className="absolute inset-0 dot-grid-animated"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, hsl(var(--foreground) / 0.35) 1px, transparent 0)',
            backgroundSize: '12px 12px',
          }}
        />
        <div
          className="absolute inset-0 dot-grid-overlay-animated"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, hsl(var(--primary) / 0.5) 1px, transparent 0)',
            backgroundSize: '12px 12px',
            backgroundPosition: '6px 6px',
          }}
        />
      </div>
    </div>
  );
}

export default PageTransitionLoader;
