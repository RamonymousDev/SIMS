import { For, createMemo } from 'solid-js';
import { fmt, fmtDate, fmtShortDate } from '../../lib/format';

export function TrendChart(props: { data: { date: string; masuk: number; keluar: number }[] }) {
  const W = 640;
  const H = 230;
  const L = 44;
  const R = 14;
  const T = 16;
  const B = 30;
  const model = createMemo(() => {
    const data = props.data;
    const maxVal = Math.max(1, ...data.map((point) => Math.max(point.masuk, point.keluar)));
    const yMax = Math.max(4, Math.ceil(maxVal / 4) * 4);
    const plotW = W - L - R;
    const plotH = H - T - B;
    const x = (index: number) => (data.length <= 1 ? L + plotW / 2 : L + (index / (data.length - 1)) * plotW);
    const y = (value: number) => T + plotH - (value / yMax) * plotH;
    const pointsIn = data.map((point, index) => [x(index), y(point.masuk)] as const);
    const pointsOut = data.map((point, index) => [x(index), y(point.keluar)] as const);
    const line = (points: readonly (readonly [number, number])[]) =>
      points.map(([px, py], index) => `${index === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
    const area = (points: readonly (readonly [number, number])[]) => points.length
      ? `${line(points)} L${x(points.length - 1).toFixed(1)} ${(T + plotH).toFixed(1)} L${x(0).toFixed(1)} ${(T + plotH).toFixed(1)} Z`
      : '';
    const yTicks = [0, 1, 2, 3, 4].map((step) => ({ value: (yMax * step) / 4, y: y((yMax * step) / 4) }));
    const labelStep = Math.max(1, Math.ceil(data.length / 6));
    const xLabels = data
      .map((point, index) => ({ date: point.date, index }))
      .filter(({ index }) => index === 0 || index === data.length - 1 || (index % labelStep === 0 && index < data.length - 2));
    return {
      data,
      plotW,
      plotH,
      yMax,
      x,
      y,
      pointsIn,
      pointsOut,
      lineIn: line(pointsIn),
      lineOut: line(pointsOut),
      areaIn: area(pointsIn),
      areaOut: area(pointsOut),
      yTicks,
      xLabels,
      bottom: T + plotH,
      dotRadius: data.length > 45 ? 1.6 : 2.6,
    };
  });
  return (
    <div class="trend-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik tren qty masuk dan keluar" preserveAspectRatio="xMidYMid meet">
        <For each={model().yTicks}>{(tick) => (
          <>
            <line class="trend-grid" x1={L} x2={W - R} y1={tick.y} y2={tick.y} />
            <text class="trend-label" x={L - 8} y={tick.y + 4} text-anchor="end">{fmt(tick.value)}</text>
          </>
        )}</For>
        <path class="trend-area trend-area--in" d={model().areaIn} />
        <path class="trend-area trend-area--out" d={model().areaOut} />
        <path class="trend-line trend-line--in" d={model().lineIn} />
        <path class="trend-line trend-line--out" d={model().lineOut} />
        <For each={model().pointsIn}>{(point, index) => (
          <circle class="trend-dot trend-dot--in" cx={point[0]} cy={point[1]} r={model().dotRadius}>
            <title>{`${fmtDate(model().data[index()].date)} · Masuk ${fmt(model().data[index()].masuk)}`}</title>
          </circle>
        )}</For>
        <For each={model().pointsOut}>{(point, index) => (
          <circle class="trend-dot trend-dot--out" cx={point[0]} cy={point[1]} r={model().dotRadius}>
            <title>{`${fmtDate(model().data[index()].date)} · Keluar ${fmt(model().data[index()].keluar)}`}</title>
          </circle>
        )}</For>
        <For each={model().xLabels}>{({ index, date }) => (
          <text class="trend-label" x={model().x(index)} y={H - 8} text-anchor={index === 0 ? 'start' : index === model().data.length - 1 ? 'end' : 'middle'}>
            {fmtShortDate(date)}
          </text>
        )}</For>
      </svg>
    </div>
  );
}
