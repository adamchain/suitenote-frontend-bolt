#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Lucide to Tabler icon name mapping
// Tabler uses "Icon" prefix, e.g., Home -> IconHome
const iconMapping = {
  // Direct mappings (Lucide -> Tabler)
  'Activity': 'IconActivity',
  'AlertCircle': 'IconAlertCircle',
  'AlertTriangle': 'IconAlertTriangle',
  'ArrowLeft': 'IconArrowLeft',
  'ArrowRight': 'IconArrowRight',
  'Bell': 'IconBell',
  'BookOpen': 'IconBook',
  'Bot': 'IconRobot',
  'Briefcase': 'IconBriefcase',
  'Building': 'IconBuilding',
  'Building2': 'IconBuilding',
  'Calendar': 'IconCalendar',
  'Check': 'IconCheck',
  'CheckCheck': 'IconChecks',
  'CheckCircle': 'IconCircleCheck',
  'CheckSquare': 'IconSquareCheck',
  'ChevronDown': 'IconChevronDown',
  'ChevronLeft': 'IconChevronLeft',
  'ChevronRight': 'IconChevronRight',
  'ChevronUp': 'IconChevronUp',
  'ChevronsLeft': 'IconChevronsLeft',
  'ChevronsRight': 'IconChevronsRight',
  'Circle': 'IconCircle',
  'Clock': 'IconClock',
  'Construction': 'IconBuildingWarehouse',
  'Copy': 'IconCopy',
  'CreditCard': 'IconCreditCard',
  'DollarSign': 'IconCurrencyDollar',
  'Download': 'IconDownload',
  'Edit': 'IconEdit',
  'Edit2': 'IconPencil',
  'ExternalLink': 'IconExternalLink',
  'Eye': 'IconEye',
  'EyeOff': 'IconEyeOff',
  'File': 'IconFile',
  'FileArchive': 'IconFileZip',
  'FileAudio': 'IconFileMusic',
  'FileImage': 'IconPhoto',
  'FileSignature': 'IconSignature',
  'FileSpreadsheet': 'IconFileSpreadsheet',
  'FileText': 'IconFileText',
  'FileVideo': 'IconVideo',
  'Filter': 'IconFilter',
  'FolderOpen': 'IconFolderOpen',
  'GitBranch': 'IconGitBranch',
  'Globe': 'IconWorld',
  'Grid': 'IconLayoutGrid',
  'GripVertical': 'IconGripVertical',
  'Hash': 'IconHash',
  'HelpCircle': 'IconHelp',
  'Image': 'IconPhoto',
  'ImageIcon': 'IconPhoto',
  'Inbox': 'IconInbox',
  'Info': 'IconInfoCircle',
  'Key': 'IconKey',
  'KeyRound': 'IconKey',
  'Layers': 'IconStack2',
  'LayoutGrid': 'IconLayoutGrid',
  'Link': 'IconLink',
  'List': 'IconList',
  'ListTodo': 'IconListCheck',
  'Loader2': 'IconLoader2',
  'Lock': 'IconLock',
  'LogOut': 'IconLogout',
  'Mail': 'IconMail',
  'MapPin': 'IconMapPin',
  'Megaphone': 'IconSpeakerphone',
  'Menu': 'IconMenu2',
  'MessageCircle': 'IconMessageCircle',
  'MessageSquare': 'IconMessage',
  'Minimize2': 'IconMinimize',
  'MoreHorizontal': 'IconDotsVertical',
  'MoreVertical': 'IconDotsVertical',
  'Package': 'IconPackage',
  'Palette': 'IconPalette',
  'Pause': 'IconPlayerPause',
  'Pencil': 'IconPencil',
  'Phone': 'IconPhone',
  'Play': 'IconPlayerPlay',
  'Plus': 'IconPlus',
  'RefreshCw': 'IconRefresh',
  'Reply': 'IconArrowBackUp',
  'Save': 'IconDeviceFloppy',
  'Search': 'IconSearch',
  'Send': 'IconSend',
  'Settings': 'IconSettings',
  'Shield': 'IconShield',
  'Sparkles': 'IconSparkles',
  'Star': 'IconStar',
  'StickyNote': 'IconNote',
  'Store': 'IconBuildingStore',
  'Target': 'IconTarget',
  'Trash': 'IconTrash',
  'Trash2': 'IconTrash',
  'TrendingUp': 'IconTrendingUp',
  'Upload': 'IconUpload',
  'User': 'IconUser',
  'UserCheck': 'IconUserCheck',
  'UserMinus': 'IconUserMinus',
  'UserPlus': 'IconUserPlus',
  'Users': 'IconUsers',
  'X': 'IconX',
  'XCircle': 'IconCircleX',
  'Zap': 'IconBolt',
};

// Get all tsx files with lucide imports
const files = execSync("grep -rl \"lucide-react\" packages/web/src --include='*.tsx' --include='*.ts'")
  .toString()
  .trim()
  .split('\n')
  .filter(Boolean);

console.log(`Found ${files.length} files to convert\n`);

let convertedCount = 0;
let errorCount = 0;

for (const filePath of files) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    const originalContent = content;

    // Skip lucide-react/dynamic for now (special handling needed)
    if (content.includes('lucide-react/dynamic')) {
      console.log(`SKIP (dynamic): ${filePath}`);
      continue;
    }

    // Find and replace Lucide imports
    const importRegex = /import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]/g;

    content = content.replace(importRegex, (match, imports) => {
      const iconList = imports.split(',').map(s => s.trim()).filter(Boolean);
      const tablerIcons = [];
      const typeImports = [];

      for (const icon of iconList) {
        // Handle type imports
        if (icon.startsWith('type ')) {
          typeImports.push(icon);
          continue;
        }

        // Handle aliased imports like "Image as ImageIcon"
        const aliasMatch = icon.match(/(\w+)\s+as\s+(\w+)/);
        if (aliasMatch) {
          const [, original, alias] = aliasMatch;
          const tablerName = iconMapping[original];
          if (tablerName) {
            tablerIcons.push(`${tablerName} as ${alias}`);
          } else {
            console.log(`  Missing mapping for: ${original} (aliased as ${alias})`);
            tablerIcons.push(`${original} as ${alias}`);
          }
          continue;
        }

        // Regular import
        const tablerName = iconMapping[icon];
        if (tablerName) {
          tablerIcons.push(tablerName);
        } else {
          console.log(`  Missing mapping for: ${icon}`);
          tablerIcons.push(icon);
        }
      }

      let result = '';
      if (tablerIcons.length > 0) {
        result += `import { ${tablerIcons.join(', ')} } from '@tabler/icons-react'`;
      }
      if (typeImports.length > 0) {
        if (result) result += ';\n';
        result += `import { ${typeImports.join(', ')} } from 'lucide-react'`;
      }

      return result;
    });

    // Replace icon usage in JSX (ClassName to IconClassName)
    for (const [lucide, tabler] of Object.entries(iconMapping)) {
      // Replace <IconName with <TablerIconName
      const jsxRegex = new RegExp(`<${lucide}(\\s|\\/)`, 'g');
      content = content.replace(jsxRegex, `<${tabler}$1`);

      // Replace IconName /> closing
      const closingRegex = new RegExp(`<\\/${lucide}>`, 'g');
      content = content.replace(closingRegex, `</${tabler}>`);
    }

    if (content !== originalContent) {
      fs.writeFileSync(filePath, content);
      console.log(`CONVERTED: ${filePath}`);
      convertedCount++;
    }
  } catch (err) {
    console.error(`ERROR: ${filePath} - ${err.message}`);
    errorCount++;
  }
}

console.log(`\nDone! Converted: ${convertedCount}, Errors: ${errorCount}`);
