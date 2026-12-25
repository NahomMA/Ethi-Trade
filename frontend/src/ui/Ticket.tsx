import { useEffect, useState, type FormEvent } from 'react';
import { FEE_RATE, type OrderResult } from '../account/broker';
import type { Side } from '../market/book';
import { phaseAt } from '../market/clock';
import type { MarketClient } from '../market/client';
import type { Frame } from '../market/protocol';
import { birr, instrument, shares } from './format';
import { useText } from './text';

const FRACTIONS = [0.25, 0.5, 1];

interface Props {
  client: MarketClient;
  frame: Frame;
  /** A price clicked in the order book. */
  picked: { price: number; at: number } | null;
}

export function Ticket({ client, frame, picked }: Props) {
  const t = useText();
  const { symbol, bids, asks } = frame.focus;
  const { tick, lot } = instrument(symbol);
  const { account, buyingPower } = frame.view;
  const quote = frame.quotes.find((q) => q.symbol === symbol)!;
  const [side, setSide] = useState<Side>(1);
  const [isLimit, setIsLimit] = useState(false);
  const [quantity, setQuantity] = useState(String(lot));
  const [limitText, setLimitText] = useState(() => ((quote.last * tick) / 100).toFixed(2));
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!picked) return;
    setIsLimit(true);
    setLimitText(((picked.price * tick) / 100).toFixed(2));
  }, [picked, tick]);

  const qty = Number(quantity);
  const limit = Math.round((Number(limitText) * 100) / tick);
  const touch = (side > 0 ? asks : bids)[0]?.[0] ?? quote.last;
  const at = isLimit ? limit : touch;
  const gross = qty * at * tick;
  const fee = gross * FEE_RATE;
  const held = account.positions[symbol]?.qty ?? 0;
  const most = side > 0 ? Math.floor(buyingPower / (at * tick * (1 + FEE_RATE))) : held;

  const describe = (result: OrderResult): { good: boolean; text: string } => {
    if (!result.ok) return { good: false, text: t.rejected[result.reason] };
    const [done, total] = [shares(result.filled), shares(qty)];
    if (result.filled === qty) return { good: true, text: t.filled(done, symbol) };
    if (phaseAt(frame.moment.tick) === 'preopen') return { good: true, text: t.queued };
    if (result.filled === 0) return { good: true, text: t.resting };
    return { good: true, text: isLimit ? t.partly(done, total) : t.short(done, total) };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(describe(await client.order({ symbol, side, qty, limit: isLimit ? limit : null })));
  };

  return (
    <form className="ticket panel" data-side={side > 0 ? 'buy' : 'sell'} onSubmit={submit}>
      <div className="segmented segmented--side" role="group">
        <button type="button" aria-pressed={side > 0} onClick={() => setSide(1)}>
          {t.buy}
        </button>
        <button type="button" aria-pressed={side < 0} onClick={() => setSide(-1)}>
          {t.sell}
        </button>
      </div>
      <div className="segmented" role="group">
        <button type="button" aria-pressed={!isLimit} onClick={() => setIsLimit(false)}>
          {t.marketOrder}
        </button>
        <button type="button" aria-pressed={isLimit} onClick={() => setIsLimit(true)}>
          {t.limitOrder}
        </button>
      </div>
      <label>
        {t.quantity}
        <input type="number" inputMode="numeric" min="1" step="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </label>
      <div className="fractions">
        {FRACTIONS.map((f) => (
          <button key={f} type="button" disabled={most < 1} onClick={() => setQuantity(String(Math.max(1, Math.floor(most * f * (isLimit || side < 0 ? 1 : 0.99)))))}>
            {f === 1 ? t.max : `${f * 100}%`}
          </button>
        ))}
      </div>
      {isLimit && (
        <label>
          {t.limitPrice}
          <input type="number" inputMode="decimal" step={tick / 100} required value={limitText} onChange={(e) => setLimitText(e.target.value)} />
        </label>
      )}
      <dl>
        <div>
          <dt>{t.fee}</dt>
          <dd>{Number.isFinite(fee) ? birr(fee) : '–'}</dd>
        </div>
        <div className="total">
          <dt>{t.estimate}</dt>
          <dd>{Number.isFinite(gross) ? birr(gross + side * fee) : '–'}</dd>
        </div>
        <div>
          <dt>{side > 0 ? t.buyingPower : t.held}</dt>
          <dd>{side > 0 ? birr(buyingPower) : shares(held)}</dd>
        </div>
      </dl>
      <button type="submit" className="submit">
        {(side > 0 ? t.buyAction : t.sellAction)(shares(qty || 0), symbol)}
      </button>
      <p className="ticket-message" role="status" data-good={message?.good}>
        {message?.text}
      </p>
    </form>
  );
}
