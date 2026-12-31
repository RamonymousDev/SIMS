import { For, Show } from 'solid-js';
import { Icon } from '../components/ui/Icon';
import { MAX_ITEM_IMPORT_ROWS } from '../lib/constants';
import { fmt } from '../lib/format';
import type { ItemImportRow, PageId } from '../types/domain';

export type ImportItemPageProps = {
  hidden: boolean;
  rows: ItemImportRow[];
  fileName: string;
  error: string;
  importing: boolean;
  onImportFile: (file: File) => void;
  onClear: () => void;
  onConfirmImport: () => void;
  onDownloadTemplate: () => void;
  onGo: (page: PageId) => void;
};

export function ImportItemPage(props: ImportItemPageProps) {
  let itemImportInput: HTMLInputElement | undefined;

  return (
              <section class="page" aria-label="Import Item" hidden={props.hidden}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Impor daftar item baru dari file CSV sebelum mulai mencatat stok.</p></div>
                <div class="report-tabs" role="group" aria-label="Menu master item">
                  <button type="button" class="btn btn-secondary btn-sm" aria-pressed="false" onClick={() => props.onGo('master')}>Daftar Item</button>
                  <button type="button" class="btn btn-accent btn-sm" aria-pressed="true"><Icon name="upload" class="icon icon-sm" /> Import Item</button>
                </div>
                <section class="lg-ui-card form-card item-import-card" aria-labelledby="itemImportTitle">
                  <div class="card-head"><div><h3 class="text-ui-title-3" id="itemImportTitle">Import daftar item</h3><p class="text-ui-caption text-ink-2">Unggah CSV, periksa pratinjau, lalu impor sekaligus.</p></div><button type="button" class="btn btn-secondary btn-sm" onClick={props.onDownloadTemplate}><Icon name="upload" class="icon icon-sm" /> Unduh template</button></div>
                  <div class="form-card-body">
                    <div class="move-import">
                      <div class="move-import-actions">
                        <button type="button" class="btn btn-secondary" onClick={() => itemImportInput?.click()} disabled={props.importing}><Icon name="upload" class="icon icon-sm" /> Pilih file CSV</button>
                        <Show when={props.fileName}><span class="text-ui-caption text-ink-2 truncate">{props.fileName}</span></Show>
                        <input ref={itemImportInput} class="visually-hidden" type="file" accept=".csv,text/csv" aria-label="Pilih file CSV daftar item" tabindex="-1" onChange={(event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ''; if (file) props.onImportFile(file); }} />
                      </div>
                      <p class="move-import-hint text-ui-caption text-ink-2">Kolom wajib: <strong>Part no</strong>, <strong>Nama</strong>, <strong>Kategori</strong> (FG/HW/RM/SP). Opsional: Satuan, Customer, Supplier, Model, Lokasi, Stok minimum. Maks. {MAX_ITEM_IMPORT_ROWS} baris.</p>
                    </div>
                    <Show when={props.error}><p class="error" role="alert">{props.error}</p></Show>
                    <Show when={props.rows.length > 0} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada file yang dipilih. Unduh template untuk melihat format kolom.</p>}>
                      <div class="item-import-preview">
                        <div class="item-import-preview-head">
                          <span class="text-ui-callout"><strong>{props.rows.length}</strong> item siap diimpor</span>
                          <div class="item-import-preview-actions">
                            <button type="button" class="btn btn-secondary btn-sm" onClick={props.onClear} disabled={props.importing}>Batal</button>
                            <button type="button" class="btn btn-accent" onClick={() => props.onConfirmImport()} disabled={props.importing}>{props.importing ? 'Mengimpor…' : `Import ${props.rows.length} item`}</button>
                          </div>
                        </div>
                        <div class="lg-table__scroll item-import-table-scroll">
                          <table class="lg-table item-import-table">
                            <thead><tr><th>Part No</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th>Customer</th><th>Supplier</th><th>Model</th><th>Lokasi</th><th data-align="end">Stok minimum</th></tr></thead>
                            <tbody><For each={props.rows}>{(row) => <tr><td><strong>{row.partNo}</strong></td><td class="name-cell">{row.name}</td><td><span class="cat-badge">{row.category}</span></td><td>{row.unit}</td><td>{row.customer || '—'}</td><td>{row.supplier || '—'}</td><td>{row.model || '—'}</td><td>{row.location || '—'}</td><td class="tabular" data-align="end">{fmt(row.minQty)}</td></tr>}</For></tbody>
                          </table>
                        </div>
                      </div>
                    </Show>
                  </div>
                </section>
              </section>
  );
}
