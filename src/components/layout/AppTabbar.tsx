import { For } from 'solid-js';
import { isPageActive, type AppPage } from '../../lib/constants';
import type { PageId } from '../../types/domain';
import { Icon } from '../ui/Icon';

export function AppTabbar(props: {
  pages: AppPage[];
  page: PageId;
  inert: boolean;
  onNavigate: (page: PageId) => void;
}) {
  return (
    <nav class="lg-tabbar lg-glass" aria-label="Navigasi halaman" inert={props.inert}>
      <For each={props.pages.filter((entry) => !entry.hideTab)}>
        {(entry) => (
          <button type="button" class="lg-tabbar__tab lg-press" aria-current={isPageActive(props.page, entry.id) ? 'page' : undefined} onClick={() => props.onNavigate(entry.id)}>
            <Icon name={entry.icon} /><span>{entry.short}</span>
          </button>
        )}
      </For>
    </nav>
  );
}
