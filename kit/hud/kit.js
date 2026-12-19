// Shorts kit — HUD helpers (classic script; exposes window.ShortsKit).
// Every helper adds tweens to a paused GSAP timeline at absolute seconds,
// so everything stays seekable and deterministic.
(function () {
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const ART = {
    trophy: [
      "..AAAAAAAA..",
      "AAAAAAAAAAAA",
      "A.AAAAAWAA.A",
      "A.AAAAAWAA.A",
      ".AAAAAAAAAA.",
      "..AAAAAAAA..",
      "...AAAAAA...",
      ".....AA.....",
      ".....AA.....",
      "....AAAA....",
      "...BBBBBB...",
      "...BBBBBB...",
    ],
    padlock: [
      "....GGGG....",
      "...GG..GG...",
      "..GG....GG..",
      "..G......G..",
      "..G......G..",
      "GGGGGGGGGGGG",
      "GHHHHHHHHHHG",
      "GHHHHDDHHHHG",
      "GHHHHDDHHHHG",
      "GHHHHHDHHHHG",
      "GHHHHHDHHHHG",
      "GHHHHHHHHHHG",
      "GGGGGGGGGGGG",
    ],
    rocket: [
      ".....M.....",
      "....MMM....",
      "...CCCCC...",
      "...CCACC...",
      "...CAAAC...",
      "...CCACC...",
      "...CCCCC...",
      "..MCCCCCM..",
      ".MMCCCCCMM.",
      ".M..AAA..M.",
      ".....A.....",
    ],
    cursor: [
      "K.........",
      "KK........",
      "KWK.......",
      "KWWK......",
      "KWWWK.....",
      "KWWWWK....",
      "KWWWWWK...",
      "KWWWWWWK..",
      "KWWWWWWWK.",
      "KWWWWKKKKK",
      "KWWKWWK...",
      "KWK.KWWK..",
      "KK..KWWK..",
      "K....KWWK.",
      ".....KWWK.",
      "......KK..",
    ],
    skull: [
      "..MMMMMM..",
      ".MMMMMMMM.",
      "MMMMMMMMMM",
      "MM..MM..MM",
      "MM..MM..MM",
      "MMMMMMMMMM",
      ".MMMM.MMM.",
      "..MMMMMM..",
      "..M.M.M.M.",
    ],
  };
  const PAL = {
    A: "#ffb000",
    B: "#b07a00",
    W: "#fff2c0",
    G: "#a59cb8",
    H: "#6d6580",
    D: "#0b0a12",
    M: "#ff3d7f",
    C: "#f4e9d8",
    K: "#0b0a12",
  };

  /** Fill every <svg data-art="name"> with crisp pixel rects. */
  function paintArt(root) {
    (root || document).querySelectorAll("svg[data-art]").forEach((svg) => {
      const rows = ART[svg.getAttribute("data-art")];
      if (!rows) return;
      const w = rows[0].length;
      const h = rows.length;
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.setAttribute("shape-rendering", "crispEdges");
      let s = "";
      rows.forEach((row, y) =>
        [...row].forEach((k, x) => {
          if (k !== "." && PAL[k]) s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${PAL[k]}"/>`;
        }),
      );
      svg.innerHTML = s;
    });
  }

  /** Retro pop: scale in with a stepped overshoot. */
  function popIn(tl, sel, t, { dur = 0.22, from = 0.2 } = {}) {
    tl.fromTo(sel, { scale: from, opacity: 0 }, { scale: 1, opacity: 1, duration: dur, ease: "back.out(2.6)" }, t);
  }
  function popOut(tl, sel, t, { dur = 0.12 } = {}) {
    tl.to(sel, { scale: 0.85, opacity: 0, duration: dur, ease: "power2.in" }, t);
  }
  /** Slide in from the right like a console achievement toast. */
  function toastIn(tl, sel, t, { dx = 640, dur = 0.24 } = {}) {
    tl.fromTo(sel, { x: dx, opacity: 1 }, { x: 0, duration: dur, ease: "steps(6)" }, t);
  }
  function toastOut(tl, sel, t, { dx = 640, dur = 0.2 } = {}) {
    tl.to(sel, { x: dx, duration: dur, ease: "steps(5)" }, t);
  }
  /** Screen-shake an element: a new random offset every frame, decaying. */
  function shake(tl, sel, t, { dur = 0.4, amp = 24, seed = 1, fps = 30 } = {}) {
    const r = rng(seed);
    const n = Math.max(1, Math.round(dur * fps));
    for (let i = 0; i < n; i++) {
      const k = 1 - i / n;
      tl.set(sel, { x: (r() - 0.5) * 2 * amp * k, y: (r() - 0.5) * 2 * amp * k }, t + i / fps);
    }
    tl.set(sel, { x: 0, y: 0 }, t + n / fps);
  }
  /** Glitchy text: jitter + flicker on a fixed seeded pattern. */
  function glitch(tl, sel, t, { dur = 0.6, amp = 18, seed = 2, fps = 15, flicker = 0.25 } = {}) {
    const r = rng(seed);
    const n = Math.max(1, Math.round(dur * fps));
    for (let i = 0; i < n; i++) {
      tl.set(sel, { x: (r() - 0.5) * 2 * amp, skewX: (r() - 0.5) * 20, opacity: r() < flicker ? 0.35 : 1 }, t + i / fps);
    }
    tl.set(sel, { x: 0, skewX: 0, opacity: 1 }, t + n / fps);
  }
  /** Blink (finite) between t0 and t1. */
  function blink(tl, sel, t0, t1, period = 0.5) {
    for (let t = t0; t < t1; t += period) {
      tl.set(sel, { opacity: 1 }, t);
      tl.set(sel, { opacity: 0 }, t + period / 2);
    }
    tl.set(sel, { opacity: 1 }, t1);
  }
  /** Typewriter: reveal characters of an element's text over dur. */
  function typeOn(tl, el, t, dur) {
    const full = el.textContent;
    const n = full.length;
    for (let i = 0; i <= n; i++) tl.set(el, { textContent: full.slice(0, i) || "\u00a0" }, t + (dur * i) / n);
  }

  window.ShortsKit = { rng, ART, PAL, paintArt, popIn, popOut, toastIn, toastOut, shake, glitch, blink, typeOn };
})();
