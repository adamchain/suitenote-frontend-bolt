import * as React from "react"
import { cn } from "@/lib/utils"

// Vibrant color palette matching Spotify's category cards
export const SPOTIFY_COLORS = {
  emerald: '#10b981',
  indigo: '#4f46e5',
  blue: '#2563eb',
  purple: '#9333ea',
  pink: '#db2777',
  violet: '#8b5cf6',
  teal: '#14b8a6',
  lime: '#84cc16',
  gray: '#4b5563',
  rose: '#e11d48',
  amber: '#f59e0b',
  cyan: '#06b6d4',
  fuchsia: '#c026d3',
  sky: '#0ea5e9',
  orange: '#f97316',
  red: '#ef4444',
  green: '#22c55e',
  slate: '#475569',
} as const;

export type SpotifyColorKey = keyof typeof SPOTIFY_COLORS;

interface SpotifyCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  colorKey?: SpotifyColorKey;
  color?: string;
  imageUrl?: string;
  imageAlt?: string;
}

/**
 * Spotify-style vibrant category card with colored background and rotated image
 */
export const SpotifyCard = React.forwardRef<HTMLDivElement, SpotifyCardProps>(
  ({ title, colorKey = 'emerald', color, imageUrl, imageAlt, className, ...props }, ref) => {
    const bgColor = color || SPOTIFY_COLORS[colorKey];

    return (
      <div
        ref={ref}
        className={cn(
          "relative h-48 rounded-lg overflow-hidden cursor-pointer",
          "hover:scale-105 transition-transform duration-200",
          "shadow-lg",
          className
        )}
        style={{ backgroundColor: bgColor }}
        {...props}
      >
        {/* Title */}
        <div className="p-4">
          <h2 className="text-white text-xl font-semibold">{title}</h2>
        </div>

        {/* Rotated image in corner */}
        {imageUrl && (
          <div
            className="absolute bottom-0 right-0 w-24 h-24"
            style={{
              transform: 'translateX(8px) translateY(8px) rotate(25deg)',
            }}
          >
            <img
              src={imageUrl}
              alt={imageAlt || title}
              className="w-full h-full object-cover rounded shadow-xl"
            />
          </div>
        )}
      </div>
    );
  }
);

SpotifyCard.displayName = "SpotifyCard";

/**
 * Grid container for Spotify cards
 */
export const SpotifyCardGrid = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { columns?: number }
>(({ className, columns = 5, style, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("grid gap-6", className)}
    style={{
      gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      ...style,
    }}
    {...props}
  />
));

SpotifyCardGrid.displayName = "SpotifyCardGrid";

/**
 * Section header for Spotify-style layouts
 */
export const SpotifySectionHeader = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h1
    ref={ref}
    className={cn("text-3xl font-bold text-black dark:text-white mb-6", className)}
    {...props}
  />
));

SpotifySectionHeader.displayName = "SpotifySectionHeader";
