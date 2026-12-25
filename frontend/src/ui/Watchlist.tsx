import type { Quote } from '../market/protocol';
import { change, direction, instrument, price } from './format';
import { useLanguage, useText } from './text';

const [WIDTH, HEIGHT] = [64, 24];

function Spark({ quote }: { quote: Quote }) {
  const values = [quote.previousClose, ...quote.spark];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const y = (v: number) => HEIGHT - 2 - ((v - low) / Math.max(1, high - low)) * (HEIGHT - 4);
  const x = (i: number) => (i / Math.max(1, quote.spark.length - 1)) * WIDTH;
  return (
    <svg className="spark" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <line x1="0" x2={WIDTH} y1={y(quote.previousClose)} y2={y(quote.previousClose)} />
      <polyline points={quote.spark.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} />
    </svg>
  );
}

interface Props {
  quotes: Quote[];
  selected: string;
  onSelect: (symbol: string) => void;
}

export function Watchlist({ quotes, selected, onSelect }: Props) {
  const t = useText();
  const language = useLanguage();
  return (
    <nav className="watchlist panel" aria-label={t.companies}>
      {quotes.map((q) => {
        const moved = q.last / q.previousClose - 1;
        const { name, nameAm } = instrument(q.symbol);
        return (
          <button
            key={q.symbol}
            type="button"
            className={direction(moved)}
            aria-current={q.symbol === selected}
            onClick={() => onSelect(q.symbol)}
          >
            <b>{q.symbol}</b>
            <small>{language === 'am' ? nameAm : name}</small>
            <Spark quote={q} />
            <span>{price(q.last, q.symbol)}</span>
            <em>{change(moved)}</em>
          </button>
        );
      })}
    </nav>
  );
}
