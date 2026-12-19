// Part 1 — "Can AI glitch the universe?" : the 3D world, shot by shot.
// One low-res Three.js canvas for the whole film, drawn from HyperFrames time.
import {
  THREE,
  PAL,
  createPS1Renderer,
  driveFromHyperFrames,
  loadFont,
  hash1,
  clamp,
  lerp,
  smooth,
  easeOut,
  easeIn,
  easeInOut,
} from "../../kit/world/ps1.js";
import {
  makeCrystal,
  makeWall,
  makeIsland,
  makeVoid,
  makeStars,
  makeRocket,
  makeSpeedLines,
  makeEarth,
  makeTown,
  makePerson,
  makeHeart,
  makePartyRoom,
} from "../../kit/world/actors.js";

const canvas = document.getElementById("world-canvas");
const ps1 = createPS1Renderer(canvas, { width: 270, height: 480 });

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAL.night);
scene.fog = new THREE.Fog(PAL.night, 14, 60);
const camera = new THREE.PerspectiveCamera(52, 270 / 480, 0.05, 600);

let A = null; // actors, built after the font loads

const WALL_X = 7.5;
const BASE_Y = 1.6;

async function build() {
  await loadFont("Press Start 2P", "assets/fonts/PressStart2P.woff2");
  const ambient = new THREE.AmbientLight(0x6a5a8a, 1.25);
  const key = new THREE.DirectionalLight(0xfff0dd, 1.7);
  key.position.set(5, 10, 6);
  scene.add(ambient, key);

  const crystal = makeCrystal();
  // keep the crystal's light in the scene root so the light count never changes
  crystal.group.remove(crystal.light);
  scene.add(crystal.light);

  const island = makeIsland();
  const voidg = makeVoid();
  voidg.edge.material.opacity = 0;
  const wall = makeWall({ width: 16, height: 8 });
  wall.group.rotation.y = -Math.PI / 2;
  wall.group.position.x = WALL_X;

  const stars = makeStars();
  const rocket = makeRocket();
  const lines = makeSpeedLines();
  const earth = makeEarth({ radius: 7 });
  const town = makeTown();
  const pA = makePerson("a");
  const pB = makePerson("b");
  const heart = makeHeart();
  const party = makePartyRoom();
  party.group.remove(party.lamp);
  scene.add(party.lamp);

  const sets = {
    island: [island.group, voidg.group, wall.group],
    space: [stars.group, earth.group],
    town: [town.group, pA.group, pB.group, heart.group],
    party: [party.group],
  };
  for (const list of Object.values(sets)) for (const o of list) scene.add(o);
  scene.add(crystal.group, rocket.group, lines.group);

  A = { ambient, key, crystal, island, voidg, wall, stars, rocket, lines, earth, town, pA, pB, heart, party, sets };

  // compile everything once with all sets visible
  await ps1.warmup(scene, camera);
}

// ------------------------------------------------------------- helpers
function showSets(names) {
  for (const [k, list] of Object.entries(A.sets)) for (const o of list) o.visible = names.includes(k);
}
function look(pos, target, fov = 52) {
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(target[0], target[1], target[2]);
}
const v3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function shakeOffset(t, amp, seed = 1) {
  const f = Math.floor(t * 30);
  return [(hash1(f * 3 + seed) - 0.5) * 2 * amp, (hash1(f * 7 + seed + 1) - 0.5) * 2 * amp];
}
function applyShake(t, amp, seed) {
  if (amp <= 0) return;
  const [dx, dy] = shakeOffset(t, amp, seed);
  camera.translateX(dx);
  camera.translateY(dy);
}
const env = (t, t0, attack, decay) => (t < t0 ? 0 : t < t0 + attack ? (t - t0) / attack : Math.exp(-(t - t0 - attack) * decay));

function crystalAt(x, y, z, t, opts) {
  const c = A.crystal;
  c.group.visible = true;
  c.group.position.set(x, y, z);
  c.group.scale.setScalar(opts && opts.scale != null ? opts.scale : 1);
  c.pose(t, opts);
  c.light.position.set(x, y + 0.2, z);
  c.light.intensity = c.light.intensity * (opts && opts.lightK != null ? opts.lightK : 1);
}
function crystalOff() {
  A.crystal.group.visible = false;
  A.crystal.light.intensity = 0;
}
function resetCommon() {
  A.rocket.group.visible = false;
  A.rocket.group.scale.setScalar(1);
  A.party.lone.visible = false;
  A.lines.group.visible = false;
  A.wall.flash(0);
  A.wall.seam(0);
  A.voidg.edge.material.opacity = 0;
  A.party.lamp.intensity = 0;
  A.ambient.intensity = 1.25;
  A.key.intensity = 1.7;
  scene.fog.near = 14;
  scene.fog.far = 60;
  A.crystal.group.rotation.set(0, 0, 0);
  A.crystal.body.position.set(0, 0, 0);
}

// ------------------------------------------------------------- shots
// Each shot: [start, end, fn(lt, u, t) -> fx]. lt = local time, u = 0..1.
const SHOTS = [];
const shot = (t0, t1, fn) => SHOTS.push({ t0, t1, fn });

// The wall-hit framing, shared by the first and last shot so the loop is seamless.
const HIT_CAM = [1.0, 2.6, 9.0];
const HIT_LOOK = [4.3, 1.8, 0];
const HIT_FOV = 56;

// S01 0.0–1.2 : crystal slams into the invisible wall
const HIT_T = 0.35;
shot(0, 1.2, (lt, u, t) => {
  showSets(["island"]);
  let x;
  if (lt < HIT_T) x = 4.9 + 6 * lt;
  else x = 7.0 - 2.2 * (1 - Math.exp(-(lt - HIT_T) * 4));
  const hit = env(lt, HIT_T, 0.02, 3.2);
  crystalAt(x, BASE_Y, 0, t, { glow: 1 + hit, spin: 1, tilt: hit * 0.5 * Math.sin(lt * 40) });
  A.wall.flash(lt < HIT_T ? 0 : 0.15 + 0.85 * Math.exp(-(lt - HIT_T) * 2.5));
  look(HIT_CAM, HIT_LOOK, HIT_FOV);
  applyShake(t, 0.35 * env(lt, HIT_T, 0.01, 5), 3);
  return { flash: 0.35 * env(lt, HIT_T, 0.01, 14), flashColor: PAL.magenta, glitch: 0.5 * env(lt, HIT_T, 0.01, 10) };
});

// S01b 1.2–2.0 : slow push-in on the stunned crystal ("smarter than all of humanity")
shot(1.2, 2.0, (lt, u, t) => {
  showSets(["island"]);
  crystalAt(4.8, BASE_Y, 0, t, { glow: 1.1 + 0.3 * u, spin: 0.8 });
  A.wall.flash(0.12);
  look(v3([1.4, 1.4, 7.0], [2.1, 1.6, 5.6], easeInOut(u)), [4.8, 1.9, 0], 50);
  return {};
});

// S02 2.0–5.0 : it already beat the game — idle orbit
shot(2.0, 5.0, (lt, u, t) => {
  showSets(["island"]);
  const cx = 4.8;
  crystalAt(cx, BASE_Y, 0, t, { glow: 1, scale: 0.85 });
  const a = lerp(2.45, 2.0, easeInOut(u));
  look([cx + Math.cos(a) * 6.6, 2.6, Math.sin(a) * 6.6], [cx, 1.7, 0], 50);
  return {};
});

// S03 5.0–8.0 : the locked achievement — dim, slow push-in
shot(5.0, 8.0, (lt, u, t) => {
  showSets(["island"]);
  crystalAt(4.8, BASE_Y, 0, t, { glow: 0.6, spin: 0.4 });
  look(v3([4.0, 0.9, 4.4], [4.3, 1.0, 3.1], easeInOut(u)), [4.8, 2.1, 0], 50);
  A.ambient.intensity = 0.8;
  return { fade: 0.42 };
});

// S04 8.0–9.35 : clipping into the floor
shot(8.0, 9.35, (lt, u, t) => {
  showSets(["island"]);
  const sink = easeInOut(clamp(lt / 0.9));
  const jx = hash1(Math.floor(t * 15)) > 0.7 ? (hash1(Math.floor(t * 30)) - 0.5) * 0.25 : 0;
  crystalAt(0 + jx, lerp(BASE_Y, 0.05, sink), 3, t, { glow: 1.2, bob: 1 - sink, spin: 2 });
  look([3.4, 1.3, 8.4], [0, 0.6, 3], 50);
  const g = hash1(Math.floor(t * 10) + 4) > 0.55 ? 0.35 : 0.05;
  return { glitch: g * sink };
});

// S05 9.35–10.7 : wall-jumping up the corridor
shot(9.35, 10.7, (lt, u, t) => {
  showSets(["island"]);
  const k = lt * 3.2;
  const tri = 1 - 2 * Math.abs((k % 2) - 1); // -1..1
  const z = 3.4 + 0.48 * tri;
  const y = 0.9 + easeOut(u) * 4.6 + Math.sin(Math.PI * (k % 1)) * 0.3;
  crystalAt(-3.5, y, z, t, { glow: 1.2, bob: 0, spin: 3 });
  look([3.0, 2.2 + u * 1.6, 3.4], [-3.5, 2.8 + u * 1.8, 3.4], 50);
  const contact = Math.abs(tri) > 0.93 ? 0.12 : 0;
  return { flash: contact, flashColor: PAL.cream };
});

// S06 10.7–12.0 : spinning through a corner
shot(10.7, 12.0, (lt, u, t) => {
  showSets(["island"]);
  const p = v3([3.4, 1.4, -1.6], [-0.6, 1.4, -5.8], easeInOut(u));
  crystalAt(p[0], p[1], p[2], t, { glow: 1.3, bob: 0, spin: 9 });
  A.crystal.group.rotation.x = lt * 8;
  look([7.2, 3.2, 3.6], [1.6, 1.3, -3.6], 54);
  const inside = u > 0.35 && u < 0.7;
  return { glitch: inside ? 0.55 : 0.05, flash: inside ? 0.1 : 0, flashColor: PAL.magenta };
});

// S07 12.0–14.0 : blasting off in a low-poly rocket
const RX = -1.2,
  RZ = 1.2;
shot(12.0, 14.0, (lt, u, t) => {
  showSets(["island"]);
  const r = A.rocket;
  r.group.visible = true;
  r.group.rotation.set(0, 0.4, 0);
  const ign = 0.45;
  const ry = lt < ign ? 0 : 0.5 * 11 * (lt - ign) * (lt - ign);
  r.group.position.set(RX, ry, RZ);
  r.flame(t, lt < ign - 0.15 ? 0 : clamp((lt - (ign - 0.15)) / 0.3));
  // crystal flies into the window, then rides inside
  if (lt < 0.38) {
    const q = easeIn(lt / 0.38);
    const p = v3([1.4, 2.2, 3.0], [RX + 0.2, 2.2, RZ + 0.6], q);
    crystalAt(p[0], p[1], p[2], t, { glow: 1, scale: lerp(0.7, 0.1, q) });
  } else crystalOff();
  const camY = 1.6 + ry * 0.75;
  look([RX + 4.6, camY, RZ + 6.4], [RX, ry + 1.8, RZ], 54);
  const sl = clamp((lt - 0.9) / 0.4);
  A.lines.group.rotation.set(0, 0, 0);
  A.lines.group.position.set(RX, 0, RZ);
  A.lines.update(t, ry + 2, sl);
  applyShake(t, 0.08 * clamp((lt - 0.3) / 0.2) * (1 - u * 0.5), 9);
  scene.fog.far = 80;
  return { flash: 0.25 * env(lt, ign, 0.02, 8), flashColor: PAL.amber };
});

// S08 14.0–16.0 : in space, two clocks (HUD) — rocket streaks past
shot(14.0, 16.0, (lt, u, t) => {
  showSets(["space"]);
  crystalOff();
  const r = A.rocket;
  r.group.visible = true;
  const rx = lerp(-3.2, 2.6, u);
  r.group.position.set(rx, -0.6, 0);
  r.group.rotation.set(0.25, 0, -Math.PI / 2);
  r.flame(t, 1);
  A.earth.group.position.set(-3, -13, -12);
  A.earth.mesh.rotation.y = t * 0.1;
  A.lines.group.rotation.set(0, 0, -Math.PI / 2);
  A.lines.group.position.set(0, -0.6, 0);
  A.lines.update(t, rx, 1);
  look([0.4, 1.2, 9], [0, -0.8, 0], 52);
  scene.fog.near = 300;
  scene.fog.far = 600;
  return {};
});

// S09 16.0–17.5 : orbit — achievement unlocked (forward time travel)
function spaceFog() {
  scene.fog.near = 300;
  scene.fog.far = 600;
}
shot(16.0, 17.5, (lt, u, t) => {
  showSets(["space"]);
  crystalOff();
  const r = A.rocket;
  r.group.visible = true;
  r.flame(t, 0.6);
  spaceFog();
  A.earth.group.position.set(0, 0, 0);
  A.earth.mesh.rotation.y = t * 0.15;
  const a = 0.6 + lt * 0.9;
  r.group.position.set(Math.cos(a) * 9.5, 1.2, Math.sin(a) * 9.5);
  r.group.rotation.set(0, -a, Math.PI / 2);
  r.group.scale.setScalar(0.7);
  look([2, 5, 24], [0, 0, 0], 50);
  return {};
});

// S09b 17.5–19.0 : close on the rocket coasting home ("a tiny bit younger")
shot(17.5, 19.0, (lt, u, t) => {
  showSets(["space"]);
  crystalOff();
  const r = A.rocket;
  r.group.visible = true;
  r.flame(t, 0.6);
  spaceFog();
  r.group.scale.setScalar(1);
  r.group.position.set(0, Math.sin(lt * 2) * 0.15, 0);
  r.group.rotation.set(0.2, 0.6, -Math.PI / 2 + 0.15);
  A.earth.group.position.set(-5, -9, -16);
  A.earth.mesh.rotation.y = t * 0.15;
  look(v3([2.6, 1.4, 6.5], [2.4, 1.3, 6.0], easeInOut(u)), [0.2, 0, 0], 50);
  return {};
});

// S10 19.0–21.4 : grandparents walk toward each other in a low-poly town
const PERSON_Y = 0;
shot(19.0, 21.4, (lt, u, t) => {
  showSets(["town"]);
  crystalOff();
  scene.fog.near = 10;
  scene.fog.far = 40;
  const ax = lerp(-5, -0.85, easeOut(u));
  const bx = lerp(5, 0.85, easeOut(u));
  const step = (s) => Math.abs(Math.sin(lt * 9 + s)) * 0.08 * (1 - smooth(u / 0.75));
  A.pA.group.position.set(ax, PERSON_Y + step(0), 0.4);
  A.pB.group.position.set(bx, PERSON_Y + step(1), 0.4);
  const h = smooth((u - 0.72) / 0.16);
  A.heart.group.visible = h > 0.01;
  A.heart.group.position.set(0, 2.1 + Math.sin(lt * 6) * 0.05, 0.4);
  A.heart.group.scale.set(0.7 * h, 0.6 * h, 1);
  look(v3([0, 1.5, 7.2], [0, 1.3, 6.2], u), [0, 1.0, 0], 50);
  return {};
});

// S11 21.4–23.7 : the crystal drops in and blocks them
shot(21.4, 23.7, (lt, u, t) => {
  showSets(["town"]);
  scene.fog.near = 10;
  scene.fog.far = 40;
  const fall = clamp(lt / 0.45);
  let y = lerp(7, 1.0, easeIn(fall));
  if (lt > 0.45) y = 1.0 + Math.abs(Math.sin((lt - 0.45) * 7)) * 0.4 * Math.exp(-(lt - 0.45) * 3);
  crystalAt(0, y, 0.4, t, { glow: 1.2, bob: 0, spin: 1.5, groundY: 0 });
  const push = smooth((lt - 0.45) / 0.35);
  A.pA.group.position.set(lerp(-0.85, -2.0, push), 0, 0.4);
  A.pB.group.position.set(lerp(0.85, 2.0, push), 0, 0.4);
  A.heart.group.visible = lt < 0.45;
  A.heart.group.position.set(0, 2.1, 0.4);
  A.heart.group.scale.set(0.7, 0.6, 1);
  look([0.9, 1.2, 4.6], [0, 1.15, 0], 50);
  applyShake(t, 0.18 * env(lt, 0.45, 0.01, 6), 21);
  return { flash: 0.2 * env(lt, 0.45, 0.01, 10), flashColor: PAL.amber };
});

// S12 23.7–26.0 : the crystal flickers out — save file corrupted
shot(23.7, 26.0, (lt, u, t) => {
  showSets(["town"]);
  A.heart.group.visible = false;
  scene.fog.near = 10;
  scene.fog.far = 40;
  A.pA.group.position.set(-2.0, 0, 0.4);
  A.pB.group.position.set(2.0, 0, 0.4);
  const p = clamp(lt / 1.9);
  const on = lt < 1.9 && hash1(Math.floor(t * 20) + 77) > p * 0.9;
  if (on) {
    crystalAt((hash1(Math.floor(t * 30)) - 0.5) * 0.3 * p, 1.0 + Math.sin(lt * 3) * 0.05, 0.4, t, { glow: 1 - p * 0.5, bob: 0.3, groundY: 0 });
  } else crystalOff();
  look(v3([0, 1.5, 6.2], [0, 1.4, 5.0], easeOut(u)), [0, 1.1, 0], 50);
  const g = 0.15 + 0.75 * p * (hash1(Math.floor(t * 12)) > 0.4 ? 1 : 0.4);
  return { glitch: g, flash: on ? 0 : 0.08, flashColor: PAL.magenta };
});

// S13 26.0–28.6 : the party room, wide drift
function partyLight(k = 1) {
  A.party.lamp.intensity = 10 * k;
  A.ambient.intensity = 0.9 * k;
  A.key.intensity = 0.4 * k;
  scene.fog.near = 20;
  scene.fog.far = 45;
}
function loneBalloon(x, y, z, t) {
  const b = A.party.lone;
  b.visible = true;
  b.position.set(x, y + Math.sin(t * 1.7) * 0.05, z);
  b.rotation.z = Math.sin(t * 1.3) * 0.08;
}
shot(26.0, 27.3, (lt, u, t) => {
  showSets(["party"]);
  crystalOff();
  partyLight(1);
  A.party.lone.visible = false;
  look(v3([-4.3, 2.7, 4.0], [-3.0, 2.6, 4.2], easeInOut(u)), [0.3, 2.3, -3.5], 54);
  return {};
});

// S13b 27.3–28.6 : drifting toward the empty table ("a party for time travelers")
shot(27.3, 28.6, (lt, u, t) => {
  showSets(["party"]);
  crystalOff();
  partyLight(1);
  A.party.lone.visible = false;
  look(v3([-1.4, 1.7, 2.6], [-0.7, 1.8, 2.0], easeInOut(u)), [0.4, 2.3, -4.5], 56);
  return {};
});

// S14 28.6–31.0 : closer on the table, nobody here
shot(28.6, 31.0, (lt, u, t) => {
  showSets(["party"]);
  crystalOff();
  partyLight(1);
  A.party.lone.visible = false;
  look(v3([3.6, 1.9, 0.8], [2.4, 1.8, 1.3], easeInOut(u)), [-0.2, 1.4, -2.8], 52);
  return {};
});

// S15 31.0–32.0 : silence — one balloon drifts across the empty room
shot(31.0, 32.0, (lt, u, t) => {
  showSets(["party"]);
  crystalOff();
  partyLight(0.85);
  loneBalloon(lerp(-2.4, -0.8, u), 3.0 + u * 0.15, -1.5, t);
  look([0, 2.3, 4.6], [0, 2.4, -4], 64);
  return { fade: 0.95 };
});

// S16 32.0–34.0 : NOBODY CAME — lights dim, slow push
shot(32.0, 34.0, (lt, u, t) => {
  showSets(["party"]);
  crystalOff();
  partyLight(lerp(0.85, 0.55, u));
  A.party.lone.visible = false;
  look(v3([0.5, 2.7, 1.2], [0.4, 2.6, 0.6], u), [0.3, 1.3, -2.6], 55);
  return { fade: lerp(0.7, 0.4, u) };
});

// S17 34.0–36.6 : pull back from the crystal
shot(34.0, 36.6, (lt, u, t) => {
  showSets(["island"]);
  crystalAt(3, BASE_Y, 0, t, { glow: 1 });
  const k = easeInOut(u);
  look(v3([4.0, 1.9, 2.6], [8.5, 6.5, 15], k), [3, 1.5, 0], 52);
  scene.fog.far = lerp(60, 110, k);
  A.voidg.edge.material.opacity = 0.22 * k;
  return {};
});

// S18 36.6–39.4 : the world is a small island at the edge of the map
shot(36.6, 39.4, (lt, u, t) => {
  showSets(["island"]);
  crystalAt(3, BASE_Y, 0, t, { glow: 1.5 });
  const a = lerp(2.35, 2.75, u);
  look([2 + Math.cos(a) * 30, 13, Math.sin(a) * 30], [2, -2, 0], 50);
  scene.fog.near = 30;
  scene.fog.far = 140;
  A.voidg.edge.material.opacity = 0.28;
  A.wall.flash(0.12 + 0.1 * Math.sin(lt * 4));
  return {};
});

// S19 39.4–42.0 : a thin flickering seam in the wall
shot(39.4, 42.0, (lt, u, t) => {
  showSets(["island"]);
  const x = lerp(5.0, 6.1, easeOut(u));
  crystalAt(x, BASE_Y, lerp(-0.6, 0.0, u), t, { glow: 1.2, spin: 0.6 });
  A.wall.flash(0.1);
  A.wall.seam(smooth(lt / 0.5), t);
  look([2.4, 2.3, 4.8], [6.6, 2.1, 0], 50);
  return {};
});

// S20 42.0–44.0 : menu background A (dimmed)
shot(42.0, 44.0, (lt, u, t) => {
  showSets(["island"]);
  crystalAt(5.6, BASE_Y, 0, t, { glow: 1 });
  A.wall.seam(0.8, t);
  look(v3([1.5, 2.0, 4.8], [1.9, 2.0, 4.4], u), [5.6, 1.8, 0], 50);
  return { fade: 0.38 };
});

// S21 44.0–46.0 : menu background B — the seam close-up (dimmed)
shot(44.0, 46.0, (lt, u, t) => {
  showSets(["island"]);
  crystalAt(6.1, BASE_Y, -1.3, t, { glow: 1.2 });
  A.wall.flash(0.12);
  A.wall.seam(1, t);
  look(v3([3.4, 2.6, 4.6], [3.7, 2.5, 4.2], u), [WALL_X, 2.3, 0], 52);
  return { fade: 0.38 };
});

// S22 46.0–48.0 : the crystal backs up from the wall
shot(46.0, 48.0, (lt, u, t) => {
  showSets(["island"]);
  const x = lerp(5.6, 1.9, easeInOut(clamp(lt / 1.6)));
  crystalAt(x, BASE_Y, 0, t, { glow: 1 + u * 0.4, spin: 0.7 });
  look([-3.6, 2.6, 6.8], [3.4, 1.8, 0], 52);
  return {};
});

// S23 48.0–50.0 : charge — accelerates into the opening frame (loop)
shot(48.0, 50.0, (lt, u, t) => {
  showSets(["island"]);
  let x = 1.9;
  if (lt > 1.0) x = 1.9 + 0.5 * 6 * (lt - 1.0) * (lt - 1.0);
  const charge = clamp(lt / 1.0);
  const vib = lt < 1.0 ? (hash1(Math.floor(t * 30)) - 0.5) * 0.12 * charge : 0;
  crystalAt(x + vib, BASE_Y, vib * 0.5, t, { glow: 1 + charge * 0.9, spin: 1 + charge * 2 });
  look(HIT_CAM, HIT_LOOK, HIT_FOV);
  return { flash: 0.08 * charge * (hash1(Math.floor(t * 15)) > 0.5 ? 1 : 0), flashColor: PAL.amber };
});

// ------------------------------------------------------------- draw
// Shots are laid out in draft seconds; window.PartWarp (assets/warp.js, from the
// voice timing) moves every cut onto the narration. Inside a shot, time runs at
// real speed (lt) so hits, launches and falls keep their snap, while u spans the
// whole stretched shot so camera moves fill it.
const WARP = window.PartWarp || { W: (d) => d, total: 50 };
for (const s of SHOTS) {
  s.r0 = WARP.W(s.t0);
  s.r1 = WARP.W(s.t1);
}
const LOOP_END = SHOTS[SHOTS.length - 1].r1;
function draw(t) {
  if (!A) return;
  t = clamp(t, 0, LOOP_END - 0.001);
  resetCommon();
  let s = SHOTS[SHOTS.length - 1];
  for (const sh of SHOTS) if (t >= sh.r0 && t < sh.r1) { s = sh; break; }
  const lt = t - s.r0;
  const u = clamp(lt / (s.r1 - s.r0));
  const fx = s.fn(lt, u, t) || {};
  // a 2-frame digital hiccup on every cut
  if (lt < 2 / 30 && s.t0 > 0) fx.glitch = Math.max(fx.glitch || 0, 0.25);
  fx.time = t;
  ps1.render(scene, camera, fx);
}

driveFromHyperFrames("world", build(), draw);
