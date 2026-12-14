// Director: schedules 3D scenes, overlays 3D captions, slam/glitch FX, end card.
import { E, seg, clamp, lerp, K, wob, Scene, applyScene, scenes, Caption, $ } from './core.js';
import { makeWorld, renderer, camBlur } from './world.js';

const data = await (await fetch('audio/words2.json')).json();
const W = data.words.map(w => w[1]); const VO_END = data.end;
export const DURATION = 50.9;
const at = i => W[i];
const words = (a, b, cls) => { const r = []; for (let i = a; i <= b; i++) r.push([data.words[i][0], W[i], cls?.[i] ?? '']); return r; };

await Promise.all(['700 100px Inter', '600 100px Inter', '800 100px Inter', '500 100px Inter', '400 100px Anton', '500 100px Cormorant', 'italic 500 100px Cormorant', '400 100px Manrope', '600 100px Manrope', '400 60px Amiri'].map(f => document.fonts.load(f)));

const S3 = makeWorld(W, VO_END);
const order = ['coin', 'tunnel', 'questions', 'maze', 'noise', 'hourglass', 'crowd', 'blueprint', 'emblem', 'monoliths', 'ring', 'charts', 'unseen', 'site'];
const cuts = order.slice(1).map(n => S3[n].t0);

// ---------- GL canvas motion-blur filter ----------
const defs = document.getElementById('defs');
defs.insertAdjacentHTML('beforeend', '<filter id="glmb" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="0 0" edgeMode="duplicate"/></filter>');
const glBlur = defs.lastElementChild.firstElementChild; const gl = document.getElementById('gl');

// ---------- caption overlay (its own gently drifting 3D camera) ----------
const capScene = Scene('captions', { t0: 0, t1: VO_END + .4, z: 5, mb: 0, persp: 1100, cam: { rx: [[0, 6], [46, -4]], ry: [[0, -5], [23, 5], [46, -3]], hand: 1.4 } });
const caps = [];
const C = (w, o) => { const c = Caption(capScene.rig, w, o); caps.push(c); return c; };
const G = (i) => ({ [i]: 'gold' });
// 1 coin
C(words(0, 3), { y: 345, size: 92, out: at(5) - .05, outDur: .25 });
// 2 tunnel — "had a plan" catches up quickly as we burst through
C([['had', at(7) - .02], ['a', at(7) + .04], ['plan', at(7) + .1], ['as', at(7) + .16], ['big', at(8)], '\n', ...words(9, 11, G(11))], { size: 118, out: at(12) - .4, outDur: .25 });
// 3 questions
C(words(12, 16), { x: -180, y: -330, size: 84, rz: -2, out: at(17) - .12, outDur: .2 });
C([...words(17, 19), '\n', ...words(20, 21)], { y: -260, size: 112, out: at(22) - .3, outDur: .25 });
// 4 maze
C(words(29, 31), { y: -380, size: 96, out: at(32) - .02, outDur: .2 });
C(words(32, 33, G(33)), { y: -380, size: 120, out: at(34) - .3, outDur: .22 });
// 5 noise
C(words(34, 36), { x: -380, y: -250, size: 104, rz: -4, out: at(37) - .05, outDur: .18 });
C(words(37, 39), { x: 330, y: 260, size: 104, rz: 3, out: at(40) - .04, outDur: .12 });
// 6 hourglass
C([...words(41, 43), '\n', ...words(44, 46)], { x: -830, y: -60, size: 84, align: 'left', ry: 14, out: at(50) - .25 });
C([...words(47, 48), '\n', ['rush.', at(49), 'gold']], { x: 830, y: 40, size: 150, align: 'right', ry: -14, out: at(50) - .25 });
// 7 crowd
C(words(50, 53), { y: -390, size: 96, out: at(54) - .08, outDur: .2 });
C(words(54, 56), { y: -390, size: 96, out: at(57) - .08, outDur: .2 });
C(words(57, 60, G(60)), { y: -390, size: 104, out: at(61) - .3, outDur: .22 });
// 8 blueprint
C(words(61, 62), { y: 0, size: 128, out: at(63) - .08, outDur: .25 });
C(words(63, 65, G(65)), { y: -380, size: 120, out: at(66) - .25, outDur: .22 });
// 9 emblem
C(words(66, 67), { x: -640, y: -400, size: 64, align: 'left', out: at(70) - .3 });
C([['Y A K M O N', at(68), 'gold']], { y: 420, size: 120, font: 'serif', out: at(70) - .3 });
C(words(69, 69), { x: 690, y: -170, size: 84, out: at(70) - .3 });
C([['Private', at(70)], ['financial', at(71)], '\n', ['advisory,', at(72)]], { x: 300, y: -270, size: 78, align: 'left', ry: -10, out: at(77) - .28 });
C([['LED', at(73)], ['BY', at(74), 'gold']], { x: 300, y: -30, size: 170, align: 'left', font: 'anton', ry: -10, out: at(77) - .28 });
C([['MUSTAFA', at(75), 'gold'], '\n', ['KASIM.', at(76), 'gold']], { x: 300, y: 245, size: 160, align: 'left', font: 'anton', ry: -10, out: at(77) - .28 });
// 10 monoliths (lower third, like the reference's in-scene captions)
C(words(77, 80, G(80)), { y: 400, size: 84, out: at(81) - .25, outDur: .2 });
C(words(81, 85, G(82)), { y: 400, size: 80, out: at(86) - .25, outDur: .2 });
C(words(86, 92, G(89)), { y: 400, size: 76, out: at(93) - .2, outDur: .2 });
C([...words(93, 97), '\n', ...words(98, 101, G(101))], { y: 355, size: 74, out: at(102) - .25, outDur: .2 });
// 12 charts
C(words(107, 108), { y: -395, size: 112, out: at(111) - .3 });
C(words(109, 110, G(110)), { y: 405, size: 112, out: at(111) - .3 });
// 13 unseen
C(words(111, 112), { y: -360, size: 110, out: at(113) - .05, outDur: .3 });
C([...words(113, 115), '\n', ['unseen.', at(116), 'gold']], { y: -300, size: 140, out: at(117) - .25 });
// 14 site
C(words(117, 120), { y: 395, size: 92, out: at(121) + .05, outDur: .25 });

// ---------- kinetic service words (letters spring in, scatter out) ----------
const kin = $(`<div class="cap x3d" style="left:0;top:-360px;font-size:150px;transform-style:preserve-3d"></div>`); capScene.rig.appendChild(kin);
const svc = [['Investments,', at(102)], ['Projects,', at(103)], ['Business,', at(104)], ['Family legacy.', at(105)]];
const kinWords = svc.map(([w, t], wi) => { const el = $(`<div style="position:absolute;left:0;top:0;transform-style:preserve-3d;white-space:nowrap"></div>`); [...w].forEach((ch, i) => el.appendChild($(`<span class="${wi === 3 && i > 6 ? 'gold' : ''}" style="display:inline-block;transform-style:preserve-3d">${ch === ' ' ? '&nbsp;' : ch}</span>`))); kin.appendChild(el); return { el, t, tOut: wi < 3 ? svc[wi + 1][1] - .12 : at(107) - .3, n: w.length }; });

// ---------- NOISE slam + static ----------
const fx = $(`<div style="position:absolute;inset:0;z-index:8;pointer-events:none"></div>`); document.getElementById('stage').appendChild(fx);
const flash = $(`<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#fff6dd,#e9c27a 60%,#a07a3a);opacity:0"></div>`); fx.appendChild(flash);
const stat = document.createElement('canvas'); stat.width = 480; stat.height = 270; Object.assign(stat.style, { position: 'absolute', inset: 0, width: '1920px', height: '1080px', opacity: 0, imageRendering: 'pixelated', mixBlendMode: 'screen' }); fx.appendChild(stat);
const sg = stat.getContext('2d');
const slam = $(`<div style="position:absolute;left:50%;top:50%;font-family:Anton;font-size:330px;line-height:1;color:#fff;letter-spacing:.01em;white-space:nowrap;opacity:0"></div>`); slam.textContent = 'NOISE.'; fx.appendChild(slam);
const vign = $(`<div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.45) 100%)"></div>`); fx.appendChild(vign);

// ---------- END CARD (original glitch-resolve, brand colours) ----------
const T_END = VO_END + .35;
const end = $(`<div style="position:absolute;inset:0;z-index:9;background:radial-gradient(ellipse at 50% 40%,#1a1611,#0b0a09 70%);visibility:hidden;overflow:hidden">
  <div id="eLogo" style="position:absolute;left:50%;top:330px;transform:translate(-50%,-50%);text-align:center">
    <svg id="eY" width="200" height="200" viewBox="-60 -66 120 132" style="overflow:visible">
      <defs><linearGradient id="yg" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#f7e0a6"/><stop offset="1" stop-color="#a98345"/></linearGradient></defs>
      <polygon id="yA" fill="#ecd5a0" points="-50,-60 -24,-60 0,-12 24,-60 50,-60 11,8 11,62 -11,62 -11,8"/>
      <polygon id="yB" fill="#8d7142" points="-50,-60 -24,-60 0,-12 24,-60 50,-60 11,8 11,62 -11,62 -11,8"/>
      <polygon fill="url(#yg)" points="-50,-60 -24,-60 0,-12 24,-60 50,-60 11,8 11,62 -11,62 -11,8"/>
    </svg>
    <div id="eWord" style="font-family:Manrope;font-weight:600;font-size:64px;letter-spacing:.42em;margin-right:-.42em;color:#f1e9db;margin-top:18px">YAKMON</div>
  </div>
  <div id="eBarA" style="position:absolute;left:50%;top:700px;height:84px;background:#c9a86a"></div>
  <div id="eBarB" style="position:absolute;left:50%;top:700px;height:84px;background:#f1e9db"></div>
  <div id="ePill" style="position:absolute;left:50%;top:700px;width:760px;height:96px;transform:translate(-50%,-50%);border-radius:48px;border:5px solid #f1e9db;background:#0b0a09;box-shadow:-7px 0 0 #c9a86a, 7px 0 0 #8d7142;opacity:0;display:flex;align-items:center;padding:0 40px;font:600 46px Inter;color:#f1e9db">
    <svg width="44" height="44" viewBox="0 0 24 24" style="flex:none;margin-right:26px"><circle cx="10" cy="10" r="7" stroke="#f1e9db" stroke-width="2.6" fill="none"/><line x1="15.5" y1="15.5" x2="21" y2="21" stroke="#f1e9db" stroke-width="2.6" stroke-linecap="round"/></svg>
    <span id="eUrl"></span><span id="eCaret" class="caret" style="background:#e8c98a"></span>
    <svg width="48" height="48" viewBox="-60 -66 120 132" style="margin-left:auto"><polygon fill="#c9a86a" points="-50,-60 -24,-60 0,-12 24,-60 50,-60 11,8 11,62 -11,62 -11,8"/></svg>
  </div>
  <div id="eTag" style="position:absolute;left:50%;top:850px;transform:translateX(-50%);white-space:nowrap;text-align:center;font-family:Cormorant;font-style:italic;font-size:52px;color:#c9a86a;opacity:0">Wealth is in the unseen. <span style="font-family:Amiri;font-style:normal;margin-left:18px">الثراء يكمن فيما لا يُرى</span></div>
</div>`);
document.getElementById('stage').appendChild(end);
const q = id => end.querySelector('#' + id);

function updateEnd(t) {
  const on = t >= T_END; end.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
  const k = t - T_END;
  // logo: drops in with chromatic split that settles
  const lp = E.o5(seg(k, 0, .55)); const jit = Math.exp(-k * 5) * 10;
  q('eLogo').style.transform = `translate(-50%,-50%) scale(${lerp(1.35, 1, lp)})`; q('eLogo').style.opacity = lp; q('eLogo').style.filter = lp < .99 ? `blur(${(1 - lp) * 18}px)` : 'none';
  q('yA').setAttribute('transform', `translate(${-jit * Math.sin(k * 40) - 3},0)`); q('yB').setAttribute('transform', `translate(${jit * Math.cos(k * 33) + 3},0)`);
  // glitch bars sweep, jitter, then resolve into the search pill
  const b0 = .45, b1 = 1.05;
  const sweep = E.oX(seg(k, b0, b0 + .3)); const jj = seg(k, b0 + .3, b1);
  const wA = lerp(1800, 780, sweep), wB = lerp(1500, 760, sweep);
  const offA = Math.sin(k * 47) * 40 * (1 - jj), offB = Math.cos(k * 39) * 36 * (1 - jj);
  const showBars = k >= b0 && k < b1;
  for (const [id, w, ox, oy] of [['eBarA', wA, offA - 14, -16 * (1 - jj)], ['eBarB', wB, offB + 14, 14 * (1 - jj)]]) { const el = q(id); el.style.visibility = showBars ? 'visible' : 'hidden'; el.style.width = w + 'px'; el.style.transform = `translate(calc(-50% + ${ox}px),calc(-50% + ${oy}px))`; el.style.borderRadius = (jj * 42) + 'px'; el.style.filter = `blur(${(1 - sweep) * 10}px)`; }
  const pp = E.oB(seg(k, b1 - .08, b1 + .25)); q('ePill').style.opacity = k >= b1 - .08 ? 1 : 0; q('ePill').style.transform = `translate(-50%,-50%) scaleX(${lerp(.9, 1, pp)})`;
  const url = 'yakmon.com', n = Math.round(url.length * clamp((k - 1.4) / .75)); q('eUrl').textContent = url.slice(0, n);
  q('eCaret').style.opacity = Math.floor(k * 2.4) % 2 === 0 ? 1 : 0;
  q('eTag').style.opacity = E.o3(seg(k, 2.25, 2.85)); q('eTag').style.transform = `translateX(-50%) translateY(${(1 - E.o3(seg(k, 2.25, 2.85))) * 26}px)`;
  end.style.opacity = 1 - seg(t, DURATION - .25, DURATION) * .6;
}

function rngStatic(seed) { let s = seed * 9301 + 49297; const img = sg.createImageData(480, 270); for (let i = 0; i < img.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s & 255; img.data[i] = v; img.data[i + 1] = v * .9; img.data[i + 2] = v * .8; img.data[i + 3] = 255; } sg.putImageData(img, 0, 0); }

window.renderFrame = (t) => {
  // --- active 3D scene ---
  let cur = null; for (const n of order) if (t >= S3[n].t0) cur = S3[n];
  if (t >= S3.site.t1) cur = null;
  if (cur) {
    let [bx, by] = camBlur(cur, t, cur.focus);
    // extra blur envelope around every cut so scene changes read as one continuous whip
    for (const c of cuts) { const d = Math.abs(t - c); if (d < .1) { const e = (1 - d / .1) * 16; bx += e; by += e * .5; } }
    cur.update(t); renderer.render(cur.scene, cur.cam); gl.style.visibility = 'visible';
    if (bx + by > .6) { glBlur.setAttribute('stdDeviation', `${bx.toFixed(2)} ${by.toFixed(2)}`); gl.style.filter = 'url(#glmb)'; } else gl.style.filter = 'none';
  } else gl.style.visibility = 'hidden';
  // --- captions ---
  for (const s of scenes) applyScene(s, t);
  for (const c of caps) c.update(t);
  // kinetic letters
  kinWords.forEach(({ el, t: t0, tOut }, wi) => {
    el.style.visibility = t >= t0 - .05 && t < tOut + .25 ? 'visible' : 'hidden';
    el.style.transform = 'translate(-50%,-50%)';
    [...el.children].forEach((ch, i) => {
      const p = seg(t, t0 + i * .028, t0 + i * .028 + .42), o = E.i3(seg(t, tOut + i * .012, tOut + i * .012 + .2));
      const sp = E.oEl(p), r = Math.sin(i * 12.9 + wi) * 1;
      ch.style.opacity = clamp(p * 3) * (1 - o);
      ch.style.transform = `translate3d(0,${((1 - sp) * (r * 80 + 60) - o * 120 * (1 + r)).toFixed(1)}px,${((1 - sp) * -200 + o * 260).toFixed(1)}px) rotateX(${((1 - sp) * 80).toFixed(1)}deg) rotateZ(${((1 - sp) * r * 25 + o * r * 40).toFixed(1)}deg)`;
      ch.style.filter = (1 - p) + o > .05 ? `blur(${((1 - Math.min(1, p * 1.4)) * 10 + o * 14).toFixed(1)}px)` : 'none';
    });
  });
  // --- flashes / glitch / slam ---
  const fl = Math.max(E.o3(seg(t, at(7) - .1, at(7) - .02)) * (1 - E.o2(seg(t, at(7) - .02, at(7) + .3))), 0);
  flash.style.opacity = fl;
  const tSlam = at(40) - .02, gk = t - tSlam;
  const stOn = (t > at(39) && t < at(41) - .1) ? (gk > 0 ? .55 * Math.exp(-gk * 3) + .12 : .15 * seg(t, at(39), tSlam)) : 0;
  stat.style.opacity = stOn; if (stOn > 0) rngStatic(Math.floor(t * 30));
  const sp = seg(t, tSlam, tSlam + .22), so = seg(t, at(41) - .35, at(41) - .1);
  slam.style.opacity = t >= tSlam && so < 1 ? 1 - so : 0;
  const sh = gk > 0 ? Math.exp(-gk * 6) : 0;
  slam.style.transform = `translate(-50%,-50%) translate(${Math.sin(t * 91) * 22 * sh}px,${Math.cos(t * 77) * 16 * sh}px) scale(${lerp(2.6, 1, E.o5(sp)) * (1 + so * .4)}) rotate(${-3 + Math.sin(t * 40) * 2 * sh}deg)`;
  slam.style.filter = so > 0 || sp < 1 ? `blur(${(1 - E.o5(sp)) * 20 + so * 22}px)` : 'none';
  const sx = 6 + sh * 22; slam.style.textShadow = `${-sx}px 0 #ff3b3b, ${sx}px 0 #e8c98a, 0 22px 60px rgba(0,0,0,.7)`;
  updateEnd(t);
  return true;
};
window.DURATION = DURATION; window.ready = true;
