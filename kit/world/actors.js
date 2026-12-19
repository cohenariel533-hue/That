// Reusable low-poly actors and sets for the "universe is a video game" series.
// Each factory returns { group, update?(...) } built from ps1 materials.
import {
  THREE,
  PAL,
  ps1Mat,
  ps1Basic,
  noiseTex,
  gridTex,
  glowTex,
  pixelTex,
  spriteTex,
  textTex,
  jitter,
  mulberry32,
  hash1,
} from "./ps1.js";

// ---------------------------------------------------------------- crystal
/** The AI: a floating hexagonal crystal with an amber glow. */
export function makeCrystal() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const pts = [
    new THREE.Vector2(0, -0.95),
    new THREE.Vector2(0.42, -0.3),
    new THREE.Vector2(0.46, 0.25),
    new THREE.Vector2(0, 1.05),
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  const mat = ps1Mat({ color: PAL.amber, emissive: 0x8a4a00, emissiveIntensity: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  body.add(mesh);
  // inner bright core
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    ps1Basic({ color: 0xfff2c0 }),
  );
  body.add(core);
  // wire edges for a game-y highlight
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55 }),
  );
  body.add(edges);
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex("#ffb000", 5),
    color: 0xffffff,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.85,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(3.4, 3.4, 1);
  group.add(glow);
  const light = new THREE.PointLight(PAL.amber, 6, 9, 1.6);
  light.position.set(0, 0.2, 0);
  group.add(light);
  // ground shadow blob
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 8),
    ps1Basic({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  group.add(shadow);

  return {
    group,
    body,
    mat,
    edges,
    glow,
    light,
    shadow,
    /** idle pose: bob + spin; glow 0..2 multiplier; groundY for the shadow */
    pose(t, { spin = 1, bob = 1, glow: g = 1, groundY = 0, tilt = 0 } = {}) {
      body.position.y = Math.sin(t * 2.4) * 0.14 * bob;
      body.rotation.y = t * 1.1 * spin;
      body.rotation.z = tilt;
      glow.material.opacity = 0.55 + 0.25 * g + Math.sin(t * 5.1) * 0.06;
      const s = 2.8 + g * 0.9;
      glow.scale.set(s, s, 1);
      light.intensity = 3 + 4 * g;
      mat.emissiveIntensity = 0.7 + 0.5 * g;
      const gy = groundY - group.position.y + 0.02;
      shadow.position.y = gy;
      shadow.visible = gy > -4 && gy < 0;
      const k = 1 / (1 + Math.max(0, -gy) * 0.35);
      shadow.scale.setScalar(k);
    },
    setVisible(v) {
      group.visible = v;
    },
  };
}

// ---------------------------------------------------------------- the wall
/** An invisible wall: a grid plane that only shows when hit. */
export function makeWall({ width = 16, height = 8 } = {}) {
  const tex = gridTex("#ff3d7f", { size: 16, line: 1, repeat: [width, height] });
  const mat = ps1Basic({
    map: tex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 8, 4), mat);
  mesh.position.y = height / 2;
  const group = new THREE.Group();
  group.add(mesh);
  // the seam: a thin flickering vertical crack
  const seamMat = ps1Basic({ color: PAL.magenta, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 4.2), seamMat);
  seam.position.set(0, 2.4, 0.01);
  group.add(seam);
  const seamGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 4.6),
    ps1Basic({ map: glowTex("#ff3d7f", 4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  seamGlow.position.copy(seam.position);
  group.add(seamGlow);
  return {
    group,
    mesh,
    /** f: flash 0..1 */
    flash(f) {
      mat.opacity = Math.min(1, f);
    },
    seam(f, t = 0) {
      const flick = 0.55 + 0.45 * (hash1(Math.floor(t * 24)) > 0.35 ? 1 : 0.2);
      seamMat.opacity = f * flick;
      seamGlow.material.opacity = f * 0.8 * flick;
      seam.scale.x = 1 + hash1(Math.floor(t * 18) + 5) * 1.2;
    },
  };
}

// ---------------------------------------------------------------- the island level
/** The level: a small floating island with props, at the edge of the map. */
export function makeIsland({ radius = 9, seed = 3 } = {}) {
  const group = new THREE.Group();
  const grass = noiseTex("#2f5d3a", "#3f7a45", { seed: 11, density: 0.4, repeat: [6, 6], extra: (ctx, W, H, rng) => {
    ctx.fillStyle = "#24472e";
    for (let i = 0; i < 18; i++) ctx.fillRect(Math.floor(rng() * W), Math.floor(rng() * H), 1, 1);
  } });
  const rock = noiseTex("#4a3f5c", "#352c45", { seed: 12, density: 0.45, repeat: [4, 3] });
  const top = new THREE.Mesh(
    jitter(new THREE.CylinderGeometry(radius, radius * 0.96, 0.8, 12, 1), 0.25, seed, true),
    [ps1Mat({ map: rock }), ps1Mat({ map: grass }), ps1Mat({ map: rock })],
  );
  top.position.y = -0.4;
  group.add(top);
  const under = new THREE.Mesh(
    jitter(new THREE.ConeGeometry(radius * 0.96, 7, 12, 3, true), 0.7, seed + 1),
    ps1Mat({ map: rock, side: THREE.DoubleSide }),
  );
  under.rotation.x = Math.PI;
  under.position.y = -4.3;
  group.add(under);

  const rng = mulberry32(seed + 9);
  // rocks
  const rockMat = ps1Mat({ map: noiseTex("#6b5f7d", "#544a66", { seed: 21, density: 0.4 }) });
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const r = 3 + rng() * (radius - 4);
    const s = 0.35 + rng() * 0.6;
    const m = new THREE.Mesh(jitter(new THREE.DodecahedronGeometry(s, 0), s * 0.4, 30 + i), rockMat);
    m.position.set(Math.cos(a) * r, s * 0.5, Math.sin(a) * r);
    if (m.position.x > 5 && Math.abs(m.position.z) < 4) m.position.x -= 4;
    group.add(m);
  }
  // trees
  const leaf = ps1Mat({ map: noiseTex("#2c6b3c", "#1e4d2b", { seed: 41, density: 0.5 }) });
  const trunk = ps1Mat({ color: 0x5a3a24 });
  const treeSpots = [
    [-6, -3],
    [-2.5, -6.5],
    [1.5, -7],
    [-7, 2.5],
    [-4.5, 6],
  ];
  for (const [x, z] of treeSpots) {
    const t = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 5), trunk);
    tr.position.y = 0.45;
    const cone = new THREE.Mesh(jitter(new THREE.ConeGeometry(0.8, 1.8, 6), 0.2, x * 7 + z), leaf);
    cone.position.y = 1.6;
    t.add(tr, cone);
    t.position.set(x, 0, z);
    group.add(t);
  }
  // wall-jump corridor (two tall slabs) and a corner
  const stone = ps1Mat({ map: noiseTex("#5d5470", "#463e57", { seed: 51, density: 0.4, repeat: [2, 4], extra: (ctx, W, H) => {
    ctx.fillStyle = "#3a3348";
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  } }) });
  const slabA = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6, 0.5), stone);
  const slabB = slabA.clone();
  slabA.position.set(-3.5, 3, 2.2);
  slabB.position.set(-3.5, 3, 4.6);
  group.add(slabA, slabB);
  const cornerA = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 0.5), stone);
  cornerA.position.set(2.5, 1.3, -4);
  const cornerB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.6, 3), stone);
  cornerB.position.set(1.25, 1.3, -2.75);
  group.add(cornerA, cornerB);
  // checkpoint flag near the wall
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 4), ps1Mat({ color: 0xc8c0b0 }));
  pole.position.set(5.2, 1.1, 3.2);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), ps1Mat({ color: PAL.magenta, side: THREE.DoubleSide }));
  flag.position.set(5.6, 1.9, 3.2);
  group.add(pole, flag);

  return { group, corridor: [slabA, slabB], corner: [cornerA, cornerB], flag };
}

// ---------------------------------------------------------------- void grid
export function makeVoid() {
  const group = new THREE.Group();
  const tex = gridTex("#5a1f6e", { size: 16, line: 1, repeat: [80, 80] });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400, 20, 20),
    ps1Basic({ map: tex, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -16;
  group.add(floor);
  // "edge of the map" fence: a far wall of grid
  const edge = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 40, 10, 4),
    ps1Basic({ map: gridTex("#ff3d7f", { size: 16, line: 1, repeat: [30, 10] }), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  edge.rotation.y = -Math.PI / 2;
  edge.position.set(7.6, 4, 0);
  group.add(edge);
  return { group, floor, edge };
}

// ---------------------------------------------------------------- stars
export function makeStars({ count = 500, radius = 120, seed = 5 } = {}) {
  const rng = mulberry32(seed);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rng() * 2 - 1;
    const a = rng() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * radius, u * radius, Math.sin(a) * s * radius], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: PAL.cream, size: 1, sizeAttenuation: false, fog: false }));
  return { group: pts };
}

// ---------------------------------------------------------------- rocket
export function makeRocket() {
  const group = new THREE.Group();
  const hull = ps1Mat({ map: noiseTex("#e8dcc8", "#cfc2ad", { seed: 61, density: 0.3, w: 8, h: 8 }) });
  const red = ps1Mat({ color: PAL.magenta });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 2.6, 8), hull);
  body.position.y = 1.6;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 8), red);
  nose.position.y = 3.45;
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.22, 6), ps1Basic({ color: PAL.amber }));
  win.position.set(0, 2.2, 0.57);
  group.add(body, nose, win);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.6), red);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.sin(a) * 0.62, 0.55, Math.cos(a) * 0.62);
    fin.rotation.y = a;
    group.add(fin);
  }
  const flameMat = ps1Basic({ color: PAL.amber, transparent: true, opacity: 0.95 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 6), flameMat);
  flame.rotation.x = Math.PI;
  flame.position.y = -0.55;
  const flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("#ffb000", 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  flameGlow.scale.set(3, 3, 1);
  flameGlow.position.y = -0.6;
  group.add(flame, flameGlow);
  return {
    group,
    flame(t, k = 1) {
      const f = 0.8 + 0.3 * hash1(Math.floor(t * 30));
      flame.scale.set(k, k * f * 1.4, k);
      flame.position.y = -0.3 - 0.8 * k * f;
      flame.visible = k > 0.02;
      flameGlow.material.opacity = 0.9 * k;
      flameGlow.position.y = -0.4 - 0.6 * k;
    },
  };
}

/** Speed lines: thin streaks around a vertical path, scrolled by time. */
export function makeSpeedLines({ count = 60, seed = 9 } = {}) {
  const group = new THREE.Group();
  const rng = mulberry32(seed);
  const mat = ps1Basic({ color: PAL.cream, transparent: true, opacity: 0.8 });
  const items = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2 + rng() * 3, 0.05), mat);
    const a = rng() * Math.PI * 2;
    const r = 1.6 + rng() * 5;
    items.push({ m, x: Math.cos(a) * r, z: Math.sin(a) * r, y0: rng() * 60, sp: 40 + rng() * 30 });
    group.add(m);
  }
  return {
    group,
    mat,
    update(t, centerY, k = 1) {
      for (const it of items) {
        const y = ((((it.y0 - t * it.sp) % 60) + 60) % 60) - 30;
        it.m.position.set(it.x, centerY + y, it.z);
      }
      mat.opacity = 0.8 * k;
      group.visible = k > 0.02;
    },
  };
}

// ---------------------------------------------------------------- earth
export function makeEarth({ radius = 10 } = {}) {
  const tex = pixelTex(32, 16, (ctx, W, H, rng) => {
    ctx.fillStyle = "#1d4f8f";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#3f8f4a";
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rng() * W);
      const y = 3 + Math.floor(rng() * (H - 6));
      const w = 2 + Math.floor(rng() * 6);
      const h = 1 + Math.floor(rng() * 4);
      ctx.fillRect(x, y, w, h);
    }
    ctx.fillStyle = "#f4e9d8";
    ctx.fillRect(0, 0, W, 1);
    ctx.fillRect(0, H - 1, W, 1);
  }, 71);
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2), ps1Mat({ map: tex }));
  const atmo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("#5fb0ff", 5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
  atmo.scale.set(radius * 2.9, radius * 2.9, 1);
  const group = new THREE.Group();
  group.add(atmo, mesh);
  return { group, mesh };
}

// ---------------------------------------------------------------- town
export function makeTown({ seed = 13 } = {}) {
  const group = new THREE.Group();
  const road = noiseTex("#3a3542", "#302c37", { seed: 81, density: 0.35, repeat: [10, 2], extra: (ctx, W, H) => {
    ctx.fillStyle = "#c9b98e";
    ctx.fillRect(2, Math.floor(H / 2), 6, 1);
  } });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 6, 12, 2), ps1Mat({ map: road }));
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(60, 30, 12, 6), ps1Mat({ map: noiseTex("#4d5a3c", "#3e4a31", { seed: 82, density: 0.4, repeat: [20, 10] }) }));
  sidewalk.rotation.x = -Math.PI / 2;
  sidewalk.position.set(0, -0.01, -15);
  group.add(sidewalk);
  const sidewalk2 = sidewalk.clone();
  sidewalk2.position.z = 15;
  group.add(sidewalk2);
  const rng = mulberry32(seed);
  const wallCols = [
    ["#b86b4b", "#a15c3f"],
    ["#d8c7a0", "#c4b28a"],
    ["#6f8fae", "#5e7d9b"],
    ["#c79a5a", "#b3874a"],
  ];
  const winTex = (a, b) =>
    pixelTex(16, 16, (ctx, W, H) => {
      ctx.fillStyle = a;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = b;
      for (let y = 0; y < H; y += 2) ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = "#ffcf5a";
      ctx.fillRect(3, 4, 4, 4);
      ctx.fillRect(9, 4, 4, 4);
      ctx.fillStyle = "#2a2233";
      ctx.fillRect(6, 10, 4, 6);
    });
  const roofMat = ps1Mat({ color: 0x7a2f45 });
  for (let i = 0; i < 9; i++) {
    const [a, b] = wallCols[i % wallCols.length];
    const w = 2.4 + rng() * 1.2;
    const h = 2 + rng() * 1.5;
    const house = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.4), ps1Mat({ map: winTex(a, b) }));
    box.position.y = h / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.8, 1.2, 4), roofMat);
    roof.position.y = h + 0.6;
    roof.rotation.y = Math.PI / 4;
    house.add(box, roof);
    house.position.set(-13 + i * 3.4, 0, -5 + rng() * 0.6);
    group.add(house);
  }
  // lamp posts
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 4), ps1Mat({ color: 0x2b2733 }));
    p.position.set(-7 + i * 5, 1.2, -3.2);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), ps1Basic({ color: 0xffd27a }));
    l.position.set(-7 + i * 5, 2.5, -3.2);
    group.add(p, l);
  }
  return { group };
}

// ---------------------------------------------------------------- pixel people
const PERSON_A = [
  "....hhhh....",
  "...hhhhhh...",
  "...hsssss...",
  "...sseses...",
  "...ssssss...",
  "....ssss....",
  "...cccccc...",
  "..cccccccc..",
  "..cscccccs..",
  "..cscccccs..",
  "..s.cccc.s..",
  "....pppp....",
  "....pp.pp...",
  "....pp.pp...",
  "....pp.pp...",
  "...bbb.bbb..",
];
const PERSON_B = [
  "...HHHHHH...",
  "..HHHHHHHH..",
  "..HHsssssH..",
  "..HHseseHH..",
  "..HHssssHH..",
  "..HH.ssHH...",
  "...dddddd...",
  "..dddddddd..",
  "..sddddddds.",
  "..sddddddds.",
  "...dddddd...",
  "..dddddddd..",
  "..dddddddd..",
  "....s..s....",
  "....s..s....",
  "...bb..bb...",
];
export function makePerson(kind = "a") {
  const rows = kind === "a" ? PERSON_A : PERSON_B;
  const pal =
    kind === "a"
      ? { h: "#3b2a1e", s: "#e7b48e", e: "#1b1420", c: "#3f6fb5", p: "#2b2b3a", b: "#141218" }
      : { H: "#b0552e", s: "#efc09b", e: "#1b1420", d: "#c23a6b", b: "#141218" };
  const tex = spriteTex(rows, pal);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.5 });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.2, 1.6, 1);
  sprite.center.set(0.5, 0);
  // heart above heads
  return { group: sprite, mat };
}

export function makeHeart() {
  const tex = spriteTex(
    [".mm.mm.", "mmmmmmm", "mmmmmmm", ".mmmmm.", "..mmm..", "...m..."],
    { m: "#ff3d7f" },
  );
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
  s.scale.set(0.7, 0.6, 1);
  return { group: s };
}

// ---------------------------------------------------------------- party room
export function makePartyRoom() {
  const group = new THREE.Group();
  const W = 12,
    H = 5,
    D = 10;
  const wallpaper = pixelTex(16, 16, (ctx, w, h) => {
    ctx.fillStyle = "#3a1f3d";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#4a2a4f";
    for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 2, h);
    ctx.fillStyle = "#6b3d5f";
    ctx.fillRect(1, 7, 1, 1);
    ctx.fillRect(9, 3, 1, 1);
  }, 1, [6, 3]);
  const floorTex = pixelTex(8, 8, (ctx, w, h) => {
    ctx.fillStyle = "#2a2230";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#3b3042";
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillRect(4, 4, 4, 4);
  }, 1, [10, 8]);
  const wallMat = ps1Mat({ map: wallpaper, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wallMat, wallMat, ps1Mat({ color: 0x241a2a, side: THREE.BackSide }), ps1Mat({ map: floorTex, side: THREE.BackSide }), wallMat, wallMat]);
  room.position.y = H / 2;
  group.add(room);
  // table + cloth
  const table = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 1.6), ps1Mat({ map: noiseTex("#f4e9d8", "#e2d4bd", { seed: 91, density: 0.3, w: 8, h: 8 }) }));
  table.position.set(0, 1.05, -2.6);
  group.add(table);
  for (const [x, z] of [[-1.8, -3.2], [1.8, -3.2], [-1.8, -2], [1.8, -2]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), ps1Mat({ color: 0x5a3a24 }));
    leg.position.set(x, 0.5, z);
    group.add(leg);
  }
  // cake
  const cake = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 8), ps1Mat({ color: 0xf4e9d8 }));
  const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 8), ps1Mat({ color: PAL.magenta }));
  c1.position.y = 0.2;
  c2.position.y = 0.55;
  cake.add(c1, c2);
  for (let i = 0; i < 3; i++) {
    const cd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.25, 0.05), ps1Mat({ color: 0xf4e9d8 }));
    cd.position.set(-0.15 + i * 0.15, 0.82, 0);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), ps1Basic({ color: PAL.amber }));
    fl.position.set(-0.15 + i * 0.15, 0.98, 0);
    cake.add(cd, fl);
  }
  cake.position.set(0, 1.12, -2.6);
  group.add(cake);
  // glasses
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.22, 5), ps1Mat({ color: 0xbfe3ff, transparent: true, opacity: 0.7 }));
    g.position.set(-1.6 + i * 0.25 + (i > 2 ? 1.6 : 0), 1.24, -2.2);
    group.add(g);
  }
  // chairs (empty)
  const chairMat = ps1Mat({ color: 0x7a4b2c });
  for (const [x, z, r] of [[-2.8, -1.2, 0.4], [2.8, -1.2, -0.4], [-1.2, -0.6, 0.1], [1.2, -0.6, -0.1], [-3.5, 1.2, 0.8], [3.4, 1.4, -0.7]]) {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.7), chairMat);
    seat.position.y = 0.6;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), chairMat);
    back.position.set(0, 1, -0.3);
    ch.add(seat, back);
    for (const [lx, lz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.6, 0.07), chairMat);
      l.position.set(lx, 0.3, lz);
      ch.add(l);
    }
    ch.position.set(x, 0, z);
    ch.rotation.y = Math.PI + r;
    group.add(ch);
  }
  // banner
  const { tex, width, height } = textTex(["WELCOME,", "TIME TRAVELERS"], { fg: "#f4e9d8", bg: "#ff3d7f", lineH: 11, pad: 4 });
  const bw = 6.2;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(bw, (bw * height) / width), ps1Basic({ map: tex }));
  banner.position.set(0, 3.5, -D / 2 + 0.05);
  group.add(banner);
  // bunting
  const flagCols = [PAL.amber, PAL.magenta, PAL.cream, 0x5fb0ff];
  for (let i = 0; i < 14; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 3), ps1Mat({ color: flagCols[i % 4] }));
    const x = -5.2 + i * 0.8;
    f.position.set(x, 4.6 - Math.sin((i / 13) * Math.PI) * 0.45, -D / 2 + 0.15);
    f.rotation.z = Math.PI;
    group.add(f);
  }
  // balloon cluster in the corner + one free balloon
  const balloons = [];
  const mkBalloon = (color) => {
    const b = new THREE.Group();
    const s = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.35, 0), 0.05, color & 255), ps1Mat({ color, emissive: color, emissiveIntensity: 0.15 }));
    s.scale.y = 1.2;
    const str = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.2, 0.02), ps1Basic({ color: 0xd0c8bc }));
    str.position.y = -1;
    b.add(s, str);
    return b;
  };
  const clusterCols = [PAL.amber, PAL.magenta, PAL.cream, 0x5fb0ff, PAL.magenta];
  clusterCols.forEach((c, i) => {
    const b = mkBalloon(c);
    b.position.set(4.6 + Math.cos(i * 1.3) * 0.5, 3.4 + (i % 3) * 0.45, -3.8 + Math.sin(i * 1.3) * 0.5);
    group.add(b);
    balloons.push(b);
  });
  const lone = mkBalloon(PAL.amber);
  group.add(lone);
  // warm lamp
  const lamp = new THREE.PointLight(0xffc080, 10, 14, 1.4);
  lamp.position.set(0, 4.2, -1);
  group.add(lamp);
  return { group, lone, lamp, banner, size: { W, H, D } };
}

// ---------------------------------------------------------------- cursor (3D-less helpers)
export const ACTORS_VERSION = 1;
