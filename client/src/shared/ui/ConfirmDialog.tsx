import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './ui';

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[420px] max-w-[calc(100vw-32px)] rounded-2xl border border-line bg-card p-0 text-ink shadow-[0_24px_48px_rgba(0,0,0,0.12)] backdrop:bg-[rgb(23_23_23/0.32)]"
    >
      <div className="p-6">
        <h2 className="text-[17px] font-medium">{title}</h2>
        <div className="mt-2 text-sm leading-relaxed text-ink-2">{children}</div>
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-page px-6 py-4">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
