import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useRef, useState } from 'react';
import { PREOPEN_TICKS, TICKS_PER_MINUTE } from '../market/clock';
import type { MarketClient } from '../market/client';
import type { Candle } from '../market/session';
import { clockText, price, shares, toBirr } from './format';
import { useText } from './text';
import type { Theme } from './themes';

const INTERVALS = [
  { label: '1m', minutes: 1 },
  { label: '5m', minutes: 5 },
  { label: '15m', minutes: 15 },
  { label: '1D', minutes: 0 },
] as const;
type Interval = (typeof INTERVALS)[number];

const OPEN_MINUTE = 9 * 60 + 30;
const DAY = 1440;

/** Chart time: sessions laid end to end as if each were one calendar day. */
const timeOf = (session: number, minute: number) => ((session * DAY + minute) * 60) as UTCTimestamp;

interface Bar extends Candle {
  time: UTCTimestamp;
}

function merge(candles: Candle[], time: UTCTimestamp): Bar {
  let [high, low, volume] = [-Infinity, Infinity, 0];
  for (const c of candles) {
    high = Math.max(high, c.high);
    low = Math.min(low, c.low);
    volume += c.volume;
  }
  return { time, open: candles[0]!.open, high, low, close: candles[candles.length - 1]!.close, volume };
}

function bars(client: MarketClient, interval: Interval): Bar[] {
  const session = client.frame!.moment.session;
  const past = client.past?.session === session ? client.past : null;
  const today = client.candles;
  if (interval.minutes === 0) {
    const days = past?.days ?? [];
    const daily = days.map((c, i) => ({ ...c, time: timeOf(session - days.length + i, 0) }));
    return today.length > 0 ? [...daily, merge(today, timeOf(session, 0))] : daily;
  }
  const sessions = [...(past?.minutes ?? []), today];
  return sessions.flatMap((candles, i) => {
    const number = session - (sessions.length - 1 - i);
    const out: Bar[] = [];
    for (let m = 0; m < candles.length; m += interval.minutes) {
      out.push(merge(candles.slice(m, m + interval.minutes), timeOf(number, OPEN_MINUTE + m)));
    }
    return out;
  });
}

/** Volume-weighted average price, restarted each session as traders use it. */
function vwap(all: Bar[]): { time: UTCTimestamp; value: number; starts: boolean }[] {
  let [session, value, volume] = [-1, 0, 0];
  return all.map((bar) => {
    const number = Math.floor(bar.time / 60 / DAY);
    const starts = number !== session;
    if (starts) [session, value, volume] = [number, 0, 0];
    value += ((bar.high + bar.low + bar.close) / 3) * bar.volume;
    volume += bar.volume;
    return { time: bar.time, value: volume > 0 ? value / volume : bar.close, starts };
  });
}

interface Drawing {
  chart: IChartApi;
  candles: ISeriesApi<'Candlestick'>;
  volume: ISeriesApi<'Histogram'>;
  average: ISeriesApi<'Line'>;
  markers: ISeriesMarkersPluginApi<Time>;
  cost: IPriceLine | null;
}

export function PriceChart({ client, theme }: { client: MarketClient; theme: Theme }) {
  const box = useRef<HTMLDivElement>(null);
  const drawing = useRef<Drawing | null>(null);
  const drawn = useRef('');
  const newest = useRef(0);
  const [interval, setInterval] = useState<Interval>(INTERVALS[0]);
  const [hover, setHover] = useState<Bar | null>(null);
  const t = useText();
  const symbol = client.frame!.focus.symbol;

  useEffect(() => {
    const chart = createChart(box.current!, {
      autoSize: true,
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.24 } },
      timeScale: { borderVisible: false, rightOffset: 4, barSpacing: 7, minBarSpacing: 1.5 },
      handleScroll: { vertTouchDrag: false },
      handleScale: { mouseWheel: false },
    });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    const average = chart.addSeries(LineSeries, {
      lineWidth: 2,
      lastValueVisible: false,
      priceLineVisible: false,
      crosshairMarkerVisible: false,
    });
    const candles = chart.addSeries(CandlestickSeries, { borderVisible: true });
    drawing.current = { chart, candles, volume, average, markers: createSeriesMarkers(candles), cost: null };
    chart.subscribeCrosshairMove(({ time, seriesData }) => {
      const candle = seriesData.get(candles) as Bar | undefined;
      const traded = seriesData.get(volume) as { value: number } | undefined;
      setHover(time && candle ? { ...candle, volume: traded?.value ?? 0 } : null);
    });
    return () => {
      chart.remove();
      drawing.current = null;
      drawn.current = '';
    };
  }, []);

  useEffect(() => {
    const { chart, candles, average } = drawing.current!;
    const label = (time: Time) => {
      const minutes = (time as number) / 60;
      const session = `#${Math.floor(minutes / DAY)}`;
      return interval.minutes === 0 ? session : `${session} ${clockText(minutes % DAY)}`;
    };
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: theme.quiet,
        fontFamily: "'Geologica Variable', sans-serif",
        fontSize: 11,
        attributionLogo: true,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: `${theme.ink}14` } },
      crosshair: {
        vertLine: { color: theme.quiet, labelBackgroundColor: theme.ink },
        horzLine: { color: theme.quiet, labelBackgroundColor: theme.ink },
      },
      localization: { timeFormatter: label },
      timeScale: {
        timeVisible: true,
        tickMarkFormatter: (time: Time) => {
          const minutes = ((time as number) / 60) % DAY;
          return interval.minutes === 0 || minutes === OPEN_MINUTE ? label(time).split(' ')[0]! : clockText(minutes);
        },
      },
    });
    candles.applyOptions({
      upColor: theme.ground,
      downColor: theme.down,
      borderUpColor: theme.up,
      borderDownColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
    });
    average.applyOptions({ color: theme.dark ? theme.accent : theme.quiet });
    drawn.current = '';
  }, [theme, interval]);

  useEffect(() => {
    const draw = () => {
      const d = drawing.current;
      const { frame } = client;
      if (!d || !frame) return;
      const { symbol, reset } = frame.focus;
      const { session } = frame.moment;
      const birr = (ticks: number) => toBirr(ticks, symbol);
      const all = bars(client, interval);
      if (all.length === 0) return;
      const averages = (interval.minutes === 0 ? [] : vwap(all)).map(({ time, value, starts }) => ({
        time,
        value: birr(value),
        ...(starts && { color: 'transparent' }),
      }));
      const candle = (b: Bar) => ({ time: b.time, open: birr(b.open), high: birr(b.high), low: birr(b.low), close: birr(b.close) });
      const bar = (b: Bar) => ({ time: b.time, value: b.volume, color: `${b.close >= b.open ? theme.up : theme.down}66` });
      const past = client.past?.session === session ? client.past : null;
      const key = [symbol, session, interval.label, theme.id, past?.minutes.length, past?.days.length].join();
      const whole = key !== drawn.current || reset;
      if (whole) {
        const framed = drawn.current.split(',').slice(0, 3).join() !== key.split(',').slice(0, 3).join();
        d.candles.applyOptions({ priceFormat: { type: 'price', precision: 2, minMove: birr(1) } });
        d.candles.setData(all.map(candle));
        d.volume.setData(all.map(bar));
        d.average.setData(averages);
        if (framed) {
          d.chart.timeScale().setVisibleLogicalRange({
            from: all.length - Math.max(40, box.current!.clientWidth / 8),
            to: all.length + 4,
          });
        }
        drawn.current = key;
      } else {
        const open = <T extends { time: UTCTimestamp }>(points: T[]) =>
          points.slice(-2).filter((p) => p.time >= newest.current);
        for (const b of open(all)) {
          d.candles.update(candle(b));
          d.volume.update(bar(b));
        }
        for (const a of open(averages)) d.average.update(a);
      }
      newest.current = all[all.length - 1]!.time;

      const { positions, fills } = frame.view.account;
      const held = positions[symbol];
      if (d.cost) d.candles.removePriceLine(d.cost);
      d.cost = held
        ? d.candles.createPriceLine({
            price: held.cost / held.qty / 100,
            color: theme.accent,
            lineStyle: LineStyle.Dashed,
            lineWidth: 1,
            axisLabelVisible: true,
            title: t.cost,
          })
        : null;
      const first = all[0]!.time;
      const span = interval.minutes || DAY;
      const markers = fills
        .filter((f) => f.symbol === symbol)
        .map((f): SeriesMarker<Time> => {
          const minute = Math.max(0, Math.floor((f.tick - PREOPEN_TICKS) / TICKS_PER_MINUTE));
          const time = interval.minutes === 0
            ? timeOf(f.session, 0)
            : timeOf(f.session, OPEN_MINUTE + Math.floor(minute / span) * span);
          return {
            time,
            position: f.side > 0 ? 'belowBar' : 'aboveBar',
            shape: f.side > 0 ? 'arrowUp' : 'arrowDown',
            color: theme.dark ? theme.accent : theme.ink,
          };
        })
        .filter((m, i, list) => (m.time as number) >= first && list.findIndex((o) => o.time === m.time && o.shape === m.shape) === i)
        .sort((a, b) => (a.time as number) - (b.time as number));
      d.markers.setMarkers(markers);
    };
    draw();
    return client.subscribe(draw);
  }, [client, interval, theme, t]);

  return (
    <section className="chart panel">
      <header>
        <div className="segmented" role="group">
          {INTERVALS.map((i) => (
            <button key={i.label} aria-pressed={i === interval} onClick={() => setInterval(i)}>
              {i.label}
            </button>
          ))}
        </div>
        <p className="chart-readout">
          {hover ? (
            <>
              <span>{t.open} <b>{hover.open.toFixed(2)}</b></span>
              <span>{t.high} <b>{hover.high.toFixed(2)}</b></span>
              <span>{t.low} <b>{hover.low.toFixed(2)}</b></span>
              <span>{t.price} <b>{hover.close.toFixed(2)}</b></span>
              <span>{t.volume} <b>{shares(hover.volume)}</b></span>
            </>
          ) : (
            interval.minutes > 0 && (
              <span className="key-average">
                {t.average} <b>{price(client.frame!.quotes.find((q) => q.symbol === symbol)!.vwap, symbol)}</b>
              </span>
            )
          )}
        </p>
      </header>
      <div ref={box} className="chart-box" />
    </section>
  );
}
