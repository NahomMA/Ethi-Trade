import { useEffect, useRef, useState, type RefObject } from 'react';
import type { MarketClient } from '../market/client';
import type { Probe, Shape, Stage } from '../scene/stage';
import { instrument, price, shares } from './format';
import { useText } from './text';
import type { Theme } from './themes';

interface Props {
  client: MarketClient;
  shape: Shape;
  theme: Theme;
  /** The element whose area panels leave clear for the scene. */
  windowRef: RefObject<HTMLElement | null>;
}

const particleCount = () => {
  if (innerWidth < 700) return 34_000;
  return (navigator.hardwareConcurrency ?? 4) <= 4 ? 56_000 : 90_000;
};

export function StageView({ client, shape, theme, windowRef }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const initial = useRef({ shape, theme });
  const [failed, setFailed] = useState(false);
  const [probe, setProbe] = useState<{ probe: Probe; x: number; y: number } | null>(null);
  const t = useText();

  useEffect(() => {
    let dropped = false;
    let stop = () => {};
    void import('../scene/stage')
      .then(async ({ Stage }) => {
        if (dropped) return;
        const made = new Stage(canvas.current!, overlay.current!, initial.current.theme);
        stage.current = made;
        made.setShape(initial.current.shape);
        made.formatPrice = (ticks) => price(ticks, client.frame?.focus.symbol ?? 'TELE');
        made.onProbe = (found, x, y) => setProbe(found && { probe: found, x, y });
        const measure = () => {
          const box = windowRef.current?.getBoundingClientRect();
          if (box) made.setWindow({ x: box.x, y: box.y, width: box.width, height: box.height });
        };
        const watch = new ResizeObserver(measure);
        watch.observe(document.body);
        if (windowRef.current) watch.observe(windowRef.current);
        addEventListener('scroll', measure, { passive: true });
        addEventListener('resize', measure);
        measure();
        const seen = new Set(client.frame?.view.account.fills.map((f) => f.id));
        const unsubscribe = client.stream(({ focus, pulses, view }) => {
          measure();
          made.pushRows(focus.rows, focus.binTicks, focus.reset);
          if (!focus.reset) {
            const { lot } = instrument(focus.symbol);
            for (const trade of focus.trades) {
              made.burst(trade.price, trade.side, Math.min(60, 5 + Math.round((trade.qty / lot) * 2.5)));
            }
          }
          for (const fill of view.account.fills) {
            if (seen.has(fill.id)) break;
            seen.add(fill.id);
            if (fill.symbol === focus.symbol) made.burst(fill.price, fill.side, 260, true);
          }
          made.pulse(pulses);
        });
        stop = () => {
          unsubscribe();
          watch.disconnect();
          removeEventListener('scroll', measure);
          removeEventListener('resize', measure);
          made.dispose();
          stage.current = null;
        };
        if (client.frame) client.select(client.frame.focus.symbol);
        await made.populate(particleCount());
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!dropped) setFailed(true);
      });
    return () => {
      dropped = true;
      stop();
    };
  }, [client, windowRef]);

  useEffect(() => stage.current?.setShape(shape), [shape]);
  useEffect(() => stage.current?.setTheme(theme), [theme]);

  const symbol = client.frame?.focus.symbol;
  return (
    <div className="stage">
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={overlay} className="stage-labels" aria-hidden="true" />
      {failed && <p className="stage-failed">The 3D view needs WebGL, which this browser has turned off. Trading works without it.</p>}
      {probe && symbol && (
        <div className="probe" style={{ left: probe.x, top: probe.y }}>
          <strong>{price(probe.probe.price, symbol)}</strong>
          <span>
            {shares(probe.probe.shares)} {probe.probe.side > 0 ? t.sharesToBuy : t.sharesToSell}
          </span>
          <span>{probe.probe.secondsAgo < 1 ? t.now : `${probe.probe.secondsAgo.toFixed(0)}${t.ago}`}</span>
        </div>
      )}
    </div>
  );
}
