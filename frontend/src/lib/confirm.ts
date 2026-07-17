import { toast } from 'sonner';

interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Toast-based confirmation dialog. Replaces the browser's ugly window.confirm().
 * Shows a persistent toast with Confirm / Cancel action buttons.
 * If `destructive`, the confirm button gets the destructive styling from richColors.
 */
export function confirmToast({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
}: ConfirmOptions) {
  const id = destructive
    ? toast.warning(title, {
        description,
        duration: Infinity,
        action: {
          label: confirmLabel,
          onClick: () => {
            toast.dismiss(id);
            void onConfirm();
          },
        },
        cancel: {
          label: cancelLabel,
          onClick: () => toast.dismiss(id),
        },
      })
    : toast(title, {
        description,
        duration: Infinity,
        action: {
          label: confirmLabel,
          onClick: () => {
            toast.dismiss(id);
            void onConfirm();
          },
        },
        cancel: {
          label: cancelLabel,
          onClick: () => toast.dismiss(id),
        },
      });
}
