const fs = require('fs');
const path = require('path');

// Mapping from Lucide/Tabler icons to Phosphor icons
// Phosphor uses PascalCase component names
const LUCIDE_TO_PHOSPHOR = {
  // Common actions
  Plus: 'Plus',
  Trash2: 'Trash',
  Trash: 'Trash',
  Pencil: 'Pencil',
  Edit: 'PencilSimple',
  Edit2: 'PencilSimple',
  Save: 'FloppyDisk',
  Copy: 'Copy',
  Download: 'Download',
  Upload: 'Upload',
  Send: 'PaperPlaneTilt',
  Search: 'MagnifyingGlass',
  X: 'X',
  Check: 'Check',

  // Navigation
  ChevronDown: 'CaretDown',
  ChevronUp: 'CaretUp',
  ChevronLeft: 'CaretLeft',
  ChevronRight: 'CaretRight',
  ChevronsLeft: 'CaretDoubleLeft',
  ChevronsRight: 'CaretDoubleRight',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ExternalLink: 'ArrowSquareOut',

  // Status icons
  CheckCircle: 'CheckCircle',
  CheckCircle2: 'CheckCircle',
  XCircle: 'XCircle',
  AlertCircle: 'WarningCircle',
  AlertTriangle: 'Warning',
  Info: 'Info',

  // UI elements
  MoreVertical: 'DotsThreeVertical',
  MoreHorizontal: 'DotsThree',
  Menu: 'List',
  Grid: 'SquaresFour',
  List: 'List',
  Eye: 'Eye',
  EyeOff: 'EyeSlash',
  Settings: 'Gear',
  Lock: 'Lock',
  Unlock: 'LockOpen',
  Key: 'Key',
  KeyRound: 'Key',
  Shield: 'Shield',
  ShieldCheck: 'ShieldCheck',

  // Communication
  Mail: 'Envelope',
  Phone: 'Phone',
  MessageSquare: 'ChatCircle',
  Bell: 'Bell',
  BellOff: 'BellSlash',
  Inbox: 'Tray',

  // Users
  User: 'User',
  Users: 'Users',
  UserPlus: 'UserPlus',
  UserMinus: 'UserMinus',
  UserCheck: 'UserCheck',

  // Business/Organization
  Building: 'Buildings',
  Building2: 'Buildings',
  Briefcase: 'Briefcase',
  Target: 'Target',

  // Calendar/Time
  Calendar: 'Calendar',
  Clock: 'Clock',
  Timer: 'Timer',

  // Files/Documents
  File: 'File',
  FileText: 'FileText',
  FileImage: 'FileImage',
  FileVideo: 'FileVideo',
  FileAudio: 'FileAudio',
  FileSpreadsheet: 'FileXls',
  FileArchive: 'FileZip',
  FileSignature: 'FilePdf',
  FolderOpen: 'FolderOpen',
  Folder: 'Folder',

  // Money/Finance
  DollarSign: 'CurrencyDollar',
  CreditCard: 'CreditCard',

  // Tasks/Progress
  CheckSquare: 'CheckSquare',
  Square: 'Square',
  Circle: 'Circle',
  ListTodo: 'ListChecks',
  ListChecks: 'ListChecks',
  CheckCheck: 'Checks',

  // Misc
  Loader2: 'CircleNotch',
  Loader: 'CircleNotch',
  RefreshCw: 'ArrowsClockwise',
  Play: 'Play',
  Pause: 'Pause',
  Stop: 'Stop',
  Bot: 'Robot',
  Sparkles: 'Sparkle',
  Star: 'Star',
  Heart: 'Heart',
  Zap: 'Lightning',
  Package: 'Package',
  Layers: 'Stack',
  GitBranch: 'GitBranch',
  Activity: 'Activity',
  TrendingUp: 'TrendUp',
  TrendingDown: 'TrendDown',
  Construction: 'HardHat',
  LogOut: 'SignOut',
  LogIn: 'SignIn',
  BookOpen: 'BookOpen',
  Globe: 'Globe',
  MapPin: 'MapPin',
  Palette: 'Palette',
  Image: 'Image',
  ImageIcon: 'Image',
  GripVertical: 'DotsSixVertical',
  LayoutGrid: 'SquaresFour',
  Car: 'Car',

  // Additional needed mappings
  Car: 'Car',
  Hash: 'Hash',
  Link: 'Link',
  Percent: 'Percent',
  Type: 'TextT',
  ListMinus: 'ListMinus',
  ToggleLeft: 'ToggleLeft',
  ToggleRight: 'ToggleRight',
  AlignLeft: 'TextAlignLeft',
  MousePointer: 'Cursor',
  Megaphone: 'Megaphone',
  Speakerphone: 'Megaphone',
  FolderPlus: 'FolderPlus',

  // More mappings from unknown icons
  Filter: 'Funnel',
  Video: 'VideoCamera',
  Edit3: 'PencilLine',
  Home: 'House',
  BarChart3: 'ChartBar',
  Command: 'Command',
  Calculator: 'Calculator',
  UserCog: 'UserGear',
  Puzzle: 'PuzzlePiece',
  ArrowUpRight: 'ArrowUpRight',
  ArrowDownRight: 'ArrowDownRight',
  Wrench: 'Wrench',
  Landmark: 'Bank',
  BellRing: 'BellRinging',
  PieChart: 'ChartPie',
  Banknote: 'Money',
  Receipt: 'Receipt',
  Handshake: 'Handshake',
  Headphones: 'Headphones',
  PenTool: 'PenNib',
  GlobeLock: 'GlobeLock',
  ClipboardList: 'ClipboardText',
  FileCheck: 'FileCheck',
  Smile: 'Smiley',
  Paperclip: 'Paperclip',
  Presentation: 'Presentation',
  Archive: 'Archive',
  Armchair: 'Armchair',
  MinusCircle: 'MinusCircle',
  PlusCircle: 'PlusCircle',
  Workflow: 'FlowArrow',
  Database: 'Database',
  Power: 'Power',
  Crown: 'Crown',
  Share2: 'ShareNetwork',
  Flag: 'Flag',
  CalendarDays: 'CalendarBlank',
  LayoutList: 'ListDashes',
  Keyboard: 'Keyboard',
  Plug: 'Plug',
  ArrowUpDown: 'ArrowsDownUp',
};

// Tabler icons use Icon prefix
const TABLER_TO_PHOSPHOR = {
  IconPlus: 'Plus',
  IconTrash: 'Trash',
  IconSend: 'PaperPlaneTilt',
  IconEye: 'Eye',
  IconSpeakerphone: 'Megaphone',
  IconMail: 'Envelope',
  IconUser: 'User',
  IconUsers: 'Users',
  IconSearch: 'MagnifyingGlass',
  IconFileText: 'FileText',
  IconChevronLeft: 'CaretLeft',
  IconChevronRight: 'CaretRight',
  IconChevronDown: 'CaretDown',
  IconCircleX: 'XCircle',
  MousePointer: 'Cursor',
  CheckCircle2: 'CheckCircle',
  IconMenu2: 'List',
  IconX: 'X',
  IconHelp: 'Question',
  IconRobot: 'Robot',
  IconBuildingStore: 'Storefront',
  IconNote: 'Note',
  IconSettings: 'Gear',
  IconStack2: 'Stack',
};

function getAllFiles(dir, extensions = ['.tsx', '.ts']) {
  let results = [];
  const list = fs.readdirSync(dir);

  list.forEach((file) => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat && stat.isDirectory()) {
      results = results.concat(getAllFiles(filePath, extensions));
    } else if (extensions.some(ext => file.endsWith(ext))) {
      results.push(filePath);
    }
  });

  return results;
}

function extractImportedIcons(importLine) {
  // Extract icons from: import { Icon1, Icon2 } from 'lucide-react'
  const match = importLine.match(/import\s*\{([^}]+)\}\s*from/);
  if (match) {
    return match[1].split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
}

function convertFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;

  // Check if file imports from lucide-react
  const hasLucideImport = content.includes("from 'lucide-react'") || content.includes('from "lucide-react"');
  const hasLucideDynamic = content.includes("from 'lucide-react/dynamic'") || content.includes('from "lucide-react/dynamic"');
  const hasTablerImport = content.includes("from '@tabler/icons-react'") || content.includes('from "@tabler/icons-react"');

  if (!hasLucideImport && !hasTablerImport && !hasLucideDynamic) {
    return { modified: false, filePath };
  }

  // Collect all Phosphor icons needed
  const phosphorIcons = new Set();

  // Process lucide-react imports
  if (hasLucideImport) {
    const lucideImportRegex = /import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]/g;
    let match;

    while ((match = lucideImportRegex.exec(content)) !== null) {
      const icons = match[1].split(',').map(s => {
        // Handle "Icon as Alias" pattern
        const parts = s.trim().split(/\s+as\s+/);
        return { original: parts[0].trim(), alias: parts[1]?.trim() };
      });

      icons.forEach(({ original, alias }) => {
        if (original && LUCIDE_TO_PHOSPHOR[original]) {
          phosphorIcons.add(LUCIDE_TO_PHOSPHOR[original]);
        } else if (original) {
          // Try to find a reasonable mapping or keep as-is
          console.log(`  Unknown Lucide icon: ${original} in ${path.basename(filePath)}`);
          phosphorIcons.add(original);
        }
      });
    }
  }

  // Process tabler imports
  if (hasTablerImport) {
    const tablerImportRegex = /import\s*\{([^}]+)\}\s*from\s*['"]@tabler\/icons-react['"]/g;
    let match;

    while ((match = tablerImportRegex.exec(content)) !== null) {
      const icons = match[1].split(',').map(s => s.trim());

      icons.forEach((icon) => {
        if (icon && TABLER_TO_PHOSPHOR[icon]) {
          phosphorIcons.add(TABLER_TO_PHOSPHOR[icon]);
        } else if (icon) {
          console.log(`  Unknown Tabler icon: ${icon} in ${path.basename(filePath)}`);
          // Strip Icon prefix for Phosphor
          const stripped = icon.replace(/^Icon/, '');
          phosphorIcons.add(stripped);
        }
      });
    }
  }

  // Replace imports
  // Remove lucide-react imports
  content = content.replace(/import\s*\{[^}]+\}\s*from\s*['"]lucide-react['"];\n?/g, '');
  content = content.replace(/import\s*\{[^}]+\}\s*from\s*['"]lucide-react\/dynamic['"];\n?/g, '');

  // Remove tabler imports
  content = content.replace(/import\s*\{[^}]+\}\s*from\s*['"]@tabler\/icons-react['"];\n?/g, '');

  // Add Phosphor import if we have icons
  if (phosphorIcons.size > 0) {
    const sortedIcons = Array.from(phosphorIcons).sort();
    const phosphorImport = `import { ${sortedIcons.join(', ')} } from '@phosphor-icons/react';\n`;

    // Find a good place to insert the import (after other imports)
    const importInsertPoint = content.lastIndexOf("import ");
    if (importInsertPoint >= 0) {
      const endOfLine = content.indexOf('\n', importInsertPoint);
      content = content.slice(0, endOfLine + 1) + phosphorImport + content.slice(endOfLine + 1);
    } else {
      content = phosphorImport + content;
    }

    modified = true;
  }

  // Replace icon component usages in JSX
  // Lucide icons
  Object.entries(LUCIDE_TO_PHOSPHOR).forEach(([lucide, phosphor]) => {
    if (lucide !== phosphor) {
      // Replace component usage: <Plus -> <Plus (if same), or <Loader2 -> <CircleNotch
      const componentRegex = new RegExp(`<${lucide}(\\s|>|\\/)`, 'g');
      content = content.replace(componentRegex, `<${phosphor}$1`);

      // Replace references like: Icon = Loader2, const icon = Loader2
      const refRegex = new RegExp(`([=:,\\s])${lucide}([,;\\s\\)])`, 'g');
      content = content.replace(refRegex, `$1${phosphor}$2`);

      // Replace type annotations and object values
      const typeRegex = new RegExp(`:\\s*typeof\\s+${lucide}`, 'g');
      content = content.replace(typeRegex, `: typeof ${phosphor}`);
    }
  });

  // Tabler icons - replace IconXxx with Phosphor equivalent
  Object.entries(TABLER_TO_PHOSPHOR).forEach(([tabler, phosphor]) => {
    // Replace component usage: <IconPlus -> <Plus
    const componentRegex = new RegExp(`<${tabler}(\\s|>|\\/)`, 'g');
    content = content.replace(componentRegex, `<${phosphor}$1`);

    // Replace references
    const refRegex = new RegExp(`([=:,\\s])${tabler}([,;\\s\\)])`, 'g');
    content = content.replace(refRegex, `$1${phosphor}$2`);
  });

  if (modified) {
    fs.writeFileSync(filePath, content);
  }

  return { modified, filePath, icons: Array.from(phosphorIcons) };
}

// Main execution
const srcDir = path.join(__dirname, '..', 'src');
console.log('Converting icons from Lucide/Tabler to Phosphor...');
console.log('Source directory:', srcDir);

const files = getAllFiles(srcDir);
console.log(`Found ${files.length} files to process\n`);

let modifiedCount = 0;
const results = [];

files.forEach(file => {
  const result = convertFile(file);
  if (result.modified) {
    modifiedCount++;
    results.push(result);
    console.log(`✓ Modified: ${path.relative(srcDir, file)}`);
  }
});

console.log(`\n✨ Done! Modified ${modifiedCount} files.`);
console.log('\nNext steps:');
console.log('1. Run: npm run build to check for errors');
console.log('2. Fix any remaining icon references manually');
console.log('3. Update IconPicker component');
console.log('4. Remove lucide-react and @tabler/icons-react packages');
