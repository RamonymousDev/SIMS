import { For, Show } from 'solid-js';
import { isPageActive, type AppPage } from '../../lib/constants';
import type { AppModule } from '../../modules/registry';
import type { PageId, User } from '../../types/domain';
import { Icon } from '../ui/Icon';

export function AppSidebar(props: {
  me: User | null;
  page: PageId;
  pages: AppPage[];
  modules: AppModule[];
  activeModuleSlug: string | null;
  itemCount: number;
  inert: boolean;
  sidebarRef: (element: HTMLElement) => void;
  onNavigate: (page: PageId) => void;
  onNavigateModule: (slug: string) => void;
  onCloseNav: (restoreFocus?: boolean) => void;
  onLogout: () => void;
}) {
  return (
    <aside class="lg-glass lg-glass--thick lg-app__sidebar" id="sidebar" aria-label="Navigasi utama" ref={props.sidebarRef} inert={props.inert}>
      <div class="sidebar-head">
        <div class="brand">
          <Icon name="archive" class="icon brand-icon" />
          <span class="brand-name lg-sidebar__label">SIMS</span>
        </div>
        <button type="button" class="lg-toolbar__btn lg-hit lg-press only-mobile" aria-label="Tutup navigasi" onClick={() => props.onCloseNav(true)}>
          <Icon name="close" />
        </button>
      </div>
      <nav class="sidebar-nav" aria-label="Navigasi halaman">
        <div class="lg-sidebar__section-title">Menu</div>
        <ul class="sidebar-list">
          <For each={props.pages}>
            {(entry) => (
              <li>
                <button type="button" class="lg-sidebar__item nav-item" data-page={entry.id} aria-current={isPageActive(props.page, entry.id) ? 'page' : undefined} onClick={() => props.onNavigate(entry.id)}>
                  <Icon name={entry.icon} />
                  <span class="lg-sidebar__label nav-label">{entry.label}</span>
                  <Show when={entry.badge}><span class="lg-sidebar__badge text-ui-subhead tabular text-ink-2">{props.itemCount}</span></Show>
                </button>
              </li>
            )}
          </For>
        </ul>
        <Show when={props.modules.length}>
          <div class="lg-sidebar__section-title sidebar-section-gap">Modul</div>
          <ul class="sidebar-list">
            <For each={props.modules}>
              {(module) => (
                <li>
                  <button type="button" class="lg-sidebar__item nav-item module-nav-item" data-module={module.slug} aria-current={props.page === 'module' && props.activeModuleSlug === module.slug ? 'page' : undefined} onClick={() => props.onNavigateModule(module.slug)}>
                    <Icon name={module.icon} />
                    <span class="lg-sidebar__label nav-label">{module.label}</span>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </nav>
      <div class="sidebar-footer">
        <div class="account">
          <span class="avatar" aria-hidden="true">{props.me?.username.slice(0, 1).toUpperCase()}</span>
          <div class="account-text lg-sidebar__label">
            <span class="text-ui-headline truncate">{props.me?.username}</span>
            <span class="text-ui-caption text-ink-2 truncate">{props.me?.role}{props.me?.categories ? ` · ${props.me?.categories.replace(/,/g, ', ')}` : ''}</span>
          </div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm logout-btn" onClick={props.onLogout}>
          <span aria-hidden="true">↪</span><span class="lg-sidebar__label">Keluar</span>
        </button>
      </div>
    </aside>
  );
}
