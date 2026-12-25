import { BUY, SELL } from './book';
import type { Session } from './session';

/** Price bins across one row of the order-book landscape. */
export const BINS = 128;
/** Rows kept, newest last. */
export const ROWS = 160;
export const TICKS_PER_ROW = 2;
/** Values per bin: shares available from the mid out to here, and shares resting here. */
export const CHANNELS = 2;

export interface DepthRow {
  /** Absolute bin number at the centre of the row. */
  centre: number;
  /** Mid price in bins, fractional. */
  mid: number;
  cells: Float32Array;
}

export function binTicks(previousClose: number): number {
  return Math.max(1, Math.round((previousClose * 0.03) / BINS));
}

/** Snapshot of how much you could trade, price by price, on each side of the mid. */
export function depthRow(session: Session): DepthRow {
  const { book } = session;
  const width = binTicks(session.previousClose);
  const mid = session.mid / width;
  const centre = Math.floor(mid);
  const first = centre - BINS / 2;
  const cells = new Float32Array(BINS * CHANNELS);
  const accumulate = (side: 1 | -1, from: number, step: number) => {
    let total = 0;
    for (let bin = from; bin >= 0 && bin < BINS; bin += step) {
      let resting = 0;
      for (let p = 0; p < width; p++) resting += book.depthAt(side, (first + bin) * width + p);
      total += resting;
      const at = bin * CHANNELS;
      cells[at] = Math.max(cells[at]!, total);
      cells[at + 1]! += resting;
    }
  };
  accumulate(BUY, BINS - 1, -1);
  accumulate(SELL, 0, 1);
  return { centre, mid, cells };
}

/** The most recent rows for one instrument. */
export class DepthHistory {
  readonly rows: DepthRow[] = [];

  record(session: Session): DepthRow | null {
    if (session.tick % TICKS_PER_ROW !== 0) return null;
    const row = depthRow(session);
    this.rows.push(row);
    if (this.rows.length > ROWS) this.rows.shift();
    return row;
  }
}
