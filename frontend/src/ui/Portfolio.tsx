import { useState } from 'react';
import { STARTING_CASH } from '../account/broker';
import type { MarketClient } from '../market/client';
import type { Frame } from '../market/protocol';
import { EquityLine } from './EquityLine';
import { birr, change, direction, gain, instrument, price, shares, tickTime } from './format';
import { useText } from './text';

type Tab = 'positions' | 'orders' | 'fills';

interface Props {
  client: MarketClient;
  frame: Frame;
  onSelect: (symbol: string) => void;
}

export function Portfolio({ client, frame, onSelect }: Props) {
  const t = useText();
  const [tab, setTab] = useState<Tab>('positions');
  const { account, equity } = frame.view;
  const today = equity - account.dayStart.equity;
  const overall = equity - STARTING_CASH;
  const positions = Object.entries(account.positions);
  const counts: Record<Tab, number> = {
    positions: positions.length,
    orders: account.orders.length,
    fills: account.fills.length,
  };
  const empty = { positions: t.noPositions, orders: t.noOrders, fills: t.noFills }[tab];
  const side = (s: 1 | -1) => <span className={s > 0 ? 'up' : 'down'}>{s > 0 ? t.buy : t.sell}</span>;
  const name = (symbol: string) => (
    <button type="button" className="link" onClick={() => onSelect(symbol)}>
      {symbol}
    </button>
  );

  return (
    <section className="portfolio">
      <header>
        <h2>{t.portfolio}</h2>
        <button type="button" className="link" onClick={() => confirm(t.startOverConfirm) && client.reset()}>
          {t.startOver}
        </button>
      </header>
      <div className="worth">
        <p>
          <span>{t.worth}</span>
          <strong>{birr(equity)}</strong>
        </p>
        <dl>
          <div>
            <dt>{t.today}</dt>
            <dd className={direction(today)}>
              {gain(today)} ({change(today / account.dayStart.equity)})
            </dd>
          </div>
          <div>
            <dt>{t.overall}</dt>
            <dd className={direction(overall)}>
              {gain(overall)} ({change(overall / STARTING_CASH)})
            </dd>
          </div>
          <div>
            <dt>{t.cash}</dt>
            <dd>{birr(account.cash)}</dd>
          </div>
          <div>
            <dt>{t.fees}</dt>
            <dd>{birr(account.fees)}</dd>
          </div>
        </dl>
        <EquityLine points={account.equity} now={equity} />
      </div>
      <div className="segmented" role="tablist">
        {(['positions', 'orders', 'fills'] as const).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {t[id]} {counts[id] > 0 && counts[id]}
          </button>
        ))}
      </div>
      {counts[tab] === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <div className="scroll">
          <table>
            {tab === 'positions' && (
              <>
                <thead>
                  <tr>
                    <th>{t.company}</th>
                    <th>{t.quantity}</th>
                    <th>{t.cost}</th>
                    <th>{t.price}</th>
                    <th>{t.value}</th>
                    <th>{t.profit}</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map(([symbol, { qty, cost }]) => {
                    const { last } = frame.quotes.find((q) => q.symbol === symbol)!;
                    const value = qty * last * instrument(symbol).tick;
                    return (
                      <tr key={symbol}>
                        <td>{name(symbol)}</td>
                        <td>{shares(qty)}</td>
                        <td>{birr(cost / qty)}</td>
                        <td>{price(last, symbol)}</td>
                        <td>{birr(value)}</td>
                        <td className={direction(value - cost)}>
                          {gain(value - cost)} ({change(value / cost - 1)})
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </>
            )}
            {tab === 'orders' && (
              <>
                <thead>
                  <tr>
                    <th>{t.company}</th>
                    <th>
                      {t.buy} / {t.sell}
                    </th>
                    <th>{t.waiting}</th>
                    <th>{t.price}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {account.orders.map((o) => (
                    <tr key={o.id}>
                      <td>{name(o.symbol)}</td>
                      <td>{side(o.side)}</td>
                      <td>
                        {shares(o.filled)} / {shares(o.qty)}
                      </td>
                      <td>{o.isMarket ? t.marketOrder : price(o.limit, o.symbol)}</td>
                      <td>
                        <button type="button" className="link" onClick={() => client.cancel(o.id)}>
                          {t.cancel}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}
            {tab === 'fills' && (
              <>
                <thead>
                  <tr>
                    <th>{t.company}</th>
                    <th>
                      {t.buy} / {t.sell}
                    </th>
                    <th>{t.quantity}</th>
                    <th>{t.price}</th>
                    <th>{t.time}</th>
                  </tr>
                </thead>
                <tbody>
                  {account.fills.slice(0, 40).map((f) => (
                    <tr key={f.id}>
                      <td>{name(f.symbol)}</td>
                      <td>{side(f.side)}</td>
                      <td>{shares(f.qty)}</td>
                      <td>{price(f.price, f.symbol)}</td>
                      <td>
                        #{f.session} {tickTime(f.tick)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}
          </table>
        </div>
      )}
    </section>
  );
}
