import { For, Show } from 'solid-js';
import { canOperateCategory } from '../lib/access';
import type { User } from '../types/domain';
import { MODULES } from './registry';

export function ModuleHost(props: { activeSlug: string | null; me: User | null }) {
  return (
    <For each={MODULES.filter((module) => module.enabled)}>
      {(module) => {
        const Component = module.component;
        return (
          <Show when={props.activeSlug === module.slug}>
            <Component me={props.me} canOperate={canOperateCategory(props.me, module.category)} />
          </Show>
        );
      }}
    </For>
  );
}
