// Yakmon promo — original 3D world. Every scene is a deterministic function of t,
// keyed to the voiceover word timings W[i].
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { E, seg, clamp, lerp, wob } from './core.js';

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1920, 1080, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

let _s = 11; const rnd = () => (_s = (_s * 16807) % 2147483647) / 2147483647;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GOLD = 0xd9b46a;
const goldMat = (r = .26, c = GOLD) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, envMap: envTex, envMapIntensity: 1.3 });
const glowGold = (i = 1.2) => new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xf0c878, emissiveIntensity: i, metalness: .5, roughness: .4 });
const mat = (color, rough = .5, metal = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMap: envTex, envMapIntensity: .6, ...x });

function cvs(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw && draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, g }; return t; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const goldGrad = (g, y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#f7e0a6'); gr.addColorStop(1, '#b38a48'); return gr; };

// ---------- Yakmon Y mark ----------
const Ypts = [[-.5, .6], [-.24, .6], [0, .12], [.24, .6], [.5, .6], [.11, -.08], [.11, -.62], [-.11, -.62], [-.11, -.08]];
function yShape() { const s = new THREE.Shape(); Ypts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }
function yMesh(depth = .16, m = goldMat(.2)) { const g = new THREE.ExtrudeGeometry(yShape(), { depth, bevelEnabled: true, bevelSize: .022, bevelThickness: .03, bevelSegments: 3 }); g.center(); return new THREE.Mesh(g, m); }
// thick gold polyline/loop as tube
function tubeLoop(pts, r = .03, m = goldMat(.3), closed = true) { const c = new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0); return new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 12, r, 8, closed), m); }
function polyPts(n, R, rot = 0, z = 0) { const a = []; for (let i = 0; i < n; i++) { const t = rot + i / n * Math.PI * 2; a.push(V(Math.cos(t) * R, Math.sin(t) * R, z)); } return a; }
function sharpLoop(n, R, rot, r, m) { // polygon with crisp corners: one straight tube per edge
  const g = new THREE.Group(); const p = polyPts(n, R, rot);
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; const len = a.distanceTo(b); const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m); cyl.position.copy(a).add(b).multiplyScalar(.5); cyl.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); g.add(cyl); const j = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m); j.position.copy(a); g.add(j); }
  return g;
}
function dust(n, spread, color = 0xe8c98a, size = .05) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - .5) * spread[0]; p[i * 3 + 1] = (rnd() - .5) * spread[1]; p[i * 3 + 2] = (rnd() - .5) * spread[2]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const dot = cvs(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}
function bgGrad(top, bot) { return cvs(16, 512, (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 16, 512); }); }

export function makeWorld(W, END_VO) {
  const S = {};
  const at = (i) => W[i];

  // ===================================================================
  // 1. GOLD COIN — tumbles in, camera dives into the engraved Y
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#0d0b08', '#030303');
    const coin = new THREE.Group(); scene.add(coin);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .24, 96), goldMat(.24)); body.rotation.x = Math.PI / 2; coin.add(body);
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(1.615, 1.615, .2, 180, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9a258, metalness: 1, roughness: .45, envMap: envTex, wireframe: false })); ridge.rotation.x = Math.PI / 2; coin.add(ridge);
    for (const sgn of [1, -1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.45, .055, 12, 120), goldMat(.18)); rim.position.z = .12 * sgn; coin.add(rim);
      const rim2 = new THREE.Mesh(new THREE.TorusGeometry(1.25, .018, 8, 120), goldMat(.2)); rim2.position.z = .12 * sgn; coin.add(rim2);
      const y = yMesh(.08, goldMat(.16)); y.scale.setScalar(1.35); y.position.z = .15 * sgn; if (sgn < 0) y.rotation.y = Math.PI; coin.add(y);
      for (let i = 0; i < 48; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 4), goldMat(.2)); const a = i / 48 * Math.PI * 2; d.position.set(Math.cos(a) * 1.35, Math.sin(a) * 1.35, .125 * sgn); coin.add(d); }
    }
    const pd = dust(500, [30, 18, 30], 0xe8c98a, .06); scene.add(pd);
    const key = new THREE.SpotLight(0xffe2b0, 160, 30, .5, .6, 1.2); key.position.set(-4, 6, 8); scene.add(key);
    const rim = new THREE.PointLight(0x9fb7ff, 30, 20); rim.position.set(5, -2, -3); scene.add(rim);
    scene.add(new THREE.AmbientLight(0x403020, .4));
    const cam = new THREE.PerspectiveCamera(32, 16 / 9, .01, 200);
    const tIn = .9, push0 = at(5) - .05, push1 = at(7) + .08;
    S.coin = { scene, cam, t0: 0, t1: push1, focus: 7, update(t) {
      const p = E.o5(seg(t, 0, tIn));
      coin.position.set(lerp(3.5, 0, p), lerp(5.5, 0, p) + Math.sin(t * 1.7) * .04, lerp(-4, 0, p));
      const settle = Math.exp(-3.2 * Math.max(0, t - tIn)) * Math.sin((t - tIn) * 9) * .35;
      coin.rotation.set(lerp(-4.2, -.08, p) + (t > tIn ? settle * .3 : 0), lerp(9.5, .32, p) + (t > tIn ? settle : 0) - seg(t, tIn, push1) * .3, lerp(-1.4, -.04, p));
      pd.rotation.y = t * .05; pd.position.y = -t * .15;
      const q = E.i5(seg(t, push0, push1));
      cam.position.set(lerp(.15, .02, q), lerp(.1, .3, q), lerp(7.2 - t * .35, .28, q));
      cam.lookAt(0, lerp(0, .3, q), 0); cam.fov = lerp(32, 52, q); cam.updateProjectionMatrix();
    } };
  }

  // ===================================================================
  // 2. GEOMETRIC LATTICE TUNNEL — the site's octagon pattern in 3D gold
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050403); scene.fog = new THREE.Fog(0x050403, 4, 34);
    const gm = goldMat(.3), gl = glowGold(.9);
    const frames = [];
    for (let i = 0; i < 26; i++) {
      const f = new THREE.Group(); f.position.z = -i * 2.6;
      f.add(sharpLoop(8, 3.1, Math.PI / 8, .035, gm));
      f.add(sharpLoop(4, 3.55, i % 2 ? 0 : Math.PI / 4, .028, gm));
      const c = new THREE.Mesh(new THREE.TorusGeometry(2.35, .018, 8, 96), i % 3 ? gm : gl); f.add(c);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; const d = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), gl); d.position.set(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0); f.add(d); }
      scene.add(f); frames.push(f);
    }
    const pd = dust(900, [9, 9, 70], 0xf0d090, .05); pd.position.z = -30; scene.add(pd);
    const l1 = new THREE.PointLight(0xffd090, 60, 18); scene.add(l1);
    scene.add(new THREE.AmbientLight(0x50402a, .6));
    const cam = new THREE.PerspectiveCamera(60, 16 / 9, .05, 200);
    const t0 = at(7) - .02, t1 = at(12) - .08;
    S.tunnel = { scene, cam, t0, t1, focus: 4, update(t) {
      const k = t - t0;
      const z = -(k * 4.2 + (1 - Math.exp(-k * 3)) * 9);   // enters fast, eases to a glide
      cam.position.set(Math.sin(k * .9) * .25, Math.cos(k * .7) * .18, z);
      l1.position.set(0, 0, z - 3);
      frames.forEach((f, i) => { f.rotation.z = (i % 2 ? 1 : -1) * k * .25 + i * .12; });
      const whip = E.iX(seg(t, t1 - .3, t1));
      cam.rotation.set(0, -whip * 1.4, k * .12 + whip * .2);
    } };
  }

  // ===================================================================
  // 3. FLOATING QUESTIONS — 3D chat bubbles, hero question, typed reply, shatter
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#0a0c14', '#020204'); scene.fog = new THREE.Fog(0x05060a, 10, 40);
    scene.add(new THREE.AmbientLight(0xffffff, .9));
    function bubbleTex(text, kind = 'in', size = 46) {
      const tmp = document.createElement('canvas').getContext('2d'); tmp.font = `600 ${size}px Inter`; const tw = tmp.measureText(text).width;
      const w = Math.ceil(tw + size * 1.4), h = Math.ceil(size * 2.1);
      const tex = cvs(w + 20, h + 20, (g) => {
        g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12; rr(g, 10, 10, w, h, h / 2);
        if (kind === 'gold') { const gr = g.createLinearGradient(0, 10, 0, h); gr.addColorStop(0, '#f1d595'); gr.addColorStop(1, '#b98f4b'); g.fillStyle = gr; } else g.fillStyle = kind === 'hero' ? '#f4efe6' : '#24262d';
        g.fill(); g.shadowBlur = 0; g.font = `600 ${size}px Inter`; g.textBaseline = 'middle'; g.fillStyle = kind === 'in' ? '#e9e9ee' : '#121110'; g.fillText(text, 10 + size * .7, 10 + h / 2 + 2);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry((w + 20) / 100, (h + 20) / 100), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
      return m;
    }
    const qs = ['should I buy crypto?', 'is now a good time?', 'which stock is next??', 'how do I even start?', 'property or shares?', 'is it too late for me?', 'what about my savings?', 'gold or cash?', 'where do I put $10k?', 'is my super okay?', 'should I just wait?', 'what are you buying?', 'is this a bubble?', 'help me grow this', 'is it halal to invest in…?', 'what about my kids’ future?'];
    const bubbles = qs.map((q, i) => { const b = bubbleTex(q); b.position.set((rnd() - .5) * 26, (rnd() - .5) * 11, -4 - rnd() * 20); b.userData = { base: b.position.clone(), ph: rnd() * 6 }; scene.add(b); return b; });
    const hero = bubbleTex('What should I invest in?', 'hero', 64); scene.add(hero);
    // reply bar
    const barTex = cvs(1400, 150); const bar = new THREE.Mesh(new THREE.PlaneGeometry(7, .75), new THREE.MeshBasicMaterial({ map: barTex, transparent: true, toneMapped: false })); scene.add(bar);
    const reply = bubbleTex('Wrong question.', 'gold', 64); scene.add(reply);
    // shards of the hero bubble
    const shards = []; const hw = hero.geometry.parameters.width, hh = hero.geometry.parameters.height; const nx = 14, ny = 4;
    for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
      const g = new THREE.PlaneGeometry(hw / nx, hh / ny); const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (ix + uv.getX(k)) / nx, (iy + uv.getY(k)) / ny);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: hero.material.map, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
      m.userData = { ox: -hw / 2 + (ix + .5) * hw / nx, oy: -hh / 2 + (iy + .5) * hh / ny, vx: (rnd() - .5) * 7, vy: (rnd() - .2) * 5, vz: 2 + rnd() * 6, r: V(rnd() * 8, rnd() * 8, rnd() * 8) };
      scene.add(m); shards.push(m);
    }
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, .05, 200);
    const t0 = at(12) - .08, tQ = at(22) - .12, tType0 = at(27) - .05, tType1 = at(28) + .32, tSend = at(28) + .42, tBreak = at(28) + .62, t1 = at(29) - .1;
    S.questions = { scene, cam, t0, t1, focus: 8, update(t) {
      const k = t - t0;
      bubbles.forEach((b, i) => { const u = b.userData; b.position.set(u.base.x + Math.sin(t * .6 + u.ph) * .3, u.base.y + Math.cos(t * .5 + u.ph) * .25, u.base.z); b.lookAt(cam.position); b.material.opacity = 1 - E.io2(seg(t, tQ, tQ + .5)) * .75; });
      // camera drifts sideways through the cloud, then locks onto the hero question
      const lock = E.io3(seg(t, tQ - .25, tQ + .45));
      const drift = V(lerp(-7, 3, E.io2(seg(t, t0, tQ))), lerp(1.2, -.4, seg(t, t0, tQ)), lerp(8, 5, seg(t, t0, tQ)));
      const lockP = V(0, -.25, 6.2);
      cam.position.lerpVectors(drift, lockP, lock);
      const look = V().lerpVectors(V(lerp(-2, 4, seg(t, t0, tQ)), 0, -6), V(0, -.25, 0), lock);
      cam.lookAt(look);
      // hero bubble flies in from deep space
      const hp = E.o5(seg(t, tQ, tQ + .55)); hero.position.set(lerp(3, 0, hp), lerp(-1, .55, hp), lerp(-30, 0, hp)); hero.rotation.set(lerp(.6, 0, hp), lerp(-.9, 0, hp), 0);
      hero.visible = t >= tQ && t < tBreak;
      // reply bar + typing
      const bp = E.o3(seg(t, at(26) + .1, at(26) + .55)); bar.position.set(0, lerp(-4, -1.1, bp), 0); bar.visible = t > at(26);
      const { g } = barTex.userData; g.clearRect(0, 0, 1400, 150); rr(g, 4, 4, 1392, 142, 71); g.fillStyle = '#16171c'; g.fill(); g.strokeStyle = 'rgba(214,186,128,.45)'; g.lineWidth = 3; g.stroke();
      const full = 'Wrong question.', n = t >= tSend ? 0 : Math.round(full.length * clamp((t - tType0) / (tType1 - tType0)));
      g.font = '600 58px Inter'; g.textBaseline = 'middle'; g.fillStyle = n ? '#f4efe6' : '#6b6a70'; g.fillText(n ? full.slice(0, n) : 'Reply…', 60, 78);
      if (Math.floor(t * 2.4) % 2 === 0 && t < tSend) { const cw = n ? g.measureText(full.slice(0, n)).width : 0; g.fillStyle = '#e8c98a'; g.fillRect(64 + cw, 44, 4, 66); }
      g.beginPath(); g.arc(1320, 75, 46, 0, 7); g.fillStyle = '#d9b46a'; g.fill(); g.fillStyle = '#121110'; g.font = '700 50px Inter'; g.fillText('↑', 1304, 78); barTex.needsUpdate = true;
      // send: gold reply bubble rises
      const rp = E.oB(seg(t, tSend, tSend + .35)); reply.visible = t >= tSend; reply.position.set(lerp(1.2, 1.4, rp), lerp(-1.1, -.35, rp), lerp(0, .4, rp)); reply.scale.setScalar(lerp(.6, 1, rp));
      // the question shatters
      const sp = seg(t, tBreak, tBreak + .8);
      shards.forEach(s => { const u = s.userData; s.visible = t >= tBreak; const e = sp * sp; s.position.set(hero.position.x + u.ox + u.vx * e, hero.position.y + u.oy + u.vy * e - 3 * e * e, u.vz * e); s.rotation.set(u.r.x * sp, u.r.y * sp, u.r.z * sp); s.material.opacity = 1 - sp; });
      // whip down into the next idea
      const wp = E.iX(seg(t, t1 - .3, t1)); cam.rotateX(-wp * 1.1);
    } };
  }

  // ===================================================================
  // 4. GOLD LABYRINTH — the straight "shortcut" line hits a wall
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x080605); scene.fog = new THREE.Fog(0x080605, 18, 48);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mat(0x0e0c0a, .35, .2)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const wallM = mat(0x15120e, .35, .4), capM = goldMat(.25);
    const rings = [[2.2, [0]], [4.4, [Math.PI * .55]], [6.6, [Math.PI * 1.25]], [8.8, [Math.PI * .1]]];
    const wallMeshes = [];
    for (const [R, gaps] of rings) {
      const n = Math.round(R * 7);
      for (let i = 0; i < n; i++) {
        const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
        if (gaps.some(gp => Math.abs(((am - gp + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < .32)) continue;
        const len = 2 * R * Math.sin(Math.PI / n) + .02;
        const w = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, .32), wallM); w.position.set(Math.cos(am) * R, .55, Math.sin(am) * R); w.rotation.y = -am + Math.PI / 2; w.castShadow = w.receiveShadow = true; scene.add(w); wallMeshes.push(w);
        const c = new THREE.Mesh(new THREE.BoxGeometry(len, .06, .34), capM); c.position.copy(w.position).setY(1.13); c.rotation.copy(w.rotation); scene.add(c);
      }
    }
    // the prize at the centre: a gold Y on a plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1, .4, 48), mat(0x121010, .3, .3)); plinth.position.y = .2; scene.add(plinth);
    const ym = yMesh(.2); ym.scale.setScalar(1.3); ym.position.y = 1.4; scene.add(ym);
    const ylight = new THREE.PointLight(0xffd08a, 25, 8); ylight.position.set(0, 2.5, 0); scene.add(ylight);
    const key = new THREE.DirectionalLight(0xffe0b0, 2.2); key.position.set(-10, 18, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); scene.add(key);
    scene.add(new THREE.HemisphereLight(0x8090c0, 0x201008, .5));
    // the straight-line "shortcut" (glowing tube growing from outside straight to centre)
    const start = V(-13, .5, 9.5), hit = V(-6.5 * .79 - .25, .5, 6.5 * .61 + .2);
    const lineM = new THREE.MeshBasicMaterial({ color: 0xffd889, toneMapped: false });
    const line = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1, 12), lineM); scene.add(line);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 12), lineM); scene.add(head);
    const spark = new THREE.PointLight(0xff5040, 0, 9); scene.add(spark);
    const sparks = dust(120, [.1, .1, .1], 0xff8060, .18); scene.add(sparks); const sp0 = sparks.geometry.attributes.position.array.slice(); const sv = Array.from({ length: 120 }, () => V((rnd() - .5) * 2, rnd() * 1.6, (rnd() - .5) * 2));
    const cam = new THREE.PerspectiveCamera(40, 16 / 9, .05, 200);
    const t0 = at(29) - .1, tHit = at(31) + .22, t1 = at(34) - .1;
    S.maze = { scene, cam, t0, t1, focus: 16, update(t) {
      const gp = E.i2(seg(t, t0 + .2, tHit));
      const end = V().lerpVectors(start, hit, gp);
      line.position.copy(start).add(end).multiplyScalar(.5); line.scale.y = Math.max(.001, start.distanceTo(end)); line.quaternion.setFromUnitVectors(V(0, 1, 0), end.clone().sub(start).normalize());
      const shake = t > tHit ? Math.exp(-(t - tHit) * 7) * Math.sin((t - tHit) * 60) * .12 : 0;
      head.position.copy(end).add(V(shake, 0, shake));
      lineM.color.set(t > tHit ? 0xff6a50 : 0xffd889);
      spark.position.copy(hit).setY(1.2); spark.intensity = t > tHit ? 60 * Math.exp(-(t - tHit) * 4) : 0;
      const sk = clamp((t - tHit) * 1.4); const pa = sparks.geometry.attributes.position.array;
      sv.forEach((v, i) => { pa[i * 3] = hit.x + v.x * sk * 1.5; pa[i * 3 + 1] = .6 + v.y * sk * 1.5 - sk * sk * 1.2; pa[i * 3 + 2] = hit.z + v.z * sk * 1.5; }); sparks.geometry.attributes.position.needsUpdate = true; sparks.visible = t > tHit && sk < 1;
      ym.rotation.y = t * .8;
      // camera: high orbit following the line; after the hit, rise & glide toward the Y ("to wealth")
      const k = seg(t, t0, t1);
      const a = lerp(2.5, 1.9, E.io2(k));
      const R = lerp(22, 12, E.io2(seg(t, t0, tHit))) - E.io3(seg(t, at(33) - .3, t1)) * 6;
      const h = lerp(13, 9, k) - E.io3(seg(t, at(33) - .3, t1)) * 3;
      cam.position.set(Math.cos(a) * R + shake * 3, h + shake * 2, Math.sin(a) * R);
      cam.lookAt(V().lerpVectors(V(-5, 0, 4), V(0, .8, 0), E.io2(seg(t, tHit - .2, t1 - .2))));
      const wp = E.iX(seg(t, t1 - .28, t1)); cam.rotateY(wp * 1.2);
    } };
  }

  // ===================================================================
  // 5. NOISE — "hot tip" cards swarm the camera → glitch → slam
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x060606);
    const tips = [['BUY NOW!!!', '#ff3b3b'], ['10X BY FRIDAY', '#25d366'], ['HOT TIP: $ZAP', '#ff9500'], ["DON'T MISS OUT", '#ff3b3b'], ['+340% TODAY', '#25d366'], ['LAST CHANCE', '#ff2d55'], ['SELL EVERYTHING', '#ff3b3b'], ['INSIDER PICK', '#af52de'], ['TRENDING NOW', '#ff9500'], ['GET IN EARLY', '#25d366'], ['THIS WILL MOON', '#0a84ff'], ['ACT FAST', '#ff2d55']];
    const texs = tips.map(([txt, col]) => cvs(720, 400, (g) => {
      rr(g, 6, 6, 708, 388, 34); g.fillStyle = '#121214'; g.fill(); g.lineWidth = 6; g.strokeStyle = col; g.stroke();
      g.fillStyle = col; g.font = '800 30px Inter'; g.fillText('● ALERT', 44, 70);
      g.fillStyle = '#fff'; g.font = '800 70px Inter'; g.fillText(txt, 44, 180);
      g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); let y = 300; g.moveTo(44, y); for (let x = 44; x < 680; x += 24) { y += (rnd() - .45) * 60; y = clamp(y, 230, 370); g.lineTo(x, y); } g.stroke();
    }));
    const cards = []; for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2), new THREE.MeshBasicMaterial({ map: texs[i % texs.length], toneMapped: false, transparent: true, side: THREE.DoubleSide })); m.userData = { x: (rnd() - .5) * 16, y: (rnd() - .5) * 9, d: rnd(), r: V((rnd() - .5) * 2, (rnd() - .5) * 2, (rnd() - .5) * 1.5), spd: .7 + rnd() * .8 }; scene.add(m); cards.push(m); }
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, .05, 200); cam.position.set(0, 0, 8);
    const t0 = at(34) - .1, tSlam = at(40) - .02, t1 = at(41) - .1;
    S.noise = { scene, cam, t0, t1, focus: 6, update(t) {
      const k = t - t0, frz = t > tSlam ? (t - tSlam) : 0, kk = t > tSlam ? (tSlam - t0) + frz * .08 : k;
      const ramp = E.i2(seg(t, t0, tSlam));
      cards.forEach((c, i) => {
        const u = c.userData; const z = -60 + (((u.d * 60) + kk * 18 * u.spd * (.5 + ramp * 1.6)) % 66);
        const jit = frz > 0 ? (Math.sin(i * 7 + t * 90) * .06) : 0;
        c.position.set(u.x * (1 + (z + 60) / 60 * .3) + jit, u.y + jit, z); c.rotation.set(u.r.x * kk * .5, u.r.y * kk * .5, u.r.z * kk * .3);
        c.visible = i < 18 + ramp * 52;
      });
      cam.position.set(Math.sin(k * 7) * .05 * ramp, Math.cos(k * 9) * .05 * ramp, 8); cam.lookAt(0, 0, -10);
      const sh = t > tSlam ? Math.exp(-(t - tSlam) * 6) : 0; cam.position.x += Math.sin(t * 77) * .25 * sh; cam.position.y += Math.cos(t * 61) * .2 * sh;
      cam.position.z = 8 + E.iX(seg(t, t1 - .3, t1)) * 30;
    } };
  }

  // ===================================================================
  // 6. HOURGLASS — decisions made in a rush (sand pours, camera races round)
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#120d08', '#030202'); scene.fog = new THREE.Fog(0x070504, 12, 40);
    const hg = new THREE.Group(); scene.add(hg);
    const prof = []; for (let i = 0; i <= 40; i++) { const y = -1.9 + i / 40 * 3.8; const r = .12 + 1.05 * Math.pow(Math.abs(y) / 1.9, .7) * Math.sin(Math.min(1, Math.abs(y) / 1.9 + .1) * Math.PI * .5); prof.push(new THREE.Vector2(Math.max(.1, Math.min(r, 1.1 - (Math.abs(y) > 1.75 ? (Math.abs(y) - 1.75) * 3 : 0))), y)); }
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, metalness: 0, transparent: true, opacity: .22, envMap: envTex, envMapIntensity: 2, side: THREE.DoubleSide, clearcoat: 1 }));
    hg.add(glass);
    for (const y of [2.05, -2.05]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, .22, 64), goldMat(.22)); d.position.y = y; d.castShadow = true; hg.add(d); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 4, 16), goldMat(.25)); p.position.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25); hg.add(p); }
    const sandM = mat(0xe9c98a, .85, 0, { emissive: 0x2a1c08 });
    const top = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 64), sandM); top.rotation.x = Math.PI; hg.add(top);
    const bot = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 64), sandM); hg.add(bot);
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.9, 8), sandM); stream.position.y = -.95; hg.add(stream);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), mat(0x0b0907, .3, .3)); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.16; floor.receiveShadow = true; scene.add(floor);
    const key = new THREE.SpotLight(0xffd9a0, 200, 30, .5, .5, 1.2); key.position.set(3, 8, 4); key.castShadow = true; scene.add(key);
    const back = new THREE.PointLight(0xffb060, 40, 14); back.position.set(-3, 1, -4); scene.add(back);
    scene.add(new THREE.AmbientLight(0x302018, .5));
    // speed streaks rushing past
    const streaks = []; const sm = new THREE.MeshBasicMaterial({ color: 0xf2d79c, transparent: true, opacity: .55, toneMapped: false });
    for (let i = 0; i < 90; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, 1.5 + rnd() * 3), sm); s.userData = { a: rnd() * Math.PI * 2, r: 3 + rnd() * 9, y: (rnd() - .5) * 8, ph: rnd() }; scene.add(s); streaks.push(s); }
    const cam = new THREE.PerspectiveCamera(38, 16 / 9, .05, 200);
    const t0 = at(41) - .1, t1 = at(50) - .1;
    S.hourglass = { scene, cam, t0, t1, focus: 9, update(t) {
      const k = t - t0, rush = E.i2(seg(t, at(46) - .2, at(49) + .2));
      const fill = seg(t, t0, t1) * .85 + rush * .15;
      top.scale.set(1 - fill * .7, Math.max(.02, 1.4 * (1 - fill)), 1 - fill * .7); top.position.y = .2 + 1.4 * (1 - fill) / 2 + .05;
      bot.scale.set(.35 + fill * .65, Math.max(.02, 1.3 * fill), .35 + fill * .65); bot.position.y = -1.95 + 1.3 * fill / 2;
      stream.visible = fill < .98;
      hg.rotation.y = k * .3;
      const a = -.6 + k * (.35 + rush * 1.4) + rush * rush * 2.2;
      const R = lerp(10.5, 7.5, seg(t, t0, t1));
      cam.position.set(Math.sin(a) * R, lerp(1.4, .5, seg(t, t0, t1)) + Math.sin(k * 1.3) * .2, Math.cos(a) * R); cam.lookAt(0, .1, 0);
      streaks.forEach(s => { const u = s.userData; const z = ((u.ph * 30 + k * (20 + rush * 90)) % 30) - 15; s.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r); s.lookAt(0, u.y, 0); s.rotateY(Math.PI / 2); s.translateZ(z * .3); s.visible = rush > .05; s.material.opacity = .55 * rush; });
      const wp = E.iX(seg(t, t1 - .3, t1)); cam.rotateX(wp * .9);
    } };
  }

  // ===================================================================
  // 7. THE CROWD — identical arrows march together, skip the book, go in circles
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#0e0f13', '#040405'); scene.fog = new THREE.Fog(0x08080a, 14, 44);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat(0x101012, .6, .1)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const grid = new THREE.GridHelper(120, 60, 0x2a2620, 0x1a1815); grid.position.y = .01; scene.add(grid);
    const as = new THREE.Shape(); as.moveTo(0, .5); as.lineTo(.36, .02); as.lineTo(.13, .02); as.lineTo(.13, -.5); as.lineTo(-.13, -.5); as.lineTo(-.13, .02); as.lineTo(-.36, .02); as.closePath();
    const ag = new THREE.ExtrudeGeometry(as, { depth: .14, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }); ag.rotateX(-Math.PI / 2); ag.translate(0, .14, 0);
    const N = 140; const inst = new THREE.InstancedMesh(ag, mat(0xd9d6cf, .4, .1), N); inst.castShadow = true; scene.add(inst);
    const cols = Math.ceil(Math.sqrt(N * 1.4)); const slot = []; for (let i = 0; i < N; i++) slot.push({ c: (i % cols) - cols / 2, r: Math.floor(i / cols), j: rnd(), lane: rnd() });
    // the unopened book of research they all walk past
    const bookTex = cvs(600, 800, (g, w, h) => { g.fillStyle = '#1a1612'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a86a'; g.lineWidth = 8; g.strokeRect(30, 30, w - 60, h - 60); g.fillStyle = goldGrad(g, 300, 420); g.font = '600 64px Manrope'; g.textAlign = 'center'; g.fillText('RESEARCH', w / 2, 380); g.font = 'italic 500 46px Cormorant'; g.fillStyle = '#c9a86a'; g.fillText('do the homework', w / 2, 460); });
    const book = new THREE.Mesh(new RoundedBoxGeometry(2.2, .35, 2.9, 3, .06), [mat(0xefe7d6, .8), mat(0xefe7d6, .8), new THREE.MeshStandardMaterial({ map: bookTex, roughness: .6 }), mat(0x1a1612), mat(0x1a1612), mat(0x1a1612)]);
    book.position.set(3.4, .18, -1); book.rotation.y = .35; book.castShadow = true; scene.add(book);
    const bl = new THREE.SpotLight(0xffd59a, 80, 12, .35, .5, 1.2); bl.position.set(3.4, 6, 0); bl.target = book; scene.add(bl);
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-8, 14, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 }); scene.add(key);
    scene.add(new THREE.HemisphereLight(0xb0b8d0, 0x202020, .6));
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, .05, 300); const dummy = new THREE.Object3D();
    const t0 = at(50) - .1, tCirc = at(57) - .35, t1 = at(61) - .15;
    const pathPos = (s, i, t) => { // march straight (−z), then bend into a big loop
      const sl = slot[i]; const k = t - t0;
      const zLine = 14 - k * 3.4 - sl.r * .95 + Math.sin(sl.j * 9 + t * 3) * .04, xLine = sl.c * .8 + Math.sin(sl.j * 20) * .12;
      const cp = E.io3(seg(t, tCirc - .2, tCirc + 1.2));
      const ang = (t - tCirc) * 1.3 + i / N * Math.PI * 2 * 1.0, R = 5.2 + (sl.lane - .5) * 2.4;
      const xc = Math.cos(ang) * R, zc = Math.sin(ang) * R - 4;
      return V(lerp(xLine, xc, cp), 0, lerp(zLine, zc, cp));
    };
    S.crowd = { scene, cam, t0, t1, focus: 12, update(t) {
      for (let i = 0; i < N; i++) { const p = pathPos(0, i, t), p2 = pathPos(0, i, t + .03); dummy.position.copy(p); const d = p2.sub(p); dummy.rotation.set(0, Math.atan2(-d.x, -d.z) + Math.PI, 0); dummy.position.y = Math.abs(Math.sin(t * 9 + i)) * .05; dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); }
      inst.instanceMatrix.needsUpdate = true;
      const k = seg(t, t0, t1);
      const c1 = V(-9, 5.5, 14), c2 = V(-2, 9, 6), c3 = V(0, 17, 9);
      const p1 = E.io2(seg(t, t0, tCirc)), p2 = E.io3(seg(t, tCirc - .3, t1));
      cam.position.copy(V().lerpVectors(c1, c2, p1)).lerp(c3, p2); cam.position.x += Math.sin(t * .8) * .3;
      cam.lookAt(V().lerpVectors(V(0, 0, 4), V(0, 0, -4), p2)); cam.rotateZ(-E.io2(seg(t, tCirc, t1)) * .25);
      const wp = E.iX(seg(t, t1 - .3, t1)); cam.position.y += wp * 30;
    } };
  }

  // ===================================================================
  // 8. BLUEPRINT — darkness, then a gold plan draws itself in 3D
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030303); scene.fog = new THREE.Fog(0x030303, 10, 36);
    const grid = new THREE.GridHelper(60, 60, 0xb08d52, 0x3a2f1d); grid.material.transparent = true; scene.add(grid);
    const steps = [V(-9, 0, 4), V(-6, .9, 2.8), V(-3, 1.9, 1.4), V(0, 3.2, 0), V(3, 4.4, -1.6), V(6, 5.9, -3), V(9, 7.6, -4.4)];
    const curve = new THREE.CatmullRomCurve3(steps, false, 'centripetal');
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, .07, 10, false), new THREE.MeshBasicMaterial({ color: 0xffd98c, toneMapped: false })); scene.add(tube);
    const nodes = steps.map((p, i) => { const g = new THREE.Group(); g.position.copy(p); const s = new THREE.Mesh(new THREE.SphereGeometry(.22, 20, 14), glowGold(2)); g.add(s); const r = new THREE.Mesh(new THREE.TorusGeometry(.45, .025, 8, 48), goldMat(.25)); r.rotation.x = Math.PI / 2; g.add(r); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, p.y || .01, 6), new THREE.MeshBasicMaterial({ color: 0x8a6c3a })); pole.position.y = -p.y / 2; g.add(pole); scene.add(g); return g; });
    const pl = new THREE.PointLight(0xffd08a, 40, 14); scene.add(pl);
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, .05, 200);
    const t0 = at(61) - .15, tDraw = at(63) - .1, t1 = at(66) - .1;
    S.blueprint = { scene, cam, t0, t1, focus: 10, update(t) {
      const gp = E.io2(seg(t, tDraw, t1 - .25));
      tube.geometry.setDrawRange(0, Math.floor(tube.geometry.index.count * gp / 6) * 6);
      grid.material.opacity = E.o3(seg(t, tDraw - .3, tDraw + .6)) * .7;
      nodes.forEach((n, i) => { const s = E.oB(seg(t, tDraw + i / nodes.length * (t1 - .25 - tDraw), tDraw + i / nodes.length * (t1 - .25 - tDraw) + .3)); n.scale.setScalar(Math.max(.001, s)); });
      const head = curve.getPoint(Math.max(.001, gp)); pl.position.copy(head).add(V(0, 1, 0)); pl.intensity = t > tDraw ? 40 : 0;
      const k = seg(t, t0, t1);
      cam.position.set(lerp(-12, -6, E.io2(k)) + head.x * .25, lerp(3, 7, E.io2(gp)), lerp(12, 10, k)); cam.lookAt(V(head.x * .7, head.y * .8, head.z * .6));
      const wp = E.iX(seg(t, t1 - .25, t1)); cam.position.z -= wp * 9;
    } };
  }

  // ===================================================================
  // 9. THE EMBLEM — the site's hero mark assembles in 3D
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#14110d', '#050404');
    const em = new THREE.Group(); scene.add(em);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .3, 96), mat(0x0e0d0c, .28, .4)); disc.rotation.x = Math.PI / 2; em.add(disc);
    const ring0 = new THREE.Mesh(new THREE.TorusGeometry(1.62, .035, 12, 128), goldMat(.2)); em.add(ring0);
    const y = yMesh(.25, goldMat(.16)); y.scale.setScalar(1.6); y.position.z = .2; em.add(y);
    const parts = [];
    const addPart = (m, from, rotFrom) => { em.add(m); parts.push({ m, from, rotFrom, rest: m.rotation.clone() }); return m; };
    addPart(new THREE.Mesh(new THREE.TorusGeometry(2.35, .022, 8, 160), goldMat(.25)), V(-9, 4, -6), V(1.2, .4, 0));
    addPart(new THREE.Mesh(new THREE.TorusGeometry(3.25, .018, 8, 200), goldMat(.25)), V(9, -5, -8), V(-1, .8, 0));
    const sq1 = addPart(sharpLoop(4, 3.05, .26, .026, goldMat(.25)), V(0, 9, -5), V(0, 0, 2));
    const sq2 = addPart(sharpLoop(4, 3.05, -.12, .026, goldMat(.25)), V(0, -9, -5), V(0, 0, -2));
    for (const [a, r] of [[.6, 3.25], [2.3, 3.25], [3.9, 2.35], [5.2, 3.25]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 10), glowGold(2)); d.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); addPart(d, V(Math.cos(a) * 12, Math.sin(a) * 12, 4), V(0, 0, 0)); }
    const pd = dust(400, [26, 14, 14], 0xe8c98a, .05); scene.add(pd);
    const key = new THREE.SpotLight(0xffe1b0, 180, 30, .6, .5, 1.1); key.position.set(-4, 5, 9); scene.add(key);
    const glow = new THREE.PointLight(0xffc070, 30, 10); glow.position.set(0, 0, 2.5); scene.add(glow);
    scene.add(new THREE.AmbientLight(0x403020, .5));
    const cam = new THREE.PerspectiveCamera(36, 16 / 9, .05, 200);
    const t0 = at(66) - .1, tAsm = at(68) + .25, tSide = at(70) - .2, t1 = at(77) - .12;
    S.emblem = { scene, cam, t0, t1, focus: 11, update(t) {
      parts.forEach((p, i) => { const q = E.oX(seg(t, t0 + i * .06, tAsm + i * .04)); p.m.position.lerpVectors(p.from, V(0, 0, 0), q); if (p.m.geometry?.type === 'SphereGeometry') p.m.position.copy(p.from.clone().multiplyScalar(1 - q).add(p.m.position.clone().setLength(0))); });
      parts.forEach((p, i) => { if (p.m.geometry?.type === 'SphereGeometry') { const q = E.oX(seg(t, t0 + i * .06, tAsm + i * .04)); const a = [.6, 2.3, 3.9, 5.2][i - 4] + t * .3; const r = [3.25, 3.25, 2.35, 3.25][i - 4]; p.m.position.set(lerp(p.from.x, Math.cos(a) * r, q), lerp(p.from.y, Math.sin(a) * r, q), lerp(p.from.z, 0, q)); } else { const q = E.oX(seg(t, t0 + i * .06, tAsm + i * .04)); p.m.rotation.set(lerp(p.rotFrom.x, 0, q), lerp(p.rotFrom.y, 0, q), lerp(p.rotFrom.z, 0, q)); } });
      sq1.rotation.z += t * .12; sq2.rotation.z -= t * .09;
      y.position.z = lerp(4, .2, E.oB(seg(t, t0, t0 + .6))); y.rotation.y = lerp(-3.1, 0, E.o5(seg(t, t0, t0 + .8)));
      em.rotation.y = Math.sin(t * .6) * .15; em.rotation.x = Math.cos(t * .5) * .08;
      const side = E.io3(seg(t, tSide, tSide + .7));
      em.position.x = lerp(0, -3.6, side);
      cam.position.set(lerp(.5, 1.2, seg(t, t0, t1)), lerp(.2, .4, seg(t, t0, t1)), lerp(14, 11.5, E.io2(seg(t, t0, tSide))) - seg(t, tSide, t1) * .8);
      cam.lookAt(lerp(0, -.6, side), 0, 0);
      const wp = E.iX(seg(t, t1 - .3, t1)); cam.position.x += wp * 14; cam.rotateY(-wp * .4);
    } };
  }

  // ===================================================================
  // 10. FOUR MONOLITHS — Listen / Understand / Design / Accompany
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050505); scene.fog = new THREE.Fog(0x050505, 12, 40);
    const mirror = new Reflector(new THREE.PlaneGeometry(80, 80), { textureWidth: 1024, textureHeight: 576, color: 0x2a2620 }); mirror.rotation.x = -Math.PI / 2; scene.add(mirror);
    const matte = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: .55 })); matte.rotation.x = -Math.PI / 2; matte.position.y = .002; scene.add(matte);
    const steps = [['01', 'Listen', ['A private conversation about', 'your goals and the life you', 'want your money to support.']], ['02', 'Understand', ['A clear review of where you', 'stand: income, savings,', 'commitments, opportunities.']], ['03', 'Design', ['A written plan in plain', 'language, with every option', 'explained.']], ['04', 'Accompany', ['Regular check-ins as your', 'life, business and the', 'markets change.']]];
    const monos = steps.map(([n, title, lines], i) => {
      const tex = cvs(700, 1260); const g = new THREE.Group(); g.position.set(i * 5.2, 0, -i * 2.2); g.rotation.y = -.35; scene.add(g);
      const slab = new THREE.Mesh(new RoundedBoxGeometry(2.6, 4.6, .22, 4, .08), mat(0x0c0b0a, .15, .5)); slab.position.y = 2.35; g.add(slab);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.32), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })); face.position.set(0, 2.35, .115); g.add(face);
      const edge = sharpLoop(4, 1, Math.PI / 4, .018, glowGold(1)); edge.scale.set(1.84, 3.26, 1); edge.position.set(0, 2.35, .12); g.add(edge);
      const lt = new THREE.SpotLight(0xffd9a0, 0, 12, .45, .5, 1.2); lt.position.set(i * 5.2 + 1.5, 7, -i * 2.2 + 4); lt.target = slab; scene.add(lt);
      return { g, tex, n, title, lines, edge, lt };
    });
    scene.add(new THREE.AmbientLight(0x404040, .5));
    const cam = new THREE.PerspectiveCamera(38, 16 / 9, .05, 200);
    const tk = [at(77) - .1, at(81) - .1, at(86) - .1, at(93) - .1], t1 = at(102) - .15;
    const drawMono = (m, i, t, act) => {
      const { g, c } = m.tex.userData; const w = c.width, h = c.height; g.clearRect(0, 0, w, h);
      g.fillStyle = `rgba(14,13,12,${.94})`; g.fillRect(0, 0, w, h);
      g.fillStyle = goldGrad(g, 90, 300); g.font = '500 210px Cormorant'; g.fillText(m.n, 60, 290);
      g.fillStyle = '#f1e9db'; g.font = 'italic 500 120px Cormorant'; g.fillText(m.title, 60, 480);
      g.fillStyle = '#c9a86a'; g.fillRect(64, 540, 120 + act * 360, 4);
      g.font = '400 40px Manrope'; g.fillStyle = `rgba(214,206,190,${.35 + act * .65})`;
      m.lines.forEach((l, j) => g.fillText(l, 64, 640 + j * 62));
      if (i === 2) { // the written plan types itself on the Design monolith
        const plan = ['☐ Emergency fund: 6 months', '☐ Save $500 every month', '☐ Diversified to fit your goals', '☐ Review every quarter'];
        g.font = '500 36px Inter'; plan.forEach((l, j) => { const s = seg(t, at(88) + j * .38, at(88) + j * .38 + .45); const n = Math.round(l.length * s); g.fillStyle = '#ecd5a0'; g.fillText(l.slice(0, n).replace('☐', '✓'), 64, 900 + j * 74); });
      }
      m.tex.needsUpdate = true;
    };
    S.monoliths = { scene, cam, t0: tk[0], t1, focus: 6, update(t) {
      let idx = 0; for (let i = 0; i < 4; i++) if (t >= tk[i]) idx = i;
      monos.forEach((m, i) => { const act = i === idx ? E.o3(seg(t, tk[i], tk[i] + .5)) : (i < idx ? .25 : 0); drawMono(m, i, t, act); m.lt.intensity = 140 * act; m.edge.children.forEach(c => c.material.emissiveIntensity = .4 + act * 2.2); });
      // dolly from one monolith to the next (fast ease, like a whip-glide)
      const posFor = (i) => V(i * 5.2 + 2.6, 2.3, -i * 2.2 + 6.6), lookFor = (i) => V(i * 5.2, 2.35, -i * 2.2);
      let p = posFor(0), l = lookFor(0);
      for (let i = 1; i < 4; i++) { const q = E.ioX(seg(t, tk[i] - .35, tk[i] + .15)); if (q > 0) { p = V().lerpVectors(posFor(i - 1), posFor(i), q); l = V().lerpVectors(lookFor(i - 1), lookFor(i), q); } }
      if (t < tk[1] - .35) { const q = E.o3(seg(t, tk[0], tk[0] + .9)); p = V().lerpVectors(V(-6, 4, 12), posFor(0), q); }
      const local = t - tk[idx]; p.add(V(-local * .18, Math.sin(t) * .06, -local * .25));
      cam.position.copy(p); cam.lookAt(l);
      const wp = E.iX(seg(t, t1 - .3, t1)); cam.position.y += wp * 6; cam.rotateX(-wp * .8);
    } };
  }

  // ===================================================================
  // 11. SERVICE RING — panels on a rotating ring, one per service
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#151a2e', '#05060b');
    const ring = new THREE.Group(); scene.add(ring);
    const svc = [['01', 'Investments', 'Where and how to invest — sensibly.'], ['02', 'Projects', 'Plan, budget and deliver with control.'], ['03', 'Business', 'Structure, cash flow, growth.'], ['04', 'Family legacy', 'Protect it. Pass it on with care.']];
    svc.forEach(([n, title, sub], i) => {
      const tex = cvs(1000, 640, (g, w, h) => { rr(g, 4, 4, w - 8, h - 8, 36); g.fillStyle = 'rgba(16,15,14,.92)'; g.fill(); g.strokeStyle = '#c9a86a'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#c9a86a'; g.font = '600 34px Manrope'; g.fillText('SERVICE ' + n, 60, 100); g.fillStyle = '#f1e9db'; g.font = 'italic 500 120px Cormorant'; g.fillText(title, 56, 330); g.fillStyle = '#9c9382'; g.font = '400 40px Manrope'; g.fillText(sub, 60, 440); g.fillStyle = goldGrad(g, 500, 560); g.fillRect(60, 520, 180, 6); });
      const a = i / 4 * Math.PI * 2; const m = new THREE.Mesh(new RoundedBoxGeometry(5, 3.2, .12, 3, .1), [mat(0x111111), mat(0x111111), mat(0x111111), mat(0x111111), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), mat(0x111111)]);
      m.position.set(Math.sin(a) * 5.4, 0, Math.cos(a) * 5.4); m.rotation.y = a; ring.add(m);
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(5.6, .02, 8, 200), glowGold(1.5)); halo.rotation.x = Math.PI / 2; halo.position.y = -1.9; ring.add(halo);
    const pd = dust(400, [30, 16, 30], 0xc9d4ff, .05); scene.add(pd);
    scene.add(new THREE.AmbientLight(0xffffff, .8));
    const cam = new THREE.PerspectiveCamera(40, 16 / 9, .05, 200);
    const tw = [at(102) - .12, at(103) - .12, at(104) - .12, at(105) - .12], t0 = at(102) - .15, t1 = at(107) - .15;
    S.ring = { scene, cam, t0, t1, focus: 8, update(t) {
      let rot = 0; for (let i = 1; i < 4; i++) rot -= E.oBs(seg(t, tw[i] - .1, tw[i] + .4)) * Math.PI / 2;
      ring.rotation.y = rot + Math.sin(t * .8) * .03;
      const k = seg(t, t0, t1);
      cam.position.set(Math.sin(t * .4) * .8, lerp(2.4, 1.2, k), lerp(14, 11.5, E.io2(k))); cam.lookAt(0, .2, 0);
      const wp = E.iX(seg(t, t1 - .25, t1)); cam.position.z -= wp * 6; pd.rotation.y = t * .03;
    } };
  }

  // ===================================================================
  // 12. SAME MONEY / DIFFERENT PLAN — jagged red vs. calm gold curve
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#0b0a09', '#030303');
    const base = (x) => { const b = new THREE.Mesh(new RoundedBoxGeometry(6, .2, 3, 3, .06), mat(0x141210, .3, .4)); b.position.set(x, -2, 0); scene.add(b); const g = new THREE.GridHelper(5.6, 8, 0x2c2820, 0x1c1a16); g.position.set(x, -1.89, 0); scene.add(g); };
    base(-3.6); base(3.6);
    const jag = []; let yv = 0; for (let i = 0; i <= 22; i++) { yv += (rnd() - .5) * 1.4; yv = clamp(yv, -1.3, 1.6); jag.push(V(-6.2 + i * .23, (i === 0 ? 0 : yv) - .4, 0)); } jag[22].y = -.5;
    const smooth = []; for (let i = 0; i <= 40; i++) { const x = i / 40; smooth.push(V(1 + x * 5.2, -.6 + (Math.pow(1.06, x * 15) - 1) / (Math.pow(1.06, 15) - 1) * 3.3, 0)); }
    const redT = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(jag, false, 'catmullrom', 0), 300, .06, 8), new THREE.MeshBasicMaterial({ color: 0xff4d4d, toneMapped: false })); scene.add(redT);
    const goldT = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smooth), 300, .075, 10), new THREE.MeshBasicMaterial({ color: 0xffd98c, toneMapped: false })); scene.add(goldT);
    scene.add(new THREE.AmbientLight(0xffffff, .7)); const pl = new THREE.PointLight(0xffd08a, 30, 12); pl.position.set(4, 2, 3); scene.add(pl);
    const cam = new THREE.PerspectiveCamera(38, 16 / 9, .05, 200);
    const t0 = at(107) - .15, t1 = at(111) - .15;
    S.charts = { scene, cam, t0, t1, focus: 12, update(t) {
      const rp = E.io2(seg(t, t0 + .05, at(108) + .4)), gp = E.io2(seg(t, at(109) - .05, at(110) + .3));
      redT.geometry.setDrawRange(0, Math.floor(redT.geometry.index.count * rp / 3) * 3);
      goldT.geometry.setDrawRange(0, Math.floor(goldT.geometry.index.count * gp / 3) * 3);
      const k = seg(t, t0, t1);
      cam.position.set(lerp(-2.5, 2.5, E.io2(k)), lerp(1.6, .8, k), lerp(14.5, 12.5, k)); cam.lookAt(lerp(-1, 1.5, E.io2(k)), -.1, 0);
      const wp = E.iX(seg(t, t1 - .25, t1)); cam.position.y -= wp * 5; cam.rotateX(-wp * .6);
    } };
  }

  // ===================================================================
  // 13. THE UNSEEN — gold tip above dark water; dive reveals what's beneath
  // ===================================================================
  {
    const scene = new THREE.Scene();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 160, 160), new THREE.MeshStandardMaterial({ color: 0x050c18, roughness: .3, metalness: .3, envMap: envTex, envMapIntensity: .12, side: THREE.DoubleSide, transparent: true, opacity: .92 }));
    water.rotation.x = -Math.PI / 2; scene.add(water); const wpos = water.geometry.attributes.position; const w0 = wpos.array.slice();
    const berg = new THREE.Group(); scene.add(berg);
    const crystal = (r, h, x, y, z, rot) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), goldMat(.22)); m.scale.set(1, h, 1); m.position.set(x, y, z); m.rotation.set(rot, rot * 2, rot * .5); m.castShadow = true; berg.add(m); };
    crystal(.9, 1.6, 0, .2, 0, .1); // the small visible tip
    for (let i = 0; i < 22; i++) { const a = rnd() * Math.PI * 2, d = rnd() * 6, r = 1.2 + rnd() * 2.2, h = 1.4 + rnd() * 1.4; crystal(r, h, Math.cos(a) * d, -1.6 - r * h - rnd() * 5, Math.sin(a) * d, rnd()); }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 1), goldMat(.3)); core.position.y = -11; core.scale.y = 1.2; berg.add(core);
    const sun = new THREE.DirectionalLight(0xffe0b0, 2.5); sun.position.set(-6, 10, 4); scene.add(sun);
    const under = new THREE.PointLight(0xffc870, 0, 40, 1.2); under.position.set(4, -6, 8); scene.add(under);
    const amb = new THREE.AmbientLight(0x304060, .5); scene.add(amb);
    const above = bgGrad('#1b2240', '#0a0d16'), below = bgGrad('#071426', '#010308');
    const rays = []; for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + rnd() * 2, 30), new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: .06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); r.position.set(-10 + i * 3, -12, -6 + rnd() * 6); r.rotation.z = .25; scene.add(r); rays.push(r); }
    const cam = new THREE.PerspectiveCamera(40, 16 / 9, .05, 200);
    const t0 = at(111) - .15, tDive = at(113) - .25, t1 = at(117) - .15;
    S.unseen = { scene, cam, t0, t1, focus: 9, update(t) {
      for (let i = 0; i < wpos.count; i++) { const x = w0[i * 3], y = w0[i * 3 + 1]; wpos.array[i * 3 + 2] = Math.sin(x * .35 + t * 1.6) * .12 + Math.cos(y * .42 + t * 1.2) * .1; }
      wpos.needsUpdate = true; water.geometry.computeVertexNormals();
      const d = E.io3(seg(t, tDive, tDive + .75));
      const k = seg(t, t0, t1);
      cam.position.set(lerp(-1.5, 1, k), lerp(2.2, -8, d) + Math.sin(t) * .05, lerp(12, 27, d) - k * 1.5);
      cam.lookAt(V(0, lerp(.4, -8, E.io2(seg(t, tDive + .1, tDive + .9))), 0));
      const isUnder = cam.position.y < 0;
      scene.background = isUnder ? below : above;
      scene.fog = isUnder ? new THREE.Fog(0x061224, 6, 46) : null;
      under.intensity = isUnder ? 260 : 0; amb.intensity = isUnder ? .9 : .5;
      rays.forEach((r, i) => r.visible = isUnder);
      berg.rotation.y = t * .08;
      const wp = E.iX(seg(t, t1 - .25, t1)); cam.position.z -= wp * 10;
    } };
  }

  // ===================================================================
  // 14. YAKMON.COM — the real site on a floating 3D browser
  // ===================================================================
  {
    const scene = new THREE.Scene(); scene.background = bgGrad('#14110d', '#040303');
    const siteTex = new THREE.TextureLoader().load('assets/site.png'); siteTex.colorSpace = THREE.SRGBColorSpace; siteTex.anisotropy = 16;
    const br = new THREE.Group(); scene.add(br);
    const frame = new THREE.Mesh(new RoundedBoxGeometry(12.8, 8.6, .2, 4, .16), mat(0x1c1a18, .3, .4)); frame.position.y = .3; br.add(frame);
    const page = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 7.75), new THREE.MeshBasicMaterial({ map: siteTex, toneMapped: false })); page.position.set(0, -.12, .11); br.add(page);
    const barTex = cvs(2480, 120); const bar = new THREE.Mesh(new THREE.PlaneGeometry(12.4, .6), new THREE.MeshBasicMaterial({ map: barTex, toneMapped: false })); bar.position.set(0, 4.13, .11); br.add(bar);
    const btnGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, .7), new THREE.MeshBasicMaterial({ color: 0xffd98c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); btnGlow.position.set(4.92, 3.68 - .12 - .2, .12); br.add(btnGlow);
    const pd = dust(500, [40, 22, 20], 0xe8c98a, .06); scene.add(pd);
    scene.add(new THREE.AmbientLight(0xffffff, .8)); const key = new THREE.PointLight(0xffd8a0, 30, 30); key.position.set(-6, 5, 8); scene.add(key);
    const cam = new THREE.PerspectiveCamera(38, 16 / 9, .05, 200);
    const t0 = at(117) - .15, tUrl0 = at(122) - .05, tUrl1 = at(124) + .3, t1 = END_VO + .35;
    S.site = { scene, cam, t0, t1, focus: 12, update(t) {
      const { g } = barTex.userData; g.fillStyle = '#1c1a18'; g.fillRect(0, 0, 2480, 120);
      [['#ff5f57', 60], ['#febc2e', 110], ['#28c840', 160]].forEach(([c, x]) => { g.beginPath(); g.arc(x, 60, 16, 0, 7); g.fillStyle = c; g.fill(); });
      rr(g, 700, 18, 1080, 84, 42); g.fillStyle = '#0e0d0c'; g.fill(); g.strokeStyle = 'rgba(214,186,128,.5)'; g.lineWidth = 3; g.stroke();
      const url = 'yakmon.com', n = t < tUrl0 ? url.length : Math.round(url.length * clamp((t - tUrl0) / (tUrl1 - tUrl0)));
      g.font = '500 46px Inter'; g.fillStyle = '#9c9382'; g.fillText('🔒', 740, 77); g.fillStyle = '#f1e9db'; g.fillText(url.slice(0, n), 810, 77);
      if (t > tUrl0 && t < tUrl1 + .6 && Math.floor(t * 2.4) % 2 === 0) { g.fillStyle = '#e8c98a'; g.fillRect(814 + g.measureText(url.slice(0, n)).width, 32, 4, 56); }
      barTex.needsUpdate = true;
      btnGlow.material.opacity = t > at(119) ? (.18 + .14 * Math.sin(t * 6)) * E.o3(seg(t, at(119), at(119) + .4)) : 0;
      const k = seg(t, t0, t1);
      const swing = E.o5(seg(t, t0, t0 + 1.1));
      br.rotation.set(lerp(.35, .05, swing), lerp(-.9, -.12, swing) + Math.sin(t * .5) * .03, lerp(.12, 0, swing));
      const toBar = E.io3(seg(t, tUrl0 - .45, tUrl0 + .1));
      cam.position.set(lerp(lerp(4, 1, swing), 2.2, toBar), lerp(0, 3.3, toBar), lerp(lerp(22, 15.5, E.io2(k)), 9.2, toBar));
      cam.lookAt(lerp(0, .6, toBar), lerp(.2, 3.6, toBar), 0);
      const wp = E.iX(seg(t, t1 - .3, t1)); cam.position.z -= wp * 8;
    } };
  }
  return S;
}

// screen-space motion blur estimated from camera motion between frames
export function camBlur(scene, t, focus = 8) {
  const dt = 1 / 30; const c = scene.cam;
  scene.update(t - dt * .5); c.updateMatrixWorld(); const p0 = c.position.clone(), q0 = c.quaternion.clone();
  scene.update(t + dt * .5); c.updateMatrixWorld(); const p1 = c.position.clone(), q1 = c.quaternion.clone();
  const inv = q1.clone().invert();
  const f0 = V(0, 0, -1).applyQuaternion(q0).applyQuaternion(inv);
  const focal = 540 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
  let sx = (f0.x / -f0.z) * focal, sy = (f0.y / -f0.z) * focal;
  const dp = p1.clone().sub(p0).applyQuaternion(inv);
  sx += dp.x / focus * focal; sy += dp.y / focus * focal;
  const zoom = Math.abs(dp.z) / focus * 60;
  return [clamp(Math.abs(sx) * .3 + zoom, 0, 55), clamp(Math.abs(sy) * .3 + zoom, 0, 55)];
}
