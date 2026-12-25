import { OPEN_TICKS } from './clock';
import { INSTRUMENTS } from './instruments';
import { clamp, createRng, exp, gaussian, hash, type Rng } from './rng';

const MARKET = 101;
const REVERSION = 0.04;
const JUMPS_PER_SESSION = 4;

/** Log distance of each session's close from the anchor price, per instrument. */
const closes: number[][] = INSTRUMENTS.map(() => [0]);

function sessionShock(stream: number, session: number): number {
  return gaussian(createRng(hash(stream, session, 7)));
}

/** Volatility regime shared by the whole market: quiet spells and rough ones. */
function regime(session: number): number {
  let sum = 0;
  let weight = 1;
  for (let back = 0; back < 12; back++) {
    const z = sessionShock(MARKET + 1, session - back);
    sum += weight * z * z;
    weight *= 0.82;
  }
  return Math.sqrt(0.4 + 0.6 * (sum / 5.04));
}

/** Log distance from anchor at the close of the session before `session`. */
export function previousClose(index: number, session: number): number {
  const path = closes[index]!;
  const { volatility, beta } = INSTRUMENTS[index]!;
  const own = Math.sqrt(1 - beta * beta);
  for (let s = path.length - 1; s < session; s++) {
    const shock = beta * sessionShock(MARKET, s) + own * sessionShock(index, s);
    path.push(path[s]! * (1 - REVERSION) + volatility * regime(s) * shock);
  }
  return path[session]!;
}

/** Busy open, quiet lunch, busy close. */
export function activityCurve(t: number): number {
  const x = (2 * t) / OPEN_TICKS - 1;
  return 0.6 + 1.1 * x * x * x * x + 0.3 * x * x;
}

/** Mean-reverting log-volatility: the source of volatility clustering. */
function volatilityPath(rng: Rng): Float64Array {
  const out = new Float64Array(OPEN_TICKS);
  let fast = 0;
  let slow = 0;
  for (let t = 0; t < OPEN_TICKS; t++) {
    fast = fast * 0.99 + 0.06 * gaussian(rng);
    slow = slow * 0.999 + 0.018 * gaussian(rng);
    out[t] = exp(fast + slow - 0.17);
  }
  return out;
}

export interface FairPath {
  /** Fair value in Birr after each tick of continuous trading. */
  value: Float64Array;
  volatility: Float64Array;
  previousClose: number;
  close: number;
}

/**
 * Fair value through one session: correlated noise with clustered volatility
 * and occasional jumps, bridged so it ends exactly on the session's close.
 */
export function fairPath(index: number, session: number): FairPath {
  const { anchor, volatility, beta } = INSTRUMENTS[index]!;
  const start = previousClose(index, session);
  const end = previousClose(index, session + 1);
  const rng = createRng(hash(index, session, 11));
  const market = createRng(hash(MARKET, session, 11));
  const vol = volatilityPath(createRng(hash(index, session, 13)));
  const own = Math.sqrt(1 - beta * beta);
  const step = (volatility * regime(session)) / Math.sqrt(OPEN_TICKS);

  const walk = new Float64Array(OPEN_TICKS);
  let w = 0;
  for (let t = 0; t < OPEN_TICKS; t++) {
    const shock = beta * gaussian(market) + own * gaussian(rng);
    w += step * vol[t]! * Math.sqrt(activityCurve(t)) * shock;
    if (rng() < JUMPS_PER_SESSION / OPEN_TICKS) w += 0.3 * volatility * gaussian(rng);
    walk[t] = w;
  }

  const open = start + 0.2 * (end - start) + 0.25 * volatility * gaussian(rng);
  const drift = end - open - w;
  const value = new Float64Array(OPEN_TICKS);
  for (let t = 0; t < OPEN_TICKS; t++) {
    const log = open + walk[t]! + (drift * (t + 1)) / OPEN_TICKS;
    value[t] = anchor * exp(clamp(log, start - 0.09, start + 0.09));
  }
  return { value, volatility: vol, previousClose: anchor * exp(start), close: value[OPEN_TICKS - 1]! };
}
