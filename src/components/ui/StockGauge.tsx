import { fmt } from '../../lib/format';
import type { Item } from '../../types/domain';

export function StockGauge(props: { item: Item }) {
  const max = Math.max(props.item.stock, props.item.minQty * 2, 1);
  const fill = Math.max(0, Math.min(100, (props.item.stock / max) * 100));
  const mark = Math.max(0, Math.min(100, (props.item.minQty / max) * 100));
  return <span class="gauge" title={`Stok ${fmt(props.item.stock)}, minimum ${fmt(props.item.minQty)}`}><i style={{ width: `${fill}%` }} /><b style={{ left: `${mark}%` }} /></span>;
}
