/**
 * Records real play from the game for the trailer's play clips.
 *
 *   npm run dev -- --port 5199        (in the repo root, in another terminal)
 *   node tools/trailer/record-clips.cjs riverboat 40      -> /tmp/trailer-clips/riverboat.mp4
 *   HINT=1 node tools/trailer/record-clips.cjs last-table 40   (also asks for hints)
 *
 * Opens the chapter in headless Chromium at 1920 x 1080 and plays it in real time (calls
 * and checks mostly, a raise now and then), saving the browser's own frames with their
 * time stamps, then has ffmpeg lay them out at a steady 30 frames a second. Nothing is
 * staged: the deals are the game's fair deals and the rivals are the game's bots. Look
 * through the result, then cut the seconds you want into public/clips/ (see docs/TRAILER.md).
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [chapter = 'riverboat', seconds = '40'] = process.argv.slice(2);
const IDS = ['riverboat', 'painted-deck', 'north-road', 'camp', 'last-hand', 'gaming-house', 'back-room', 'desert-classic', 'cercle', 'boardwalk', 'boom', 'big-o', 'last-table', 'kitchen-table'];
const dir = `/tmp/trailer-clips/${chapter}-frames`;
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.addInitScript((ids) => {
    const won = Object.fromEntries(ids.map((i) => [i, true]));
    localStorage.setItem('historical-poker/progress', JSON.stringify({ version: 1, won, played: won, hints: true, sound: false, music: false, math: false, mathStars: 0, seenOpening: true }));
  }, IDS);
  await page.goto('http://localhost:5199/');
  await page.waitForSelector('.case-card');
  const titles = await page.locator('.case-card').allInnerTexts();
  console.log(titles.map((t) => t.split('\n').slice(0, 2).join(' / ')).join(' | '));
  await page.locator('.case-card').nth(IDS.indexOf(chapter)).click();
  await page.waitForSelector('.story-card');
  await page.locator('.story-buttons .chip').first().click();
  await page.waitForSelector('.table-screen');
  await page.mouse.move(960, 1079);

  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    const file = path.join(dir, String(frames.length).padStart(5, '0') + '.jpg');
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });

  const end = Date.now() + +seconds * 1000;
  let n = 0;
  while (Date.now() < end) {
    await page.waitForTimeout(900);
    if (!(await page.locator('.table-screen').count())) break;
    const btns = page.locator('.controls button:not([disabled])');
    const labels = await btns.allInnerTexts().catch(() => []);
    if (!labels.length) continue;
    n++;
    const find = (re) => labels.findIndex((l) => re.test(l));
    const raise = find(/raise|bet/i), call = find(/call|check|bring/i);
    let pick = n % 3 === 0 && raise >= 0 ? raise : call >= 0 ? call : labels.length - 1;
    // HINT=1: ask for a hint before every third choice, and leave it up long enough to read.
    if (process.env.HINT && n % 3 === 2) {
      const h = page.locator('.corner-links button', { hasText: /hint/i }).first();
      const hb = (await h.count()) ? await h.boundingBox() : null;
      if (hb) {
        await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2, { steps: 8 });
        await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up();
        console.log(((Date.now() - end) / 1000 + +seconds).toFixed(1), 'hint');
        await page.waitForTimeout(3500);
      }
    }
    const bb = await btns.nth(pick).boundingBox().catch(() => null);
    if (!bb) continue;
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 8 });
    await page.waitForTimeout(250);
    await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up();
    console.log(((Date.now() - end) / 1000 + +seconds).toFixed(1), labels.join(' , ').replace(/\n/g, ' '), '->', labels[pick].replace(/\n/g, ' '));
  }
  await cdp.send('Page.stopScreencast');
  await browser.close();

  // Each frame is shown until the next one's time stamp.
  let list = '';
  frames.forEach((f, i) => {
    const d = i + 1 < frames.length ? frames[i + 1].t - f.t : 0.033;
    list += `file '${f.file}'\nduration ${d.toFixed(4)}\n`;
  });
  fs.writeFileSync(path.join(dir, 'list.txt'), list);
  const out = `/tmp/trailer-clips/${chapter}${process.env.HINT ? '-hint' : ''}.mp4`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', out]);
  console.log(out, frames.length, 'frames over', (frames[frames.length - 1].t - frames[0].t).toFixed(1), 's');
})();
