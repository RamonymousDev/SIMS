import { For, Show } from 'solid-js';
import { fmt } from '../../lib/format';
import type { Item, Move } from '../../types/domain';
import { MoveRow } from '../ui/MoveRow';
import { StatusBadge } from '../ui/StatusBadge';
import { Icon } from '../ui/Icon';

export function ItemDetailSheet(props: {
  item: Item | null;
  history: Move[];
  historyLoading: boolean;
  sheetRef: (element: HTMLElement) => void;
  onClose: () => void;
}) {
  return (
    <Show when={props.item}>
      {(item) => <>
        <div class="sheet-scrim" onClick={props.onClose} />
        <aside class="sheet lg-glass lg-glass--thick" ref={props.sheetRef} tabindex="-1" data-open="true" role="dialog" aria-modal="true" aria-labelledby="cardTitle">
          <header class="sheet-head"><div class="sheet-heading"><h2 class="text-ui-title-2 truncate" id="cardTitle">{item().partNo}</h2><p class="text-ui-caption text-ink-2 truncate">{item().name} · {item().category}</p></div><button type="button" class="icon-btn lg-hit lg-press" aria-label="Tutup detail" onClick={props.onClose}><Icon name="close" /></button></header>
          <div class="sheet-body">
            <div class="sheet-meta"><For each={([['Customer', item().customer], ['Supplier', item().supplier], ['Model', item().model], ['Lokasi', item().location]] as [string, string][]).filter(([, value]) => Boolean(value))}>{([label, value]) => <div class="meta-chip"><span class="text-ui-caption text-ink-2">{label}</span><span class="text-ui-body truncate">{value}</span></div>}</For></div>
            <div class="sheet-stats"><div class="stat-tile"><span class="text-ui-caption text-ink-2">Stok</span><strong class="text-ui-title-3 tabular">{fmt(item().stock)} {item().unit}</strong></div><div class="stat-tile"><span class="text-ui-caption text-ink-2">Minimum</span><strong class="text-ui-title-3 tabular">{fmt(item().minQty)} {item().unit}</strong></div><div class="stat-tile"><span class="text-ui-caption text-ink-2">Status</span><StatusBadge item={item()} /></div></div>
            <section aria-labelledby="historyTitle"><h3 class="text-ui-title-3 sheet-section-title" id="historyTitle">Riwayat mutasi</h3><Show when={!props.historyLoading} fallback={<p class="empty-inline text-ui-callout text-ink-2">Memuat riwayat…</p>}><Show when={props.history.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi untuk item ini.</p>}><ul class="moves"><For each={props.history}>{(move) => <MoveRow move={move} />}</For></ul></Show></Show></section>
          </div>
        </aside>
      </>}
    </Show>
  );
}
