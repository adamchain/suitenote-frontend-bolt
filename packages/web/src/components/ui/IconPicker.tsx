import { useState, useMemo } from 'react';
import { cn } from '../../lib/utils';
import { MagnifyingGlass, Icon as PhosphorIcon } from '@phosphor-icons/react';
import * as PhosphorIcons from '@phosphor-icons/react';

// Common icons list for the picker - curated subset of useful icons
const ICON_LIST = [
  'User', 'Users', 'UserPlus', 'UserMinus', 'UserGear', 'UserCheck',
  'Envelope', 'Phone', 'ChatCircle', 'Bell', 'BellRinging',
  'Calendar', 'CalendarBlank', 'Clock', 'Timer', 'Alarm',
  'House', 'Buildings', 'Storefront', 'MapPin', 'Globe',
  'File', 'FileText', 'Folder', 'FolderOpen', 'Archive',
  'MagnifyingGlass', 'Funnel', 'SortAscending', 'SortDescending',
  'Plus', 'Minus', 'X', 'Check', 'CheckCircle', 'XCircle', 'Warning', 'Info',
  'Pencil', 'PencilSimple', 'Trash', 'Copy', 'Download', 'Upload',
  'CaretUp', 'CaretDown', 'CaretLeft', 'CaretRight',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Gear', 'Wrench', 'Key', 'Lock', 'LockOpen', 'Shield', 'ShieldCheck',
  'Star', 'Heart', 'Flag', 'Bookmark', 'Tag',
  'Lightning', 'Sparkle', 'Fire', 'Target', 'Crosshair',
  'ChartBar', 'ChartLine', 'ChartPie', 'TrendUp', 'TrendDown',
  'CurrencyDollar', 'CreditCard', 'Receipt', 'Money', 'Wallet',
  'Package', 'Briefcase', 'ShoppingCart', 'Gift', 'Truck',
  'Car', 'Airplane', 'Boat', 'Train', 'Bicycle',
  'Camera', 'Image', 'VideoCamera', 'Microphone', 'Speaker',
  'Book', 'BookOpen', 'Notebook', 'Article', 'Newspaper',
  'Code', 'Terminal', 'Database', 'Cloud', 'Server',
  'Link', 'ShareNetwork', 'QrCode', 'Barcode',
  'Eye', 'EyeSlash', 'Cursor', 'Hand', 'HandPointing',
  'Sun', 'Moon', 'CloudSun', 'CloudRain', 'Snowflake',
  'Tree', 'Flower', 'Leaf', 'Mountains', 'Waves',
  'Dog', 'Cat', 'Bird', 'Fish', 'Bug',
  'Smiley', 'SmileyWink', 'SmileySad', 'SmileyMeh',
  'Person', 'Baby', 'FirstAid', 'Heartbeat', 'Pill',
  'Hammer', 'Scissors', 'PaintBrush', 'Ruler', 'Palette',
  'Lightbulb', 'Lamp', 'Plug', 'BatteryFull', 'BatteryLow',
  'Wifi', 'Bluetooth', 'SignalFull', 'Broadcast',
  'Play', 'Pause', 'Stop', 'SkipForward', 'SkipBack',
  'Stack', 'Rows', 'Columns', 'Grid', 'List',
  'Robot', 'Alien', 'Ghost', 'Skull', 'Crown',
  'Trophy', 'Medal', 'Certificate', 'GraduationCap',
  'GameController', 'Dice', 'Cards', 'PuzzlePiece',
  'Armchair', 'Bed', 'Bathtub', 'CookingPot', 'ForkKnife'
] as const;

export const iconNames = ICON_LIST;

/** Convert lowercase/kebab icon name to Phosphor IconName (PascalCase) for backwards compatibility */
export function toPhosphorIconName(name: string): string {
  if (!name) return 'Stack';
  // If it's already a valid icon name, use as-is
  if (ICON_LIST.includes(name as any)) return name;
  // Convert: layers -> Stack, folder-open -> FolderOpen, package -> Package
  const pascal = name
    .split(/[-_\s]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('');

  // Handle some common Lucide -> Phosphor mappings
  const mappings: Record<string, string> = {
    'Layers': 'Stack',
    'Search': 'MagnifyingGlass',
    'Mail': 'Envelope',
    'Settings': 'Gear',
    'Trash2': 'Trash',
    'AlertCircle': 'WarningCircle',
    'AlertTriangle': 'Warning',
    'Filter': 'Funnel',
    'LogOut': 'SignOut',
    'LogIn': 'SignIn',
    'MoreVertical': 'DotsThreeVertical',
    'ChevronDown': 'CaretDown',
    'ChevronUp': 'CaretUp',
    'ChevronLeft': 'CaretLeft',
    'ChevronRight': 'CaretRight',
    'Building2': 'Buildings',
    'DollarSign': 'CurrencyDollar',
  };

  const mapped = mappings[pascal] || pascal;
  return ICON_LIST.includes(mapped as any) ? mapped : 'Stack';
}

// Alias for backwards compatibility
export const toLucideIconName = toPhosphorIconName;

interface IconPickerProps {
  value: string;
  onChange: (iconName: string) => void;
  className?: string;
  color?: string;
}

// Dynamic icon component that renders any Phosphor icon by name
function DynamicPhosphorIcon({ name, className, style }: { name: string; className?: string; style?: React.CSSProperties }) {
  const IconComponent = (PhosphorIcons as unknown as Record<string, PhosphorIcon>)[name];
  if (!IconComponent) {
    const FallbackIcon = PhosphorIcons.Stack;
    return <FallbackIcon className={className} style={style} />;
  }
  return <IconComponent className={className} style={style} />;
}

export function IconPicker({ value, onChange, className, color = '#0078d4' }: IconPickerProps) {
  const [search, setSearch] = useState('');

  const displayValue = useMemo(() => {
    const converted = toPhosphorIconName(value);
    return ICON_LIST.includes(converted as any) ? converted : 'Stack';
  }, [value]);

  const filteredIcons = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return [...ICON_LIST];
    return ICON_LIST.filter((name) => name.toLowerCase().includes(term));
  }, [search]);

  return (
    <div className={cn('space-y-2', className)}>
      <div className="relative">
        <MagnifyingGlass className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search icons..."
          className="w-full pl-8 pr-3 py-2 text-sm bg-zinc-900 border border-zinc-700 rounded-md text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>
      <div className="max-h-48 overflow-y-auto border border-zinc-700 rounded-lg p-2 bg-zinc-900">
        <div className="grid grid-cols-8 sm:grid-cols-10 gap-1">
          {filteredIcons.map((name) => {
            const isSelected = displayValue === name;
            return (
              <button
                key={name}
                type="button"
                title={name}
                onClick={() => onChange(name)}
                className={cn(
                  'w-8 h-8 flex items-center justify-center rounded-md transition-all',
                  isSelected
                    ? 'bg-blue-500/20 ring-2 ring-blue-500'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                )}
              >
                <DynamicPhosphorIcon
                  name={name}
                  className="h-4 w-4"
                  style={{ color: isSelected ? color : undefined }}
                />
              </button>
            );
          })}
        </div>
        {filteredIcons.length === 0 && (
          <p className="text-sm text-zinc-500 py-4 text-center">No icons match your search</p>
        )}
      </div>
      <p className="text-xs text-zinc-500">
        {ICON_LIST.length} icons available • Selected: {displayValue}
      </p>
    </div>
  );
}
