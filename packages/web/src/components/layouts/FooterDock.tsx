import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import type { DockSize } from '../../services/settings.api';
import type { Icon } from '@phosphor-icons/react';

export interface DockItem {
  id: string;
  name: string;
  href: string;
  icon: Icon;
  badge?: number;
  color?: string;
}

interface FooterDockProps {
  items: DockItem[];
  size?: DockSize;
  autoHide?: boolean;
  className?: string;
}

// Size configurations
const sizeConfig: Record<DockSize, { iconSize: number; itemSize: number; gap: number; padding: string }> = {
  small: { iconSize: 20, itemSize: 40, gap: 4, padding: 'px-3 py-2' },
  medium: { iconSize: 24, itemSize: 48, gap: 6, padding: 'px-4 py-2.5' },
  large: { iconSize: 28, itemSize: 56, gap: 8, padding: 'px-5 py-3' },
};

export function FooterDock({ items, size = 'medium', autoHide = false, className }: FooterDockProps) {
  const location = useLocation();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isVisible, setIsVisible] = useState(!autoHide);
  const dockRef = useRef<HTMLDivElement>(null);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const config = sizeConfig[size];

  // Auto-hide behavior
  useEffect(() => {
    if (!autoHide) {
      setIsVisible(true);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const windowHeight = window.innerHeight;
      const threshold = 80; // Show when mouse is within 80px of bottom

      if (windowHeight - e.clientY < threshold) {
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current);
          hideTimeoutRef.current = null;
        }
        setIsVisible(true);
      } else if (isVisible && !dockRef.current?.contains(e.target as Node)) {
        // Start hide timeout when mouse leaves bottom area
        if (!hideTimeoutRef.current) {
          hideTimeoutRef.current = setTimeout(() => {
            setIsVisible(false);
            hideTimeoutRef.current = null;
          }, 500);
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, [autoHide, isVisible]);

  // Calculate magnification based on distance from hovered item
  const getScale = (index: number): number => {
    if (hoveredIndex === null) return 1;
    const distance = Math.abs(index - hoveredIndex);
    if (distance === 0) return 1.4;
    if (distance === 1) return 1.2;
    if (distance === 2) return 1.1;
    return 1;
  };

  const getTranslateY = (index: number): number => {
    if (hoveredIndex === null) return 0;
    const distance = Math.abs(index - hoveredIndex);
    if (distance === 0) return -12;
    if (distance === 1) return -6;
    if (distance === 2) return -2;
    return 0;
  };

  if (items.length === 0) return null;

  return (
    <div
      ref={dockRef}
      className={cn(
        'fixed bottom-4 left-1/2 -translate-x-1/2 z-50',
        'transition-all duration-300 ease-out',
        autoHide && !isVisible && 'translate-y-full opacity-0',
        className
      )}
      onMouseEnter={() => {
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current);
          hideTimeoutRef.current = null;
        }
      }}
    >
      {/* Dock container with glass effect */}
      <div
        className={cn(
          'flex items-end',
          config.padding,
          'rounded-2xl',
          'bg-background/80 dark:bg-zinc-900/80',
          'backdrop-blur-xl',
          'border border-border/50',
          'shadow-lg shadow-black/10 dark:shadow-black/30'
        )}
        style={{ gap: config.gap }}
      >
        {items.map((item, index) => {
          const isActive = location.pathname === item.href ||
            (item.href !== '/' && location.pathname.startsWith(item.href));
          const scale = getScale(index);
          const translateY = getTranslateY(index);
          const IconComponent = item.icon;

          return (
            <Link
              key={item.id}
              to={item.href}
              className="relative flex flex-col items-center group"
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              style={{
                transform: `scale(${scale}) translateY(${translateY}px)`,
                transition: 'transform 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              {/* Tooltip */}
              <div
                className={cn(
                  'absolute -top-8 left-1/2 -translate-x-1/2',
                  'px-2 py-1 rounded-md',
                  'bg-zinc-900 dark:bg-zinc-800 text-white',
                  'text-xs font-medium whitespace-nowrap',
                  'opacity-0 scale-90 pointer-events-none',
                  'transition-all duration-150',
                  hoveredIndex === index && 'opacity-100 scale-100'
                )}
              >
                {item.name}
                {/* Tooltip arrow */}
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-zinc-900 dark:bg-zinc-800 rotate-45" />
              </div>

              {/* Icon container */}
              <div
                className={cn(
                  'relative flex items-center justify-center rounded-xl',
                  'transition-colors duration-150',
                  isActive
                    ? 'bg-primary/15 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                )}
                style={{
                  width: config.itemSize,
                  height: config.itemSize,
                  backgroundColor: item.color && !isActive ? `${item.color}15` : undefined,
                }}
              >
                <IconComponent
                  weight={isActive ? 'fill' : 'regular'}
                  style={{
                    width: config.iconSize,
                    height: config.iconSize,
                    color: item.color && !isActive ? item.color : undefined,
                  }}
                />

                {/* Badge */}
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={cn(
                      'absolute -top-1 -right-1',
                      'min-w-[18px] h-[18px] px-1',
                      'flex items-center justify-center',
                      'rounded-full',
                      'bg-red-500 text-white',
                      'text-[10px] font-semibold'
                    )}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              {/* Active indicator dot */}
              <div
                className={cn(
                  'absolute -bottom-1 w-1 h-1 rounded-full',
                  'transition-all duration-150',
                  isActive ? 'bg-primary opacity-100' : 'opacity-0'
                )}
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default FooterDock;
