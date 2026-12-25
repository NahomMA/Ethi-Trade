/**
 * Maps wall-clock time onto a trading session, identically for every visitor.
 *
 * ESX runs a pre-open from 9:00 to 9:30 and continuous trading from 9:30 to
 * 15:00 EAT (esx.et/equity-market/trading-operations). That day is replayed
 * here in 29 minutes, around the clock.
 */
export const TICK_MS = 250;
export const PREOPEN_TICKS = 240;
export const OPEN_TICKS = 6600;
export const CLOSED_TICKS = 120;
export const CLOSE_TICK = PREOPEN_TICKS + OPEN_TICKS;
export const SESSION_TICKS = CLOSE_TICK + CLOSED_TICKS;
export const TICKS_PER_MINUTE = 20;
export const SESSION_MINUTES = OPEN_TICKS / TICKS_PER_MINUTE;

const GENESIS_MS = Date.UTC(2026, 10, 1);
const SESSION_MS = SESSION_TICKS * TICK_MS;
const PREOPEN_AT = 9 * 60;
const OPEN_AT = 9 * 60 + 30;

export type Phase = 'preopen' | 'open' | 'closed';

export interface Moment {
  session: number;
  tick: number;
}

export function locate(nowMs: number): Moment {
  const elapsed = Math.max(0, nowMs - GENESIS_MS);
  const session = Math.floor(elapsed / SESSION_MS);
  return { session, tick: Math.floor((elapsed - session * SESSION_MS) / TICK_MS) };
}

export function phaseAt(tick: number): Phase {
  if (tick < PREOPEN_TICKS) return 'preopen';
  return tick < CLOSE_TICK ? 'open' : 'closed';
}

/** Minutes after midnight, East Africa Time, on the simulated trading day. */
export function marketMinutes(tick: number): number {
  if (tick < PREOPEN_TICKS) {
    return PREOPEN_AT + ((OPEN_AT - PREOPEN_AT) * tick) / PREOPEN_TICKS;
  }
  return OPEN_AT + Math.min(tick - PREOPEN_TICKS, OPEN_TICKS) / TICKS_PER_MINUTE;
}

/** Real seconds until the current phase ends. */
export function secondsLeft(tick: number): number {
  const end = tick < PREOPEN_TICKS ? PREOPEN_TICKS : tick < CLOSE_TICK ? CLOSE_TICK : SESSION_TICKS;
  return Math.ceil(((end - tick) * TICK_MS) / 1000);
}
