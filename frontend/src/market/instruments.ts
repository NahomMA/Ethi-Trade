/**
 * The equities on the ESX register in December 2026.
 *
 * Listing dates: esx.et/equity-market/listed-companies. `anchor` is the last
 * price shown on banksethiopia.com/listings when read on 2026-12-25; the page
 * does not date its prices. Everything after `anchor` is a modelling choice of
 * this simulation, not an ESX rule or statistic.
 */
export interface Instrument {
  symbol: string;
  name: string;
  nameAm: string;
  sector: 'Telecom' | 'Banking' | 'Insurance';
  listed: string;
  /** Birr. */
  anchor: number;
  /** Price increment in santim (1/100 Birr). */
  tick: number;
  /** Typical order size in shares. */
  lot: number;
  /** Order-flow intensity relative to the busiest name. */
  activity: number;
  /** Standard deviation of one session's log return. */
  volatility: number;
  /** Exposure to the market-wide factor, 0 to 1. */
  beta: number;
}

const tickFor = (birr: number) => (birr < 500 ? 5 : birr < 1500 ? 10 : 25);

const REGISTER: readonly Omit<Instrument, 'tick'>[] = [
  { symbol: 'TELE', name: 'Ethio Telecom', nameAm: 'ኢትዮ ቴሌኮም', sector: 'Telecom', listed: '2026-05-26', anchor: 420, lot: 20, activity: 1, volatility: 0.019, beta: 0.65 },
  { symbol: 'AWAB', name: 'Awash Bank', nameAm: 'አዋሽ ባንክ', sector: 'Banking', listed: '2026-04-23', anchor: 2180, lot: 6, activity: 0.85, volatility: 0.016, beta: 0.7 },
  { symbol: 'BOAX', name: 'Bank of Abyssinia', nameAm: 'አቢሲንያ ባንክ', sector: 'Banking', listed: '2026-07-28', anchor: 1890, lot: 6, activity: 0.7, volatility: 0.017, beta: 0.65 },
  { symbol: 'WGBX', name: 'Wegagen Bank', nameAm: 'ወጋገን ባንክ', sector: 'Banking', listed: '2025-01-10', anchor: 1090, lot: 8, activity: 0.6, volatility: 0.015, beta: 0.6 },
  { symbol: 'GDAB', name: 'Gadaa Bank', nameAm: 'ገዳ ባንክ', sector: 'Banking', listed: '2025-06-13', anchor: 1050, lot: 6, activity: 0.45, volatility: 0.018, beta: 0.5 },
  { symbol: 'ABAYB', name: 'Abay Bank', nameAm: 'አባይ ባንክ', sector: 'Banking', listed: '2026-06-25', anchor: 1300, lot: 6, activity: 0.5, volatility: 0.016, beta: 0.55 },
  { symbol: 'SIDAX', name: 'Sidama Bank', nameAm: 'ሲዳማ ባንክ', sector: 'Banking', listed: '2026-09-28', anchor: 1300, lot: 5, activity: 0.4, volatility: 0.021, beta: 0.45 },
  { symbol: 'AWIN', name: 'Awash Insurance', nameAm: 'አዋሽ ኢንሹራንስ', sector: 'Insurance', listed: '2026-11-10', anchor: 1430, lot: 5, activity: 0.4, volatility: 0.02, beta: 0.45 },
];

export const INSTRUMENTS: readonly Instrument[] = REGISTER.map((i) => ({
  ...i,
  tick: tickFor(i.anchor),
}));

export const SYMBOLS = INSTRUMENTS.map((i) => i.symbol);

/** Orders further than this from the previous close are refused. */
export const PRICE_BAND = 0.1;
