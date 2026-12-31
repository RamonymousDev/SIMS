import { isLow } from '../../lib/constants';
import type { Item } from '../../types/domain';

export function StatusBadge(props: { item: Item }) {
  return <span class="lg-badge" data-tone={isLow(props.item) ? 'danger' : 'success'}>{isLow(props.item) ? 'Rendah' : 'Aman'}</span>;
}
