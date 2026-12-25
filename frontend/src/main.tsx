import '@fontsource-variable/geologica';
import '@fontsource-variable/noto-sans-ethiopic';
import '@fontsource-variable/noto-serif-ethiopic';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MarketClient } from './market/client';
import { SYMBOLS } from './market/instruments';
import { App, symbolInAddress } from './ui/App';
import './ui/styles.css';

const client = new MarketClient(symbolInAddress() ?? SYMBOLS[0]!);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>,
);
