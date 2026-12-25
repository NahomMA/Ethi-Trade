import { External } from './External';
import { useText, type Text } from './text';

const SOURCES: Record<keyof Text['about']['real'], string[][]> = {
  companies: [['ESX register', 'https://esx.et/equity-market/listed-companies/']],
  rules: [['ESX trading operations', 'https://esx.et/equity-market/trading-operations/']],
  prices: [['Banks Ethiopia', 'https://banksethiopia.com/listings/']],
  terrain: [
    ['AWS Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/'],
    ['Natural Earth', 'https://www.naturalearthdata.com/'],
  ],
};

/** What is fact, what is modelled, and where each came from. */
export function About() {
  const { about } = useText();
  return (
    <>
      <section className="about">
        <h2>{about.title}</h2>
        <div className="facts">
          <h3>{about.realTitle}</h3>
          <dl>
            {(Object.keys(SOURCES) as (keyof typeof SOURCES)[]).map((id) => (
              <div key={id}>
                <dt>{about.real[id].term}</dt>
                <dd>
                  {about.real[id].detail}
                  <small>
                    {SOURCES[id].map(([name, href]) => (
                      <External key={name} href={href!}>
                        {name}
                      </External>
                    ))}
                  </small>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="facts">
          <h3>{about.simulatedTitle}</h3>
          <dl>
            {about.simulated.map(({ term, detail }) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <ul className="promises">
          {about.promises.map(({ term, detail }) => (
            <li key={term}>
              <h3>{term}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <footer className="credit">
        <span>
          {about.builtBy} <External href="https://nahomcyberai.tech/">Nahom Birhan</External>. {about.unaffiliated}
        </span>
        <span className="credit-links">
          <External href="https://github.com/NahomMA/Ethi-Trade">{about.source}</External>
          <External href="https://github.com/NahomMA">GitHub</External>
          <External href="https://www.linkedin.com/in/nahombirhan">LinkedIn</External>
        </span>
      </footer>
    </>
  );
}
