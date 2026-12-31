import { Show } from 'solid-js';
import type { ToastMessage } from '../../hooks/useToast';
import { Icon } from '../ui/Icon';

export function Toast(props: { toast: ToastMessage | null; onDismiss: () => void }) {
  return (
    <Show when={props.toast}>
      {(message) => <div class="toast lg-glass lg-glass--thick" role={message().tone === 'danger' ? 'alert' : 'status'} aria-live={message().tone === 'danger' ? 'assertive' : 'polite'} data-tone={message().tone}><span class="toast-icon"><Icon name={message().tone === 'danger' ? 'warning' : message().tone === 'info' ? 'info' : 'check'} class="icon icon-sm" /></span><span class="toast-text">{message().text}</span><button type="button" class="toast-close" aria-label="Tutup notifikasi" onClick={props.onDismiss}><Icon name="close" class="icon icon-sm" /></button></div>}
    </Show>
  );
}
