import { isLow } from '../../lib/constants';
import type { Item } from '../../types/domain';

export function StatusBadge(props: { item: Item }) {
  if (props.item.active !== 1) return <span class="lg-badge" data-tone="">Nonaktif</span>;
  return <span class="lg-badge" data-tone={isLow(props.item) ? 'danger' : 'success'}>{isLow(props.item) ? 'Rendah' : 'Aman'}</span>;
}
