import { marketMinutes, phaseAt, secondsLeft } from '../market/clock';
import type { Frame } from '../market/protocol';
import { change, clockText, direction, ethiopianTime } from './format';
import { useLanguage, useText } from './text';
import { THEMES, type Theme } from './themes';

interface Props {
  frame: Frame | null;
  theme: Theme;
  onTheme: (id: string) => void;
  onLanguage: () => void;
}

export function TopBar({ frame, theme, onTheme, onLanguage }: Props) {
  const t = useText();
  const language = useLanguage();
  const phase = frame && phaseAt(frame.moment.tick);
  const left = frame ? secondsLeft(frame.moment.tick) : 0;
  const minutes = frame ? marketMinutes(frame.moment.tick) : 0;

  return (
    <header className="topbar">
      <a className="brand" href="#" aria-label={t.home}>
        <span lang="am">ኢትዮ ትሬድ</span>
      </a>
      <p className="notice">{t.simulated}</p>
      {frame && phase && (
        <dl className="vitals">
          <div>
            <dt>{t.index}</dt>
            <dd>
              {frame.index.toFixed(2)} <span className={direction(frame.indexChange)}>{change(frame.indexChange)}</span>
            </dd>
          </div>
          <div>
            <dt>
              {t.session} {frame.moment.session}
            </dt>
            <dd>{language === 'am' ? ethiopianTime(minutes) : `${clockText(minutes)} EAT`}</dd>
          </div>
          <div className="phase" data-phase={phase}>
            <dt>{t.phase[phase]}</dt>
            <dd>
              {t.until[phase]} {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
            </dd>
          </div>
        </dl>
      )}
      <fieldset className="palettes">
        <legend>{t.palette}</legend>
        {THEMES.map((option) => {
          const name = language === 'am' ? option.nameAm : option.name;
          return (
            <button
              key={option.id}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={option.id === theme.id}
              onClick={() => onTheme(option.id)}
              style={{ background: `conic-gradient(from 45deg, ${option.ground} 0 50%, ${option.up} 0 67%, ${option.accent} 0 84%, ${option.down} 0)` }}
            />
          );
        })}
      </fieldset>
      <button type="button" className="language" lang={language === 'en' ? 'am' : 'en'} onClick={onLanguage}>
        {t.language}
      </button>
    </header>
  );
}
