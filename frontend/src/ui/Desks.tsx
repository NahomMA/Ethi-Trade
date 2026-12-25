import { DESKS } from '../market/desks';
import type { Frame } from '../market/protocol';
import { direction, gain } from './format';
import { useLanguage, useText } from './text';

export function Desks({ frame }: { frame: Frame }) {
  const t = useText();
  const language = useLanguage();
  const { account, equity } = frame.view;
  const standings = [
    ...DESKS.map((desk, i) => ({
      name: language === 'am' ? desk.nameAm : desk.name,
      role: language === 'am' ? desk.roleAm : desk.role,
      pnl: frame.desks[i]!.pnl * 100,
      you: false,
    })),
    { name: t.you, role: '', pnl: equity - account.dayStart.equity, you: true },
  ].sort((a, b) => b.pnl - a.pnl);
  const widest = Math.max(1, ...standings.map((s) => Math.abs(s.pnl)));
  return (
    <section className="desks">
      <h2>{t.desks}</h2>
      <p>{t.desksIntro}</p>
      <ol>
        {standings.map((s) => (
          <li key={s.name} data-you={s.you || undefined}>
            <div>
              <b>{s.name}</b>
              <small>{s.role}</small>
            </div>
            <span className={`bar ${direction(s.pnl)}`}>
              <i style={{ width: `${(Math.abs(s.pnl) / widest) * 50}%` }} />
            </span>
            <span className={direction(s.pnl)}>{gain(s.pnl)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
