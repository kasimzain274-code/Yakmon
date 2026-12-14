// Core motion engine: easing, keyframes, scenes with 3D camera rigs,
// velocity-driven directional motion blur, and 3D word-by-word captions.
export const FPS = 30, W = 1920, H = 1080;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const E = {
  lin: p => p,
  i2: p => p * p, o2: p => 1 - (1 - p) * (1 - p),
  i3: p => p * p * p, o3: p => 1 - Math.pow(1 - p, 3),
  io3: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
  io2: p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
  o5: p => 1 - Math.pow(1 - p, 5),
  i5: p => p * p * p * p * p,
  oX: p => p >= 1 ? 1 : 1 - Math.pow(2, -10 * p),
  iX: p => p <= 0 ? 0 : Math.pow(2, 10 * p - 10),
  ioX: p => p <= 0 ? 0 : p >= 1 ? 1 : p < .5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2,
  oB: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  oBs: p => { const c1 = 3.2, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  oEl: p => p === 0 ? 0 : p === 1 ? 1 : Math.pow(2, -9 * p) * Math.sin((p * 10 - .75) * (2 * Math.PI) / 3.2) + 1,
};
// piecewise keyframes: [[t,v],[t,v,'ease'],...] — ease applies to segment ending at that key
export function K(t, keys) {
  if (typeof keys === 'number') return keys;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e = 'io3'] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; return lerp(v0, v1, E[e](seg(t, t0, t1))); }
  }
  return keys[keys.length - 1][1];
}
// deterministic noise for handheld drift
export const wob = (t, f = 1, seed = 0) => Math.sin(t * 1.3 * f + seed) * .6 + Math.sin(t * 2.17 * f + seed * 2.3) * .3 + Math.sin(t * 3.91 * f + seed * .7) * .1;

export const $ = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };

let filterN = 0;
function mkFilter() {
  const id = 'mb' + (filterN++);
  const defs = document.getElementById('defs');
  defs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="0 0" edgeMode="duplicate"/></filter>`);
  return { id, node: defs.lastElementChild.firstElementChild };
}

export const scenes = [];
// A DOM scene: element with a 3D camera rig. cam = {x,y,z,rx,ry,rz,s,o,blur} keyframe tracks.
export function Scene(name, { t0, t1, cam = {}, bg = '', persp = 1400, z = 1, mb = 1, update } = {}) {
  const el = $(`<div class="scene" data-name="${name}" style="background:${bg};perspective:${persp}px;z-index:${z}"><div class="rig"></div></div>`);
  document.getElementById('stage').appendChild(el);
  const f = mkFilter();
  const s = { name, el, rig: el.firstElementChild, t0, t1, cam, mb, f, update, add(h) { const n = typeof h === 'string' ? $(h) : h; this.rig.appendChild(n); return n; } };
  scenes.push(s);
  return s;
}
const camAt = (c, t) => ({
  x: K(t, c.x ?? 0), y: K(t, c.y ?? 0), z: K(t, c.z ?? 0),
  rx: K(t, c.rx ?? 0), ry: K(t, c.ry ?? 0), rz: K(t, c.rz ?? 0),
  s: K(t, c.s ?? 1), o: K(t, c.o ?? 1), blur: K(t, c.blur ?? 0), bx: K(t, c.bx ?? 0), by: K(t, c.by ?? 0),
  ox: K(t, c.ox ?? 0), oy: K(t, c.oy ?? 0), hand: c.hand ?? 1,
});
export function camTransform(c, t) {
  const h = c.hand; // subtle handheld float, like the reference's constant drift
  const x = c.x + wob(t, .7, 1) * 6 * h, y = c.y + wob(t, .6, 4) * 5 * h;
  const rx = c.rx + wob(t, .5, 2) * .6 * h, ry = c.ry + wob(t, .45, 7) * .8 * h;
  return `translate3d(${x}px,${y}px,${c.z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${c.rz}deg) scale(${c.s})`;
}
// screen-space velocity → directional blur (px stdDev)
export function motionBlur(cam, t, k = 1) {
  const dt = 1 / FPS, a = camAt(cam, t - dt * .5), b = camAt(cam, t + dt * .5);
  const zf = 1400 / Math.max(200, 1400 - b.z);
  let vx = (b.x - a.x) * zf + (b.ry - a.ry) * 24 * zf + (b.rz - a.rz) * 8;
  let vy = (b.y - a.y) * zf - (b.rx - a.rx) * 24 * zf;
  let vz = Math.abs(b.z - a.z) * .045 + Math.abs(b.s - a.s) * 900;
  const bx = clamp(Math.abs(vx) * .33 * k + vz * k, 0, 60), by = clamp(Math.abs(vy) * .33 * k + vz * k, 0, 60);
  return [bx, by];
}
export function applyScene(s, t) {
  const on = t >= s.t0 && t < s.t1;
  s.el.style.visibility = on ? 'visible' : 'hidden';
  if (!on) return;
  const c = camAt(s.cam, t);
  s.rig.style.transform = camTransform(c, t);
  s.el.style.perspectiveOrigin = `${50 + c.ox}% ${50 + c.oy}%`;
  s.el.style.opacity = c.o;
  let [bx, by] = s.mb ? motionBlur(s.cam, t, s.mb) : [0, 0];
  bx += c.blur + c.bx; by += c.blur + c.by;
  if (bx > .3 || by > .3) {
    s.f.node.setAttribute('stdDeviation', `${bx.toFixed(2)} ${by.toFixed(2)}`);
    s.el.style.filter = `url(#${s.f.id})`;
  } else s.el.style.filter = 'none';
  s.update && s.update(t, c);
}

// ---------- 3D captions ----------
// words: [['text', time, 'cls'?], '\n', ...]  opts: {x,y,z,size,cls,align,rx,ry,rz,out,outDur,dur,rise,font}
export function Caption(parent, words, o = {}) {
  const el = $(`<div class="cap ${o.cls ?? 'x3d'} ${o.font ?? ''}" style="left:${o.x ?? 0}px;top:${o.y ?? 0}px;font-size:${o.size ?? 72}px;text-align:${o.align ?? 'center'};${o.style ?? ''}"></div>`);
  let ln = $(`<span class="ln"></span>`); el.appendChild(ln);
  const ws = [];
  for (const w of words) {
    if (w === '\n') { ln = $(`<span class="ln"></span>`); el.appendChild(ln); continue; }
    const sp = $(`<span class="w ${w[2] ?? ''}">${w[0]}</span>`); ln.appendChild(sp); ws.push({ el: sp, t: w[1] });
  }
  parent.appendChild(el);
  const cap = {
    el, ws, o, update(t) {
      const anchor = o.anchor ?? (o.align === 'left' ? '0%' : o.align === 'right' ? '-100%' : '-50%');
      const outP = o.out != null ? E.i3(seg(t, o.out, o.out + (o.outDur ?? .3))) : 0;
      const inGlobal = E.o3(seg(t, ws[0].t - .1, ws[0].t + .45));
      el.style.transform = `translate(${anchor},-50%) translateZ(${(o.z ?? 0) + (1 - inGlobal) * -120 + outP * 160}px) rotateX(${(o.rx ?? 0) + (1 - inGlobal) * 18 - outP * 20}deg) rotateY(${o.ry ?? 0}deg) rotateZ(${o.rz ?? 0}deg)`;
      el.style.visibility = (t < ws[0].t - .12 || outP >= 1) ? 'hidden' : 'visible';
      for (const w of ws) {
        const p = E.o3(seg(t, w.t - .06, w.t + (o.dur ?? .24)));
        const b = (1 - p) * 14 + outP * 16;
        w.el.style.opacity = p * (1 - outP);
        w.el.style.filter = b > .2 ? `blur(${b.toFixed(1)}px)` : 'none';
        const r = o.rise ?? .5;
        w.el.style.transform = `translate3d(0,${((1 - p) * r - outP * .3).toFixed(3)}em,${((1 - p) * -90).toFixed(1)}px) rotateX(${((1 - p) * -55).toFixed(1)}deg) scale(${(.86 + .14 * p).toFixed(3)})`;
      }
    }
  };
  return cap;
}
// typing synced to speech: returns visible string at time t.
// segs: [[text, t0, t1], ...]
export function typed(t, segs) {
  let s = '';
  for (const [txt, a, b] of segs) {
    if (t < a) break;
    const n = Math.round(txt.length * clamp((t - a) / (b - a)));
    s += txt.slice(0, n);
    if (n < txt.length) break;
  }
  return s;
}
export const caretOn = (t) => (Math.floor(t * 2.2) % 2) === 0;
