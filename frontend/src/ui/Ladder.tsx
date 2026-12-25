import type { Frame, Level } from '../market/protocol';
import { price, shares } from './format';
import { useText } from './text';

const SHOWN = 10;

interface Props {
  frame: Frame;
  onPick: (price: number) => void;
}

export function Ladder({ frame, onPick }: Props) {
  const t = useText();
  const { symbol, bids, asks, indicative } = frame.focus;
  const own = new Set(frame.view.account.orders.filter((o) => o.symbol === symbol).map((o) => o.limit));
  const largest = Math.max(1, ...[...bids.slice(0, SHOWN), ...asks.slice(0, SHOWN)].map(([, qty]) => qty));
  const row = ([at, qty]: Level, side: 'up' | 'down') => (
    <button key={at} type="button" className={side} data-own={own.has(at) || undefined} onClick={() => onPick(at)}>
      <i style={{ transform: `scaleX(${qty / largest})` }} />
      <span>{price(at, symbol)}</span>
      <b>{shares(qty)}</b>
    </button>
  );
  const spread = bids[0] && asks[0] ? asks[0][0] - bids[0][0] : null;
  return (
    <section className="ladder panel">
      <h2>{t.orderBook}</h2>
      <div className="ladder-side ladder-side--asks">{asks.slice(0, SHOWN).toReversed().map((l) => row(l, 'down'))}</div>
      <p className="ladder-middle">
        {indicative ? (
          <>
            {t.auctionPrice} <b>{price(indicative.price, symbol)}</b>
          </>
        ) : (
          <>
            {t.spread} <b>{spread === null ? '–' : price(spread, symbol)}</b>
          </>
        )}
      </p>
      <div className="ladder-side">{bids.slice(0, SHOWN).map((l) => row(l, 'up'))}</div>
    </section>
  );
}
