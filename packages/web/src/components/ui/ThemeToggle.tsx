import { Sun, Moon, Desktop } from '@phosphor-icons/react';
import { useTheme, Theme } from '@/providers/ThemeProvider';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  className?: string;
  showLabels?: boolean;
}

const themeOptions: { value: Theme; icon: typeof Sun; label: string }[] = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
  { value: 'system', icon: Desktop, label: 'System' },
];

/**
 * Full theme toggle with all three options visible
 */
export function ThemeToggle({ className, showLabels = true }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      className={cn(
        'flex items-center gap-1 p-1 rounded-xl bg-secondary',
        className
      )}
    >
      {themeOptions.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-150',
            theme === value
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
          )}
          title={label}
        >
          <Icon className="h-4 w-4" weight={theme === value ? 'fill' : 'regular'} />
          {showLabels && <span>{label}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Compact icon-only toggle that cycles through themes
 */
export function ThemeToggleIcon({ className }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const cycleTheme = () => {
    const order: Theme[] = ['light', 'dark', 'system'];
    const currentIndex = order.indexOf(theme);
    const nextIndex = (currentIndex + 1) % order.length;
    setTheme(order[nextIndex]);
  };

  const getIcon = () => {
    if (theme === 'system') {
      return <Desktop className="h-5 w-5" />;
    }
    return resolvedTheme === 'dark' ? (
      <Moon className="h-5 w-5" weight="fill" />
    ) : (
      <Sun className="h-5 w-5" weight="fill" />
    );
  };

  const getLabel = () => {
    if (theme === 'system') return 'System theme';
    return theme === 'dark' ? 'Dark mode' : 'Light mode';
  };

  return (
    <button
      onClick={cycleTheme}
      className={cn(
        'p-2 rounded-lg transition-colors',
        'text-muted-foreground hover:text-foreground hover:bg-accent',
        className
      )}
      title={`${getLabel()} (click to change)`}
      aria-label={getLabel()}
    >
      {getIcon()}
    </button>
  );
}

/**
 * Dropdown-style theme selector for settings pages
 */
export function ThemeSelector({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();

  return (
    <div className={cn('space-y-3', className)}>
      <label className="text-sm font-medium text-foreground">Appearance</label>
      <div className="grid grid-cols-3 gap-3">
        {themeOptions.map(({ value, icon: Icon, label }) => (
          <button
            key={value}
            onClick={() => setTheme(value)}
            className={cn(
              'flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-150',
              theme === value
                ? 'border-primary bg-primary/5 text-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:bg-accent/50'
            )}
          >
            <Icon className="h-6 w-6" weight={theme === value ? 'fill' : 'regular'} />
            <span className="text-sm font-medium">{label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {theme === 'system'
          ? 'Automatically switches based on your device settings'
          : theme === 'dark'
          ? 'Always use dark mode'
          : 'Always use light mode'}
      </p>
    </div>
  );
}

export default ThemeToggle;
