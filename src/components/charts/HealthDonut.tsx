import { For, Show, createMemo } from 'solid-js';
import { fmt } from '../../lib/format';

export function HealthDonut(props: { safe: number; low: number; out: number; total: number }) {
  const circ = 52;
  const circumference = 2 * Math.PI * circ;
  const segments = createMemo(() => {
    const total = Math.max(1, props.total);
    const defs = [
      { key: 'safe', value: props.safe, cls: 'donut-seg donut-seg--safe' },
      { key: 'low', value: props.low, cls: 'donut-seg donut-seg--low' },
      { key: 'out', value: props.out, cls: 'donut-seg donut-seg--out' },
    ];
    let offset = 0;
    return defs.map((def) => {
      const len = (def.value / total) * circumference;
      const segment = { ...def, len, offset };
      offset += len;
      return segment;
    });
  });
  return (
    <svg class="donut" viewBox="0 0 140 140" role="img" aria-label={`Kesehatan stok: ${props.safe} aman, ${props.low} rendah, ${props.out} habis`}>
      <circle class="donut-track" cx="70" cy="70" r={circ} />
      <For each={segments()}>{(segment) => (
        <Show when={segment.len > 0}>
          <circle
            class={segment.cls}
            cx="70"
            cy="70"
            r={circ}
            stroke-dasharray={`${segment.len} ${circumference - segment.len}`}
            stroke-dashoffset={-segment.offset}
            transform="rotate(-90 70 70)"
          />
        </Show>
      )}</For>
      <text class="donut-value" x="70" y="68" text-anchor="middle">{fmt(props.total)}</text>
      <text class="donut-label" x="70" y="86" text-anchor="middle">item</text>
    </svg>
  );
}
