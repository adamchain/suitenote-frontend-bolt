import * as React from "react"

import { cn } from "@/lib/utils"

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'minimalist' | 'grok' | 'glass' | 'spotify';
  padding?: 'default' | 'none';
  color?: string;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', padding = 'default', color, style, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        // Default variant: design system card (font-synthesis, radius, border, transition)
        variant === 'default' && "card",
        variant === 'grok' && "card hover:shadow-md",
        variant === 'minimalist' && "bg-transparent",
        variant === 'glass' && "rounded-xl bg-white/80 dark:bg-card/80 backdrop-blur-xl border border-gray-200/50 dark:border-border/50 shadow-sm transition-all duration-200",
        // Spotify category card style - colored bg with hover scale
        variant === 'spotify' && "relative overflow-hidden cursor-pointer rounded-xl hover:scale-105 shadow-lg transition-all duration-200",
        className
      )}
      style={{
        ...(variant === 'spotify' && color ? { backgroundColor: color } : {}),
        ...style,
      }}
      {...props}
    />
  )
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-5", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("card-title", className)}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("card-description", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-5 pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-5 pt-0", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
