import { For } from 'solid-js';
import { fmt } from '../../lib/format';
import type { RankItem } from '../../types/domain';

export function RankBars(props: { items: RankItem[]; tone: 'in' | 'out' }) {
  const max = () => Math.max(...props.items.map((item) => item.qty), 1);
  return (
    <ul class="rank-list">
      <For each={props.items}>{(item) => (
        <li class="rank-row">
          <div class="rank-head">
            <div class="rank-title">
              <strong>{item.partNo}</strong>
              <span class="cat-badge">{item.category}</span>
            </div>
            <span class={props.tone === 'in' ? 'rank-qty rank-qty--in tabular' : 'rank-qty rank-qty--out tabular'}>
              {props.tone === 'in' ? '+' : '-'}{fmt(item.qty)} {item.unit}
            </span>
          </div>
          <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
          <span class="rank-bar" aria-hidden="true">
            <i class={props.tone === 'in' ? 'rank-fill rank-fill--in' : 'rank-fill rank-fill--out'} style={{ width: `${Math.max(4, Math.round((item.qty / max()) * 100))}%` }} />
          </span>
        </li>
      )}</For>
    </ul>
  );
}
