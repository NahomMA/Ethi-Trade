import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { MarketClient } from '../market/client';
import { SYMBOLS } from '../market/instruments';
import type { Shape } from '../scene/stage';
import { About } from './About';
import { Analyst } from './Analyst';
import { Desks } from './Desks';
import { Hero } from './Hero';
import { Ladder } from './Ladder';
import { Portfolio } from './Portfolio';
import { PriceChart } from './PriceChart';
import { StageHeading } from './StageHeading';
import { StageView } from './StageView';
import { Tape } from './Tape';
import { LanguageContext, type Language } from './text';
import { applyTheme, THEMES } from './themes';
import { Ticket } from './Ticket';
import { TopBar } from './TopBar';
import { useStored } from './useStored';
import { Watchlist } from './Watchlist';

export const symbolInAddress = () => {
  const symbol = location.hash.slice(1).toUpperCase();
  return SYMBOLS.includes(symbol) ? symbol : null;
};

export function App({ client }: { client: MarketClient }) {
  const frame = useSyncExternalStore(client.subscribe, client.snapshot);
  const [shape, setShape] = useState<Shape>(() => (symbolInAddress() ? 'book' : 'land'));
  const [language, setLanguage] = useStored<Language>('ethio-trade/language', ['en', 'am'], 'en');
  const [themeId, setThemeId] = useStored('ethio-trade/palette', THEMES.map((t) => t.id), THEMES[0]!.id);
  const [limit, setLimit] = useState<{ price: number; at: number } | null>(null);
  const stageWindow = useRef<HTMLDivElement>(null);
  const theme = useMemo(() => THEMES.find((t) => t.id === themeId)!, [themeId]);

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    const follow = () => {
      const symbol = symbolInAddress();
      if (symbol) client.select(symbol);
      setShape(symbol ? 'book' : 'land');
      setLimit(null);
      scrollTo({ top: 0 });
    };
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, [client]);

  const open = (symbol: string) => {
    location.hash = symbol;
  };

  return (
    <LanguageContext value={language}>
      <StageView client={client} shape={shape} theme={theme} windowRef={stageWindow} />
      <div className={`page page--${shape}`}>
        <TopBar
          frame={frame}
          theme={theme}
          onTheme={setThemeId}
          onLanguage={() => setLanguage(language === 'en' ? 'am' : 'en')}
        />
        {shape === 'land' && <Hero frame={frame} windowRef={stageWindow} onOpen={open} />}
        {shape === 'book' && frame && (
          <main>
            <div className="floor">
              <aside className="floor-left">
                <Watchlist quotes={frame.quotes} selected={frame.focus.symbol} onSelect={open} />
                <Tape symbol={frame.focus.symbol} trades={client.tape} />
              </aside>
              <div className="floor-stage">
                <StageHeading frame={frame} />
                <div ref={stageWindow} className="stage-window" />
              </div>
              <PriceChart client={client} theme={theme} />
              <aside className="floor-right">
                <Ticket key={frame.focus.symbol} client={client} frame={frame} picked={limit} />
                <Ladder frame={frame} onPick={(price) => setLimit({ price, at: Date.now() })} />
              </aside>
            </div>
            <div className="below">
              <Portfolio client={client} frame={frame} onSelect={open} />
              <Desks frame={frame} />
              <Analyst key={`analyst-${frame.focus.symbol}`} frame={frame} />
              <About />
            </div>
          </main>
        )}
      </div>
    </LanguageContext>
  );
}
