import { useState, useRef, useEffect } from 'react';
import '../../styles/components/dropdown.css';

export interface DropdownItem {
  id: string;
  label: string;
  danger?: boolean;
  onClick?: () => void;
}

export interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  onSelect?: (id: string) => void;
}

/**
 * Dropdown — controlled menu list. Replaces styled select and custom popups.
 */
export default function Dropdown({ trigger, items, onSelect }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [open]);

  return (
    <div className="sn-dropdown" ref={ref}>
      <button
        type="button"
        className="sn-dropdown-trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {trigger}
      </button>
      {open && (
        <div className="sn-dropdown-menu" role="listbox">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="sn-dropdown-item"
              data-danger={item.danger ? '' : undefined}
              role="option"
              onClick={() => {
                item.onClick?.();
                onSelect?.(item.id);
                setOpen(false);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
