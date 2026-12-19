// PS1-style rendering kit for HyperFrames + Three.js.
// - Renders the 3D at low resolution (default 270x480) into a render target.
// - Post pass: ordered (Bayer 4x4) dithering to ~15-bit colour, tiny chromatic
//   fringing toward the edges, optional glitch slices, colour flash and fade.
// - Materials snap vertices to a coarse screen grid for the classic wobble.
// Everything is a pure function of the time passed in: no clocks, no rAF.
import * as THREE from "three";

THREE.ColorManagement.enabled = false;

export { THREE };

// ---------- deterministic randomness ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeInOut = (t) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

// ---------- palette ----------
export const PAL = {
  night: 0x0b0a12,
  amber: 0xffb000,
  magenta: 0xff3d7f,
  cream: 0xf4e9d8,
};

// ---------- materials ----------
const SNAP = { value: new THREE.Vector2(135, 240) };

function addSnap(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnap = SNAP;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "uniform vec2 uSnap;\nvoid main() {")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        {
          vec4 p = gl_Position;
          if (p.w > 0.0) {
            vec2 ndc = p.xy / p.w;
            ndc = floor(ndc * uSnap + 0.5) / uSnap;
            gl_Position.xy = ndc * p.w;
          }
        }`,
      );
  };
  material.customProgramCacheKey = () => "ps1-snap-" + material.type;
  return material;
}

/** Flat-shaded Lambert with vertex snapping. */
export function ps1Mat(opts = {}) {
  return addSnap(new THREE.MeshLambertMaterial({ flatShading: true, ...opts }));
}
/** Unlit material with vertex snapping (glows, grids, skies). */
export function ps1Basic(opts = {}) {
  return addSnap(new THREE.MeshBasicMaterial(opts));
}

// ---------- pixel textures ----------
/** Canvas texture drawn by fn(ctx, w, h, rng); nearest filtering, repeat wrap. */
export function pixelTex(w, h, fn, seed = 1, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  fn(ctx, w, h, mulberry32(seed));
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

export function hex(c) {
  return "#" + c.toString(16).padStart(6, "0");
}

/** Noisy two-tone texture (grass, rock, wood...). */
export function noiseTex(a, b, { w = 16, h = 16, seed = 1, density = 0.35, repeat = [1, 1], extra } = {}) {
  return pixelTex(
    w,
    h,
    (ctx, W, H, rng) => {
      ctx.fillStyle = a;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = b;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) if (rng() < density) ctx.fillRect(x, y, 1, 1);
      if (extra) extra(ctx, W, H, rng);
    },
    seed,
    repeat,
  );
}

/** Grid lines texture (for the invisible wall and the void). */
export function gridTex(lineColor, { size = 32, line = 1, bg = "rgba(0,0,0,0)", repeat = [1, 1] } = {}) {
  return pixelTex(
    size,
    size,
    (ctx, W, H) => {
      ctx.fillStyle = bg;
      ctx.clearRect(0, 0, W, H);
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = lineColor;
      ctx.fillRect(0, 0, W, line);
      ctx.fillRect(0, 0, line, H);
    },
    1,
    repeat,
  );
}

/** Soft radial glow sprite texture, quantised into rings for a retro look. */
export function glowTex(color = "#ffb000", rings = 6) {
  return pixelTex(32, 32, (ctx, W) => {
    const c = W / 2;
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
        if (d >= 1) continue;
        const a = Math.floor(Math.pow(1 - d, 2) * rings) / rings;
        if (a <= 0) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    ctx.globalAlpha = 1;
  });
}

/** Text drawn with a pixel font onto a canvas texture (font must be loaded). */
export function textTex(lines, { font = '8px "Press Start 2P"', lineH = 10, pad = 3, fg = "#f4e9d8", bg = "#ff3d7f", w, h } = {}) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  ctx.font = font;
  const width = w || Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2);
  const height = h || lines.length * lineH + pad * 2;
  c.width = width;
  c.height = height;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.font = font;
  ctx.textBaseline = "top";
  ctx.fillStyle = fg;
  lines.forEach((l, i) => {
    const tw = ctx.measureText(l).width;
    ctx.fillText(l, Math.round((width - tw) / 2), pad + i * lineH + 1);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return { tex, width, height };
}

/** Pixel-art sprite from rows of palette keys ('.' = transparent). */
export function spriteTex(rows, palette) {
  const h = rows.length;
  const w = rows[0].length;
  return pixelTex(w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    rows.forEach((row, y) => {
      [...row].forEach((k, x) => {
        if (k === "." || !palette[k]) return;
        ctx.fillStyle = palette[k];
        ctx.fillRect(x, y, 1, 1);
      });
    });
  });
}

/** Jitter geometry vertices (seeded) for a hand-made low-poly feel. */
export function jitter(geo, amount, seed = 7, keepY = false) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const map = new Map();
  const rng = mulberry32(seed);
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!map.has(k)) map.set(k, [(rng() - 0.5) * amount, keepY ? 0 : (rng() - 0.5) * amount, (rng() - 0.5) * amount]);
    const d = map.get(k);
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- renderer with post pass ----------
const POST_FRAG = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uGlitch;
  uniform float uFringe;
  uniform vec3 uFlashColor;
  uniform float uFlash;
  uniform float uFade;
  uniform float uLevels;
  varying vec2 vUv;

  float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  float bayer4(vec2 p) {
    vec2 q = mod(floor(p), 4.0);
    float x = q.x, y = q.y;
    float m =
      (y < 0.5) ? ((x < 0.5) ? 0.0 : (x < 1.5) ? 8.0 : (x < 2.5) ? 2.0 : 10.0) :
      (y < 1.5) ? ((x < 0.5) ? 12.0 : (x < 1.5) ? 4.0 : (x < 2.5) ? 14.0 : 6.0) :
      (y < 2.5) ? ((x < 0.5) ? 3.0 : (x < 1.5) ? 11.0 : (x < 2.5) ? 1.0 : 9.0) :
                  ((x < 0.5) ? 15.0 : (x < 1.5) ? 7.0 : (x < 2.5) ? 13.0 : 5.0);
    return (m + 0.5) / 16.0;
  }

  void main() {
    vec2 uv = vUv;
    float frame = floor(uTime * 30.0);
    if (uGlitch > 0.0) {
      float band = floor(uv.y * uRes.y / 5.0);
      float r = h21(vec2(band, floor(frame / 2.0)));
      if (r < uGlitch * 0.6) uv.x += (h21(vec2(band, frame)) - 0.5) * 0.25 * uGlitch;
    }
    vec2 c = uv - 0.5;
    float d = dot(c, c);
    vec2 off = c * (d * uFringe + uGlitch * 0.035);
    vec3 col;
    col.r = texture2D(tScene, uv + off).r;
    col.g = texture2D(tScene, uv).g;
    col.b = texture2D(tScene, uv - off).b;
    col = mix(col, uFlashColor, clamp(uFlash, 0.0, 1.0));
    col *= uFade;
    // ordered dither + quantise (PS1-ish 15-bit)
    float b = bayer4(gl_FragCoord.xy) - 0.5;
    col = floor(col * uLevels + 0.5 + b) / uLevels;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export function createPS1Renderer(canvas, { width = 270, height = 480 } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  const rt = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
  });
  const postMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: rt.texture },
      uRes: { value: new THREE.Vector2(width, height) },
      uTime: { value: 0 },
      uGlitch: { value: 0 },
      uFringe: { value: 0.035 },
      uFlashColor: { value: new THREE.Color(PAL.magenta) },
      uFlash: { value: 0 },
      uFade: { value: 1 },
      uLevels: { value: 24 },
    },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: POST_FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  quad.frustumCulled = false;
  postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function render(scene, camera, fx = {}) {
    const u = postMat.uniforms;
    u.uTime.value = fx.time || 0;
    u.uGlitch.value = fx.glitch || 0;
    u.uFlash.value = fx.flash || 0;
    u.uFade.value = fx.fade == null ? 1 : fx.fade;
    if (fx.flashColor != null) u.uFlashColor.value.set(fx.flashColor);
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  async function warmup(scene, camera) {
    await renderer.compileAsync(scene, camera);
    await renderer.compileAsync(postScene, postCam);
    render(scene, camera, {});
    const px = new Uint8Array(4);
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }

  return { renderer, render, warmup, width, height };
}

/** Register a HyperFrames-driven render loop: draw(t) on every seek. */
export function driveFromHyperFrames(key, buildPromise, draw) {
  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  let ready = false;
  let pending = null;
  const p = buildPromise.then(() => {
    ready = true;
    draw(pending == null ? 0 : pending);
  });
  window.__hf.buildReady[key] = p;
  window.addEventListener("hf-seek", (e) => {
    const t = e.detail.time;
    if (!ready) {
      pending = t;
      if (e.detail.waitUntil) e.detail.waitUntil(p);
      return;
    }
    draw(t);
  });
  return p;
}

/** Load a font file through the FontFace API (awaitable, no timers). */
export async function loadFont(family, url) {
  const ff = new FontFace(family, `url(${url})`);
  await ff.load();
  document.fonts.add(ff);
  return ff;
}
