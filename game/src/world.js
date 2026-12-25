// Sagara Isles — procedural island: terrain, city districts, roads, 14 landmarks, nature.
"use strict";

// Deterministic RNG so every visit builds the same island.
let _seed = 20261224;
function rng() { _seed = (_seed * 1103515245 + 12345) & 0x7fffffff; return _seed / 0x7fffffff; }
function rr(a, b) { return a + rng() * (b - a); }
function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }

// Island height: a bay city plain, volcano north, hills east, beaches at the rim.
function terrainHeight(x, z) {
  const d = Math.hypot(x, z) / (WORLD.size * 0.5);
  let h = 14 * Math.max(0, 1 - d * d);
  h += 95 * Math.exp(-((x + 80) ** 2 + (z + 500) ** 2) / 26000);        // Mount Bara
  h += 34 * Math.exp(-((x - 330) ** 2 + (z + 380) ** 2) / 30000);       // Star Hill
  h += 22 * Math.exp(-((x - 470) ** 2 + (z - 190) ** 2) / 24000);       // Palm Coast ridge
  h += 5 * Math.sin(x * 0.011) * Math.cos(z * 0.013);
  const cityFlat = Math.exp(-((x + 40) ** 2 + (z - 20) ** 2) / 150000); // flatten the city bowl
  h = h * (1 - cityFlat * 0.82) + 3.2 * cityFlat;
  if (d > 0.86) h -= (d - 0.86) * 160;                                   // sink to sea
  return h;
}
function isWater(x, z) { return terrainHeight(x, z) < 0.6; }

// ---- tiny geometry builder: colored, flat-shaded triangles ----
class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  tri(a, b, c, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(color[0], color[1], color[2]); }
  }
  quad(a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); }
  // Axis-aligned or yaw-rotated box centered at (x, yBase, z).
  box(x, y, z, w, h, d, color, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw), hw = w / 2, hd = d / 2;
    const P = (px, py, pz) => [x + px * c + pz * s, y + py, z - px * s + pz * c];
    const shade = (f) => [color[0] * f, color[1] * f, color[2] * f];
    this.quad(P(-hw, h, -hd), P(hw, h, -hd), P(hw, h, hd), P(-hw, h, hd), shade(1.12));       // roof
    this.quad(P(-hw, 0, hd), P(hw, 0, hd), P(hw, h, hd), P(-hw, h, hd), shade(0.92));         // front
    this.quad(P(hw, 0, -hd), P(-hw, 0, -hd), P(-hw, h, -hd), P(hw, h, -hd), shade(0.72));     // back
    this.quad(P(hw, 0, hd), P(hw, 0, -hd), P(hw, h, -hd), P(hw, h, hd), shade(0.82));         // right
    this.quad(P(-hw, 0, -hd), P(-hw, 0, hd), P(-hw, h, hd), P(-hw, h, -hd), shade(0.62));     // left
  }
  cone(x, y, z, r, h, color, seg = 8) {
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * Math.PI * 2, a2 = ((i + 1) / seg) * Math.PI * 2;
      const f = 0.75 + 0.35 * Math.abs(Math.sin(a1));
      this.tri([x + Math.cos(a1) * r, y, z + Math.sin(a1) * r],
               [x + Math.cos(a2) * r, y, z + Math.sin(a2) * r],
               [x, y + h, z], [color[0] * f, color[1] * f, color[2] * f]);
    }
  }
  cylinder(x, y, z, r, h, color, seg = 10, rTop = null) {
    const rt = rTop === null ? r : rTop;
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * Math.PI * 2, a2 = ((i + 1) / seg) * Math.PI * 2;
      const f = 0.7 + 0.4 * Math.abs(Math.sin(a1 + 0.6));
      const col = [color[0] * f, color[1] * f, color[2] * f];
      this.quad([x + Math.cos(a1) * r, y, z + Math.sin(a1) * r],
                [x + Math.cos(a2) * r, y, z + Math.sin(a2) * r],
                [x + Math.cos(a2) * rt, y + h, z + Math.sin(a2) * rt],
                [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt], col);
    }
  }
  sphere(x, y, z, r, color, seg = 10) {
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg / 2; j++) {
      const t1 = (j / (seg / 2)) * Math.PI, t2 = ((j + 1) / (seg / 2)) * Math.PI;
      const p1 = (i / seg) * Math.PI * 2, p2 = ((i + 1) / seg) * Math.PI * 2;
      const P = (t, p) => [x + r * Math.sin(t) * Math.cos(p), y + r * Math.cos(t), z + r * Math.sin(t) * Math.sin(p)];
      const f = 0.75 + 0.3 * Math.sin(t1);
      this.quad(P(t1, p1), P(t1, p2), P(t2, p2), P(t2, p1), [color[0] * f, color[1] * f, color[2] * f]);
    }
  }
}

const BUILDING_PALETTES = [
  [0.96, 0.80, 0.62], [0.92, 0.62, 0.48], [0.70, 0.82, 0.92], [0.98, 0.88, 0.72],
  [0.78, 0.88, 0.76], [0.94, 0.70, 0.78], [0.66, 0.72, 0.88], [0.98, 0.76, 0.52],
];
const colliders = []; // {x,z,r} circles the player/vehicles cannot enter

function buildTerrain(g) {
  const N = 110, S = WORLD.size, step = S / N;
  const sand = [0.93, 0.82, 0.58], grass = [0.36, 0.68, 0.38], jungle = [0.20, 0.52, 0.30];
  const rock = [0.52, 0.46, 0.42], snow = [0.96, 0.97, 1.0], city = [0.62, 0.64, 0.66];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -S / 2 + i * step, z0 = -S / 2 + j * step;
    const h = (x, z) => terrainHeight(x, z);
    const mid = h(x0 + step / 2, z0 + step / 2);
    let col = mid < 1.6 ? sand : mid < 9 ? grass : mid < 26 ? jungle : mid < 62 ? rock : snow;
    const cityD = Math.hypot(x0 + 40, z0 - 20);
    if (cityD < 330 && mid > 1.6 && mid < 12) col = city;
    const v = 0.94 + rng() * 0.12;
    g.quad([x0, h(x0, z0), z0], [x0 + step, h(x0 + step, z0), z0],
           [x0 + step, h(x0 + step, z0 + step), z0 + step], [x0, h(x0, z0 + step), z0 + step],
           [col[0] * v, col[1] * v, col[2] * v]);
  }
}

function buildRoads(g) {
  const asphalt = [0.16, 0.17, 0.20], line = [0.98, 0.85, 0.40];
  // Ring boulevard + radial avenues through the city bowl.
  for (const radius of [120, 220, 320]) {
    const seg = 72;
    for (let i = 0; i < seg; i++) {
      const a1 = (i / seg) * Math.PI * 2, a2 = ((i + 1) / seg) * Math.PI * 2;
      const P = (a, r) => { const x = -40 + Math.cos(a) * r, z = 20 + Math.sin(a) * r; return [x, terrainHeight(x, z) + 0.22, z]; };
      g.quad(P(a1, radius - 9), P(a2, radius - 9), P(a2, radius + 9), P(a1, radius + 9), asphalt);
      if (i % 2 === 0) g.quad(P(a1, radius - 0.7), P(a2, radius - 0.7), P(a2, radius + 0.7), P(a1, radius + 0.7), line);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    for (let r = 30; r < 470; r += 16) {
      const P = (rr2, off) => {
        const x = -40 + Math.cos(a) * rr2 - Math.sin(a) * off;
        const z = 20 + Math.sin(a) * rr2 + Math.cos(a) * off;
        return [x, terrainHeight(x, z) + 0.22, z];
      };
      g.quad(P(r, -8), P(r + 16, -8), P(r + 16, 8), P(r, 8), asphalt);
      g.quad(P(r, -0.6), P(r + 9, -0.6), P(r + 9, 0.6), P(r, 0.6), line);
    }
  }
}

function buildCity(g) {
  let placed = 0;
  for (let tries = 0; tries < 2600 && placed < 380; tries++) {
    const a = rng() * Math.PI * 2, r = 45 + Math.pow(rng(), 0.7) * 330;
    const x = -40 + Math.cos(a) * r, z = 20 + Math.sin(a) * r;
    if (isWater(x, z)) continue;
    // Keep off the ring roads and avenues.
    const ringDist = Math.min(Math.abs(r - 120), Math.abs(r - 220), Math.abs(r - 320));
    if (ringDist < 20) continue;
    let onAvenue = false;
    for (let k = 0; k < 8; k++) {
      const aa = (k / 8) * Math.PI * 2 + 0.2;
      let da = Math.abs(((a - aa) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (da * r < 17) { onAvenue = true; break; }
    }
    if (onAvenue) continue;
    if (LANDMARKS.some((l) => Math.hypot(l.x - x, l.z - z) < 55)) continue;
    const downtown = Math.max(0, 1 - r / 380);
    const w = rr(14, 26), d = rr(14, 26), hgt = 10 + Math.pow(rng(), 2) * (26 + downtown * 95);
    const y = terrainHeight(x, z) - 1;
    const col = pick(BUILDING_PALETTES);
    g.box(x, y, z, w, hgt, d, col, Math.round(a / (Math.PI / 4)) * (Math.PI / 4));
    // Rooftop cap + water tank / antenna variety.
    g.box(x, y + hgt, z, w * 0.7, 2.2, d * 0.7, [col[0] * 0.75, col[1] * 0.75, col[2] * 0.75]);
    if (rng() < 0.4) g.cylinder(x + rr(-4, 4), y + hgt + 2, z + rr(-4, 4), 2.2, 4, [0.55, 0.45, 0.38], 8);
    if (hgt > 55) g.box(x, y + hgt + 2, z, 0.5, 12, 0.5, [0.85, 0.3, 0.3]);
    colliders.push({ x, z, r: Math.max(w, d) * 0.62 });
    placed++;
  }
  return placed;
}

function buildNature(g) {
  let trees = 0;
  for (let tries = 0; tries < 2400 && trees < 750; tries++) {
    const x = rr(-580, 580), z = rr(-580, 580), h = terrainHeight(x, z);
    if (h < 1.8 || h > 55) continue;
    if (Math.hypot(x + 40, z - 20) < 300 && rng() < 0.82) continue; // sparse in city
    const palm = h < 7;
    g.cylinder(x, h - 0.3, z, 0.45, palm ? 7 : 4.5, [0.45, 0.33, 0.22], 6);
    if (palm) {
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2;
        g.tri([x, h + 7, z], [x + Math.cos(a) * 4.6, h + 5.4, z + Math.sin(a) * 4.6],
              [x + Math.cos(a + 0.5) * 4.2, h + 5.8, z + Math.sin(a + 0.5) * 4.2], [0.25, 0.68, 0.35]);
      }
    } else {
      g.cone(x, h + 3.4, z, rr(2.6, 4.2), rr(6, 10), [0.18 + rng() * 0.14, 0.52, 0.28], 7);
    }
    trees++;
  }
  // Beach umbrellas + harbor containers for color.
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2, r = rr(470, 545);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = terrainHeight(x, z);
    if (h < 0.8 || h > 4) continue;
    g.cylinder(x, h, z, 0.16, 3.4, [0.9, 0.9, 0.9], 5);
    g.cone(x, h + 3.2, z, 3.1, 1.5, pick(BUILDING_PALETTES), 8);
  }
  for (let i = 0; i < 60; i++) {
    const x = -380 + rr(-70, 70), z = 250 + rr(-60, 60), h = terrainHeight(x, z);
    if (h < 1) continue;
    g.box(x, h, z, 12, 3, 3.2, pick([[0.9, 0.4, 0.3], [0.3, 0.6, 0.9], [0.4, 0.8, 0.5], [0.95, 0.75, 0.3]]), rr(0, 3));
  }
  return trees;
}

// One builder per landmark kind — each is a distinct silhouette on the horizon.
function buildLandmark(g, lm) {
  const y = Math.max(terrainHeight(lm.x, lm.z), 1.2), c = lm.color;
  const white = [0.96, 0.96, 0.94], dark = [0.25, 0.28, 0.34];
  switch (lm.kind) {
    case "lighthouse":
      for (let i = 0; i < 6; i++) g.cylinder(lm.x, y + i * 13, lm.z, 7 - i * 0.55, 13, i % 2 ? white : c, 12);
      g.cylinder(lm.x, y + 78, lm.z, 4.6, 7, [1, 0.9, 0.45], 10);
      g.cone(lm.x, y + 85, lm.z, 5.6, 8, dark, 10);
      break;
    case "wheel": { // static rim + spokes; cabins are added as dynamic props in game.js
      g.box(lm.x - 14, y, lm.z, 3, 42, 3, dark, 0.4); g.box(lm.x + 14, y, lm.z, 3, 42, 3, dark, -0.4);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        g.sphere(lm.x + Math.cos(a) * 36, y + 42 + Math.sin(a) * 36, lm.z, 1.5, c, 6);
        if (i % 2 === 0) g.box(lm.x + Math.cos(a) * 18, y + 42 + Math.sin(a) * 18 - 0.4, lm.z, 36, 0.8, 0.8, [0.9, 0.9, 0.92], 0);
      }
      break;
    }
    case "volcano":
      g.cone(lm.x, y - 6, lm.z, 118, 128, [0.42, 0.34, 0.30], 14);
      g.cone(lm.x, y + 88, lm.z, 34, 34, [0.55, 0.48, 0.45], 12);
      g.cylinder(lm.x, y + 118, lm.z, 15, 5, [1.0, 0.42, 0.12], 12); // lava pool
      break;
    case "temple":
      for (let i = 0; i < 5; i++) g.box(lm.x, y + i * 5, lm.z, 62 - i * 10, 5, 62 - i * 10, [c[0] * (0.8 + i * 0.06), c[1] * (0.8 + i * 0.06), c[2]], 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.cylinder(lm.x + Math.cos(a) * 24, y + 25, lm.z + Math.sin(a) * 24, 1.8, 16, white, 8);
      }
      g.cone(lm.x, y + 41, lm.z, 20, 15, [0.85, 0.55, 0.25], 4);
      break;
    case "bridge":
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, x = lm.x - 130 + t * 260, yy = 4 + Math.sin(t * Math.PI) * 26;
        g.box(x, yy, lm.z, 17, 2.4, 15, [0.35, 0.38, 0.44]);
        g.box(x, yy + 2.4, lm.z - 7, 17, 1.6, 0.7, c); g.box(x, yy + 2.4, lm.z + 7, 17, 1.6, 0.7, c);
      }
      for (const sx of [-70, 70]) { g.box(lm.x + sx, 0, lm.z - 8, 4, 52, 4, c); g.box(lm.x + sx, 0, lm.z + 8, 4, 52, 4, c); }
      break;
    case "tower":
      g.cylinder(lm.x, y, lm.z, 15, 118, [0.62, 0.78, 0.92], 12, 8);
      g.cylinder(lm.x, y + 118, lm.z, 13, 12, [0.95, 0.65, 0.30], 12);
      g.cone(lm.x, y + 130, lm.z, 9, 38, [0.45, 0.75, 0.95], 10);
      g.sphere(lm.x, y + 170, lm.z, 2.4, [1, 0.35, 0.35], 8);
      break;
    case "stadium":
      g.cylinder(lm.x, y, lm.z, 56, 26, [0.88, 0.90, 0.92], 18, 62);
      g.cylinder(lm.x, y + 26, lm.z, 62, 5, c, 18, 58);
      g.cylinder(lm.x, y + 4, lm.z, 40, 2, [0.30, 0.72, 0.35], 18);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.4;
        g.box(lm.x + Math.cos(a) * 66, y, lm.z + Math.sin(a) * 66, 2, 44, 2, dark);
        g.box(lm.x + Math.cos(a) * 66, y + 44, lm.z + Math.sin(a) * 66, 9, 5, 2, [1, 0.98, 0.85]);
      }
      break;
    case "harbor":
      for (let i = 0; i < 4; i++) {
        const x = lm.x - 54 + i * 36;
        g.box(x, y, lm.z, 4, 52, 4, c); g.box(x, y + 52, lm.z + 16, 4, 4, 40, c);
        g.box(x, y + 30, lm.z + 32, 0.6, 22, 0.6, dark);
        g.box(x, y + 24, lm.z + 32, 10, 5, 4, pick(BUILDING_PALETTES));
      }
      break;
    case "market":
      for (let i = 0; i < 5; i++) {
        const x = lm.x - 52 + i * 26;
        g.box(x - 9, y, lm.z, 2.4, 17, 2.4, [0.6, 0.4, 0.3]); g.box(x + 9, y, lm.z, 2.4, 17, 2.4, [0.6, 0.4, 0.3]);
        g.cone(x, y + 17, lm.z, 15, 7, pick([[0.95, 0.4, 0.45], [0.98, 0.75, 0.3], [0.4, 0.8, 0.7]]), 4);
        g.box(x, y, lm.z + 6, 15, 4.5, 7, [0.75, 0.6, 0.45]);
      }
      break;
    case "castle":
      g.box(lm.x, y, lm.z, 54, 30, 44, c);
      for (const [dx, dz] of [[-27, -22], [27, -22], [-27, 22], [27, 22]]) {
        g.cylinder(lm.x + dx, y, lm.z + dz, 8, 46, c, 10);
        g.cone(lm.x + dx, y + 46, lm.z + dz, 9.5, 14, [0.55, 0.30, 0.35], 10);
      }
      g.box(lm.x, y + 30, lm.z, 20, 18, 18, c);
      g.cone(lm.x, y + 48, lm.z, 15, 13, [0.55, 0.30, 0.35], 4);
      break;
    case "observatory":
      g.cylinder(lm.x, y, lm.z, 22, 24, [0.82, 0.84, 0.88], 14);
      g.sphere(lm.x, y + 24, lm.z, 21, c, 14);
      g.box(lm.x + 12, y + 34, lm.z, 26, 4, 4, dark, 0.5);
      break;
    case "falls":
      g.box(lm.x, y, lm.z, 46, 64, 26, [0.5, 0.46, 0.44]);
      g.box(lm.x, y + 6, lm.z + 14, 17, 58, 1.6, [0.55, 0.85, 0.98]);
      g.cylinder(lm.x, y, lm.z + 26, 17, 1.6, [0.45, 0.80, 0.95], 14);
      break;
    case "windmills":
      for (let i = 0; i < 3; i++) {
        const x = lm.x - 44 + i * 44, yy = Math.max(terrainHeight(x, lm.z), 1.2);
        g.cylinder(x, yy, lm.z, 3.2, 46, white, 8, 1.8);
        for (let b = 0; b < 3; b++) {
          const a = b * Math.PI * 2 / 3 + i;
          g.box(x + Math.cos(a) * 11, yy + 46 + Math.sin(a) * 11, lm.z + 3, 22, 2.2, 0.6, [0.92, 0.94, 0.96], 0);
        }
      }
      break;
    case "station":
      g.box(lm.x, y, lm.z, 74, 18, 40, [0.78, 0.82, 0.88]);
      g.cylinder(lm.x, y + 18, lm.z, 30, 8, c, 14, 34);
      g.box(lm.x, y + 26, lm.z, 8, 26, 8, [0.95, 0.65, 0.30]);
      g.sphere(lm.x, y + 55, lm.z, 4, [0.5, 0.85, 0.98], 10);
      for (let i = 0; i < 6; i++) g.box(lm.x - 55 + i * 22, y, lm.z + 34, 2, 12, 2, dark);
      break;
  }
  colliders.push({ x: lm.x, z: lm.z, r: lm.kind === "volcano" ? 60 : 26 });
}

function buildWorldGeometry() {
  _seed = 20261224;
  const g = new GeoBuilder();
  buildTerrain(g);
  buildRoads(g);
  const buildings = buildCity(g);
  const trees = buildNature(g);
  for (const lm of LANDMARKS) buildLandmark(g, lm);
  return { geo: g, buildings, trees };
}
