import { For, Show } from 'solid-js';
import { Icon } from '../components/ui/Icon';
import { ItemCombobox } from '../components/ui/ItemCombobox';
import { MoveRow } from '../components/ui/MoveRow';
import { Select } from '../components/ui/Select';
import { MAX_MOVE_LINES } from '../lib/constants';
import type { Item, Move, MoveLine, MoveType, Role } from '../types/domain';

export type MovesPageProps = {
  hidden: boolean;
  role: Role | undefined;
  items: Item[];
  recentMoves: Move[];
  moveType: MoveType;
  moveNote: string;
  lines: MoveLine[];
  moveError: string;
  savingMove: boolean;
  onMoveTypeChange: (type: MoveType) => void;
  onMoveNoteChange: (note: string) => void;
  onLineChange: (lineId: number, patch: Partial<MoveLine>) => void;
  onRemoveLine: (lineId: number) => void;
  onAddLine: () => void;
  onResetMove: () => void;
  onSubmitMove: (event: SubmitEvent) => void;
  onImportFile: (file: File) => void;
  onDownloadTemplate: () => void;
};

export function MovesPage(props: MovesPageProps) {
  let moveImportInput: HTMLInputElement | undefined;

  return (
              <section class="page" aria-label="Mutasi" hidden={props.hidden}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Catat barang masuk, keluar, atau opname dalam satu batch atomik.</p></div>
                <div class="moves-grid">
                  <section class="lg-ui-card form-card" aria-labelledby="moveFormTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="moveFormTitle">Form mutasi</h3><p class="text-ui-caption text-ink-2">Semua baris disimpan sekaligus atau dibatalkan semua.</p></div></div>
                    <form class="form-card-body" onSubmit={props.onSubmitMove}>
                      <div class="form-grid">
                        <div class="field"><label class="field-label" for="moveType">Jenis mutasi</label><Select id="moveType" value={props.moveType} onChange={(value) => props.onMoveTypeChange(value as MoveType)} options={[{ value: 'masuk', label: 'Barang masuk' }, { value: 'keluar', label: 'Barang keluar' }, { value: 'opname', label: 'Hasil opname (stok fisik)', disabled: props.role === 'Staff' }]} /></div>
                        <div class="field"><label class="field-label" for="moveNote">Keterangan</label><div class="lg-ui-input"><input id="moveNote" maxlength="200" placeholder="Keterangan / no. surat jalan" value={props.moveNote} onInput={(event) => props.onMoveNoteChange(event.currentTarget.value)} /></div></div>
                      </div>
                      <div class="field"><div class="field-row"><span class="field-label">Baris item</span><span class="text-ui-caption text-ink-2">Maks. {MAX_MOVE_LINES} baris</span></div>
                        <div class="move-import">
                          <div class="move-import-actions">
                            <button type="button" class="btn btn-secondary btn-sm" onClick={() => moveImportInput?.click()}><Icon name="upload" class="icon icon-sm" /> Import CSV</button>
                            <button type="button" class="btn btn-ghost btn-sm" onClick={props.onDownloadTemplate}>Unduh template</button>
                            <input ref={moveImportInput} class="visually-hidden" type="file" accept=".csv,text/csv" aria-label="Pilih file CSV mutasi" tabindex="-1" onChange={(event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ''; if (file) props.onImportFile(file); }} />
                          </div>
                          <p class="move-import-hint text-ui-caption text-ink-2">Format: kolom <strong>Part no</strong> dan <strong>{props.moveType === 'opname' ? 'Stok fisik' : 'Qty'}</strong>, pemisah koma, titik koma, atau tab. Hanya bilangan bulat (tanpa desimal).</p>
                        </div>
                        <div id="lines"><For each={props.lines} keyed={false}>{(line) => <div class="line"><ItemCombobox items={props.items} value={line().itemId} onChange={(itemId) => props.onLineChange(line().id, { itemId })} ariaLabel="Item" /><div class="lg-ui-input line-qty"><input type="number" step="1" min={props.moveType === 'opname' ? '0' : '1'} inputmode="numeric" placeholder="Qty" aria-label="Jumlah" required value={line().qty} onInput={(event) => { const qty = event.currentTarget.value; props.onLineChange(line().id, { qty }); }} /></div><button type="button" class="icon-btn line-remove" aria-label="Hapus baris" onClick={() => { props.onRemoveLine(line().id); }}><Icon name="close" class="icon icon-sm" /></button></div>}</For></div>
                        <button type="button" class="btn btn-ghost btn-sm add-line-btn" onClick={props.onAddLine}><Icon name="plus" class="icon icon-sm" /> Tambah baris</button>
                      </div>
                      <p class="error" role="alert">{props.moveError}</p>
                      <div class="form-actions"><button type="button" class="btn btn-secondary" onClick={props.onResetMove}>Bersihkan</button><button class="btn btn-accent" type="submit" disabled={props.savingMove}>{props.savingMove ? 'Menyimpan…' : 'Simpan mutasi'}</button></div>
                    </form>
                  </section>
                  <section class="lg-ui-card form-card" aria-labelledby="recentMovesTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="recentMovesTitle">Mutasi terbaru</h3><p class="text-ui-caption text-ink-2">12 transaksi terakhir</p></div></div><div class="form-card-body"><Show when={props.recentMoves.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi tercatat.</p>}><ul class="moves"><For each={props.recentMoves}>{(move) => <MoveRow move={move} />}</For></ul></Show></div></section>
                </div>
              </section>
  );
}
