import { phaseAt } from '../market/clock';
import type { Frame } from '../market/protocol';
import { change, direction, instrument, price, shares } from './format';
import { useLanguage, useText } from './text';

export function StageHeading({ frame }: { frame: Frame }) {
  const t = useText();
  const language = useLanguage();
  const { symbol } = frame.focus;
  const quote = frame.quotes.find((q) => q.symbol === symbol)!;
  const { name, nameAm } = instrument(symbol);
  const moved = quote.last / quote.previousClose - 1;
  const auction = phaseAt(frame.moment.tick) === 'preopen';
  return (
    <div className="stage-heading">
      <div>
        <h1>{language === 'am' ? nameAm : name}</h1>
        <p className="last">
          {price(quote.last, symbol)} <span className={direction(moved)}>{change(moved)}</span>
        </p>
      </div>
      {auction ? (
        <p className="auction-hint">{t.auctionHint}</p>
      ) : (
        <dl>
          <div>
            <dt>{t.high}</dt>
            <dd>{quote.volume > 0 ? price(quote.high, symbol) : '–'}</dd>
          </div>
          <div>
            <dt>{t.low}</dt>
            <dd>{quote.volume > 0 ? price(quote.low, symbol) : '–'}</dd>
          </div>
          <div>
            <dt>{t.volume}</dt>
            <dd>{shares(quote.volume)}</dd>
          </div>
        </dl>
      )}
      <p className="wall wall--bids">{t.bids}</p>
      <p className="wall wall--asks">{t.asks}</p>
    </div>
  );
}
