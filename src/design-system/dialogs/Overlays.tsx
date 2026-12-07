import React, { useEffect } from 'react';
import { CloseButton, DangerButton, OutlineButton, PrimaryButton } from '../buttons/Button';
import { WorkspaceTheme } from '../tokens/theme';

export const ConfirmDialog: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  theme?: WorkspaceTheme;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  theme = 'erp',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={() => !loading && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="bg-white rounded-[16px] max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#D7D1C9]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#D7D1C9] pb-3">
          <h3 className="text-base font-bold text-[#282321]">{title}</h3>
          <CloseButton onClick={() => !loading && onCancel()} />
        </div>
        <p className="text-xs text-[#706862] leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2">
          <OutlineButton onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </OutlineButton>
          {danger ? (
            <DangerButton onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </DangerButton>
          ) : (
            <PrimaryButton theme={theme} onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
};

export const DetailDrawer: React.FC<{
  isOpen: boolean;
  title: string;
  subtitle?: string;
  hasUnsavedChanges?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ isOpen, title, subtitle, hasUnsavedChanges = false, onClose, children }) => {
  const safeClose = () => {
    if (hasUnsavedChanges && !window.confirm('You have unsaved changes. Discard and close?')) {
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') safeClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, hasUnsavedChanges]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex justify-end"
      onClick={safeClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#0F172A] truncate">{title}</h3>
            {subtitle && <p className="text-xs text-[#64748B] truncate">{subtitle}</p>}
          </div>
          <CloseButton onClick={safeClose} />
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};
