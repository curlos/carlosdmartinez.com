// Records Images to Video on Spy x Family chapter 1 (its default settings: the free Edge voice) in the app's browser
// version (port 8577), its input filled in by Upscale Images in the same session, like a user would: a Download, a split
// and an upscale first (all already done, so skipped, not recorded). Starts on the Upscale Images tab as
// edit-upscale.mjs's clip ends it, then clicks the Images to Video tab. Move the old chapter 1 video aside first, so the
// app shows the real size saved.
// Output: raw/app-video.mp4 (1920x1080, real time) and raw/app-video.json (when each action happened, in its seconds).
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
fs.rmSync('build/rec-video', { recursive: true, force: true });
fs.mkdirSync('build/rec-video/check', { recursive: true });
const frames = [];
const cdp = await context.newCDPSession(page);
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
	const file = `build/rec-video/${String(frames.length).padStart(6, '0')}.jpg`;
	fs.writeFileSync(file, Buffer.from(data, 'base64'));
	frames.push({ file, t: metadata.timestamp });
	await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const marks = {};
const mark = (name) => { marks[name] = Date.now() / 1000; log(name); };
const shot = (name) => page.screenshot({ path: `build/rec-video/check/${name}.png`, scale: 'css' });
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
	await page.screenshot({ path: 'build/rec-video/check.png', clip: { x: 26, y: 532, width: 8, height: 8 }, scale: 'css' });
	const [r, g, b] = execSync('ffmpeg -v error -i build/rec-video/check.png -vf scale=1:1 -f rawvideo -pix_fmt rgb24 -');
	return g > r + 15 && g > b + 15;
};
const waitForGreen = async (minutes) => {
	for (let i = 0; i < minutes * 60; i++) { if (await green()) return; await page.waitForTimeout(1000); }
	throw new Error('timed out waiting for the green check');
};

await page.goto('http://localhost:8577');
await page.mouse.move(1100, 600);
await page.waitForTimeout(7000);

// Download and Pages to Panels, both skipped (already done): only so Upscale's input gets filled in. Not recorded.
await click(460, 92);
await page.keyboard.type('https://comix.li/title/k26ze-spy-x-family', { delay: 20 });
await page.waitForTimeout(800);
await click(940, 120);
await page.waitForTimeout(700);
await click(1000, 164); await page.keyboard.type('1');
await click(1165, 164); await page.keyboard.type('1');
await click(57, 172);
await page.waitForTimeout(3000);
await waitForGreen(10);
await page.waitForTimeout(1500);
await shot('1-download-skipped');
await click(288, 20); // Pages to Panels
await page.waitForTimeout(2000);
await click(281, 386); // Split into Panels (nothing new to split)
await page.waitForTimeout(3000);
await waitForGreen(5);
await page.waitForTimeout(1500);
await shot('2-panels-skipped');
// Upscale's settings, set before recording: Best (the default) at 1440p.
await click(450, 20);
await page.waitForTimeout(2000);
await click(1060, 227); // Sharpness
await page.waitForTimeout(900);
await click(957, 430); // 1440p
await page.waitForTimeout(900);
await shot('3-upscale-set');
await click(281, 386); // Upscale (nothing new to upscale)
await page.waitForTimeout(3000);
await waitForGreen(5);
await page.waitForTimeout(1500);
await shot('4-upscale-skipped');
await page.mouse.move(640, 600, { steps: 10 });

// Recorded: the click on the Images to Video tab, the Create Video button, the run.
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await page.waitForTimeout(1500);
mark('tabGlide');
await click(590, 20); // the Images to Video tab
mark('video');
await page.waitForTimeout(2500);
await shot('5-video-ready');
mark('videoPress');
const pressed = Date.now() - 1000;
await click(281, 386);
await page.mouse.move(640, 600, { steps: 25 });
await waitForFile(path.join(BASE, 'Videos/Spy x Family/Chapter_1_MISSION 1.mp4'), pressed, 60);
mark('videoDone');
await page.waitForTimeout(4000);
await shot('6-video-done');

await cdp.send('Page.stopScreencast');
await browser.close();
const list = frames.map((f, i) => `file '${path.basename(f.file)}'\nduration ${((frames[i + 1]?.t ?? f.t + 0.5) - f.t).toFixed(4)}`);
fs.writeFileSync('build/rec-video/list.txt', list.join('\n') + `\nfile '${path.basename(frames.at(-1).file)}'\n`);
execSync('ffmpeg -v error -y -f concat -safe 0 -i build/rec-video/list.txt -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -crf 16 raw/app-video.mp4');
fs.writeFileSync('raw/app-video.json', JSON.stringify(Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, +(v - frames[0].t).toFixed(3)])), null, 1));
log(`saved raw/app-video.mp4 (${frames.length} frames) and its marks`);
