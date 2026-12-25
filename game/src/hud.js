// Sagara Isles — HUD: minimap, world map with 14 labelled landmarks, mission card.
"use strict";

const $ = (id) => document.getElementById(id);

function mapColorAt(x, z) {
  const h = terrainHeight(x, z);
  if (h < 0.6) return "#1b6ca8";
  if (h < 1.8) return "#e8d29a";
  if (Math.hypot(x + 40, z - 20) < 330 && h < 12) return "#9aa3ad";
  if (h < 9) return "#57a85e";
  if (h < 26) return "#2f7d46";
  if (h < 62) return "#8a7a6a";
  return "#eef2f5";
}

// Pre-render the island once; minimap and world map both sample it, so the map matches the world.
const islandCanvas = document.createElement("canvas");
islandCanvas.width = 320; islandCanvas.height = 320;
(function paintIsland() {
  const ctx = islandCanvas.getContext("2d");
  const S = WORLD.size * 1.18;
  for (let i = 0; i < 320; i += 2) for (let j = 0; j < 320; j += 2) {
    const x = (i / 320 - 0.5) * S, z = (j / 320 - 0.5) * S;
    ctx.fillStyle = mapColorAt(x, z);
    ctx.fillRect(i, j, 2, 2);
  }
  // Ring boulevards + avenues.
  ctx.strokeStyle = "rgba(30,34,42,0.85)"; ctx.lineWidth = 2.4;
  const toPx = (x, z) => [(x / S + 0.5) * 320, (z / S + 0.5) * 320];
  for (const r of [120, 220, 320]) {
    ctx.beginPath();
    const [cx, cy] = toPx(-40, 20);
    ctx.arc(cx, cy, (r / S) * 320, 0, Math.PI * 2); ctx.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    const [x1, y1] = toPx(-40, 20);
    const [x2, y2] = toPx(-40 + Math.cos(a) * 470, 20 + Math.sin(a) * 470);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
})();

function drawMinimap() {
  const cv = $("minimap"), ctx = cv.getContext("2d");
  const p = game.player, range = 430; // world units across the minimap
  ctx.clearRect(0, 0, 220, 220);
  ctx.save();
  ctx.beginPath(); ctx.arc(110, 110, 108, 0, Math.PI * 2); ctx.clip();
  const S = WORLD.size * 1.18;
  const sx = ((p.x - range / 2) / S + 0.5) * 320, sy = ((p.z - range / 2) / S + 0.5) * 320;
  const sw = (range / S) * 320;
  ctx.drawImage(islandCanvas, sx, sy, sw, sw, 0, 0, 220, 220);
  const toMap = (x, z) => [110 + ((x - p.x) / range) * 220, 110 + ((z - p.z) / range) * 220];
  // Route to mission target.
  const target = missionTarget();
  if (target) {
    const [tx, ty] = toMap(target.x, target.z);
    ctx.strokeStyle = "#ffb03a"; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(110, 110); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#ffb03a"; ctx.font = "bold 20px Arial"; ctx.textAlign = "center";
    ctx.fillText("✦", Math.max(14, Math.min(206, tx)), Math.max(20, Math.min(212, ty)));
  }
  for (const lm of LANDMARKS) {
    const [x, y] = toMap(lm.x, lm.z);
    if (x < 4 || x > 216 || y < 4 || y > 216) continue;
    ctx.fillStyle = "#ffd166"; ctx.strokeStyle = "#7a4a12"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  for (const v of game.vehicles) {
    if (!v.traffic) continue;
    const [x, y] = toMap(v.x, v.z);
    if (x < 4 || x > 216 || y < 4 || y > 216) continue;
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  // Player arrow.
  ctx.save(); ctx.translate(110, 110); ctx.rotate(Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)) + Math.PI);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#b3541e"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  $("compass").textContent = dirs[Math.round(((game.camYaw % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8];
}

function drawBigMap() {
  const cv = $("bigmap-canvas"), ctx = cv.getContext("2d");
  const S = WORLD.size * 1.18;
  const toPx = (x, z) => [(x / S + 0.5) * 860, (z / S + 0.5) * 620 * (860 / 860) * 0.98 + 6];
  ctx.fillStyle = "#0d2b45"; ctx.fillRect(0, 0, 860, 620);
  ctx.drawImage(islandCanvas, 70, 0, 720, 620);
  const px = (x, z) => [70 + (x / S + 0.5) * 720, (z / S + 0.5) * 620];
  // District labels.
  ctx.textAlign = "center";
  for (const d of DISTRICTS) {
    const [x, y] = px(d.x, d.z);
    ctx.font = "900 17px Arial"; ctx.fillStyle = "rgba(6,20,36,0.75)";
    ctx.fillText(d.name.toUpperCase(), x + 1, y + 1);
    ctx.fillStyle = "#ffffff"; ctx.fillText(d.name.toUpperCase(), x, y);
  }
  // Route.
  const target = missionTarget(), p = game.player;
  if (target) {
    const [x1, y1] = px(p.x, p.z), [x2, y2] = px(target.x, target.z);
    ctx.strokeStyle = "#ffb03a"; ctx.lineWidth = 4; ctx.setLineDash([11, 8]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  }
  // Landmarks with names — all 14.
  for (const lm of LANDMARKS) {
    const [x, y] = px(lm.x, lm.z);
    ctx.fillStyle = "#ffd166"; ctx.strokeStyle = "#7a4a12"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = "bold 13.5px Arial";
    ctx.fillStyle = "rgba(6,20,36,0.8)"; ctx.fillText(lm.name, x + 1, y - 13);
    ctx.fillStyle = "#ffe9a8"; ctx.fillText(lm.name, x, y - 14);
  }
  const [mx, my] = px(p.x, p.z);
  ctx.fillStyle = "#ff5d73"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(mx, my, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.font = "900 14px Arial"; ctx.fillStyle = "#fff"; ctx.fillText("YOU", mx, my - 14);
  if (target) {
    const [tx, ty] = px(target.x, target.z);
    ctx.font = "bold 30px Arial"; ctx.fillStyle = "#ffb03a"; ctx.fillText("✦", tx, ty - 24);
  }
}

function refreshHud(now) {
  const p = game.player;
  const hh = Math.floor(game.time), mm = Math.floor((game.time - hh) * 60);
  $("clock").textContent = String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
  $("weather").textContent = game.weather === "Rain" ? "🌧 Rain" : game.weather === "Cloudy" ? "☁ Cloudy" : "☀ Clear";
  $("district").textContent = districtAt(p.x, p.z).name;
  $("hp-fill").style.width = p.hp + "%";
  $("st-fill").style.width = p.stamina + "%";
  $("xp-fill").style.width = game.xp + "%";
  $("coins").textContent = game.coins;
  $("level").textContent = game.level;
  $("done").textContent = game.done;
  if (game.mission) {
    const m = game.mission, target = missionTarget();
    const from = landmarkById(m.from), to = landmarkById(m.to);
    $("mission-name").textContent = m.name + " — " + m.tier;
    $("mission-desc").textContent = game.missionStage === "pickup"
      ? "Pick up " + m.cargo + " at " + from.name + ", deliver to " + to.name + "."
      : "Deliver " + m.cargo + " to " + to.name + " before the clock runs out!";
    const d = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
    $("mission-dist").textContent = "➤ " + d + " m";
    $("mission-time").textContent = game.missionStage === "deliver"
      ? "⏱ " + Math.max(0, Math.ceil(game.missionTimer)) + "s" : "⏱ " + m.timeLimit + "s after pickup";
    $("mission-pay").textContent = "◉ " + m.pay + " coins";
    $("mission-fill").style.width = (game.missionStage === "deliver"
      ? Math.max(0, game.missionTimer / m.timeLimit) * 100 : 100) + "%";
  }
  const toastEl = $("toast");
  if (game.toast && now < game.toastUntil) {
    toastEl.textContent = game.toast; toastEl.classList.remove("hidden");
  } else toastEl.classList.add("hidden");
  const promptEl = $("prompt");
  if (game.prompt && game.started) {
    promptEl.innerHTML = game.prompt; promptEl.classList.remove("hidden");
  } else promptEl.classList.add("hidden");
  const speedo = $("speedo");
  if (p.inVehicle) {
    speedo.classList.remove("hidden");
    $("speed").textContent = Math.round(Math.abs(p.inVehicle.speed) * 3.6);
    $("vehicle-name").textContent = p.inVehicle.type.name.toUpperCase();
  } else speedo.classList.add("hidden");
  drawMinimap();
}
