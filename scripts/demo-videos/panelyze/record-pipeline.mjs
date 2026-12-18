// Records the Pipeline on Spy x Family chapter 1 (Download, Pages to Panels, Upscale Images at 1440p, Images to
// Video; Translate left off) in the app's browser version on port 8578 (scratchpad/serve_web_translate.py, so the
// Translate tab looks as edit-translate.mjs's clip ends it). Before recording: the Download tab's chapters set to 1 to 1
// and Upscale's sharpness to 1440p (each step uses its own tab's settings). Recorded: the click on the Pipeline tab,
// the four steps ticked, the chapter link pasted, Run Pipeline, the run. Move the old Pipeline folder aside first.
// Output: raw/app-pipeline.mp4 (1920x1080, real time) and raw/app-pipeline.json (when each action happened).
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';

const BASE = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video');
const start = Date.now();
const log = (m) => console.log(((Date.now() - start) / 1000).toFixed(0) + 's', m);
const browser = await chromium.launch({ executablePath: process.env.EXE });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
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
fs.rmSync('build/rec-pipeline', { recursive: true, force: true });
fs.mkdirSync('build/rec-pipeline/check', { recursive: true });
const frames = [];
const cdp = await context.newCDPSession(page);
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
	const file = `build/rec-pipeline/${String(frames.length).padStart(6, '0')}.jpg`;
	fs.writeFileSync(file, Buffer.from(data, 'base64'));
	frames.push({ file, t: metadata.timestamp });
	await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const marks = {};
const mark = (name) => { marks[name] = Date.now() / 1000; log(name); };
const shot = (name) => page.screenshot({ path: `build/rec-pipeline/check/${name}.png`, scale: 'css' });
const click = async (x, y) => {
	await page.mouse.move(x, y, { steps: 22 });
	await page.waitForTimeout(220);
	await page.mouse.down();
	await page.waitForTimeout(90);
	await page.mouse.up();
};
// Done when the file appears (newer than the press) and its size holds for 5 s.
const waitForFile = async (file, since, minutes) => {
	let last = -1, steady = 0;
	for (let i = 0; i < minutes * 60 && steady < 5; i++) {
		await page.waitForTimeout(1000);
		const s = fs.existsSync(file) && fs.statSync(file);
		const size = s && s.mtimeMs > since ? s.size : -1;
		steady = size > 0 && size === last ? steady + 1 : 0;
		last = size;
	}
	if (steady < 5) throw new Error(`timed out waiting for ${file}`);
};

// Whether the Activity line shows the green check (the last job finished), from its pixels: the app draws on a canvas.
const green = async () => {
	await page.screenshot({ path: 'build/rec-pipeline/check.png', clip: { x: 26, y: 532, width: 8, height: 8 }, scale: 'css' });
	const [r, g, b] = execSync('ffmpeg -v error -i build/rec-pipeline/check.png -vf scale=1:1 -f rawvideo -pix_fmt rgb24 -');
	return g > r + 15 && g > b + 15;
};
const waitForGreen = async (minutes) => {
	for (let i = 0; i < minutes * 60; i++) { if (await green()) return; await page.waitForTimeout(1000); }
	throw new Error('timed out waiting for the green check');
};

await page.goto('http://localhost:8578');
await page.mouse.move(1100, 600);
await page.waitForTimeout(8000);

// Before recording: chapters 1 to 1 on the Download tab (its link isn't used: the Pipeline has its own), Upscale at
// 1440p, then the Translate tab, where the last clip ends.
await click(57, 20); // Download
await page.waitForTimeout(2000);
await click(460, 92);
await page.keyboard.type('https://comix.li/title/k26ze-spy-x-family', { delay: 10 });
await page.waitForTimeout(800);
await click(940, 120); // Only some chapters
await page.waitForTimeout(1500);
await click(1000, 164); await page.keyboard.type('1');
await click(1165, 164); await page.keyboard.type('1');
await page.waitForTimeout(800);
await click(450, 20); // Upscale Images
await page.waitForTimeout(2000);
await click(1060, 227); // Sharpness
await page.waitForTimeout(900);
await click(957, 430); // 1440p
await page.waitForTimeout(900);
await shot('1-upscale-set');
await click(160, 20); // Translate
await page.waitForTimeout(2500);
await page.mouse.move(640, 600, { steps: 10 });

// Recorded: the Pipeline tab, the steps, the link, Run Pipeline, the run.
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await page.waitForTimeout(1500);
mark('tabGlide');
await click(712, 20); // the Pipeline tab
mark('pipeline');
await page.waitForTimeout(1500);
mark('steps');
for (const y of [172, 236, 268, 300]) { await click(36, y); await page.waitForTimeout(350); }
await page.waitForTimeout(600);
mark('link');
await click(640, 355);
await page.waitForTimeout(300);
await page.keyboard.insertText('https://comix.li/title/k26ze-spy-x-family');
await page.waitForTimeout(1200);
await shot('2-pipeline-ready');
mark('pipelinePress');
const pressed = Date.now() - 1000;
await click(69, 414);
await page.mouse.move(640, 650, { steps: 25 });
await waitForFile(path.join(BASE, 'Pipeline/5-videos/Spy x Family/Chapter_1_MISSION 1.mp4'), pressed, 40);
mark('videoSaved');
await page.waitForTimeout(15000);
await shot('3-pipeline-done');

await cdp.send('Page.stopScreencast');
await browser.close();
const list = frames.map((f, i) => `file '${path.basename(f.file)}'\nduration ${((frames[i + 1]?.t ?? f.t + 0.5) - f.t).toFixed(4)}`);
fs.writeFileSync('build/rec-pipeline/list.txt', list.join('\n') + `\nfile '${path.basename(frames.at(-1).file)}'\n`);
execSync('ffmpeg -v error -y -f concat -safe 0 -i build/rec-pipeline/list.txt -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -crf 16 raw/app-pipeline.mp4');
fs.writeFileSync('raw/app-pipeline.json', JSON.stringify(Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, +(v - frames[0].t).toFixed(3)])), null, 1));
log(`saved raw/app-pipeline.mp4 (${frames.length} frames) and its marks`);
