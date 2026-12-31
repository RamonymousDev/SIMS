import { For, Show } from 'solid-js';
import { HealthDonut } from '../components/charts/HealthDonut';
import { RankBars } from '../components/charts/RankBars';
import { TrendChart } from '../components/charts/TrendChart';
import { MoveRow } from '../components/ui/MoveRow';
import { attentionStatusLabel, CATEGORY_CHART_CLASS, DASHBOARD_PERIODS, periodLabel } from '../lib/constants';
import { fmt, fmtWhen } from '../lib/format';
import type { Dashboard, DashboardPeriod, Item, PageId } from '../types/domain';

export type DashboardPageProps = {
  hidden: boolean;
  days: DashboardPeriod;
  loading: boolean;
  dashboard: Dashboard | null;
  onDaysChange: (days: DashboardPeriod) => void;
  onOpenItem: (item: Item, trigger?: HTMLElement) => void;
  onGo: (page: PageId) => void;
  onShowLowStock: () => void;
};

export function DashboardPage(props: DashboardPageProps) {
  return (
              <section class="page" aria-label="Dashboard" hidden={props.hidden}>
                <div class="page-heading dash-heading">
                  <div class="dash-heading-text">
                    <p class="text-ui-callout text-ink-2">Ringkasan stok, pergerakan, dan tindak lanjut PPIC.</p>
                    <p class="text-ui-caption text-ink-3">Cut-off 07.30 WIB · analisis {periodLabel(props.days).toLowerCase()} · {props.days} hari terakhir</p>
                  </div>
                  <div class="dash-periods" role="group" aria-label="Periode analisis">
                    <For each={DASHBOARD_PERIODS}>{(period) => (
                      <button
                        type="button"
                        class={props.days === period.days ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm'}
                        aria-pressed={props.days === period.days ? 'true' : 'false'}
                        disabled={props.loading}
                        onClick={() => props.onDaysChange(period.days)}
                      >
                        {period.label}
                      </button>
                    )}</For>
                  </div>
                </div>
                <Show when={props.dashboard} fallback={<p class="empty-inline text-ui-callout text-ink-2">Memuat ringkasan…</p>}>
                  {(data) => <>
                    <section class="kpi-grid kpi-grid--dash" aria-label="Ringkasan stok">
                      <article class="lg-ui-card kpi"><span class="text-ui-callout text-ink-2">Total item</span><strong class="text-ui-metric tabular">{fmt(data().itemCount)}</strong><span class="kpi-hint">{data().categories.length} kategori</span></article>
                      <article class="lg-ui-card kpi"><span class="text-ui-callout text-ink-2">Total unit stok</span><strong class="text-ui-metric tabular">{fmt(data().totalStock)}</strong><span class="kpi-hint">gabungan semua item</span></article>
                      <article class="lg-ui-card kpi" data-tone="danger"><span class="text-ui-callout text-ink-2">Stok habis</span><strong class="text-ui-metric tabular">{fmt(data().stockoutCount)}</strong><span class="kpi-hint">qty 0</span></article>
                      <article class="lg-ui-card kpi" data-tone={data().lowCount > 0 ? 'warning' : 'neutral'}><span class="text-ui-callout text-ink-2">Stok rendah</span><strong class="text-ui-metric tabular">{fmt(data().lowCount)}</strong><span class="kpi-hint">di bawah minimum</span></article>
                      <article class="lg-ui-card kpi" data-tone={data().attentionCount > 0 ? 'danger' : 'success'}><span class="text-ui-callout text-ink-2">Perlu tindakan</span><strong class="text-ui-metric tabular">{fmt(data().attentionCount)}</strong><span class="kpi-hint">prioritas PPIC</span></article>
                      <article class="lg-ui-card kpi" data-tone="accent"><span class="text-ui-callout text-ink-2">Mutasi hari ini</span><strong class="text-ui-metric tabular">{fmt(data().todayMoveCount)}</strong><span class="kpi-hint">sejak 07.30 WIB</span></article>
                    </section>

                    <div class="dash-charts-row">
                      <section class="lg-ui-card dash-card dash-trend" aria-labelledby="trendTitle">
                        <div class="card-head">
                          <div><h3 class="text-ui-title-3" id="trendTitle">Tren mutasi</h3><p class="text-ui-caption text-ink-2">{periodLabel(data().days)} · {data().days} hari terakhir · qty masuk vs keluar</p></div>
                          <div class="chart-legend" aria-label="Legenda grafik tren">
                            <span><i class="legend-dot legend-masuk" aria-hidden="true" />Masuk</span>
                            <span><i class="legend-dot legend-keluar" aria-hidden="true" />Keluar</span>
                          </div>
                        </div>
                        <div class="chart-stats">
                          <div class="chart-stat"><span class="text-ui-caption text-ink-2">Total masuk</span><strong class="chart-stat-in tabular">{data().periodTotals.masuk > 0 ? `+${fmt(data().periodTotals.masuk)}` : '0'}</strong></div>
                          <div class="chart-stat"><span class="text-ui-caption text-ink-2">Total keluar</span><strong class="chart-stat-out tabular">{data().periodTotals.keluar > 0 ? `-${fmt(data().periodTotals.keluar)}` : '0'}</strong></div>
                          <div class="chart-stat"><span class="text-ui-caption text-ink-2">Net mutasi</span><strong class="tabular">{data().periodTotals.masuk - data().periodTotals.keluar > 0 ? '+' : ''}{fmt(data().periodTotals.masuk - data().periodTotals.keluar)}</strong></div>
                        </div>
                        <TrendChart data={data().trend} />
                      </section>

                      <section class="lg-ui-card dash-card dash-health" aria-labelledby="healthTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="healthTitle">Kesehatan stok</h3><p class="text-ui-caption text-ink-2">Berdasarkan stok vs minimum</p></div></div>
                        <div class="health-donut-wrap">
                          <HealthDonut safe={data().safeCount} low={data().lowCount} out={data().stockoutCount} total={data().itemCount} />
                          <ul class="health-legend">
                            <li><i class="legend-dot legend-aman" aria-hidden="true" /><span>Aman</span><strong class="tabular">{fmt(data().safeCount)}</strong></li>
                            <li><i class="legend-dot legend-rendah" aria-hidden="true" /><span>Rendah</span><strong class="tabular">{fmt(data().lowCount)}</strong></li>
                            <li><i class="legend-dot legend-habis" aria-hidden="true" /><span>Habis</span><strong class="tabular">{fmt(data().stockoutCount)}</strong></li>
                          </ul>
                        </div>
                        <div class="health-foot">
                          <div class="health-foot-row"><span class="text-ui-caption text-ink-2">Slow moving ({data().days} hari)</span><strong class="text-ui-callout tabular">{fmt(data().slowMovingCount)} item</strong></div>
                          <div class="health-foot-row"><span class="text-ui-caption text-ink-2">Opname terakhir</span><strong class="text-ui-caption">{data().opname.lastAt ? fmtWhen(data().opname.lastAt!) : '—'}</strong></div>
                        </div>
                      </section>
                    </div>

                    <div class="dash-main-grid">
                      <section class="lg-ui-card dash-card" aria-labelledby="attentionTitle">
                        <div class="card-head">
                          <div><h3 class="text-ui-title-3" id="attentionTitle">Perlu tindakan</h3><p class="text-ui-caption text-ink-2">Prioritas: habis, di bawah minimum, estimasi habis ≤ 7 hari</p></div>
                          <button type="button" class="btn btn-ghost btn-sm" onClick={() => { props.onShowLowStock(); }}>Lihat stok</button>
                        </div>
                        <Show when={data().attentionItems.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Semua stok dalam kondisi aman.</p>}>
                          <ul class="attention-list">
                            <For each={data().attentionItems}>{(item) => (
                              <li class="attention-row">
                                <div class="attention-main">
                                  <div class="attention-title">
                                    <button type="button" class="part" onClick={(event) => void props.onOpenItem(item, event.currentTarget)}>{item.partNo}</button>
                                    <span class="cat-badge">{item.category}</span>
                                    <span class="lg-badge" data-tone={item.status === 'kritis' ? 'warning' : 'danger'} data-dot="false">{attentionStatusLabel(item.status)}</span>
                                  </div>
                                  <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
                                  <span class="text-ui-caption text-ink-3">Rata² keluar {fmt(item.avgDailyOut)} {item.unit}/hari</span>
                                </div>
                                <div class="attention-metric"><span class="text-ui-caption text-ink-3">Stok</span><strong class="tabular">{fmt(item.stock)} {item.unit}</strong></div>
                                <div class="attention-metric"><span class="text-ui-caption text-ink-3">Min</span><strong class="tabular">{fmt(item.minQty)}</strong></div>
                                <div class="attention-metric"><span class="text-ui-caption text-ink-3">Estimasi habis</span><strong class="tabular">{item.coverageDays === null ? '—' : `${fmt(item.coverageDays)} hari`}</strong></div>
                              </li>
                            )}</For>
                          </ul>
                        </Show>
                        <Show when={data().attentionCount > data().attentionItems.length}>
                          <p class="text-ui-caption text-ink-3 dash-more">Menampilkan {data().attentionItems.length} dari {fmt(data().attentionCount)} item.</p>
                        </Show>
                      </section>

                      <section class="lg-ui-card dash-card" aria-labelledby="catTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="catTitle">Sebaran kategori</h3><p class="text-ui-caption text-ink-2">Jumlah item dan unit stok</p></div></div>
                        <ul class="cat-bars">
                          <For each={data().categories}>{(category) => (
                            <li class="cat-bar">
                              <div class="cat-bar-head"><span class="cat-badge">{category.category}</span><span class="text-ui-caption text-ink-2 tabular">{fmt(category.items)} item · {fmt(category.stock)} unit</span></div>
                              <span class="bar" aria-hidden="true"><i class={CATEGORY_CHART_CLASS[category.category]} style={{ width: `${Math.max(6, Math.round((category.items / Math.max(...data().categories.map((c) => c.items), 1)) * 100))}%` }} /></span>
                              <div class="cat-bar-foot"><span class="text-ui-caption text-ink-3">{category.out > 0 ? `${fmt(category.out)} habis` : 'Tidak ada yang habis'}</span>{category.low > 0 ? <span class="text-ui-caption text-ink-3"> · {fmt(category.low)} rendah</span> : null}</div>
                            </li>
                          )}</For>
                        </ul>
                      </section>
                    </div>

                    <div class="dash-rank-grid">
                      <section class="lg-ui-card dash-card" aria-labelledby="topOutTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="topOutTitle">Top keluar</h3><p class="text-ui-caption text-ink-2">{data().days} hari · qty keluar terbesar</p></div></div>
                        <Show when={data().topOut.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada barang keluar pada periode ini.</p>}>
                          <RankBars items={data().topOut} tone="out" />
                        </Show>
                      </section>

                      <section class="lg-ui-card dash-card" aria-labelledby="topInTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="topInTitle">Top masuk</h3><p class="text-ui-caption text-ink-2">{data().days} hari · qty masuk terbesar</p></div></div>
                        <Show when={data().topIn.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada barang masuk pada periode ini.</p>}>
                          <RankBars items={data().topIn} tone="in" />
                        </Show>
                      </section>

                      <section class="lg-ui-card dash-card" aria-labelledby="slowTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="slowTitle">Slow moving</h3><p class="text-ui-caption text-ink-2">{data().days} hari · stok ada tanpa keluar</p></div></div>
                        <Show when={data().slowMoving.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Semua item bergerak dalam periode ini.</p>}>
                          <ul class="slow-list">
                            <For each={data().slowMoving}>{(item) => (
                              <li class="slow-row">
                                <div class="dash-row-main">
                                  <button type="button" class="part" onClick={(event) => void props.onOpenItem(item, event.currentTarget)}>{item.partNo}</button>
                                  <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
                                </div>
                                <span class="dash-nums tabular"><strong>{fmt(item.stock)}</strong><span class="text-ui-caption text-ink-3">{item.unit}</span></span>
                              </li>
                            )}</For>
                          </ul>
                        </Show>
                        <Show when={data().slowMovingCount > data().slowMoving.length}>
                          <p class="text-ui-caption text-ink-3 dash-more">Menampilkan {data().slowMoving.length} dari {fmt(data().slowMovingCount)} item.</p>
                        </Show>
                      </section>
                    </div>

                    <div class="dash-bottom-grid">
                      <section class="lg-ui-card dash-card dash-opname" aria-labelledby="opnameTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="opnameTitle">Opname {data().days} hari</h3><p class="text-ui-caption text-ink-2">Akurasi baris opname tanpa selisih</p></div></div>
                        <div class="opname-hero">
                          <strong class="text-ui-large-title tabular">{data().opname.accuracy === null ? '—' : `${fmt(data().opname.accuracy!)}%`}</strong>
                          <span class="text-ui-caption text-ink-2">{data().opname.count > 0 ? `${fmt(data().opname.exact)} dari ${fmt(data().opname.count)} baris sesuai` : 'Belum ada opname pada periode ini'}</span>
                        </div>
                        <div class="opname-stats">
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Total selisih</span><strong class="text-ui-title-3 tabular">{fmt(data().opname.abs)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Net selisih</span><strong class="text-ui-title-3 tabular">{data().opname.net > 0 ? '+' : ''}{fmt(data().opname.net)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Opname terakhir</span><strong class="text-ui-callout">{data().opname.lastAt ? fmtWhen(data().opname.lastAt!) : '—'}</strong></div>
                        </div>
                      </section>

                      <section class="lg-ui-card dash-card dash-activity" aria-labelledby="recentTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="recentTitle">Aktivitas terbaru</h3><p class="text-ui-caption text-ink-2">Mutasi terakhir yang tercatat</p></div><button type="button" class="btn btn-ghost btn-sm" onClick={() => props.onGo('moves')}>Catat mutasi</button></div>
                        <Show when={data().recentMoves.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi tercatat.</p>}><ul class="moves"><For each={data().recentMoves}>{(move) => <MoveRow move={move} />}</For></ul></Show>
                      </section>
                    </div>
                  </>}
                </Show>
              </section>
  );
}
