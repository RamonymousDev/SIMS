import { createSignal } from 'solid-js';
import { callServer } from '../api/client';
import { getItemHistory } from '../server/moves.server';
import type { Item, Move } from '../types/domain';
import type { Notify } from './useToast';

export function useItemDetail(notify: Notify) {
  const [selectedItem, setSelectedItem] = createSignal<Item | null>(null);
  const [history, setHistory] = createSignal<Move[]>([]);
  const [historyLoading, setHistoryLoading] = createSignal(false);
  let sheetRef: HTMLElement | undefined;
  let sheetTrigger: HTMLElement | null = null;

  const sheetOpen = () => selectedItem() !== null;

  async function openItem(item: Item, trigger?: HTMLElement) {
    sheetTrigger = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setSelectedItem(item);
    requestAnimationFrame(() => sheetRef?.focus());
    setHistory([]);
    setHistoryLoading(true);
    try {
      setHistory(await callServer(getItemHistory(item.id)));
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Riwayat mutasi gagal dimuat.', 'danger');
    } finally {
      setHistoryLoading(false);
    }
  }

  function closeItem() {
    if (!selectedItem()) return;
    const trigger = sheetTrigger;
    sheetTrigger = null;
    setSelectedItem(null);
    if (trigger?.isConnected) requestAnimationFrame(() => trigger.focus());
  }

  function setSheetRef(element: HTMLElement) {
    sheetRef = element;
  }

  const sheetElement = () => sheetRef;

  return { selectedItem, history, historyLoading, sheetOpen, openItem, closeItem, setSheetRef, sheetElement };
}
