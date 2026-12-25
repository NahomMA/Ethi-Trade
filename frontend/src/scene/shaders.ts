import { BINS, ROWS } from '../market/depth';

/** Rows drawn at once; fewer than are stored so interpolation never reads a row being replaced. */
export const VISIBLE_ROWS = 150;
export const PULSES = 12;
export const WORLD = { bin: 0.66, row: 0.62, wall: 17, relief: 8.5 } as const;

const SPRITE = /* glsl */ `
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.18, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vTint, a);
    #include <colorspace_fragment>
  }
`;

/**
 * One particle system, two shapes: Ethiopia's relief, and the order book.
 *
 * In the book, x is price, z is time running away from the viewer and y is how
 * many shares could trade between the mid price and here. Particles keep their
 * own price and moment, so the landscape flows instead of flickering.
 */
export const field = {
  vertex: /* glsl */ `
    #define BINS ${BINS}
    #define ROWS ${ROWS}
    #define VISIBLE ${VISIBLE_ROWS}.0
    attribute vec4 aLand;
    attribute vec3 aCell;
    uniform sampler2D uRows;
    uniform float uHead, uCentre, uShares, uRise, uMorph, uTime, uSize, uMotion, uDark;
    uniform vec4 uPulses[${PULSES}];
    uniform vec2 uOrigin;
    uniform vec3 uUp, uDown, uAccent, uGround, uLow, uMiddle, uHigh;
    varying vec3 vTint;
    varying float vAlpha;

    vec4 rowAt(float bin, float row) {
      int r = int(mod(row, float(ROWS)));
      vec2 frame = texelFetch(uRows, ivec2(0, r), 0).ba;
      float j = clamp(bin - frame.x + float(BINS / 2), 0.0, float(BINS) - 1.001);
      int k = int(j);
      vec2 cell = mix(texelFetch(uRows, ivec2(k, r), 0).rg, texelFetch(uRows, ivec2(k + 1, r), 0).rg, fract(j));
      return vec4(cell, frame);
    }

    float wall(float shares) {
      return ${WORLD.wall.toFixed(1)} * pow(clamp(shares / uShares, 0.0, 1.3), 0.5) * uRise;
    }

    void main() {
      float seed = aCell.z;
      float t = smoothstep(0.0, 1.0, clamp(uMorph * 1.7 - seed * 0.7, 0.0, 1.0));

      vec3 land = vec3(aLand.x, aLand.y * ${WORLD.relief.toFixed(1)}, aLand.z);
      vec3 ringTint = vec3(0.0);
      float ring = 0.0;
      for (int i = 0; i < ${PULSES}; i++) {
        float age = uTime - uPulses[i].x;
        if (age < 0.0 || age > 5.0) continue;
        float away = length(land.xz - uOrigin) - age * 8.0;
        float band = exp(-away * away * 1.8) * (1.0 - age / 5.0) * uPulses[i].y;
        ring += band;
        ringTint += band * (uPulses[i].z > 0.0 ? uUp : uDown);
      }
      land.y += ring * 1.1;
      vec3 landTint = aLand.y < 0.42
        ? mix(uLow, uMiddle, smoothstep(0.03, 0.42, aLand.y))
        : mix(uMiddle, uHigh, smoothstep(0.42, 0.82, aLand.y));
      float contour = 1.0 - smoothstep(0.0, 0.16, abs(fract(aLand.y * 9.0) - 0.5));
      float landLight = 0.32 + 0.75 * aLand.w + 0.3 * contour;
      landTint = mix(landTint, ringTint / max(ring, 0.001), clamp(ring, 0.0, 0.9));
      float landAlpha = clamp(landLight * 0.8 + ring * 0.45, 0.0, 1.0);

      bool river = seed < 0.05;
      float back = river
        ? mod(aCell.y - uTime * 7.0 * uMotion, VISIBLE)
        : mod(uHead - aCell.y, VISIBLE);
      float row = uHead - back;
      float older = floor(row);
      float bin = uCentre - float(BINS / 2) + mod(aCell.x - uCentre + float(BINS / 2), float(BINS));
      vec4 a = rowAt(bin, older);
      vec4 b = rowAt(bin, older + 1.0);
      vec4 here = mix(a, b, fract(row));
      if (river) bin = here.w + (fract(seed * 977.0) + fract(seed * 1571.0) - 1.0) * 1.6;
      float height = river ? 0.25 + 0.5 * fract(seed * 331.0) : wall(here.x);
      float slope = wall(rowAt(bin + 1.5, older).x) - wall(rowAt(bin - 1.5, older).x);
      vec3 book = vec3((bin - uCentre) * ${WORLD.bin}, height, -back * ${WORLD.row});

      float side = bin < here.w ? 1.0 : -1.0;
      float resting = clamp(here.y / (uShares * 0.045), 0.0, 1.0);
      float lit = clamp(0.55 - slope * 0.16, 0.12, 1.0);
      float shelf = 1.0 - smoothstep(0.0, 0.14, abs(fract(height * 0.5) - 0.5));
      vec3 bookTint = river ? uAccent : (side > 0.0 ? uUp : uDown);
      bookTint = mix(bookTint, uAccent, river ? 0.0 : resting * 0.35);
      float edge = smoothstep(${((BINS / 2) * WORLD.bin).toFixed(2)}, ${((BINS / 2) * WORLD.bin * 0.62).toFixed(2)}, abs(book.x));
      float distance = 1.0 - smoothstep(VISIBLE * 0.45, VISIBLE, back);
      float bookAlpha = edge * distance * (river ? 0.95 : 0.16 + 0.5 * lit + 0.45 * resting + 0.22 * shelf);

      vec3 place = mix(land, book, t);
      float flight = sin(t * 3.14159) * uMotion;
      place += flight * 3.5 * vec3(sin(seed * 91.0 + uTime), 1.2 + 2.0 * fract(seed * 13.0), cos(seed * 57.0 + uTime));
      place.y += 0.05 * sin(uTime * 1.4 + seed * 80.0) * uMotion;

      vec4 view = modelViewMatrix * vec4(place, 1.0);
      gl_Position = projectionMatrix * view;
      float grain = 0.65 + 0.7 * fract(seed * 7919.0);
      float size = mix(1.0 + ring * 0.5, river ? 1.7 : 0.9 + 0.9 * resting, t);
      gl_PointSize = clamp(uSize * grain * size / -view.z, 1.0, 26.0);

      float haze = smoothstep(55.0, 150.0, -view.z);
      vTint = mix(mix(landTint, bookTint, t), uGround, haze * 0.75);
      vAlpha = mix(landAlpha, clamp(bookAlpha, 0.0, 1.0), t) * mix(1.0, 0.62, uDark) * (1.0 - haze * 0.6);
    }
  `,
  fragment: SPRITE,
};

/** Short-lived grains thrown up where a trade happened. */
export const sparks = {
  vertex: /* glsl */ `
    attribute vec3 aOrigin, aVelocity;
    attribute vec3 aLife;
    uniform float uTime, uSize, uMorph;
    uniform vec3 uUp, uDown, uAccent;
    varying vec3 vTint;
    varying float vAlpha;
    void main() {
      float age = (uTime - aLife.x) / aLife.y;
      float alive = step(0.0, age) * step(age, 1.0) * step(0.5, uMorph);
      float s = age * aLife.y;
      vec3 place = aOrigin + aVelocity * s + vec3(0.0, -5.5, 0.0) * s * s;
      place.y = max(place.y, 0.1);
      vec4 view = modelViewMatrix * vec4(place, 1.0);
      gl_Position = projectionMatrix * view;
      gl_PointSize = alive * clamp(uSize * (1.9 - age) / -view.z, 0.0, 40.0);
      vTint = aLife.z > 1.5 ? uAccent : (aLife.z > 0.0 ? uUp : uDown);
      vAlpha = alive * (1.0 - age * age);
    }
  `,
  fragment: SPRITE,
};
