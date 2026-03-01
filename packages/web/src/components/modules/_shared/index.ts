/**
 * Shared module primitives: layout and list shells used across all module pages.
 * Use these instead of hand-rolling PageSectionPage + PageHeader + divs in every module.
 */

export { ModulePage } from './ModulePage';
export type { ModulePageProps } from './ModulePage';

export { ModuleToolbar } from './ModuleToolbar';
export type { ModuleToolbarProps } from './ModuleToolbar';

export { ModuleListShell } from './ModuleListShell';
export type { ModuleListShellProps } from './ModuleListShell';

export {
  ModuleSidebar,
  SidebarHeader,
  SidebarNav,
  SidebarSection,
  SidebarItem,
  SidebarItemAvatar,
  SidebarDivider,
  MobileMenuButton,
  MobileBackButton,
} from './ModuleSidebar';
export type {
  ModuleSidebarProps,
  SidebarHeaderProps,
  SidebarNavProps,
  SidebarSectionProps,
  SidebarItemProps,
  SidebarItemAvatarProps,
  MobileMenuButtonProps,
  MobileBackButtonProps,
} from './ModuleSidebar';
