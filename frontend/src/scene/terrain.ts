import { clamp, createRng } from '../market/rng';

const OUTSIDE = -32768;
const BOUNDS = { west: 32.9, east: 48.1, north: 15.0, south: 3.3 };
/** World units per degree. */
const SCALE = 4;
const PEAK_METRES = 4300;

export interface Terrain {
  /** x, height 0..1, z, light 0..1 per particle. */
  points: Float32Array;
  heightAt(lon: number, lat: number): number;
}

export function toWorld(lon: number, lat: number): [number, number] {
  return [
    (lon - (BOUNDS.west + BOUNDS.east) / 2) * SCALE,
    ((BOUNDS.north + BOUNDS.south) / 2 - lat) * SCALE,
  ];
}

/** Scatters particles over Ethiopia, denser where the land is steep. */
export async function loadTerrain(count: number): Promise<Terrain> {
  const response = await fetch(`${import.meta.env.BASE_URL}ethiopia.bin`);
  if (!response.ok) throw new Error(`Terrain failed to load (${response.status})`);
  const data = new Int16Array(await response.arrayBuffer());
  const [cols, rows] = [data[0]!, data[1]!];
  const metres = (c: number, r: number) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return OUTSIDE;
    return data[2 + r * cols + c]!;
  };
  const height = (m: number) => clamp((m + 130) / (PEAK_METRES + 130), 0, 1);

  const rng = createRng(1991);
  const points = new Float32Array(count * 4);
  for (let i = 0; i < count; ) {
    const c = Math.floor(rng() * cols);
    const r = Math.floor(rng() * rows);
    const here = metres(c, r);
    if (here === OUTSIDE) continue;
    const beside = (dc: number, dr: number) => {
      const m = metres(c + dc, r + dr);
      return m === OUTSIDE ? here : m;
    };
    const east = beside(1, 0) - beside(-1, 0);
    const south = beside(0, 1) - beside(0, -1);
    const slope = Math.sqrt(east * east + south * south);
    if (rng() > 0.3 + slope / 900) continue;
    const [u, v] = [rng(), rng()];
    const lon = BOUNDS.west + ((c + u) / cols) * (BOUNDS.east - BOUNDS.west);
    const lat = BOUNDS.north - ((r + v) / rows) * (BOUNDS.north - BOUNDS.south);
    const [x, z] = toWorld(lon, lat);
    const m = here + (east * (u - 0.5) + south * (v - 0.5)) / 2;
    const light = clamp(0.5 + (east + south) / 900, 0, 1);
    points.set([x, height(m), z, light], i * 4);
    i++;
  }

  return {
    points,
    heightAt(lon, lat) {
      const c = Math.floor(((lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * cols);
      const r = Math.floor(((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south)) * rows);
      return height(metres(c, r));
    },
  };
}
