import { IconAlert, IconClose, IconInfo } from './Icons';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18352D]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {variant === 'danger' ? (
              <IconAlert className="w-5 h-5 text-[#991B1B] shrink-0" />
            ) : (
              <IconInfo className="w-5 h-5 text-[#137C58] shrink-0" />
            )}
            <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#18352D]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
            className="p-1 text-[#68756E] hover:text-[#18352D] rounded-md"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#68756E] leading-relaxed">{description}</p>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5EBE7]">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm font-medium text-[#FFFFFF] rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60 ${
              variant === 'danger'
                ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
                : 'bg-[#137C58] hover:bg-[#0F6648]'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
