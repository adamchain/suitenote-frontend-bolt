/**
 * Suitenote UI — design system layer.
 * Modules import from here; they do not define appearance.
 *
 * Usage:
 *   import { Card, Button, ModulePage } from '@/ui';
 */

// Theme is imported once in main.tsx: import './ui/theme/theme.css'

export { default as AppShell } from './layout/AppShell';
export { default as ModulePage } from './layout/ModulePage';
export { default as Card } from './components/Card';
export { default as Button } from './components/Button';
export { default as Input } from './form/Input';
export { default as FieldGroup } from './form/FieldGroup';
export { default as Table } from './components/Table';
export { default as Modal } from './feedback/Modal';
export { default as Dropdown } from './components/Dropdown';
export { default as Badge } from './components/Badge';
export { default as Avatar } from './components/Avatar';
export { default as EmptyState } from './components/EmptyState';

export type { AppShellProps } from './layout/AppShell';
export type { ModulePageProps } from './layout/ModulePage';
export type { CardProps } from './components/Card';
export type { ButtonProps, ButtonVariant } from './components/Button';
export type { InputProps } from './form/Input';
export type { FieldGroupProps } from './form/FieldGroup';
export type { TableProps } from './components/Table';
export type { ModalProps } from './feedback/Modal';
export type { DropdownProps, DropdownItem } from './components/Dropdown';
export type { BadgeProps, BadgeVariant } from './components/Badge';
export type { AvatarProps, AvatarSize } from './components/Avatar';
export type { EmptyStateProps } from './components/EmptyState';
