import { createMemo, createSignal, onSettled } from 'solid-js';
import { ITEM_COLUMNS } from '../lib/constants';
import type { ItemColumnKey } from '../types/domain';

const STORAGE_KEY = 'sims-stock-columns';

export function useStockColumns() {
  const [hiddenColumns, setHiddenColumns] = createSignal<ItemColumnKey[]>([]);
  const [columnPanelOpen, setColumnPanelOpen] = createSignal(false);

  const hiddenColumnSet = createMemo(() => new Set(hiddenColumns()));
  const isColumnVisible = (key: ItemColumnKey) => !hiddenColumnSet().has(key);
  const visibleColumnCount = createMemo(() => ITEM_COLUMNS.filter((column) => isColumnVisible(column.key)).length);
  const visibleTableMinWidth = createMemo(() =>
    ITEM_COLUMNS.filter((column) => isColumnVisible(column.key)).reduce((sum, column) => sum + column.width, 0),
  );

  function persistHiddenColumns(next: ItemColumnKey[]) {
    setHiddenColumns(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // abaikan jika penyimpanan browser tidak tersedia
    }
  }

  function toggleColumn(key: ItemColumnKey, visible: boolean) {
    if (key === 'partNo') return;
    setHiddenColumns((current) => {
      const next = visible
        ? current.filter((entry) => entry !== key)
        : current.includes(key) ? current : [...current, key];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // abaikan jika penyimpanan browser tidak tersedia
      }
      return next;
    });
  }

  function showAllColumns() {
    persistHiddenColumns([]);
  }

  function toggleColumnPanel() {
    setColumnPanelOpen((open) => !open);
  }

  onSettled(() => {
    try {
      const savedColumns = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      if (Array.isArray(savedColumns)) {
        const validKeys = new Set(ITEM_COLUMNS.filter((column) => !column.locked).map((column) => column.key));
        setHiddenColumns(savedColumns.filter((key): key is ItemColumnKey => typeof key === 'string' && validKeys.has(key as ItemColumnKey)));
      }
    } catch {
      setHiddenColumns([]);
    }
  });

  return {
    hiddenColumns,
    columnPanelOpen,
    toggleColumnPanel,
    isColumnVisible,
    visibleColumnCount,
    visibleTableMinWidth,
    toggleColumn,
    showAllColumns,
  };
}
