import { Show } from 'solid-js';
import type { PageId, ReportMode, ThemeMode } from '../../types/domain';
import { Icon } from '../ui/Icon';

export function AppToolbar(props: {
  page: PageId;
  title: string;
  navOpen: boolean;
  collapsed: boolean;
  theme: ThemeMode;
  reportMode: ReportMode;
  navToggleRef: (element: HTMLButtonElement) => void;
  onOpenNav: () => void;
  onToggleCollapsed: () => void;
  onToggleTheme: () => void;
  onExportCsv: () => void;
  onRecordMove: () => void;
}) {
  return (
    <header class="lg-toolbar" id="toolbar">
      <button type="button" class="lg-toolbar__btn lg-hit lg-press only-mobile" ref={props.navToggleRef} aria-label="Buka navigasi" aria-expanded={props.navOpen ? 'true' : 'false'} onClick={props.onOpenNav}>
        <Icon name="menu" />
      </button>
      <button type="button" class="lg-toolbar__btn lg-hit lg-press only-desktop" aria-label={props.collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'} aria-pressed={props.collapsed ? 'true' : 'false'} onClick={props.onToggleCollapsed}>
        <span aria-hidden="true">☷</span>
      </button>
      <h1 class="text-ui-title-2 toolbar-title">{props.title}</h1>
      <div class="toolbar-actions">
        <div class="lg-toolbar__group lg-glass" role="group" aria-label="Tampilan dan data">
          <button type="button" class="lg-toolbar__btn lg-hit lg-press theme-btn" aria-label={props.theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'} title="Ganti tema" onClick={props.onToggleTheme}>
            <span class="icon icon-sun" aria-hidden="true">☼</span><span class="icon icon-moon" aria-hidden="true">◐</span>
          </button>
          <Show when={props.page === 'items' || props.page === 'reports'}>
            <button type="button" class="lg-toolbar__btn lg-hit lg-press" aria-label={props.page === 'reports' ? (props.reportMode === 'recap' ? 'Unduh CSV rekap stok' : 'Unduh CSV laporan') : 'Unduh CSV stok'} title="Unduh CSV" onClick={props.onExportCsv}>
              <span aria-hidden="true">↓</span>
            </button>
          </Show>
        </div>
        <Show when={props.page !== 'moves' && props.page !== 'users'}>
          <button type="button" class="btn btn-accent" onClick={props.onRecordMove}><Icon name="arrows" class="icon icon-sm" /> Catat mutasi</button>
        </Show>
      </div>
    </header>
  );
}
