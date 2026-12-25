/** Palettes taken from Ethiopian places. The visitor picks; the first is the default. */
export interface Theme {
  id: string;
  name: string;
  nameAm: string;
  dark: boolean;
  /** Page background, and the colour distant particles fade into. */
  ground: string;
  /** Panels. */
  raised: string;
  ink: string;
  quiet: string;
  accent: string;
  /** Text on the accent colour. */
  onAccent: string;
  up: string;
  down: string;
  /** Elevation ramp, lowest ground to highest peak. */
  relief: [string, string, string];
}

export const THEMES: readonly Theme[] = [
  {
    id: 'dallol',
    name: 'Dallol springs',
    nameAm: 'ዳሎል',
    dark: true,
    ground: '#07262b',
    raised: '#0c3138',
    ink: '#f4efdc',
    quiet: '#9dbbb6',
    accent: '#ebe04b',
    onAccent: '#14282a',
    up: '#4fd6b8',
    down: '#ff9165',
    relief: ['#d0522b', '#e3c93f', '#f7f2e0'],
  },
  {
    id: 'simien',
    name: 'Simien dusk',
    nameAm: 'ስሜን',
    dark: true,
    ground: '#18243a',
    raised: '#202e48',
    ink: '#eaeef7',
    quiet: '#a5b3cd',
    accent: '#ff9d7e',
    onAccent: '#2a1720',
    up: '#a9e38a',
    down: '#ff86b0',
    relief: ['#5b74a8', '#c98fa6', '#ffd9c2'],
  },
  {
    id: 'meskel',
    name: 'Meskel meadow',
    nameAm: 'መስቀል',
    dark: false,
    ground: '#dfe9ba',
    raised: '#eaf1cf',
    ink: '#1a3016',
    quiet: '#4a5f3c',
    accent: '#f4b400',
    onAccent: '#2c2203',
    up: '#17598f',
    down: '#a8360f',
    relief: ['#d59a00', '#5c8a2c', '#173d1d'],
  },
  {
    id: 'lalibela',
    name: 'Lalibela rock',
    nameAm: 'ላሊበላ',
    dark: false,
    ground: '#e8cdbd',
    raised: '#f1dccf',
    ink: '#33130e',
    quiet: '#6d4438',
    accent: '#8f2d1b',
    onAccent: '#fdeee4',
    up: '#0b5e66',
    down: '#a11f35',
    relief: ['#c9785a', '#93402b', '#3a120d'],
  },
];

export function applyTheme(theme: Theme): void {
  const { style } = document.documentElement;
  for (const key of ['ground', 'raised', 'ink', 'quiet', 'accent', 'up', 'down'] as const) {
    style.setProperty(`--${key}`, theme[key]);
  }
  style.setProperty('--on-accent', theme.onAccent);
  style.colorScheme = theme.dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.ground);
}
