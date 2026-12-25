import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  NormalBlending,
  PerspectiveCamera,
  Points,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { BINS, CHANNELS, ROWS, TICKS_PER_ROW, type DepthRow } from '../market/depth';
import { TICK_MS } from '../market/clock';
import { createRng } from '../market/rng';
import type { Pulse } from '../market/protocol';
import type { Theme } from '../ui/themes';
import { field, PULSES, sparks, VISIBLE_ROWS, WORLD } from './shaders';
import { loadTerrain, toWorld, type Terrain } from './terrain';

export type Shape = 'land' | 'book';

export interface Probe {
  /** Price in ticks. */
  price: number;
  side: 1 | -1;
  /** Shares between the mid price and here. */
  shares: number;
  secondsAgo: number;
}

/** The part of the canvas left clear by panels, in CSS pixels. */
export interface Window {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ROWS_PER_SECOND = 1000 / (TICK_MS * TICKS_PER_ROW);
/** A multiple of both ring lengths, so wrapping the row counter is invisible. */
const HEAD_WRAP = ROWS * VISIBLE_ROWS;
const SPARKS = 2600;
/** Shortest gap between ripples on the map, in seconds. */
const PULSE_GAP = 1.1;
/** Below this frame rate the scene sheds particles. */
const SLOW_FPS = 34;
const FEWEST_PARTICLES = 18_000;
const FIELD_OF_VIEW = 40;
const ADDIS: [number, number] = [38.75, 9.01];

const PLACES: { label: string; at: [number, number] }[] = [
  { label: 'Addis Ababa', at: ADDIS },
  { label: 'Ras Dashen, 4,550 m', at: [38.37, 13.24] },
  { label: 'Danakil Depression, −125 m', at: [40.4, 14.1] },
  { label: 'Lake Tana', at: [37.3, 12.0] },
  { label: 'Great Rift Valley', at: [38.2, 7.2] },
  { label: 'Ogaden', at: [44.2, 6.9] },
];

const VIEWS: Record<Shape, { eye: Vector3; target: Vector3 }> = {
  land: { eye: new Vector3(3, 39, 43), target: new Vector3(0, 0, 2) },
  book: { eye: new Vector3(0, 25, 33), target: new Vector3(0, 4.5, -17) },
};

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class Stage {
  onProbe: (probe: Probe | null, x: number, y: number) => void = () => {};
  /** Formats a price in ticks for the axis. */
  formatPrice: (ticks: number) => string = String;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 400);
  private readonly rowData = new Float32Array(BINS * ROWS * 4);
  private readonly rowTexture = new DataTexture(this.rowData, BINS, ROWS, RGBAFormat, FloatType);
  private readonly uniforms;
  private readonly fieldMaterial: ShaderMaterial;
  private readonly sparkMaterial: ShaderMaterial;
  private readonly sparkGeometry = new BufferGeometry();
  private readonly placeLabels: HTMLElement[];
  private readonly priceLabels: HTMLElement[];
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly rng = createRng(7);
  private readonly drag = { x: 0, y: 0, active: false, fromX: 0, fromY: 0 };
  private readonly turn = new Vector2();
  private readonly eye = VIEWS.land.eye.clone();
  private readonly target = VIEWS.land.target.clone();
  private readonly projected = new Vector3();
  private terrain: Terrain | null = null;
  private shape: Shape = 'land';
  private head = 0;
  private headShown = 0;
  private centre = 0;
  private shares = 1;
  private binTicks = 1;
  private sparkAt = 0;
  private pulseAt = 0;
  private pulsedAt = 0;
  private field: Points | null = null;
  private pace = { frames: 0, seconds: 0 };
  private clear: Window = { x: 0, y: 0, width: 1, height: 1 };
  private frame = 0;
  private before = 0;
  private clock = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly overlay: HTMLElement,
    theme: Theme,
  ) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.rowTexture.needsUpdate = true;

    this.uniforms = {
      uRows: { value: this.rowTexture },
      uHead: { value: 0 },
      uCentre: { value: 0 },
      uShares: { value: 1 },
      uRise: { value: 0 },
      uMorph: { value: 0 },
      uTime: { value: 0 },
      uSize: { value: 1 },
      uMotion: { value: this.still ? 0 : 1 },
      uDark: { value: 1 },
      uPulses: { value: Array.from({ length: PULSES }, () => new Vector4(-99, 0, 0, 0)) },
      uOrigin: { value: new Vector2(...toWorld(...ADDIS)) },
      uUp: { value: new Color() },
      uDown: { value: new Color() },
      uAccent: { value: new Color() },
      uGround: { value: new Color() },
      uLow: { value: new Color() },
      uMiddle: { value: new Color() },
      uHigh: { value: new Color() },
    };
    const material = (shader: { vertex: string; fragment: string }) =>
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: shader.vertex,
        fragmentShader: shader.fragment,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });
    this.fieldMaterial = material(field);
    this.sparkMaterial = material(sparks);
    this.addSparks();

    this.placeLabels = PLACES.map((p) => this.label(p.label, 'place'));
    this.priceLabels = Array.from({ length: 9 }, () => this.label('', 'price'));
    this.setTheme(theme);
    this.listen();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Loads the elevation data and scatters the particles. */
  async populate(count: number): Promise<void> {
    this.terrain = await loadTerrain(count);
    const cells = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cells.set([this.rng() * BINS, this.rng() * VISIBLE_ROWS, this.rng()], i * 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('aLand', new BufferAttribute(this.terrain.points, 4));
    geometry.setAttribute('aCell', new BufferAttribute(cells, 3));
    const points = new Points(geometry, this.fieldMaterial);
    points.frustumCulled = false;
    this.field = points;
    this.scene.add(points);
  }

  private addSparks(): void {
    const attribute = (size: number) =>
      new BufferAttribute(new Float32Array(SPARKS * size).fill(-99), size).setUsage(DynamicDrawUsage);
    this.sparkGeometry.setAttribute('position', attribute(3));
    this.sparkGeometry.setAttribute('aOrigin', attribute(3));
    this.sparkGeometry.setAttribute('aVelocity', attribute(3));
    this.sparkGeometry.setAttribute('aLife', attribute(3));
    const points = new Points(this.sparkGeometry, this.sparkMaterial);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  private label(text: string, kind: string): HTMLElement {
    const el = document.createElement('span');
    el.className = `stage-label stage-label--${kind}`;
    el.textContent = text;
    this.overlay.append(el);
    return el;
  }

  setTheme(theme: Theme): void {
    const { uniforms: u } = this;
    u.uUp.value.set(theme.up);
    u.uDown.value.set(theme.down);
    u.uAccent.value.set(theme.accent);
    u.uGround.value.set(theme.ground);
    u.uLow.value.set(theme.relief[0]);
    u.uMiddle.value.set(theme.relief[1]);
    u.uHigh.value.set(theme.relief[2]);
    u.uDark.value = theme.dark ? 1 : 0;
    for (const m of [this.fieldMaterial, this.sparkMaterial]) {
      m.blending = theme.dark ? AdditiveBlending : NormalBlending;
      m.needsUpdate = true;
    }
  }

  setShape(shape: Shape): void {
    this.shape = shape;
    this.drag.x = this.drag.y = 0;
    this.onProbe(null, 0, 0);
  }

  setWindow(clear: Window): void {
    this.clear = clear;
  }

  /** Appends order-book rows; `reset` replaces the landscape with another instrument's. */
  pushRows(rows: DepthRow[], binTicks: number, reset: boolean): void {
    if (rows.length === 0) return;
    if (reset) {
      this.binTicks = binTicks;
      this.centre = rows[rows.length - 1]!.mid;
      this.shares = this.reach(rows[rows.length - 1]!);
      this.uniforms.uRise.value = this.still ? 1 : 0;
      for (let i = 0; i < ROWS; i++) this.writeRow(this.head + i + 1, rows[0]!, true);
    }
    for (const row of rows) this.writeRow(++this.head, row, false);
    if (reset) this.headShown = this.head - 1;
    if (this.head > 2 * HEAD_WRAP) {
      this.head -= HEAD_WRAP;
      this.headShown -= HEAD_WRAP;
    }
    this.rowTexture.needsUpdate = true;
  }

  private writeRow(at: number, row: DepthRow, flat: boolean): void {
    const start = (at % ROWS) * BINS * 4;
    for (let bin = 0; bin < BINS; bin++) {
      const cell = start + bin * 4;
      this.rowData[cell] = flat ? 0 : row.cells[bin * CHANNELS]!;
      this.rowData[cell + 1] = flat ? 0 : row.cells[bin * CHANNELS + 1]!;
      this.rowData[cell + 2] = row.centre;
      this.rowData[cell + 3] = row.mid;
    }
  }

  private reach(row: DepthRow): number {
    return Math.max(1, row.cells[0]!, row.cells[(BINS - 1) * CHANNELS]!);
  }

  /** Throws up grains at the front of the valley where a trade printed. */
  burst(price: number, side: 1 | -1 | 0, grains: number, mine = false): void {
    if (this.shape !== 'book' || (this.still && !mine)) return;
    const { rng } = this;
    const [origin, velocity, life] = ['aOrigin', 'aVelocity', 'aLife'].map(
      (name) => this.sparkGeometry.getAttribute(name) as BufferAttribute,
    ) as [BufferAttribute, BufferAttribute, BufferAttribute];
    const x = (price / this.binTicks - this.centre) * WORLD.bin;
    const lift = mine ? 1.7 : 1;
    for (let i = 0; i < grains; i++) {
      const at = this.sparkAt++ % SPARKS;
      const angle = rng() * Math.PI * 2;
      const out = (0.4 + rng() * 2.4) * lift;
      origin.setXYZ(at, x + (rng() - 0.5) * 0.5, 0.4, -rng() * 1.5);
      velocity.setXYZ(at, Math.cos(angle) * out, (3.5 + rng() * 8) * lift, Math.sin(angle) * out);
      life.setXYZ(at, this.clock + rng() * 0.18, 1.1 + rng() * 1.2, mine || side === 0 ? 2 : side);
    }
    origin.needsUpdate = velocity.needsUpdate = life.needsUpdate = true;
  }

  /** Sends rings across the map from Addis Ababa for the largest trades just printed. */
  pulse(pulses: Pulse[]): void {
    if (this.shape !== 'land' || this.still || this.clock - this.pulsedAt < PULSE_GAP) return;
    const largest = pulses.reduce<Pulse | null>((a, b) => (!a || b.weight > a.weight ? b : a), null);
    if (!largest || largest.side === 0 || largest.weight < 1.2) return;
    this.pulsedAt = this.clock;
    this.uniforms.uPulses.value[this.pulseAt++ % PULSES]!.set(
      this.clock,
      Math.min(0.8, 0.3 + largest.weight * 0.08),
      largest.side,
      0,
    );
  }

  private listen(): void {
    const { canvas, drag } = this;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      drag.active = true;
      drag.fromX = e.clientX - drag.x;
      drag.fromY = e.clientY - drag.y;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (drag.active) {
        drag.x = e.clientX - drag.fromX;
        drag.y = Math.max(-160, Math.min(160, e.clientY - drag.fromY));
        this.onProbe(null, 0, 0);
      } else {
        const box = canvas.getBoundingClientRect();
        const [x, y] = [e.clientX - box.left, e.clientY - box.top];
        this.onProbe(this.probe(x, y), x, y);
      }
    });
    const release = () => {
      drag.active = false;
      this.onProbe(null, 0, 0);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointerleave', release);
  }

  /** What the order book held at the price and moment under the pointer. */
  private probe(x: number, y: number): Probe | null {
    if (this.shape !== 'book' || this.uniforms.uMorph.value < 0.95) return null;
    const { width, height } = this.canvas.getBoundingClientRect();
    const ray = this.projected
      .set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5)
      .unproject(this.camera)
      .sub(this.camera.position);
    if (ray.y >= 0) return null;
    const reach = (1.5 - this.camera.position.y) / ray.y;
    const bin = (this.camera.position.x + ray.x * reach) / WORLD.bin + this.centre;
    const back = -(this.camera.position.z + ray.z * reach) / WORLD.row;
    if (back < -4 || back > VISIBLE_ROWS * 0.8) return null;
    const row = Math.floor(this.headShown - Math.max(0, back));
    if (row < 0) return null;
    const start = (row % ROWS) * BINS * 4;
    const cell = Math.floor(bin) - this.rowData[start + 2]! + BINS / 2;
    if (cell < 0 || cell >= BINS) return null;
    return {
      price: Math.round(bin * this.binTicks),
      side: bin < this.rowData[start + 3]! ? 1 : -1,
      shares: this.rowData[start + cell * 4]!,
      secondsAgo: Math.max(0, back) / ROWS_PER_SECOND,
    };
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const elapsed = (now - this.before) / 1000;
    const dt = Math.min(0.1, elapsed);
    this.before = now;
    if (this.clear.y + this.clear.height < 0) return;
    this.clock += dt;
    this.keepPace(elapsed);
    this.follow(dt);
    this.aim(dt);
    this.renderer.render(this.scene, this.camera);
    this.placeText();
  };

  /** Trades detail for smoothness on slower graphics hardware. */
  private keepPace(elapsed: number): void {
    const { pace, field, renderer } = this;
    if (!field || elapsed > 0.5) return;
    pace.frames++;
    pace.seconds += elapsed;
    if (pace.seconds < 2) return;
    const slow = pace.frames / pace.seconds < SLOW_FPS;
    this.pace = { frames: 0, seconds: 0 };
    if (!slow) return;
    const { drawRange, attributes } = field.geometry;
    const shown = Math.min(drawRange.count, attributes.aLand!.count);
    field.geometry.setDrawRange(0, Math.max(FEWEST_PARTICLES, Math.round(shown * 0.7)));
    renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.8));
  }

  private follow(dt: number): void {
    const { uniforms: u } = this;
    const newest = this.head - 1;
    this.headShown += dt * ROWS_PER_SECOND + (newest - 0.5 - this.headShown) * ease(1.2, dt);
    this.headShown = Math.min(this.headShown, newest);
    const start = ((this.head % ROWS) + ROWS) % ROWS;
    const at = start * BINS * 4;
    if (this.head > 0) {
      this.centre += (this.rowData[at + 3]! - this.centre) * ease(0.9, dt);
      const reach = Math.max(1, this.rowData[at]!, this.rowData[at + (BINS - 1) * 4]!);
      this.shares += (reach - this.shares) * ease(0.5, dt);
    }
    const goal = this.shape === 'book' ? 1 : 0;
    const step = this.still ? 1 : dt / 2.1;
    u.uMorph.value += Math.sign(goal - u.uMorph.value) * Math.min(step, Math.abs(goal - u.uMorph.value));
    if (goal === 1) u.uRise.value += (1 - u.uRise.value) * ease(1.6, dt);
    u.uHead.value = Math.max(0, this.headShown);
    u.uCentre.value = this.centre;
    u.uShares.value = this.shares;
    u.uTime.value = this.clock;
  }

  private aim(dt: number): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const size = this.renderer.getSize(new Vector2());
    if (size.x !== width || size.y !== height) this.renderer.setSize(width, height, false);

    const view = VIEWS[this.shape];
    const rate = ease(this.still ? 60 : 1.9, dt);
    this.eye.lerp(view.eye, rate);
    this.target.lerp(view.target, rate);
    const sway = this.still ? 0 : Math.sin(this.clock * 0.11) * (this.shape === 'land' ? 0.14 : 0.05);
    this.turn.x += (this.drag.x * -0.004 + sway - this.turn.x) * ease(5, dt);
    this.turn.y += (this.drag.y * 0.003 - this.turn.y) * ease(5, dt);

    const { camera, clear } = this;
    const arm = this.projected.copy(this.eye).sub(this.target);
    const radius = arm.length();
    const pitch = Math.max(0.12, Math.min(1.45, Math.asin(arm.y / radius) + this.turn.y));
    const yaw = Math.atan2(arm.x, arm.z) + this.turn.x;
    camera.position.set(
      this.target.x + radius * Math.cos(pitch) * Math.sin(yaw),
      this.target.y + radius * Math.sin(pitch),
      this.target.z + radius * Math.cos(pitch) * Math.cos(yaw),
    );
    camera.lookAt(this.target);

    const aspect = clear.width / Math.max(1, clear.height);
    const portrait = width < height;
    const wanted = this.shape === 'land' ? (portrait ? 1.3 : 1.42) : portrait ? 1.1 : 1.7;
    const widen = Math.max(1, wanted / aspect);
    const half = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * widen * (height / Math.max(1, clear.height));
    camera.fov = (Math.atan(half) * 360) / Math.PI;
    camera.aspect = width / Math.max(1, height);
    camera.setViewOffset(
      width,
      height,
      width / 2 - (clear.x + clear.width / 2),
      height / 2 - (clear.y + clear.height / 2),
      width,
      height,
    );
    camera.updateMatrixWorld();
    this.uniforms.uSize.value = (0.115 * height * this.renderer.getPixelRatio()) / half;
  }

  private placeText(): void {
    const morph = this.uniforms.uMorph.value;
    const { width, height } = this.canvas.getBoundingClientRect();
    const set = (el: HTMLElement, x: number, y: number, z: number, shown: number) => {
      const p = this.projected.set(x, y, z).project(this.camera);
      const [sx, sy] = [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
      const { clear } = this;
      const inside = sx > clear.x + 24 && sx < clear.x + clear.width - 24 && sy < clear.y + clear.height && sy > clear.y;
      el.style.opacity = inside ? String(shown) : '0';
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    };
    PLACES.forEach(({ at }, i) => {
      const [x, z] = toWorld(...at);
      const y = (this.terrain?.heightAt(...at) ?? 0) * WORLD.relief + 1;
      set(this.placeLabels[i]!, x, y, z, this.terrain ? Math.max(0, 1 - morph * 4) : 0);
    });
    const step = 16;
    const first = Math.ceil((this.centre - BINS / 2) / step) * step;
    this.priceLabels.forEach((el, i) => {
      const bin = first + i * step;
      const x = (bin - this.centre) * WORLD.bin;
      const shown = Math.abs(x) < (BINS / 2) * WORLD.bin * 0.8 ? Math.max(0, morph * 4 - 3) : 0;
      set(el, x, -0.6, 2.4, shown);
      const text = this.formatPrice(bin * this.binTicks);
      if (el.textContent !== text) el.textContent = text;
    });
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.scene.traverse((o) => o instanceof Points && o.geometry.dispose());
    this.fieldMaterial.dispose();
    this.sparkMaterial.dispose();
    this.rowTexture.dispose();
    this.renderer.dispose();
    this.overlay.replaceChildren();
  }
}
