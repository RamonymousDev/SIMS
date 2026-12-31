import { For, Show } from 'solid-js';
import { Icon } from '../components/ui/Icon';
import { Select } from '../components/ui/Select';
import { fmt, fmtWhen } from '../lib/format';
import type { AuditLog } from '../types/domain';

export type AuditPageProps = {
  hidden: boolean;
  rows: AuditLog[];
  total: number;
  actions: string[];
  loading: boolean;
  error: string;
  query: string;
  action: string;
  offset: number;
  limit: number;
  onSearchInput: (value: string) => void;
  onActionChange: (value: string) => void;
  onRefresh: () => void;
  onNext: () => void;
  onPrev: () => void;
};

const ACTION_LABELS: Record<string, string> = {
  login: 'Login',
  login_failed: 'Login gagal',
  logout: 'Logout',
  item_create: 'Tambah item',
  item_update: 'Ubah item',
  item_toggle_active: 'Ubah status item',
  item_import: 'Import item',
  move_create: 'Mutasi',
  account_save: 'Simpan akun',
};

const ACTION_TONES: Record<string, string> = {
  login: 'success',
  login_failed: 'danger',
  logout: '',
  item_create: 'success',
  item_update: 'info',
  item_toggle_active: 'warning',
  item_import: 'success',
  move_create: 'info',
  account_save: 'success',
};

const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

function prettyDetail(detail: string) {
  if (!detail) return '';
  try {
    return JSON.stringify(JSON.parse(detail), null, 2);
  } catch {
    return detail;
  }
}

export function AuditPage(props: AuditPageProps) {
  const from = () => (props.rows.length ? props.offset + 1 : 0);
  const to = () => props.offset + props.rows.length;
  const hasPrev = () => props.offset > 0;
  const hasNext = () => props.offset + props.limit < props.total;

  return (
    <section class="page" aria-label="Audit Log" hidden={props.hidden}>
      <div class="page-heading"><p class="text-ui-callout text-ink-2">Jejak audit login, perubahan item, mutasi, dan pengelolaan akun.</p></div>
      <section class="lg-ui-card table-card" aria-labelledby="auditTitle">
        <div class="table-head">
          <div><h3 class="text-ui-title-3" id="auditTitle">Audit Log</h3><p class="text-ui-caption text-ink-2">{props.rows.length ? `Menampilkan ${from()}–${to()} dari ${fmt(props.total)} entri` : `${fmt(props.total)} entri`}</p></div>
          <div class="table-tools audit-tools">
            <div class="lg-ui-input audit-search"><Icon name="search" class="icon icon-sm" /><input type="search" aria-label="Cari audit log" placeholder="Cari user, ringkasan, entitas..." value={props.query} onInput={(event) => props.onSearchInput(event.currentTarget.value)} /></div>
            <Select size="compact" ariaLabel="Filter aksi audit" value={props.action} onChange={props.onActionChange} options={[{ value: '', label: 'Semua aksi' }, ...props.actions.map((action) => ({ value: action, label: actionLabel(action) }))]} />
            <button type="button" class="btn btn-secondary btn-sm" onClick={props.onRefresh} disabled={props.loading}>{props.loading ? 'Memuat…' : 'Muat ulang'}</button>
          </div>
        </div>
        <Show when={props.error}><p class="error audit-error" role="alert">{props.error}</p></Show>
        <div class="lg-table__scroll"><table class="lg-table audit-table">
          <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Entitas</th><th>Ringkasan</th></tr></thead>
          <tbody>
            <Show when={props.rows.length} fallback={<tr><td colspan="5" class="empty-cell"><div class="empty"><Icon name="shield" class="empty-icon" /><h3 class="text-ui-title-3">{props.loading ? 'Memuat audit log…' : 'Belum ada aktivitas tercatat'}</h3><p class="text-ui-callout text-ink-2">{props.query || props.action ? 'Ubah filter atau kata kunci pencarian.' : 'Aktivitas login, item, mutasi, dan akun akan muncul di sini.'}</p></div></td></tr>}>
              <For each={props.rows}>{(log) => <tr>
                <td class="audit-time">{fmtWhen(log.createdAt)}</td>
                <td class="audit-user"><strong>{log.username || '—'}</strong><Show when={log.role}><span class="text-ui-caption text-ink-2"> · {log.role}</span></Show></td>
                <td><span class="lg-badge" data-tone={ACTION_TONES[log.action] ?? ''} data-dot="false">{actionLabel(log.action)}</span></td>
                <td class="audit-entity">{log.entityType ? `${log.entityType}${log.entityId ? `: ${log.entityId}` : ''}` : '—'}</td>
                <td class="audit-summary-cell">
                  <span>{log.summary}</span>
                  <Show when={log.detail}>
                    <details class="audit-detail"><summary>Detail</summary><code>{prettyDetail(log.detail)}</code></details>
                  </Show>
                </td>
              </tr>}</For>
            </Show>
          </tbody>
        </table></div>
        <div class="audit-pagination">
          <span class="text-ui-caption text-ink-2">{fmt(props.total)} entri · halaman {Math.floor(props.offset / props.limit) + 1}</span>
          <div class="audit-pagination-actions">
            <button type="button" class="btn btn-secondary btn-sm" onClick={props.onPrev} disabled={!hasPrev() || props.loading}>Sebelumnya</button>
            <button type="button" class="btn btn-secondary btn-sm" onClick={props.onNext} disabled={!hasNext() || props.loading}>Berikutnya</button>
          </div>
        </div>
      </section>
    </section>
  );
}
