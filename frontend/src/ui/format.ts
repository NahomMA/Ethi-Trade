import { marketMinutes } from '../market/clock';
import { INSTRUMENTS, SYMBOLS, type Instrument } from '../market/instruments';

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export const instrument = (symbol: string): Instrument => INSTRUMENTS[SYMBOLS.indexOf(symbol)]!;

/** Ticks to Birr. */
export const toBirr = (ticks: number, symbol: string): number => (ticks * instrument(symbol).tick) / 100;

export const price = (ticks: number, symbol: string): string => money.format(toBirr(ticks, symbol));
export const birr = (santim: number): string => money.format(santim / 100);
export const shares = (qty: number): string => whole.format(qty);
export const short = (value: number): string => compact.format(value);

const signed = (value: number, text: string) => (value > 0 ? `+${text}` : value < 0 ? `−${text}` : text);
export const change = (ratio: number): string => {
  const rounded = Math.round(ratio * 10000) / 100;
  return signed(rounded, `${Math.abs(rounded).toFixed(2)}%`);
};
export const gain = (santim: number): string => signed(Math.round(santim), money.format(Math.abs(santim) / 100));

export const direction = (value: number): 'up' | 'down' | 'flat' =>
  value > 0 ? 'up' : value < 0 ? 'down' : 'flat';

const pad = (n: number) => String(n).padStart(2, '0');
export const clockText = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(Math.floor(minutes % 60))}`;
export const tickTime = (tick: number): string => clockText(marketMinutes(tick));

/** The Ethiopian clock counts from dawn, so 9:00 EAT is 3:00 in the morning. */
export function ethiopianTime(minutes: number): string {
  const hour = Math.floor(minutes / 60) - 6;
  return `${hour}:${pad(Math.floor(minutes % 60))} ${minutes < 12 * 60 ? 'ጠዋት' : 'ከሰዓት'}`;
}
