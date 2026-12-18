// Records the Download tab (the app's browser version on port 8577): paste the Spy x Family link, pick chapter 1 only,
// tick "Download again", press Download and wait for it to finish. Output: raw/app-download.mp4 (1920x1080, real time;
// the edit speeds up the waiting). Frames come from the browser's own screencast (Playwright's recorder needs its own ffmpeg).
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const browser = await chromium.launch({ executablePath: process.env.EXE });
// 1280x720 at 1.5x: the app's text 1.5 times bigger, in 1920x1080 pixels.
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
// A visible cursor dot (the screencast has no cursor), like the Murmur and Statly demos. Sized in CSS px.
await context.addInitScript(() => {
	window.addEventListener('DOMContentLoaded', () => {
		const style = document.createElement('style');
		style.textContent = `#demo-cursor{position:fixed;z-index:2147483647;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;
			background:rgba(255,255,255,.85);border:2px solid rgba(0,0,0,.6);pointer-events:none;transition:transform .12s}
			#demo-cursor.down{transform:scale(.7)}`;
		document.head.appendChild(style);
		const dot = document.createElement('div');
		dot.id = 'demo-cursor';
		dot.style.left = '1100px';
		dot.style.top = '600px';
		document.body.appendChild(dot);
		document.addEventListener('pointermove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
		document.addEventListener('pointerdown', () => dot.classList.add('down'), true);
		document.addEventListener('pointerup', () => dot.classList.remove('down'), true);
	});
});
const page = await context.newPage();
// When each action happens (wall-clock seconds, like the screencast's frame times), for edit-download.mjs.
const marks = {};
const mark = (name) => { marks[name] = Date.now() / 1000; log(name); };
// Glides to a point and clicks, like a person.
const click = async (x, y) => {
	await page.mouse.move(x, y, { steps: 22 });
	await page.waitForTimeout(220);
	await page.mouse.down();
	await page.waitForTimeout(90);
	await page.mouse.up();
};
// The screencast sends a frame whenever the page changes; each is saved with its time, then held until the next one.
fs.rmSync('build/rec', { recursive: true, force: true });
fs.mkdirSync('build/rec', { recursive: true });
const frames = [];
const cdp = await context.newCDPSession(page);
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
	const file = `build/rec/${String(frames.length).padStart(6, '0')}.jpg`;
	fs.writeFileSync(file, Buffer.from(data, 'base64'));
	frames.push({ file, t: metadata.timestamp });
	await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
const start = Date.now();
const log = (m) => console.log(((Date.now() - start) / 1000).toFixed(1) + 's', m);
await page.goto('http://localhost:8577');
await page.mouse.move(1100, 600);
await page.waitForTimeout(7000);
mark('link');
await click(460, 92);
await page.keyboard.type('https://comix.li/title/k26ze-spy-x-family', { delay: 45 });
await page.waitForTimeout(1000);
mark('chapters');
await click(940, 120); // Only some chapters
await page.waitForTimeout(900);
await click(1000, 164); // Start Chapter
await page.keyboard.type('1', { delay: 120 });
await click(1165, 164); // End Chapter
await page.keyboard.type('1', { delay: 120 });
await page.waitForTimeout(700);
await click(940, 300); // Download again
await page.waitForTimeout(1200);
mark('press');
await click(57, 172);
await page.mouse.move(640, 420, { steps: 25 });
// The app draws on a canvas, so it's done when chapter 1's pages are all saved again (none left as .temp) and stay
// that way for 5 s.
const folder = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video/Downloads/Spy x Family/Chapter_1_MISSION 1');
const pressed = Date.now();
const fresh = () => !fs.existsSync(folder) ? [] : fs.readdirSync(folder).filter((f) => fs.statSync(path.join(folder, f)).mtimeMs > pressed);
let last = -1, steady = 0;
for (let i = 0; i < 480 && steady < 5; i++) {
	await page.waitForTimeout(1000);
	const files = fresh();
	const n = files.filter((f) => !f.endsWith('.temp')).length;
	steady = n > 0 && n === last && !files.some((f) => f.endsWith('.temp')) ? steady + 1 : 0;
	last = n;
}
mark('done');
log(`${last} pages saved`);
log('finished');
await page.waitForTimeout(4000);
await page.screenshot({ path: 'build/download-end.png', scale: 'css' });
await cdp.send('Page.stopScreencast');
await browser.close();
// An ffmpeg concat list: each frame lasts until the next one.
const list = frames.map((f, i) => `file '${f.file.replace('build/rec/', '')}'\nduration ${((frames[i + 1]?.t ?? f.t + 0.5) - f.t).toFixed(4)}`);
fs.writeFileSync('build/rec/list.txt', list.join('\n') + `\nfile '${frames.at(-1).file.replace('build/rec/', '')}'\n`);
fs.mkdirSync('raw', { recursive: true });
execSync('ffmpeg -v error -y -f concat -safe 0 -i build/rec/list.txt -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -crf 14 raw/app-download.mp4');
// Marks in seconds from the start of raw/app-download.mp4 (its first frame).
fs.writeFileSync('raw/app-download.json', JSON.stringify(Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, +(v - frames[0].t).toFixed(3)])), null, 1));
log(`saved raw/app-download.mp4 (${frames.length} frames) and its marks`);
