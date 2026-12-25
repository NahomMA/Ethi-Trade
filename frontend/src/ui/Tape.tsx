import type { Trade } from '../market/session';
import { price, shares, tickTime } from './format';
import { useText } from './text';

const SIDE = { '1': 'up', '-1': 'down', '0': 'flat' } as const;

export function Tape({ symbol, trades }: { symbol: string; trades: Trade[] }) {
  const t = useText();
  return (
    <section className="tape panel">
      <h2>{t.trades}</h2>
      <table>
        <thead>
          <tr>
            <th>{t.price}</th>
            <th>{t.quantity}</th>
            <th>{t.time}</th>
          </tr>
        </thead>
        <tbody>
          {trades.toReversed().map((trade, i) => (
            <tr key={trades.length - i}>
              <td className={SIDE[`${trade.side}`]}>{price(trade.price, symbol)}</td>
              <td>{shares(trade.qty)}</td>
              <td>{tickTime(trade.tick)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
