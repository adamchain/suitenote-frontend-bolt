import { Modal, ModalFooter } from './Modal';
import { Button } from './Button';
import { cn } from '../../lib/utils';
import { Info, Warning, WarningCircle } from '@phosphor-icons/react';

type ConfirmDialogVariant = 'danger' | 'warning' | 'info';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmDialogVariant;
  isLoading?: boolean;
}

const variantConfig = {
  danger: {
    icon: WarningCircle,
    iconClass: 'text-red-400',
    bgClass: 'bg-red-500/10 border border-red-500/20',
    buttonVariant: 'danger' as const,
  },
  warning: {
    icon: Warning,
    iconClass: 'text-yellow-400',
    bgClass: 'bg-yellow-500/10 border border-yellow-500/20',
    buttonVariant: 'primary' as const,
  },
  info: {
    icon: Info,
    iconClass: 'text-blue-400',
    bgClass: 'bg-blue-500/10 border border-blue-500/20',
    buttonVariant: 'primary' as const,
  },
};

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false,
}: ConfirmDialogProps) {
  const config = variantConfig[variant];
  const Icon = config.icon;

  const handleConfirm = () => {
    onConfirm();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" showCloseButton={false}>
      <div className="flex items-start gap-4">
        <div className={cn('flex-shrink-0 p-2 rounded-xl', config.bgClass)}>
          <Icon className={cn('h-6 w-6', config.iconClass)} />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="mt-2 text-sm text-zinc-400">{message}</p>
        </div>
      </div>

      <ModalFooter>
        <Button variant="outline" onClick={onClose} disabled={isLoading}>
          {cancelText}
        </Button>
        <Button variant={config.buttonVariant} onClick={handleConfirm} isLoading={isLoading}>
          {confirmText}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
