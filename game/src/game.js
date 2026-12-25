// Sagara Isles — gameplay: on-foot + 8 vehicle types, traffic, NPC crowds, 48 missions.
"use strict";

const game = {
  started: false, time: 9.2, weather: "Clear", weatherTimer: 90,
  coins: 120, xp: 12, level: 1, done: 0,
  player: { x: -40, z: 150, y: 0, yaw: 0.6, speed: 0, hp: 100, stamina: 100, inVehicle: null, walkPhase: 0 },
  camYaw: 0.6, camPitch: 0.34, camDist: 26,
  mission: null, missionStage: "pickup", missionTimer: 0, missionIndex: 0,
  toast: "", toastUntil: 0, prompt: "",
  vehicles: [], npcs: [], keys: {}, shot: null,
};

function spawnVehicles() {
  const spots = [
    ["scooter", -52, 158], ["taxi", -28, 140], ["sports", 96, -120], ["pickup", -330, 210],
    ["bus", 60, 40], ["jeep", -120, -330], ["boat", -430, 360], ["glider", 300, -300],
    ["taxi", 180, 90], ["scooter", -190, 90], ["pickup", 260, 260], ["sports", -90, -60],
  ];
  game.vehicles = spots.map(([type, x, z], i) => ({
    type: VEHICLE_TYPES.find((v) => v.id === type), x, z,
    yaw: (i * 0.9) % (Math.PI * 2), speed: 0, parked: true, traffic: false, ring: 0, ringA: 0,
  }));
  // Moving traffic on the three ring boulevards.
  for (let i = 0; i < 26; i++) {
    const ring = [120, 220, 320][i % 3];
    game.vehicles.push({
      type: VEHICLE_TYPES[i % 6], x: 0, z: 0, yaw: 0, speed: 13 + (i % 5) * 2.4,
      parked: false, traffic: true, ring, ringA: (i / 26) * Math.PI * 2, dir: i % 2 ? 1 : -1,
    });
  }
}
function spawnNpcs() {
  const skins = [[0.85, 0.62, 0.45], [0.72, 0.50, 0.36], [0.92, 0.72, 0.55], [0.60, 0.42, 0.30]];
  game.npcs = [];
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2, r = 40 + rng() * 330;
    game.npcs.push({
      x: -40 + Math.cos(a) * r, z: 20 + Math.sin(a) * r,
      yaw: rng() * Math.PI * 2, speed: rr(1.6, 3.4), phase: rng() * 9,
      shirt: pick(BUILDING_PALETTES), skin: pick(skins), turn: rr(2, 7),
    });
  }
}

// ---- dynamic shapes ----
function drawCharacter(g, x, y, z, yaw, phase, shirt, skin, moving) {
  const swing = moving ? Math.sin(phase) * 0.55 : 0;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const limb = (ox, oy, oz, w, h, col, fwd) => {
    g.box(x + ox * c + (oz + fwd) * s, y + oy, z - ox * s + (oz + fwd) * c, w, h, w, col, yaw);
  };
  limb(-0.22, 0, 0, 0.30, 0.95, [0.25, 0.28, 0.42], swing * 0.5);          // legs
  limb(0.22, 0, 0, 0.30, 0.95, [0.25, 0.28, 0.42], -swing * 0.5);
  limb(0, 0.95, 0, 0.78, 0.85, shirt, 0);                                   // torso
  limb(-0.55, 0.95, 0, 0.24, 0.8, skin, -swing * 0.45);                     // arms
  limb(0.55, 0.95, 0, 0.24, 0.8, skin, swing * 0.45);
  g.sphere(x, y + 2.15, z, 0.34, skin, 8);                                  // head
  g.cone(x, y + 2.32, z, 0.52, 0.34, [0.95, 0.72, 0.30], 8);                // courier cap
  limb(0, 1.15, -0.48, 0.62, 0.62, [0.95, 0.55, 0.20], 0);                  // delivery backpack
}
function drawVehicle(g, v, time) {
  const t = v.type;
  let y = terrainHeight(v.x, v.z);
  if (Math.abs(v.z - 470) < 9 && v.x > -72 && v.x < 192) {
    y = Math.max(y, 6.4 + Math.sin(((v.x + 70) / 260) * Math.PI) * 26); // Pelangi Bridge deck
  }
  if (t.kind === "boat") y = Math.max(y, 0.4) + Math.sin(time * 2 + v.x) * 0.18;
  if (t.kind === "glider") y = Math.max(y + 6, 26) + Math.sin(time * 1.4) * 1.2;
  const c = t.color, dark = [0.14, 0.15, 0.18], glass = [0.55, 0.82, 0.95];
  const wheel = (ox, oz, r) => {
    const cs = Math.cos(v.yaw), sn = Math.sin(v.yaw);
    g.cylinder(v.x + ox * cs + oz * sn, y + r - 0.1, v.z - ox * sn + oz * cs, r, 0.34, dark, 8);
  };
  if (t.kind === "bike") {
    g.box(v.x, y + 0.55, v.z, 0.55, 0.75, 2.1, c, v.yaw);
    g.box(v.x, y + 1.15, v.z - 0.2, 0.6, 0.25, 0.9, dark, v.yaw);
    g.box(v.x + Math.sin(v.yaw) * -0.75, y + 1.0, v.z + Math.cos(v.yaw) * -0.75, 0.8, 0.8, 0.8, [0.95, 0.55, 0.2], v.yaw);
    wheel(0, 0.85, 0.42); wheel(0, -0.85, 0.42);
    return;
  }
  if (t.kind === "boat") {
    g.box(v.x, y + 0.4, v.z, 2.2, 1.0, 6.0, c, v.yaw);
    g.cone(v.x + Math.sin(v.yaw) * 3.6, y + 0.4, v.z + Math.cos(v.yaw) * 3.6, 1.05, 1.0, c, 4);
    g.box(v.x, y + 1.4, v.z - 0.4, 1.7, 1.1, 2.2, glass, v.yaw);
    g.box(v.x, y + 1.5, v.z - 2.6, 1.2, 1.3, 0.7, dark, v.yaw);
    return;
  }
  if (t.kind === "glider") {
    g.box(v.x, y, v.z, 1.1, 1.0, 5.5, c, v.yaw);
    g.box(v.x, y + 0.9, v.z, 9.4, 0.22, 1.5, [0.98, 0.55, 0.25], v.yaw);   // wing
    g.box(v.x, y + 0.7, v.z - 2.6, 3.4, 0.2, 1.0, [0.98, 0.55, 0.25], v.yaw);
    g.sphere(v.x, y + 1.0, v.z + 0.6, 0.55, glass, 8);
    return;
  }
  const bodyH = t.kind === "bus" ? 2.6 : t.kind === "truck" ? 1.5 : 0.95;
  g.box(v.x, y + 0.55, v.z, t.wid, bodyH, t.len, c, v.yaw);
  if (t.kind === "bus") {
    g.box(v.x, y + 2.0, v.z, t.wid + 0.06, 0.85, t.len * 0.92, glass, v.yaw);
  } else if (t.kind === "truck") {
    g.box(v.x + Math.sin(v.yaw) * 1.5, y + 2.0, v.z + Math.cos(v.yaw) * 1.5, t.wid * 0.92, 1.1, 1.9, glass, v.yaw);
    g.box(v.x - Math.sin(v.yaw) * 1.2, y + 1.1, v.z - Math.cos(v.yaw) * 1.2, t.wid * 0.94, 0.9, 2.6, [0.8, 0.82, 0.85], v.yaw);
  } else {
    g.box(v.x - Math.sin(v.yaw) * 0.2, y + 1.45, v.z - Math.cos(v.yaw) * 0.2, t.wid * 0.86, 0.8, t.len * 0.48, glass, v.yaw);
    if (t.kind === "sports") g.box(v.x - Math.sin(v.yaw) * 2.1, y + 1.5, v.z - Math.cos(v.yaw) * 2.1, t.wid, 0.18, 0.7, dark, v.yaw);
    if (t.id === "taxi") g.box(v.x, y + 2.3, v.z, 0.9, 0.4, 0.5, [1, 0.95, 0.6], v.yaw);
    if (t.kind === "jeep") g.box(v.x, y + 2.25, v.z - 0.3, t.wid * 0.9, 0.2, t.len * 0.55, [0.3, 0.34, 0.28], v.yaw);
  }
  // Headlights + wheels.
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  g.sphere(v.x + fx * (t.len / 2) - fz * t.wid * 0.32, y + 1.0, v.z + fz * (t.len / 2) + fx * t.wid * 0.32, 0.24, [1, 0.96, 0.75], 6);
  g.sphere(v.x + fx * (t.len / 2) + fz * t.wid * 0.32, y + 1.0, v.z + fz * (t.len / 2) - fx * t.wid * 0.32, 0.24, [1, 0.96, 0.75], 6);
  const wr = t.kind === "bus" ? 0.62 : 0.48;
  wheel(-t.wid / 2, t.len * 0.34, wr); wheel(t.wid / 2, t.len * 0.34, wr);
  wheel(-t.wid / 2, -t.len * 0.34, wr); wheel(t.wid / 2, -t.len * 0.34, wr);
}

function buildDynamicGeometry(time) {
  const g = new GeoBuilder();
  // Sea: animated translucent-looking layered planes (opaque, color-blended by fog/light).
  const S = WORLD.size * 1.9;
  g.quad([-S, 0.15, -S], [S, 0.15, -S], [S, 0.15, S], [-S, 0.15, S], [0.13, 0.45, 0.68]);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + time * 0.05, r = 560 + (i % 5) * 60;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    g.box(x, 0.3, z, 46, 0.25, 3.2, [0.75, 0.92, 0.98], a);
  }
  // Sky-wheel cabins turning.
  const wheel = landmarkById("wheel"), wy = Math.max(terrainHeight(wheel.x, wheel.z), 1.2);
  for (let i = 0; i < 12; i++) {
    const a = time * 0.14 + (i / 12) * Math.PI * 2;
    g.box(wheel.x + Math.cos(a) * 36, wy + 42 + Math.sin(a) * 36 - 3.4, wheel.z, 4.6, 4.2, 4.6,
          BUILDING_PALETTES[i % BUILDING_PALETTES.length]);
  }
  // Lighthouse beam at dusk/night.
  const env = environmentAt(game.time, game.weather);
  if (env.night > 0.25) {
    const lh = landmarkById("lighthouse"), ly = Math.max(terrainHeight(lh.x, lh.z), 1.2) + 81;
    const a = time * 0.5;
    g.tri([lh.x, ly, lh.z],
          [lh.x + Math.cos(a) * 230, ly - 26, lh.z + Math.sin(a) * 230],
          [lh.x + Math.cos(a + 0.16) * 230, ly - 26, lh.z + Math.sin(a + 0.16) * 230],
          [0.95, 0.88, 0.55]);
  }
  // Mission beacon + route pillars.
  if (game.mission) {
    const target = landmarkById(game.missionStage === "pickup" ? game.mission.from : game.mission.to);
    const ty = Math.max(terrainHeight(target.x, target.z), 1.2);
    const pulse = 7 + Math.sin(time * 4) * 1.6;
    g.cylinder(target.x, ty, target.z, pulse, 90, [1.0, 0.62, 0.18], 14, pulse * 0.55);
    g.sphere(target.x, ty + 96 + Math.sin(time * 3) * 3, target.z, 5, [1.0, 0.8, 0.25], 10);
    const p = game.player;
    for (let i = 1; i <= 9; i++) {
      const t = i / 10, x = p.x + (target.x - p.x) * t, z = p.z + (target.z - p.z) * t;
      g.sphere(x, Math.max(terrainHeight(x, z), 1) + 7 + Math.sin(time * 5 - i) * 1.4, z, 1.15, [1.0, 0.78, 0.3], 7);
    }
  }
  for (const v of game.vehicles) drawVehicle(g, v, time);
  for (const n of game.npcs) {
    const y = Math.max(terrainHeight(n.x, n.z), 0.8);
    drawCharacter(g, n.x, y, n.z, n.yaw, n.phase, n.shirt, n.skin, true);
  }
  const p = game.player;
  if (!p.inVehicle) {
    drawCharacter(g, p.x, Math.max(terrainHeight(p.x, p.z), 0.8), p.z, p.yaw, p.walkPhase,
                  [0.98, 0.55, 0.20], [0.85, 0.62, 0.45], Math.abs(p.speed) > 0.4);
  }
  // Rain streaks around the camera focus.
  if (game.weather === "Rain") {
    for (let i = 0; i < 240; i++) {
      const x = p.x + ((i * 37.7) % 160) - 80, z = p.z + ((i * 53.3) % 160) - 80;
      const y = 42 - ((time * 46 + i * 7.1) % 42);
      g.box(x, Math.max(terrainHeight(x, z), 0) + y, z, 0.09, 2.6, 0.09, [0.75, 0.88, 0.98]);
    }
  }
  // Clouds drifting.
  for (let i = 0; i < 22; i++) {
    const x = ((i * 211 + time * 4.5) % 1500) - 750, z = ((i * 337) % 1300) - 650;
    const shade = game.weather === "Clear" ? [0.98, 0.98, 1.0] : [0.62, 0.66, 0.72];
    g.sphere(x, 175 + (i % 4) * 16, z, 34 + (i % 5) * 9, shade, 8);
    g.sphere(x + 30, 168 + (i % 4) * 16, z + 8, 24, shade, 8);
  }
  return g;
}

// ---- missions ----
function startMission(index) {
  game.missionIndex = index % MISSIONS.length;
  game.mission = MISSIONS[game.missionIndex];
  game.missionStage = "pickup";
  game.missionTimer = game.mission.timeLimit;
}
function missionTarget() {
  if (!game.mission) return null;
  return landmarkById(game.missionStage === "pickup" ? game.mission.from : game.mission.to);
}
function toast(msg, now) { game.toast = msg; game.toastUntil = now + 3.4; }

function collide(x, z, radius) {
  for (const c of colliders) {
    const dx = x - c.x, dz = z - c.z, d2 = dx * dx + dz * dz, min = c.r + radius;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      x = c.x + (dx / d) * min; z = c.z + (dz / d) * min;
    }
  }
  const lim = WORLD.size * 0.62;
  return [Math.max(-lim, Math.min(lim, x)), Math.max(-lim, Math.min(lim, z))];
}

function updateGame(dt, now) {
  const p = game.player, k = game.keys;
  game.time = (game.time + dt / 150) % 24; // a full day in 60 minutes
  game.weatherTimer -= dt;
  if (game.weatherTimer <= 0) {
    game.weatherTimer = rr(70, 140);
    game.weather = pick(["Clear", "Clear", "Cloudy", "Rain"]);
    if (game.weather === "Rain") toast("🌧 Rain over Sagara Isles — roads are slick!", now);
  }
  // Traffic follows ring boulevards.
  for (const v of game.vehicles) {
    if (!v.traffic) continue;
    v.ringA += (v.speed / v.ring) * dt * v.dir;
    v.x = -40 + Math.cos(v.ringA) * v.ring;
    v.z = 20 + Math.sin(v.ringA) * v.ring;
    v.yaw = Math.atan2(-Math.sin(v.ringA) * v.dir, Math.cos(v.ringA) * v.dir);
  }
  // NPC strollers.
  for (const n of game.npcs) {
    n.turn -= dt;
    if (n.turn <= 0) { n.turn = rr(2, 7); n.yaw += rr(-1.4, 1.4); }
    n.x += Math.sin(n.yaw) * n.speed * dt;
    n.z += Math.cos(n.yaw) * n.speed * dt;
    n.phase += dt * n.speed * 2.6;
    const [cx, cz] = collide(n.x, n.z, 1);
    n.x = cx; n.z = cz;
    if (isWater(n.x, n.z)) n.yaw += Math.PI;
  }
  const fwd = (k["KeyW"] || k["ArrowUp"] ? 1 : 0) - (k["KeyS"] || k["ArrowDown"] ? 1 : 0);
  const turn = (k["KeyA"] || k["ArrowLeft"] ? 1 : 0) - (k["KeyD"] || k["ArrowRight"] ? 1 : 0);
  if (p.inVehicle) {
    const v = p.inVehicle, t = v.type;
    const boost = k["ShiftLeft"] || k["ShiftRight"] ? 1.45 : 1;
    v.speed += fwd * t.accel * boost * dt;
    v.speed -= v.speed * (fwd === 0 ? 0.55 : 0.16) * dt;
    if (k["Space"]) v.speed -= v.speed * 2.4 * dt;
    v.speed = Math.max(-t.top * 0.35, Math.min(t.top * boost, v.speed));
    v.yaw += turn * t.grip * dt * Math.sign(v.speed || 1) * Math.min(1, Math.abs(v.speed) / 9);
    v.x += Math.sin(v.yaw) * v.speed * dt;
    v.z += Math.cos(v.yaw) * v.speed * dt;
    if (t.kind !== "boat" && t.kind !== "glider") [v.x, v.z] = collide(v.x, v.z, 2.2);
    p.x = v.x; p.z = v.z; p.yaw = v.yaw;
    game.prompt = "<b>E</b> leave the " + t.name;
  } else {
    const sprint = (k["ShiftLeft"] || k["ShiftRight"]) && p.stamina > 2;
    const speed = sprint ? 15.5 : 8.6;
    p.stamina = Math.max(0, Math.min(100, p.stamina + (sprint && fwd ? -16 : 11) * dt));
    if (fwd !== 0 || turn !== 0) {
      const moveYaw = game.camYaw + Math.atan2(turn, fwd || 0.0001) + (fwd < 0 ? Math.PI : 0);
      p.yaw = fwd !== 0 || turn !== 0 ? game.camYaw + Math.atan2(-turn, fwd === 0 ? 0.0001 : fwd) : p.yaw;
      p.x += Math.sin(p.yaw) * speed * dt * (fwd === 0 && turn !== 0 ? 0.8 : 1);
      p.z += Math.cos(p.yaw) * speed * dt * (fwd === 0 && turn !== 0 ? 0.8 : 1);
      p.speed = speed; p.walkPhase += dt * speed * 1.55;
      [p.x, p.z] = collide(p.x, p.z, 1.1);
      if (isWater(p.x, p.z)) { p.hp = Math.max(20, p.hp - dt * 2); }
    } else p.speed = 0;
    p.hp = Math.min(100, p.hp + dt * 1.2);
    // Nearest parked vehicle prompt.
    let near = null, nd = 9;
    for (const v of game.vehicles) {
      if (v.traffic) continue;
      const d = Math.hypot(v.x - p.x, v.z - p.z);
      if (d < nd) { nd = d; near = v; }
    }
    game.nearVehicle = near;
    game.prompt = near ? "<b>E</b> drive the " + near.type.name : "";
  }
  // Mission flow.
  if (game.mission) {
    const target = missionTarget();
    const d = Math.hypot(target.x - p.x, target.z - p.z);
    if (game.missionStage === "deliver") {
      game.missionTimer -= dt;
      if (game.missionTimer <= 0) {
        toast("⏰ Too late! The " + game.mission.cargo + " went cold. Next job!", now);
        startMission(game.missionIndex + 1);
      }
    }
    if (d < 30) {
      game.prompt = game.missionStage === "pickup"
        ? "<b>F</b> pick up " + game.mission.cargo + " at " + target.name
        : "<b>F</b> deliver to " + target.name;
      if (k["KeyF"]) {
        k["KeyF"] = false;
        if (game.missionStage === "pickup") {
          game.missionStage = "deliver";
          toast("📦 Picked up " + game.mission.cargo + " — to " + landmarkById(game.mission.to).name + "!", now);
        } else {
          const bonus = Math.round(Math.max(0, game.missionTimer) * 0.6);
          const pay = game.mission.pay + bonus;
          game.coins += pay; game.done++;
          game.xp += 18 + Math.floor(game.missionIndex / 12) * 8;
          if (game.xp >= 100) { game.xp -= 100; game.level++; toast("⭐ Level " + game.level + "! Delivered: +" + pay + " coins", now); }
          else toast("✅ Delivered to " + target.name + "! +" + pay + " coins", now);
          startMission(game.missionIndex + 1);
        }
      }
    }
  }
}
