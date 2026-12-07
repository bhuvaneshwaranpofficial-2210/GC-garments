import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnBackdrop?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const MODAL_SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  size = 'md',
  closeOnBackdrop = true,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={closeOnBackdrop ? onClose : undefined}
      className="fixed inset-0 z-[110] bg-[#2B211E]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white border border-[#D7D1C9] rounded-[20px] shadow-2xl w-full ${MODAL_SIZES[size]} max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D7D1C9] bg-[#F0EFEB]">
          <h2 className="font-display text-xl font-bold text-[#2B211E]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-[34px] h-[34px] inline-flex items-center justify-center text-[#706862] hover:text-[#2B211E] hover:bg-[#D7D1C9]/60 rounded-[10px] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 sm:p-[22px] overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[#D7D1C9] bg-[#F0EFEB]/60 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={title}
    size="sm"
    footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={destructive ? 'destructive' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </>
    }
  >
    <p className="text-sm text-[#706862] leading-relaxed">{description}</p>
  </Modal>
);

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  side = 'right',
  footer,
  children,
}) => {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#2B211E]/50 flex"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white h-full w-full max-w-md border-[#D7D1C9] shadow-2xl flex flex-col ${
          side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D7D1C9] bg-[#F0EFEB]">
          <h2 className="text-base font-bold text-[#2B211E]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close drawer" className="p-1 text-[#706862] hover:text-[#2B211E] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-[#D7D1C9] bg-[#F0EFEB]">{footer}</div>}
      </div>
    </div>
  );
};

export interface TabItem {
  id: string;
  label: string;
}

export const Tabs: React.FC<{
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
}> = ({ tabs, activeTab, onChange }) => (
  <div role="tablist" className="flex border-b border-[#D7D1C9] gap-1 overflow-x-auto">
    {tabs.map((t) => {
      const active = t.id === activeTab;
      return (
        <button
          key={t.id}
          role="tab"
          aria-selected={active}
          type="button"
          onClick={() => onChange(t.id)}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            active
              ? 'border-[#3B2B25] text-[#3B2B25]'
              : 'border-transparent text-[#706862] hover:text-[#2B211E]'
          }`}
        >
          {t.label}
        </button>
      );
    })}
  </div>
);
