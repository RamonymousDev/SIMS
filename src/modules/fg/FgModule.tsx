import { For, Show, createSignal, onSettled } from 'solid-js';
import { callServer } from '../../api/client';
import { Icon } from '../../components/ui/Icon';
import { MoveRow } from '../../components/ui/MoveRow';
import { fmt } from '../../lib/format';
import type { ModuleProps } from '../registry';
import { getFgOverview } from './server/fg.server';
import type { FgOverview } from './types';

export function FgModule(props: ModuleProps) {
  const [overview, setOverview] = createSignal<FgOverview | null>(null);
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal('');
  let requestId = 0;

  async function load() {
    const currentRequest = ++requestId;
    setLoading(true);
    setError('');
    try {
      const data = await callServer(getFgOverview());
      if (currentRequest === requestId) setOverview(data);
    } catch (err) {
      if (currentRequest === requestId) setError(err instanceof Error ? err.message : 'Ringkasan modul FG gagal dimuat.');
    } finally {
      if (currentRequest === requestId) setLoading(false);
    }
  }

  onSettled(() => { void load(); });

  return (
    <section class="page" aria-label="Modul FG">
      <div class="page-heading module-heading">
        <div>
          <p class="text-ui-callout text-ink-2">Modul khusus kategori FG — ringkasan stok barang jadi dan mutasi terbaru.</p>
          <p class="text-ui-caption text-ink-3">Semua pengguna dapat melihat modul ini; operasi hanya untuk SuperAdmin/Manager dan Leader/Staff dengan akses kategori FG.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" onClick={() => { void load(); }} disabled={loading()}>{loading() ? 'Memuat…' : 'Muat ulang'}</button>
      </div>

      <Show when={!props.canOperate}>
        <p class="module-readonly-banner" role="status">
          <Icon name="info" class="icon icon-sm" />
          <span>Mode lihat saja — Anda dapat melihat modul FG, tetapi tidak memiliki akses kategori FG untuk mengoperasikan fitur di dalamnya.</span>
        </p>
      </Show>

      <Show when={error()}><p class="error" role="alert">{error()}</p></Show>

      <Show when={overview()} fallback={<p class="empty-inline text-ui-callout text-ink-2">{loading() ? 'Memuat ringkasan modul FG…' : 'Belum ada data modul FG.'}</p>}>
        {(data) => <>
          <section class="kpi-grid" aria-label="Ringkasan stok FG">
            <article class="lg-ui-card kpi"><span class="text-ui-callout text-ink-2">Item FG aktif</span><strong class="text-ui-metric tabular">{fmt(data().activeCount)}</strong><span class="kpi-hint">{fmt(data().itemCount)} total · {fmt(data().inactiveCount)} nonaktif</span></article>
            <article class="lg-ui-card kpi"><span class="text-ui-callout text-ink-2">Total unit stok FG</span><strong class="text-ui-metric tabular">{fmt(data().totalStock)}</strong><span class="kpi-hint">gabungan item aktif</span></article>
            <article class="lg-ui-card kpi" data-tone="danger"><span class="text-ui-callout text-ink-2">Stok habis</span><strong class="text-ui-metric tabular">{fmt(data().outCount)}</strong><span class="kpi-hint">qty 0</span></article>
            <article class="lg-ui-card kpi" data-tone={data().lowCount > 0 ? 'warning' : 'neutral'}><span class="text-ui-callout text-ink-2">Stok rendah</span><strong class="text-ui-metric tabular">{fmt(data().lowCount)}</strong><span class="kpi-hint">di bawah minimum</span></article>
            <article class="lg-ui-card kpi" data-tone="success"><span class="text-ui-callout text-ink-2">Stok aman</span><strong class="text-ui-metric tabular">{fmt(data().safeCount)}</strong><span class="kpi-hint">di atas minimum</span></article>
            <article class="lg-ui-card kpi" data-tone="neutral"><span class="text-ui-callout text-ink-2">Item nonaktif</span><strong class="text-ui-metric tabular">{fmt(data().inactiveCount)}</strong><span class="kpi-hint">tidak dapat dimutasi</span></article>
          </section>

          <div class="dash-main-grid">
            <section class="lg-ui-card dash-card" aria-labelledby="fgAttentionTitle">
              <div class="card-head"><div><h3 class="text-ui-title-3" id="fgAttentionTitle">Perlu perhatian FG</h3><p class="text-ui-caption text-ink-2">Stok habis atau di bawah minimum</p></div></div>
              <Show when={data().attention.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Semua stok FG dalam kondisi aman.</p>}>
                <ul class="attention-list">
                  <For each={data().attention}>{(item) => (
                    <li class="attention-row">
                      <div class="attention-main">
                        <div class="attention-title">
                          <strong>{item.partNo}</strong>
                          <span class="lg-badge" data-tone={item.status === 'habis' ? 'danger' : 'warning'} data-dot="false">{item.status === 'habis' ? 'Habis' : 'Rendah'}</span>
                        </div>
                        <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
                      </div>
                      <div class="attention-metric"><span class="text-ui-caption text-ink-3">Stok</span><strong class="tabular">{fmt(item.stock)} {item.unit}</strong></div>
                      <div class="attention-metric"><span class="text-ui-caption text-ink-3">Min</span><strong class="tabular">{fmt(item.minQty)}</strong></div>
                    </li>
                  )}</For>
                </ul>
              </Show>
            </section>

            <section class="lg-ui-card dash-card" aria-labelledby="fgRecentTitle">
              <div class="card-head"><div><h3 class="text-ui-title-3" id="fgRecentTitle">Mutasi FG terbaru</h3><p class="text-ui-caption text-ink-2">8 transaksi terakhir kategori FG</p></div></div>
              <Show when={data().recentMoves.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi FG.</p>}>
                <ul class="moves"><For each={data().recentMoves}>{(move) => <MoveRow move={move} />}</For></ul>
              </Show>
            </section>
          </div>
        </>}
      </Show>
    </section>
  );
}
