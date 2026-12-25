import { useState, type PointerEvent } from 'react';
import type { Account } from '../account/broker';
import { birr, tickTime } from './format';
import { useText } from './text';

const [WIDTH, HEIGHT, PAD] = [600, 140, 8];

/** Total account value over time, with a crosshair. */
export function EquityLine({ points, now }: { points: Account['equity']; now: number }) {
  const t = useText();
  const [at, setAt] = useState<number | null>(null);
  const values = [...points.map((p) => p[2]), now];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const room = Math.max(1, high - low);
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * WIDTH;
  const y = (v: number) => PAD + (1 - (v - low) / room) * (HEIGHT - 2 * PAD);
  const seek = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.round(((e.clientX - box.left) / box.width) * (values.length - 1)));
  };
  const found = at === null ? null : Math.min(values.length - 1, Math.max(0, at));
  const point = found === null ? undefined : points[found];
  return (
    <figure className="equity">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" onPointerMove={seek} onPointerLeave={() => setAt(null)} role="img" aria-label={`${t.worth}: ${birr(now)}`}>
        <polyline points={values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} />
        {found !== null && <line x1={x(found)} x2={x(found)} y1="0" y2={HEIGHT} />}
      </svg>
      <figcaption>
        {found === null
          ? `${birr(low)} – ${birr(high)}`
          : `${point ? `#${point[0]} ${tickTime(point[1])}` : t.now}: ${birr(values[found]!)}`}
      </figcaption>
    </figure>
  );
}
