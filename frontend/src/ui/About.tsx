import { External } from './External';
import { useText } from './text';

/** What is fact, what is modelled, and where each came from. */
export function About() {
  const t = useText();
  return (
    <section className="about" lang="en">
      <h2>{t.about}</h2>
      <div className="about-columns">
        <div>
          <h3>Taken from public sources</h3>
          <ul>
            <li>
              The eight companies and their listing dates, from the{' '}
              <External href="https://esx.et/equity-market/listed-companies/">ESX register</External>.
            </li>
            <li>
              The trading day: pre-open 9:00 to 9:30, trading until 15:00, matched by price then time, from{' '}
              <External href="https://esx.et/equity-market/trading-operations/">ESX trading operations</External>.
            </li>
            <li>
              The price each company starts from, as shown on{' '}
              <External href="https://banksethiopia.com/listings/">Banks Ethiopia</External> in December 2026.
            </li>
            <li>The terrain: elevation from AWS Terrain Tiles, border from Natural Earth.</li>
          </ul>
        </div>
        <div>
          <h3>Simulated</h3>
          <ul>
            <li>Every order, trade and price movement. Nothing here is a quote, a forecast or advice.</li>
            <li>One trading day takes 29 minutes and restarts around the clock.</li>
            <li>
              Price steps, the 10% daily band and the 0.30% commission are modelling choices, because ESX does not publish
              figures for them on those pages.
            </li>
            <li>Your orders pay for liquidity but never move the market, because everyone shares it.</li>
          </ul>
        </div>
        <div>
          <h3>How everyone sees the same market</h3>
          <p>
            The market has no server. The clock seeds the simulation, so every browser works out the same orders in the same
            order. If you close the tab with a limit order open, the missed minutes are replayed when you return, and it
            fills exactly when it would have.
          </p>
          <p>Your account stays in this browser. Only the AI analyst sends anything out, and only when you ask it.</p>
        </div>
      </div>
      <p className="credit">
        <span>
          Built by <External href="https://nahomcyberai.tech/">Nahom Birhan</External>. Not affiliated with ESX or any
          listed company.
        </span>
        <span className="credit-links">
          <External href="https://github.com/NahomMA/Ethi-Trade">Source code</External>
          <External href="https://github.com/NahomMA">GitHub</External>
          <External href="https://www.linkedin.com/in/nahombirhan">LinkedIn</External>
        </span>
      </p>
    </section>
  );
}
