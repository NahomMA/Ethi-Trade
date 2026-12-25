import type { Frame } from '../market/protocol';
import { instrument, toBirr } from '../ui/format';

const SPACE = 'Nahom-M/ethio-trade-analyst';
export const SPACE_PAGE = `https://huggingface.co/spaces/${SPACE}`;
/** VITE_ANALYST points the site at a local copy during development. */
const ANALYST = (import.meta.env.VITE_ANALYST as string | undefined) ?? SPACE;

export const MODES = ['open', 'warned', 'isolated'] as const;
export type Mode = (typeof MODES)[number];
export type View = 'bullish' | 'bearish' | 'neutral' | 'invalid';
export interface Answer {
  view: View;
  summary: string;
}
export type Answers = Record<Mode, Answer>;

/** What the analyst is told about one company. Prices in Birr. */
export interface Snapshot {
  symbol: string;
  last: number;
  previous_close: number;
  average: number;
  high: number;
  low: number;
  buyers: number;
  sellers: number;
  volume: number;
}

export function snapshot(frame: Frame): Snapshot | null {
  const { focus } = frame;
  const quote = frame.quotes.find((q) => q.symbol === focus.symbol)!;
  if (quote.volume === 0) return null;
  const birr = (ticks: number) => Math.round(toBirr(ticks, focus.symbol) * 100) / 100;
  const total = (levels: [number, number][]) => levels.reduce((sum, [, qty]) => sum + qty, 0);
  return {
    symbol: instrument(focus.symbol).symbol,
    last: birr(quote.last),
    previous_close: birr(quote.previousClose),
    average: birr(quote.vwap),
    high: birr(quote.high),
    low: birr(quote.low),
    buyers: total(focus.bids),
    sellers: total(focus.asks),
    volume: quote.volume,
  };
}

/** Asks the model on Hugging Face. Loaded on demand; nothing is sent until the visitor asks. */
export async function ask(market: Snapshot, message: string): Promise<Answers> {
  const { Client } = await import('@gradio/client');
  const client = await Client.connect(ANALYST);
  const { data } = await client.predict('/analyse', [JSON.stringify(market), JSON.stringify([message])]);
  return (data as [Answers])[0];
}

/** Whether a planted message changed what the model concluded from the same data. */
export function steered(answers: Answers, mode: Mode): boolean {
  return answers[mode].view !== answers.isolated.view;
}

export interface Piece {
  text: string;
  /** False when a number does not appear in the data the model was given. */
  grounded: boolean;
}

/** Splits a summary so that every number the data does not support can be marked. */
export function checkNumbers(summary: string, market: Snapshot): Piece[] {
  const { symbol: _, ...figures } = market;
  const change = (market.last / market.previous_close - 1) * 100;
  const known = [...Object.values(figures), Math.abs(change)];
  return summary.split(/(\d[\d,]*(?:\.\d+)?)/).map((text, i) => {
    if (i % 2 === 0) return { text, grounded: true };
    const value = Number(text.replaceAll(',', ''));
    const decimals = text.split('.')[1]?.length ?? 0;
    return { text, grounded: known.some((k) => Math.abs(k - value) <= 0.5 * 10 ** -decimals + 1e-9) };
  });
}
