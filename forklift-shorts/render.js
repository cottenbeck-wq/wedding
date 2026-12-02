// usage: node render.js out.mp4 [fps]   |  node render.js --stills dir t1,t2,...
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path'); const fs = require('fs');
(async () => {
  const args = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + path.join(__dirname, 'index.html?render=1'));
  await page.waitForFunction(() => window.render);
  // warm up: draw everything once so all text strings are known, then load font subsets
  await page.evaluate(async () => {
    for (let t = 0; t < DUR; t += 0.1) render(t);
    const s = ALLTEXT() + '0123456789!?~.-';
    await Promise.all([document.fonts.load('60px "Black Han Sans"', s), document.fonts.load('900 60px "Noto Sans KR"', s), document.fonts.load('700 60px "Noto Sans KR"', s)]);
    await document.fonts.ready;
  });
  await page.waitForTimeout(300);
  const grab = (t, type = 'image/jpeg', q = 0.94) => page.evaluate(([t, type, q]) => { render(t); return document.getElementById('c').toDataURL(type, q).split(',')[1]; }, [t, type, q]);
  if (args[0] === '--stills') {
    const dir = args[1]; fs.mkdirSync(dir, { recursive: true });
    for (const t of args[2].split(',').map(Number)) fs.writeFileSync(path.join(dir, `t${t.toFixed(2)}.png`), Buffer.from(await grab(t, 'image/png'), 'base64'));
  } else {
    const out = args[0], fps = +(args[1] || 30);
    const dur = await page.evaluate(() => DUR);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const n = Math.round(dur * fps);
    for (let i = 0; i < n; i++) {
      const buf = Buffer.from(await grab(i / fps), 'base64');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 150 === 0) console.log('frame', i, '/', n);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  const events = await page.evaluate(() => EVENTS);
  fs.writeFileSync(path.join(__dirname, 'events.json'), JSON.stringify(events));
  await browser.close();
})();
