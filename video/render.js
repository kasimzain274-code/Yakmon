// node render.js <outDir> [workers]  — renders every frame at 30 fps to JPEGs
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2], N = +(process.argv[3] || 3), FPS = 30;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const total = Math.round(50.9 * FPS); let done = 0; const t0 = Date.now();
  await Promise.all([...Array(N)].map(async (_, w) => {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', e => console.log('PAGEERR', e.message));
    await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.ready, null, { timeout: 120000 });
    for (let f = w; f < total; f += N) {
      const file = `${out}/f${String(f).padStart(5, '0')}.jpg`;
      if (fs.existsSync(file)) { done++; continue; }
      await p.evaluate(t => window.renderFrame(t), f / FPS);
      await p.screenshot({ path: file, type: 'jpeg', quality: 94 });
      if (++done % 50 === 0) console.log(done, '/', total, ((Date.now() - t0) / 1000).toFixed(0) + 's');
    }
  }));
  await b.close(); console.log('done', total);
})();
