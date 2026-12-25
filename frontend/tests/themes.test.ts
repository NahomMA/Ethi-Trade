import { describe, expect, test } from 'vitest';
import { THEMES } from '../src/ui/themes';

type Rgb = [number, number, number];

const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;

function contrast(a: string, b: string): number {
  const [x, y] = [a, b].map((hex) => {
    const [r, g, bl] = linear(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl + 0.05;
  }) as [number, number];
  return Math.max(x, y) / Math.min(x, y);
}

function oklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Machado et al. (2009), full severity, applied in linear RGB. */
const VISION: Record<string, number[]> = {
  typical: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

function difference(a: string, b: string, matrix: number[]): number {
  const [x, y] = [a, b].map((hex) => {
    const c = linear(hex);
    const row = (i: number) =>
      Math.min(1, Math.max(0, matrix[i]! * c[0] + matrix[i + 1]! * c[1] + matrix[i + 2]! * c[2]));
    return oklab([row(0), row(3), row(6)]);
  }) as [Rgb, Rgb];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

describe.each(THEMES.map((t) => [t.name, t] as const))('%s', (_, theme) => {
  test('text is readable on every surface', () => {
    for (const surface of [theme.ground, theme.raised]) {
      expect(contrast(theme.ink, surface)).toBeGreaterThan(7);
      for (const text of [theme.quiet, theme.up, theme.down]) {
        expect(contrast(text, surface)).toBeGreaterThan(4.5);
      }
    }
    expect(contrast(theme.onAccent, theme.accent)).toBeGreaterThan(4.5);
  });

  test.each(Object.entries(VISION))('rises and falls differ with %s vision', (_name, matrix) => {
    expect(difference(theme.up, theme.down, matrix)).toBeGreaterThan(8);
  });
});
