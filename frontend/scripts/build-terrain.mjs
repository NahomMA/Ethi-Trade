/**
 * Builds public/ethiopia.bin: real elevation inside Ethiopia's border.
 *
 * Elevation: Mapzen/AWS Terrain Tiles (terrarium encoding), zoom 6.
 * Border:    Natural Earth 1:10m admin-0, via the world-atlas package.
 *
 * Format: Int16 little-endian. Header [cols, rows], then cols*rows metres,
 * north-west first. Cells outside the border hold OUTSIDE.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { feature } from 'topojson-client';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '..', '.cache', 'terrain');
const OUTSIDE = -32768;
const ZOOM = 6;
const TILE = 256;
const TILES = { x0: 37, x1: 40, y0: 29, y1: 31 };
const BOUNDS = { west: 32.9, east: 48.1, north: 15.0, south: 3.3 };
const COLS = 360;
const ROWS = Math.round((COLS * (BOUNDS.north - BOUNDS.south)) / (BOUNDS.east - BOUNDS.west));

async function tile(x, y) {
  const file = join(CACHE, `${ZOOM}-${x}-${y}.png`);
  if (!existsSync(file)) {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${x}/${y}.png`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} -> ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return PNG.sync.read(readFileSync(file));
}

function border() {
  const atlas = JSON.parse(
    readFileSync(join(ROOT, 'node_modules/world-atlas/countries-10m.json'), 'utf8'),
  );
  const { geometry } = feature(atlas, atlas.objects.countries).features.find(
    (f) => f.properties.name === 'Ethiopia',
  );
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
}

function inside(lon, lat, polygons) {
  let hit = false;
  for (const rings of polygons)
    for (const ring of rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
      }
  return hit;
}

mkdirSync(CACHE, { recursive: true });
const tiles = new Map();
for (let x = TILES.x0; x <= TILES.x1; x++)
  for (let y = TILES.y0; y <= TILES.y1; y++) tiles.set(`${x}/${y}`, await tile(x, y));

function metresAtPixel(px, py) {
  const png = tiles.get(`${Math.floor(px / TILE)}/${Math.floor(py / TILE)}`);
  const i = 4 * ((py % TILE) * TILE + (px % TILE));
  return png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
}

function elevation(lon, lat) {
  const n = 2 ** ZOOM * TILE;
  const phi = (lat * Math.PI) / 180;
  const x = ((lon + 180) / 360) * n;
  const y = ((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * n;
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - x0, y - y0];
  const top = metresAtPixel(x0, y0) * (1 - fx) + metresAtPixel(x0 + 1, y0) * fx;
  const low = metresAtPixel(x0, y0 + 1) * (1 - fx) + metresAtPixel(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + low * fy;
}

const polygons = border();
const out = new Int16Array(2 + COLS * ROWS);
out.set([COLS, ROWS]);
const stats = { min: Infinity, max: -Infinity, cells: 0 };
for (let r = 0; r < ROWS; r++) {
  const lat = BOUNDS.north - ((r + 0.5) / ROWS) * (BOUNDS.north - BOUNDS.south);
  for (let c = 0; c < COLS; c++) {
    const lon = BOUNDS.west + ((c + 0.5) / COLS) * (BOUNDS.east - BOUNDS.west);
    if (!inside(lon, lat, polygons)) {
      out[2 + r * COLS + c] = OUTSIDE;
      continue;
    }
    const m = Math.round(elevation(lon, lat));
    out[2 + r * COLS + c] = m;
    stats.min = Math.min(stats.min, m);
    stats.max = Math.max(stats.max, m);
    stats.cells++;
  }
}
writeFileSync(join(ROOT, 'public', 'ethiopia.bin'), Buffer.from(out.buffer));
console.log({ COLS, ROWS, ...stats, bytes: out.byteLength });
