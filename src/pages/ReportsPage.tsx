import { For, Show } from 'solid-js';
import { Icon } from '../components/ui/Icon';
import { MAX_REPORT_DAYS, TYPE_TONE, typeLabel } from '../lib/constants';
import { fmt, fmtDate, fmtWhen } from '../lib/format';
import type { Report, ReportMode, StockRecap } from '../types/domain';

export type ReportsPageProps = {
  hidden: boolean;
  mode: ReportMode;
  start: string;
  end: string;
  report: Report | null;
  reportError: string;
  reportLoading: boolean;
  recap: StockRecap | null;
  recapError: string;
  recapLoading: boolean;
  onSwitchMode: (mode: ReportMode) => void;
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
  onRunRecap: () => void;
  onRunReport: () => void;
  onExportCsv: () => void;
};

export function ReportsPage(props: ReportsPageProps) {
  return (
              <section class="page" aria-label="Laporan" hidden={props.hidden}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Rekap stok per item dan riwayat mutasi berdasarkan hari kerja pabrik (cut-off 07.30 WIB).</p></div>
                <div class="report-tabs" role="group" aria-label="Jenis laporan">
                  <button type="button" class={props.mode === 'recap' ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm'} aria-pressed={props.mode === 'recap' ? 'true' : 'false'} onClick={() => props.onSwitchMode('recap')}>Rekap Stok</button>
                  <button type="button" class={props.mode === 'moves' ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm'} aria-pressed={props.mode === 'moves' ? 'true' : 'false'} onClick={() => props.onSwitchMode('moves')}>Mutasi</button>
                </div>
                <section class="lg-ui-card report-card" aria-label={props.mode === 'recap' ? 'Rekap stok' : 'Laporan mutasi'}>
                  <form class="report-bar" onSubmit={(event) => { event.preventDefault(); if (props.mode === 'recap') void props.onRunRecap(); else void props.onRunReport(); }}>
                    <div class="field"><label class="field-label" for="reportStart">Tanggal mulai</label><div class="lg-ui-input"><input id="reportStart" type="date" required value={props.start} onInput={(event) => props.onStartChange(event.currentTarget.value)} /></div></div>
                    <div class="field"><label class="field-label" for="reportEnd">Tanggal akhir <span class="text-ink-3">(opsional)</span></label><div class="lg-ui-input"><input id="reportEnd" type="date" value={props.end} onInput={(event) => props.onEndChange(event.currentTarget.value)} /></div></div>
                    <button type="submit" class="btn btn-accent" disabled={props.mode === 'recap' ? props.recapLoading : props.reportLoading}>{props.mode === 'recap' ? (props.recapLoading ? 'Memuat…' : 'Tampilkan rekap') : (props.reportLoading ? 'Memuat…' : 'Tampilkan laporan')}</button>
                    <button type="button" class="btn btn-secondary" disabled={props.mode === 'recap' ? !props.recap : !props.report} onClick={props.onExportCsv}>Unduh CSV</button>
                  </form>
                  <p class="report-hint text-ui-caption text-ink-2">Cut-off 07.30 WIB: tanggal D mencakup D 07.30 WIB sampai D+1 07.30 WIB. Jika tanggal akhir dikosongkan, dipakai tanggal mulai. Maksimal {MAX_REPORT_DAYS} hari.</p>
                  <Show when={props.mode === 'recap'} fallback={<>
                    <p class="error report-error" role="alert">{props.reportError}</p>
                    <Show when={props.report} fallback={<div class="empty report-empty"><Icon name="chart" class="empty-icon" /><h3 class="text-ui-title-3">Belum ada laporan</h3><p class="text-ui-callout text-ink-2">Pilih rentang tanggal lalu pilih Tampilkan laporan.</p></div>}>
                      {(data) => <div class="report-body">
                        <div class="report-summary">
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Baris mutasi</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.count)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Masuk</span><strong class="text-ui-title-3 tabular">+{fmt(data().summary.masuk)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Keluar</span><strong class="text-ui-title-3 tabular">-{fmt(data().summary.keluar)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Opname</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.opname)}</strong></div>
                        </div>
                        <p class="report-meta text-ui-callout text-ink-2">{fmtDate(data().start)}{data().end !== data().start ? ` – ${fmtDate(data().end)}` : ''} · {fmt(data().rows.length)} mutasi</p>
                        <div class="lg-table__scroll"><table class="lg-table report-table"><thead><tr><th>Waktu</th><th>Part No</th><th>Nama</th><th>Kategori</th><th>Customer</th><th>Model</th><th>Jenis</th><th data-align="end">Qty</th><th data-align="end">Saldo</th><th>Keterangan</th><th>User</th></tr></thead><tbody>
                          <Show when={data().rows.length} fallback={<tr><td colspan="11" class="empty-cell">Tidak ada mutasi pada rentang tanggal ini.</td></tr>}>
                            <For each={data().rows}>{(row) => <tr><td>{fmtWhen(row.createdAt)}</td><td><strong>{row.partNo}</strong></td><td class="name-cell">{row.name}</td><td><span class="cat-badge">{row.category}</span></td><td>{row.customer || '—'}</td><td>{row.model || '—'}</td><td><span class="lg-badge" data-tone={TYPE_TONE[row.type]} data-dot="false">{typeLabel(row.type)}</span></td><td class="tabular" data-align="end">{row.qty > 0 ? '+' : ''}{fmt(row.qty)}</td><td class="tabular" data-align="end">{fmt(row.balance)}</td><td class="report-note">{row.note || '—'}</td><td>{row.username}</td></tr>}</For>
                          </Show>
                        </tbody></table></div>
                      </div>}
                    </Show>
                  </>}>
                    <p class="error report-error" role="alert">{props.recapError}</p>
                    <Show when={props.recap} fallback={<div class="empty report-empty"><Icon name="chart" class="empty-icon" /><h3 class="text-ui-title-3">Belum ada rekap stok</h3><p class="text-ui-callout text-ink-2">Pilih rentang tanggal lalu pilih Tampilkan rekap.</p></div>}>
                      {(data) => <div class="report-body">
                        <div class="report-summary report-summary--5">
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Stock Awal</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.opening)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Masuk</span><strong class="text-ui-title-3 tabular">{data().summary.masuk > 0 ? `+${fmt(data().summary.masuk)}` : '0'}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Keluar</span><strong class="text-ui-title-3 tabular">{data().summary.keluar > 0 ? `-${fmt(data().summary.keluar)}` : '0'}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Opname</span><strong class="text-ui-title-3 tabular">{data().summary.opname > 0 ? '+' : ''}{fmt(data().summary.opname)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Stock Akhir</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.ending)}</strong></div>
                        </div>
                        <p class="report-meta text-ui-callout text-ink-2">{fmtDate(data().start)}{data().end !== data().start ? ` – ${fmtDate(data().end)}` : ''} · cut-off 07.30 WIB · {fmt(data().rows.length)} item · Stock Akhir = Stock Awal + Masuk − Keluar + Opname</p>
                        <div class="lg-table__scroll"><table class="lg-table report-table recap-table"><thead><tr><th>Part No</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th data-align="end">Stock Awal</th><th data-align="end">Masuk</th><th data-align="end">Keluar</th><th data-align="end">Opname</th><th data-align="end">Stock Akhir</th></tr></thead><tbody>
                          <Show when={data().rows.length} fallback={<tr><td colspan="9" class="empty-cell">Belum ada item.</td></tr>}>
                            <For each={data().rows}>{(row) => <tr>
                              <td><strong>{row.partNo}</strong></td>
                              <td class="name-cell">{row.name}</td>
                              <td><span class="cat-badge">{row.category}</span></td>
                              <td>{row.unit}</td>
                              <td class="tabular" data-align="end">{fmt(row.opening)}</td>
                              <td class="tabular" data-align="end">{row.masuk > 0 ? `+${fmt(row.masuk)}` : '0'}</td>
                              <td class="tabular" data-align="end">{row.keluar > 0 ? `-${fmt(row.keluar)}` : '0'}</td>
                              <td class="tabular" data-align="end">{row.opname > 0 ? '+' : ''}{fmt(row.opname)}</td>
                              <td class="tabular" data-align="end"><strong>{fmt(row.ending)}</strong></td>
                            </tr>}</For>
                          </Show>
                        </tbody>
                        <tfoot><tr class="recap-total">
                          <td colspan="4"><strong>Total</strong></td>
                          <td class="tabular" data-align="end">{fmt(data().summary.opening)}</td>
                          <td class="tabular" data-align="end">{data().summary.masuk > 0 ? `+${fmt(data().summary.masuk)}` : '0'}</td>
                          <td class="tabular" data-align="end">{data().summary.keluar > 0 ? `-${fmt(data().summary.keluar)}` : '0'}</td>
                          <td class="tabular" data-align="end">{data().summary.opname > 0 ? '+' : ''}{fmt(data().summary.opname)}</td>
                          <td class="tabular" data-align="end"><strong>{fmt(data().summary.ending)}</strong></td>
                        </tr></tfoot>
                        </table></div>
                      </div>}
                    </Show>
                  </Show>
                </section>
              </section>
  );
}
