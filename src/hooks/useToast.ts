import { createSignal } from 'solid-js';
import type { ToastTone } from '../types/domain';

export type ToastMessage = { text: string; tone: ToastTone };
export type Notify = (text: string, tone?: ToastTone) => void;

export function useToast() {
  const [toast, setToast] = createSignal<ToastMessage | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  function dismissToast() {
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = undefined;
    setToast(null);
  }

  function notify(text: string, tone: ToastTone = 'success') {
    setToast({ text, tone });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastTimer = undefined;
      setToast(null);
    }, tone === 'danger' ? 6500 : 5000);
  }

  return { toast, notify, dismissToast };
}
