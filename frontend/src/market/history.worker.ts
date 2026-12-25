import { SESSION_TICKS } from './clock';
import type { HistoryReply, HistoryRequest } from './protocol';
import { Session, type Candle } from './session';

const MINUTE_DAYS = 5;
const DAILY_CANDLES = 60;

function candles(index: number, number: number): Candle[] {
  const session = new Session(index, number);
  session.advanceTo(SESSION_TICKS);
  return session.candles;
}

function wholeDay(minutes: Candle[]): Candle {
  return {
    open: minutes[0]!.open,
    high: Math.max(...minutes.map((c) => c.high)),
    low: Math.min(...minutes.map((c) => c.low)),
    close: minutes[minutes.length - 1]!.close,
    volume: minutes.reduce((sum, c) => sum + c.volume, 0),
  };
}

/** Re-runs past sessions; they come out exactly as they traded live. */
self.onmessage = ({ data }: MessageEvent<HistoryRequest>) => {
  const reply = (message: HistoryReply) => self.postMessage(message);
  const days: Candle[][] = [];
  for (let s = data.session - MINUTE_DAYS; s < data.session; s++) days.push(candles(data.index, s));
  reply({ ...data, kind: 'minutes', days });

  const daily: Candle[] = [];
  for (let s = data.session - DAILY_CANDLES; s < data.session - MINUTE_DAYS; s++) {
    daily.push(wholeDay(candles(data.index, s)));
  }
  reply({ ...data, kind: 'days', candles: [...daily, ...days.map(wholeDay)] });
};
