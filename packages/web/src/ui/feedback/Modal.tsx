import '../../styles/feedback/modal.css';

export interface ModalProps {
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
}

/**
 * Modal — single overlay + panel. Use for all dialogs.
 */
export default function Modal({ open, onClose, children }: ModalProps) {
  if (!open) return null;
  return (
    <div
      className="sn-modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={onClose ? (e) => e.target === e.currentTarget && onClose() : undefined}
    >
      <div className="sn-modal" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
