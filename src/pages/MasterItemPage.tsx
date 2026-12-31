import { For, Show } from 'solid-js';
import { Icon } from '../components/ui/Icon';
import { fmt } from '../lib/format';
import type { Item, PageId } from '../types/domain';

export type MasterItemPageProps = {
  hidden: boolean;
  items: Item[];
  masterItems: Item[];
  search: string;
  togglingItemId: number | null;
  onSearchChange: (value: string) => void;
  onOpenItemForm: () => void;
  onEditItem: (item: Item) => void;
  onToggleActive: (item: Item) => void;
  onGo: (page: PageId) => void;
};

export function MasterItemPage(props: MasterItemPageProps) {
  return (
              <section class="page" aria-label="Master Item" hidden={props.hidden}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Kelola master data item: tambah, ubah, nonaktifkan, atau impor daftar item dari CSV.</p></div>
                <div class="report-tabs" role="group" aria-label="Menu master item">
                  <button type="button" class="btn btn-accent btn-sm" aria-pressed="true">Daftar Item</button>
                  <button type="button" class="btn btn-secondary btn-sm" aria-pressed="false" onClick={() => props.onGo('import')}><Icon name="upload" class="icon icon-sm" /> Import Item</button>
                </div>
                <section class="lg-ui-card table-card" aria-labelledby="masterTitle">
                  <div class="table-head">
                    <div><h3 class="text-ui-title-3" id="masterTitle">Master Item</h3><p class="text-ui-caption text-ink-2">{props.masterItems.length} dari {props.items.length} item</p></div>
                    <div class="table-tools master-tools">
                      <div class="lg-ui-input master-search"><Icon name="search" class="icon icon-sm" /><input type="search" aria-label="Cari item master" placeholder="Cari part no, nama, supplier..." value={props.search} onInput={(event) => props.onSearchChange(event.currentTarget.value)} /></div>
                      <button type="button" class="btn btn-accent" onClick={props.onOpenItemForm}><Icon name="plus" class="icon icon-sm" /> Tambah item</button>
                    </div>
                  </div>
                  <div class="lg-table__scroll"><table class="lg-table master-table">
                    <thead><tr><th>Part No</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th>Customer</th><th>Supplier</th><th>Model</th><th>Lokasi</th><th data-align="end">Stok minimum</th><th>Status</th><th class="col-actions">Aksi</th></tr></thead>
                    <tbody>
                      <Show when={props.masterItems.length} fallback={<tr><td colspan="11" class="empty-cell"><div class="empty"><Icon name="search" class="empty-icon" /><h3 class="text-ui-title-3">{props.items.length ? 'Tidak ada item yang cocok' : 'Belum ada item'}</h3><p class="text-ui-callout text-ink-2">{props.items.length ? 'Ubah kata kunci pencarian.' : 'Tambahkan item pertama atau impor daftar item dari CSV.'}</p><Show when={!props.items.length}><div class="master-empty-actions"><button type="button" class="btn btn-secondary" onClick={() => props.onGo('import')}><Icon name="upload" class="icon icon-sm" /> Import Item</button><button type="button" class="btn btn-accent" onClick={props.onOpenItemForm}>Tambah item</button></div></Show></div></td></tr>}>
                        <For each={props.masterItems}>{(item) => <tr class={item.active === 1 ? '' : 'inactive'}>
                          <td><strong>{item.partNo}</strong></td>
                          <td class="name-cell" title={item.name}>{item.name}</td>
                          <td><span class="cat-badge">{item.category}</span></td>
                          <td>{item.unit}</td>
                          <td title={item.customer}>{item.customer || '—'}</td>
                          <td title={item.supplier}>{item.supplier || '—'}</td>
                          <td title={item.model}>{item.model || '—'}</td>
                          <td title={item.location}>{item.location || '—'}</td>
                          <td class="tabular" data-align="end">{fmt(item.minQty)}</td>
                          <td><span class="lg-badge" data-tone={item.active === 1 ? 'success' : ''}>{item.active === 1 ? 'Aktif' : 'Nonaktif'}</span></td>
                          <td class="col-actions"><div class="master-row-actions">
                            <button type="button" class="btn btn-ghost btn-sm" aria-label={`Edit ${item.partNo}`} title={`Edit ${item.partNo}`} onClick={() => props.onEditItem(item)} disabled={props.togglingItemId === item.id}><Icon name="edit" class="icon icon-sm" /><span class="master-action-label">Edit</span></button>
                            <button
                              type="button"
                              class="btn btn-ghost btn-sm"
                              aria-label={`${item.active === 1 ? 'Nonaktifkan' : 'Aktifkan'} ${item.partNo}`}
                              onClick={() => props.onToggleActive(item)}
                              disabled={props.togglingItemId === item.id || (item.active === 1 && item.stock > 0)}
                              title={item.active === 1 && item.stock > 0 ? 'Stok harus 0 untuk menonaktifkan item' : `${item.active === 1 ? 'Nonaktifkan' : 'Aktifkan'} ${item.partNo}`}
                            >
                              <Icon name="power" class="icon icon-sm" /><span class="master-action-label">{props.togglingItemId === item.id ? 'Memproses…' : item.active === 1 ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </button>
                          </div></td>
                        </tr>}</For>
                      </Show>
                    </tbody>
                  </table></div>
                </section>
              </section>
  );
}
