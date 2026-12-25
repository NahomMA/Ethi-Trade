import type { RefObject } from 'react';
import type { Frame } from '../market/protocol';
import { change, direction, instrument, price } from './format';
import { useLanguage, useText } from './text';

interface Props {
  frame: Frame | null;
  windowRef: RefObject<HTMLDivElement | null>;
  onOpen: (symbol: string) => void;
}

export function Hero({ frame, windowRef, onOpen }: Props) {
  const t = useText();
  const language = useLanguage();
  return (
    <main className="hero">
      <div ref={windowRef} className="stage-window" />
      <div className="hero-copy">
        <h1>{t.tagline}</h1>
        <p>{t.intro}</p>
        <button type="button" className="primary" onClick={() => onOpen('TELE')}>
          {t.enter}
        </button>
      </div>
      <ul className="hero-quotes">
        {frame?.quotes.map((q) => {
          const moved = q.last / q.previousClose - 1;
          const { name, nameAm } = instrument(q.symbol);
          return (
            <li key={q.symbol}>
              <a href={`#${q.symbol}`}>
                <span>{language === 'am' ? nameAm : name}</span>
                <b>{price(q.last, q.symbol)}</b>
                <em className={direction(moved)}>{change(moved)}</em>
              </a>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
