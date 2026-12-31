import { For, Show } from 'solid-js';
import { FilterInput } from '../components/ui/FilterInput';
import { Icon } from '../components/ui/Icon';
import { Select } from '../components/ui/Select';
import { StatusBadge } from '../components/ui/StatusBadge';
import { StockGauge } from '../components/ui/StockGauge';
import { ITEM_COLUMNS, canManageItems, isLow } from '../lib/constants';
import { fmt } from '../lib/format';
import type { Category, Filters, Item, ItemColumnKey, Role } from '../types/domain';

export type StockPageProps = {
  hidden: boolean;
  role: Role | undefined;
  items: Item[];
  visibleItems: Item[];
  allowedCategories: Category[];
  filters: Filters;
  onFilterChange: (key: keyof Filters, value: string) => void;
  onResetFilters: () => void;
  columnPanelOpen: boolean;
  onToggleColumnPanel: () => void;
  isColumnVisible: (key: ItemColumnKey) => boolean;
  hiddenColumns: ItemColumnKey[];
  onToggleColumn: (key: ItemColumnKey, visible: boolean) => void;
  onShowAllColumns: () => void;
  visibleColumnCount: number;
  visibleTableMinWidth: number;
  onOpenItem: (item: Item, trigger?: HTMLElement) => void;
};

export function StockPage(props: StockPageProps) {
  return (
              <section class="page" aria-label="Stok" hidden={props.hidden}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">{props.visibleItems.length} dari {props.items.length} item</p></div>
                <section class="lg-ui-card table-card" aria-labelledby="itemsTitle">
                  <div class="table-head">
                    <div><h3 class="text-ui-title-3" id="itemsTitle">Daftar item</h3><p class="text-ui-caption text-ink-2">Filter per kolom di header tabel.</p></div>
                    <div class="table-tools">
                      <Show when={Object.values(props.filters).some(Boolean)}><button type="button" class="btn btn-secondary btn-sm" onClick={props.onResetFilters}>Reset filter</button></Show>
                      <button type="button" class="btn btn-secondary btn-sm" aria-expanded={props.columnPanelOpen ? 'true' : 'false'} aria-controls="stockColumns" onClick={props.onToggleColumnPanel}><Icon name="columns" class="icon icon-sm" /> Kolom</button>
                    </div>
                  </div>
                  <Show when={props.columnPanelOpen}>
                    <div class="column-panel" id="stockColumns" role="group" aria-label="Pilih kolom tabel stok">
                      <span class="text-ui-caption text-ink-2">Tampilkan kolom:</span>
                      <For each={ITEM_COLUMNS}>{(column) => (
                        <label class="check-row column-check" title={column.locked ? 'Part No selalu ditampilkan' : undefined}>
                          <input type="checkbox" checked={props.isColumnVisible(column.key)} disabled={column.locked} onChange={(event) => props.onToggleColumn(column.key, event.currentTarget.checked)} />
                          <span>{column.label}</span>
                        </label>
                      )}</For>
                      <button type="button" class="btn btn-ghost btn-sm" onClick={props.onShowAllColumns} disabled={props.hiddenColumns.length === 0}>Tampilkan semua</button>
                    </div>
                  </Show>
                  <div class="lg-table__scroll"><table class="lg-table items-table" style={{ 'min-width': `${props.visibleTableMinWidth}rem` }}><thead><tr class="head-row">
                    <th class="col-part">Part No</th>
                    <Show when={props.isColumnVisible('category')}><th class="col-cat">Kategori</th></Show>
                    <Show when={props.isColumnVisible('name')}><th class="col-name">Nama</th></Show>
                    <Show when={props.isColumnVisible('customer')}><th class="col-cust">Customer</th></Show>
                    <Show when={props.isColumnVisible('supplier')}><th class="col-supplier">Supplier</th></Show>
                    <Show when={props.isColumnVisible('model')}><th class="col-model">Model</th></Show>
                    <Show when={props.isColumnVisible('location')}><th class="col-loc">Lokasi</th></Show>
                    <Show when={props.isColumnVisible('stock')}><th class="col-stock" data-align="end">Stok</th></Show>
                    <Show when={props.isColumnVisible('minQty')}><th class="col-min" data-align="end">Minimum</th></Show>
                    <Show when={props.isColumnVisible('position')}><th class="col-pos">Posisi</th></Show>
                    <Show when={props.isColumnVisible('status')}><th class="col-status">Status</th></Show>
                  </tr>
                    <tr class="filter-row">
                      <FilterInput aria="Filter part no" field="partNo" value={props.filters.partNo} onInput={props.onFilterChange} className="col-part" />
                      <Show when={props.isColumnVisible('category')}><th class="col-cat"><Select size="compact" ariaLabel="Filter kategori" value={props.filters.category} onChange={(value) => props.onFilterChange('category', value)} options={[{ value: '', label: 'Semua' }, ...props.allowedCategories.map((category) => ({ value: category, label: category }))]} /></th></Show>
                      <Show when={props.isColumnVisible('name')}><FilterInput aria="Filter nama" field="name" value={props.filters.name} onInput={props.onFilterChange} className="col-name" /></Show>
                      <Show when={props.isColumnVisible('customer')}><FilterInput aria="Filter customer" field="customer" value={props.filters.customer} onInput={props.onFilterChange} className="col-cust" /></Show>
                      <Show when={props.isColumnVisible('supplier')}><FilterInput aria="Filter supplier" field="supplier" value={props.filters.supplier} onInput={props.onFilterChange} className="col-supplier" /></Show>
                      <Show when={props.isColumnVisible('model')}><FilterInput aria="Filter model" field="model" value={props.filters.model} onInput={props.onFilterChange} className="col-model" /></Show>
                      <Show when={props.isColumnVisible('location')}><FilterInput aria="Filter lokasi" field="location" value={props.filters.location} onInput={props.onFilterChange} className="col-loc" /></Show>
                      <Show when={props.isColumnVisible('stock')}><th class="col-stock" data-align="end"><div class="range-filter"><input class="col-filter" type="number" step="1" min="0" inputmode="numeric" placeholder="Min" aria-label="Stok minimum" value={props.filters.stockMin} onInput={(event) => props.onFilterChange('stockMin', event.currentTarget.value)} /><span class="range-sep" aria-hidden="true">-</span><input class="col-filter" type="number" step="1" min="0" inputmode="numeric" placeholder="Maks" aria-label="Stok maksimum" value={props.filters.stockMax} onInput={(event) => props.onFilterChange('stockMax', event.currentTarget.value)} /></div></th></Show>
                      <Show when={props.isColumnVisible('minQty')}><th class="col-min" /></Show>
                      <Show when={props.isColumnVisible('position')}><th class="col-pos" /></Show>
                      <Show when={props.isColumnVisible('status')}><th class="col-status"><Select size="compact" ariaLabel="Filter status stok" value={props.filters.status} onChange={(value) => props.onFilterChange('status', value)} options={[{ value: '', label: 'Semua' }, { value: 'low', label: 'Rendah' }, { value: 'safe', label: 'Aman' }, { value: 'inactive', label: 'Nonaktif' }]} /></th></Show>
                    </tr>
                  </thead><tbody>
                    <Show when={props.visibleItems.length} fallback={<tr><td colspan={props.visibleColumnCount} class="empty-cell"><div class="empty"><Icon name="search" class="empty-icon" /><h3 class="text-ui-title-3">{props.items.length ? 'Tidak ada item yang cocok' : 'Belum ada item'}</h3><p class="text-ui-callout text-ink-2">{props.items.length ? 'Ubah atau hapus filter untuk melihat item lain.' : canManageItems(props.role) ? 'Tambahkan item melalui menu Master Item.' : 'Hubungi Manager atau SuperAdmin untuk menambahkan item.'}</p></div></td></tr>}>
                      <For each={props.visibleItems}>{(item) => <tr class={item.active !== 1 ? 'inactive' : isLow(item) ? 'low' : ''}>
                        <td class="col-part"><button type="button" class="part" onClick={(event) => void props.onOpenItem(item, event.currentTarget)}>{item.partNo}</button></td>
                        <Show when={props.isColumnVisible('category')}><td class="col-cat"><span class="cat-badge">{item.category}</span></td></Show>
                        <Show when={props.isColumnVisible('name')}><td class="name-cell col-name" title={item.name}>{item.name}</td></Show>
                        <Show when={props.isColumnVisible('customer')}><td class="col-cust" title={item.customer}>{item.customer || '—'}</td></Show>
                        <Show when={props.isColumnVisible('supplier')}><td class="col-supplier" title={item.supplier}>{item.supplier || '—'}</td></Show>
                        <Show when={props.isColumnVisible('model')}><td class="col-model" title={item.model}>{item.model || '—'}</td></Show>
                        <Show when={props.isColumnVisible('location')}><td class="col-loc" title={item.location}>{item.location || '—'}</td></Show>
                        <Show when={props.isColumnVisible('stock')}><td class="stock-cell col-stock tabular" data-align="end">{fmt(item.stock)} {item.unit}</td></Show>
                        <Show when={props.isColumnVisible('minQty')}><td class="col-min tabular" data-align="end">{fmt(item.minQty)}</td></Show>
                        <Show when={props.isColumnVisible('position')}><td class="col-pos"><StockGauge item={item} /></td></Show>
                        <Show when={props.isColumnVisible('status')}><td class="status-cell col-status"><StatusBadge item={item} /></td></Show>
                      </tr>}</For>
                    </Show>
                  </tbody></table></div>
                </section>
              </section>
  );
}
