// Sagara Isles — world data: 14 landmarks, 6 districts, 8 vehicle types, 48 courier missions.
"use strict";
const WORLD = { size: 1240, waterLevel: 0, cityRadius: 430 };

const DISTRICTS = [
  { name: "Harbor Quarter", x: -300, z: 300, color: "#2e86ab" },
  { name: "Old Town", x: -170, z: -40, color: "#c97b4a" },
  { name: "Neon Heights", x: 150, z: -190, color: "#7b5ea7" },
  { name: "Palm Coast", x: 330, z: 210, color: "#3fa66a" },
  { name: "Volcano Highlands", x: -60, z: -430, color: "#8a5a44" },
  { name: "University Hill", x: 300, z: -330, color: "#4a7fc9" },
];

// kind drives the procedural landmark builder in world.js
const LANDMARKS = [
  { id: "lighthouse", name: "Cape Lantern Lighthouse", kind: "lighthouse", x: -470, z: 430, h: 92, color: [0.95, 0.42, 0.30] },
  { id: "wheel", name: "Sagara Sky Wheel", kind: "wheel", x: 330, z: 330, h: 78, color: [1.0, 0.72, 0.25] },
  { id: "volcano", name: "Mount Bara Volcano", kind: "volcano", x: -80, z: -500, h: 150, color: [0.45, 0.32, 0.28] },
  { id: "temple", name: "Temple of the Tide", kind: "temple", x: 430, z: -60, h: 54, color: [0.92, 0.80, 0.55] },
  { id: "bridge", name: "Pelangi Bridge", kind: "bridge", x: 60, z: 470, h: 46, color: [0.95, 0.45, 0.55] },
  { id: "tower", name: "Meridian Spire", kind: "tower", x: 150, z: -190, h: 168, color: [0.45, 0.75, 0.95] },
  { id: "stadium", name: "Garuda Bowl Stadium", kind: "stadium", x: -330, z: -260, h: 42, color: [0.35, 0.80, 0.45] },
  { id: "harbor", name: "Port Sagara Cranes", kind: "harbor", x: -380, z: 250, h: 64, color: [0.98, 0.60, 0.20] },
  { id: "market", name: "Night Market Arches", kind: "market", x: -170, z: 60, h: 30, color: [0.95, 0.35, 0.45] },
  { id: "castle", name: "Fort Karang Castle", kind: "castle", x: -450, z: -120, h: 58, color: [0.72, 0.68, 0.62] },
  { id: "observatory", name: "Star Hill Observatory", kind: "observatory", x: 330, z: -380, h: 48, color: [0.85, 0.88, 0.95] },
  { id: "falls", name: "Tirta Waterfall", kind: "falls", x: 120, z: -470, h: 70, color: [0.40, 0.80, 0.95] },
  { id: "windmills", name: "Palm Coast Windmills", kind: "windmills", x: 470, z: 190, h: 66, color: [0.95, 0.95, 0.92] },
  { id: "station", name: "Central Sky Station", kind: "station", x: 20, z: -60, h: 52, color: [0.55, 0.65, 0.85] },
];

const VEHICLE_TYPES = [
  { id: "scooter", name: "Vespa Scooter", top: 26, accel: 16, grip: 2.6, len: 2.2, wid: 0.9, color: [0.95, 0.45, 0.35], kind: "bike" },
  { id: "taxi", name: "City Taxi", top: 34, accel: 18, grip: 2.2, len: 4.4, wid: 1.9, color: [1.0, 0.78, 0.20], kind: "car" },
  { id: "pickup", name: "Harbor Pickup", top: 32, accel: 15, grip: 2.0, len: 5.0, wid: 2.0, color: [0.30, 0.65, 0.85], kind: "truck" },
  { id: "bus", name: "Island Bus", top: 28, accel: 11, grip: 1.6, len: 9.0, wid: 2.5, color: [0.40, 0.85, 0.55], kind: "bus" },
  { id: "sports", name: "Bara GT Sports", top: 52, accel: 30, grip: 2.8, len: 4.6, wid: 2.0, color: [0.90, 0.20, 0.30], kind: "sports" },
  { id: "jeep", name: "Highland Jeep", top: 30, accel: 17, grip: 2.4, len: 4.2, wid: 2.0, color: [0.45, 0.60, 0.35], kind: "jeep" },
  { id: "boat", name: "Bay Speedboat", top: 38, accel: 20, grip: 1.8, len: 6.0, wid: 2.2, color: [0.95, 0.95, 0.98], kind: "boat" },
  { id: "glider", name: "Sky Glider", top: 58, accel: 24, grip: 1.9, len: 5.5, wid: 9.0, color: [0.98, 0.85, 0.30], kind: "glider" },
];

const CARGO = [
  "fresh mangosteens", "a wedding cake", "volcano coffee beans", "a crate of lanterns",
  "boat engine parts", "silk batik rolls", "a birthday marlin", "telescope lenses",
  "orchid bouquets", "spice sacks", "a surfboard", "festival fireworks",
  "antique maps", "coconut ice cream", "a gamelan gong", "pearl necklaces",
];

// 48 missions: every landmark pair route across 4 courier tiers, generated from real landmark data.
const MISSIONS = [];
(function buildMissions() {
  const tiers = ["Local Run", "Cross-Town Dash", "Island Circuit", "Legendary Delivery"];
  for (let i = 0; i < 48; i++) {
    const from = LANDMARKS[i % LANDMARKS.length];
    const to = LANDMARKS[(i * 5 + 3) % LANDMARKS.length];
    const dist = Math.round(Math.hypot(to.x - from.x, to.z - from.z));
    MISSIONS.push({
      id: i + 1,
      tier: tiers[Math.floor(i / 12)],
      name: tiers[Math.floor(i / 12)] + " #" + (i + 1),
      from: from.id, to: to.id,
      cargo: CARGO[i % CARGO.length],
      dist,
      timeLimit: Math.max(45, Math.round(dist / 7)),
      pay: 30 + Math.round(dist / 6) + Math.floor(i / 12) * 25,
    });
  }
})();

function landmarkById(id) { return LANDMARKS.find((l) => l.id === id); }
function districtAt(x, z) {
  let best = DISTRICTS[0], bd = 1e12;
  for (const d of DISTRICTS) {
    const dd = (d.x - x) * (d.x - x) + (d.z - z) * (d.z - z);
    if (dd < bd) { bd = dd; best = d; }
  }
  return best;
}
