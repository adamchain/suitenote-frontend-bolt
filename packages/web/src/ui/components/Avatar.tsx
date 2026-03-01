import '../../styles/components/avatar.css';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  name: string;
  size?: AvatarSize;
  className?: string;
}

/**
 * Avatar — initials from name. Used in messages, comments, activity.
 */
export default function Avatar({
  name,
  size = 'md',
  className = '',
}: AvatarProps) {
  const initial = name.trim() ? name.trim()[0].toUpperCase() : '?';
  const sizeClass = size === 'md' ? '' : ` sn-avatar-${size}`;
  return (
    <div className={`sn-avatar${sizeClass} ${className}`.trim()} title={name}>
      {initial}
    </div>
  );
}
