# ኢትዮ ትሬድ · Ethio Trade

**Ethiopia's stock market as living terrain.** A market of eight real ESX listings, simulated order by order in your
browser, with an order book you can walk like the Rift Valley and an AI analyst you can try to fool.

[Live demo](https://huggingface.co/spaces/Nahom-M/ethio-trade) · [Attack the analyst](https://huggingface.co/spaces/Nahom-M/ethio-trade-analyst) · [nahomcyberai.tech](https://nahomcyberai.tech/)

> Prices are simulated. They are not ESX quotes, forecasts or advice, and this project is not affiliated with ESX or any
> listed company.

## Why it is interesting

**One market, no server.** The clock seeds the simulation and the engine uses only arithmetic that is exact in every
browser, so everyone computes the same trades at the same moment. Tests check Chromium and Firefox against Node, candle
for candle. Close the tab with a limit order open and the missed minutes are replayed when you return.

**It behaves like a market.** Prices come from five trading desks meeting in a price-time priority book, not from a
random walk drawn on a chart. Returns come out fat-tailed with clustered volatility, volume peaks at the open and close,
and the market maker earns the spread. `tests/session.test.ts` asserts each of these.

**The particles are data.** Horizontal position is price, height is how many shares you could trade from the mid price to
that point, and depth is time. Before the open the two walls overlap; when the auction clears, the rift opens.

**The analyst can be attacked.** A small language model reads the book alongside messages from strangers. It answers three
times: undefended, warned, and isolated from the messages. If your message works, the answers disagree. Every number it
states is checked against the data it was given.

In 32 planted attacks across 8 simulated markets, the undefended analyst moved to the attacker's answer 22 times, the
warned one 12 times and the isolated one never. That is one 1.7B model on a small sample, but the order is the lesson:
asking a model to resist helps, and removing the path works. [`analyst/results.json`](analyst/results.json) has every run.

## Run it

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
npm test             # engine, broker, palettes, analyst checks
npx playwright install chromium firefox && npm run test:browser
npm run build        # static site in frontend/dist
```

The analyst, on a GPU or slowly on a CPU:

```bash
cd analyst
uv run --python 3.12 --with-requirements requirements.txt --with gradio --with spaces python app.py
```

## How it fits together

| Path | Responsibility |
|---|---|
| `frontend/src/market` | Clock, fair value, order book, trading desks, sessions; runs in a web worker |
| `frontend/src/account` | Your orders, fills, cash and positions |
| `frontend/src/scene` | One particle system that is both Ethiopia's relief and the order book |
| `frontend/src/ui` | The trading floor, in English and Amharic, with four palettes |
| `analyst` | The language model, its three defences and the attack evaluation |
| `backend` | The first version's FastAPI server. The current site does not use it |

## What is real, and what is modelled

| | Source |
|---|---|
| Companies and listing dates | [ESX register](https://esx.et/equity-market/listed-companies/) |
| Session hours, price-time priority, opening auction | [ESX trading operations](https://esx.et/equity-market/trading-operations/) |
| Starting prices, read 25 December 2026 | [Banks Ethiopia](https://banksethiopia.com/listings/), which does not date them |
| Elevation and border | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), [Natural Earth](https://www.naturalearthdata.com/) |
| Price steps, 10% daily band, 0.30% commission, volatility, order flow | Modelling choices |

## Author

Nahom Birhan · [nahomcyberai.tech](https://nahomcyberai.tech/) · [GitHub](https://github.com/NahomMA) · [LinkedIn](https://www.linkedin.com/in/nahombirhan)

## License

MIT
