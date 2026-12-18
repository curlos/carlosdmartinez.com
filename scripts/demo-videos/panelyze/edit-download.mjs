// Cuts the Download section from raw/app-download.mp4 (record-download.mjs): a short look at the app (the link typed,
// then the result line), then what it made: a folder of the chapter's pages filling in. Outputs first, the app only
// long enough to show it's one step. Output: out/panelyze-download.mp4.
// The "Save to" path is covered with the path the installed app uses (Documents\Panelyze\Downloads), so no personal
// folder shows. Overlays outline the current action (no dimming, so the app keeps its real colours), with a label and
// a two-line caption. Rects are the app's CSS px (1280x720, recorded at 1.5x), multiplied by 1.5 for the 1920x1080 frame.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME, APP_FONT_FILE } from './theme.mjs';

const M = JSON.parse(fs.readFileSync('raw/app-download.json', 'utf8'));
const DONE_SHOWN = 95.65; // when the green "Downloaded" line shows (found from its check mark's colour)
const S = 1.5;
const FADE = 0.25;
const FPS = 30;
const HEAD = 'Download';
const DETAIL = 'Paste a link, get the pages';
const PAGES = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video/Downloads/Spy x Family/Chapter_1_MISSION 1');
// The "Save to" line on the Download tab: where the path starts and its colour (measured on the recording).
const PATH_COVER = { x: 81, y: 125, w: 800, h: 22, text: 'Documents\\Panelyze\\Downloads', color: 'rgb(151,174,181)' };
// The tab, outlined for the section's first half second, so it's clear the video moved to a new tab.
const TAB = [4, 3, 106, 33];
// When the first pages arrive ("2 of 71 pages" shows at about 80.8 s of the fresh recording).
const PAGES_START = 80.6;
// The extra time on the first screen, before and after the paste.
const HOLD = 0.5;
const beats = [
	// The link is pasted, not typed: the empty box, then a hard cut to the moment the typing ended (3.2 s after it started).
	// Each part is [from, to, speed, held]: held = seconds its first (or, if negative, last) frame is held still, so the
	// viewer has a moment to take in the app (the empty box) and the pasted link.
	{ parts: [[M.link + 0.05, M.link + 0.5, 1, HOLD], [M.link + 3.25, M.link + 3.95, 1, -HOLD]], rect: [16, 68, 888, 48] },
	// The click: the cursor reaches the Download button and presses it.
	{ from: M.press - 0.2, to: M.press + 0.9, rect: [16, 155, 84, 34] },
	// The download running: half a second of Comix's chapter list loading (the spinner, very fast), then the pages
	// arriving (2 → 71 of 71, the bar filling) over 1.5 s. Each part is [from, to, speed].
	{ parts: [[M.press + 1.1, PAGES_START, (PAGES_START - M.press - 1.1) / 0.5], [PAGES_START, DONE_SHOWN - 0.1, (DONE_SHOWN - 0.1 - PAGES_START) / 1.5]], rect: [16, 522, 1248, 66] },
	{ from: DONE_SHOWN, to: DONE_SHOWN + 1.5, rect: [16, 522, 1248, 40] },
];
const FOLDER_LENGTH = 3.3;

const FONTS = path.resolve('../../../src/assets/fonts');
const font = (f) => `data:font/ttf;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')}`;
const STYLE = `
@font-face{font-family:Inter;font-weight:700;src:url('${font('Inter-700.ttf')}')}
@font-face{font-family:Inter;font-weight:600;src:url('${font('Inter-600.ttf')}')}
@font-face{font-family:AppInter;src:url('data:font/ttf;base64,${fs.readFileSync(APP_FONT_FILE).toString('base64')}')}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;font-family:Inter}
.ring{position:absolute;border-radius:12px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55)}
.label{position:absolute;background:${THEME.accent};color:${THEME.background};font-weight:700;font-size:30px;padding:14px 22px;border-radius:10px;white-space:nowrap}
.label:after{content:'';position:absolute;bottom:-16px;left:30px;border:14px solid transparent;border-top:16px solid ${THEME.accent};border-bottom:0}
.cap{position:absolute;left:64px;bottom:16px;display:flex;flex-direction:column;align-items:flex-start;gap:10px}
.cap span{background:rgba(11,11,11,.78);padding:10px 18px;border-radius:6px}
.h{color:#fff;font-weight:700;font-size:40px}.d{color:${THEME.accent};font-weight:600;font-size:30px}
.cover{position:absolute;background:${THEME.background};font-family:AppInter;font-size:${14 * S}px;line-height:${22 * S}px;color:${PATH_COVER.color};white-space:nowrap}`;
const html = (body, bg = 'transparent') => `<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}body{background:${bg}}</style></head><body>${body}</body></html>`;
const caption = `<div class="cap"><span class="h">${HEAD}</span><span class="d">${DETAIL}</span></div>`;
const cover = `<div class="cover" style="left:${PATH_COVER.x * S}px;top:${PATH_COVER.y * S}px;width:${PATH_COVER.w * S}px;height:${PATH_COVER.h * S}px">${PATH_COVER.text}</div>`;
const spot = (b) => {
	const [x, y, w, h] = b.rect.map((v) => v * S);
	const pad = 10;
	const text = b.speed > 4 ? `${b.label} · ${b.speed}× faster` : b.label;
	const label = b.label ? `<div class="label" style="left:${x + 40}px;top:${y - pad - 28 - 68}px">${text}</div>` : '';
	return `<div class="ring" style="left:${x - pad}px;top:${y - pad}px;width:${w + 2 * pad}px;height:${h + 2 * pad}px"></div>${label}`;
};

// The folder view: the chapter's first pages, small, popping in one after another, under a path like the installed
// app's, with the page count ticking up to 71.
const folderPage = (urls, bg) => html(`<style>
.bg{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;animation:dim .4s ease-out forwards}
@keyframes dim{to{filter:brightness(.45)}}
.lit{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;clip-path:inset(${522 * 1.5 - 10}px ${1920 - (16 + 1248) * 1.5 - 10}px ${1080 - (522 + 40) * 1.5 - 10}px ${16 * 1.5 - 10}px round 12px)}
.win{position:absolute;left:180px;top:52px;width:1480px;height:690px;background:${THEME.panel};border-radius:18px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55),0 20px 60px rgba(0,0,0,.5);transform-origin:120px 740px;opacity:0;transform:scale(.25);animation:grow .4s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes grow{to{opacity:1;transform:none}}
.win:after{content:'';position:absolute;left:96px;bottom:-26px;border:24px solid transparent;border-top:26px solid ${THEME.accent};border-bottom:0}
.ring{position:absolute;border-radius:12px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55)}
.bar{height:76px;display:flex;align-items:center;gap:18px;padding:0 34px;border-bottom:2px solid #434C5E;font-family:AppInter;font-size:28px;color:#D8DEE9}
.bar b{color:${THEME.text};font-weight:600}.sep{color:#7B88A1}
.count{margin-left:auto;color:${THEME.accent};font-weight:600}
.grid{display:grid;grid-template-columns:repeat(10,116px);gap:20px 22px;padding:28px 52px}
.grid img{width:116px;height:168px;object-fit:cover;border-radius:6px;box-shadow:0 0 0 1px #4C566A;opacity:0;transform:scale(.85);animation:pop .35s ease-out forwards}
.more{width:116px;height:168px;border-radius:6px;box-shadow:0 0 0 2px #4C566A;background:#434C5E;color:${THEME.text};font-family:AppInter;font-weight:700;font-size:38px;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transform:scale(.85);animation:pop .35s ease-out forwards}
.more small{font-size:22px;font-weight:500;color:#D8DEE9}
@keyframes pop{to{opacity:1;transform:none}}
</style><div class="bg"></div><div class="lit"></div><div class="ring" style="left:${16 * 1.5 - 10}px;top:${522 * 1.5 - 10}px;width:${1248 * 1.5 + 20}px;height:${40 * 1.5 + 20}px"></div><div class="win"><div class="bar"><svg width="34" height="28" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg><span>Documents</span><span class="sep">›</span><span>Panelyze</span><span class="sep">›</span><span>Downloads</span><span class="sep">›</span><span>Spy x Family</span><span class="sep">›</span><b>Chapter 1</b><span class="count" id="count">0 pages</span></div>
<div class="grid">${urls.slice(0, -1).map((u, i) => `<img src="${u}" style="animation-delay:${(0.45 + i * 0.045).toFixed(3)}s">`).join('')}<div class="more" style="animation-delay:${(0.45 + (urls.length - 1) * 0.045).toFixed(3)}s">+${71 - (urls.length - 1)}<small>more</small></div></div></div>${caption}
<script>window.at=(t)=>{for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}
document.getElementById('count').textContent=Math.round(71*Math.max(0,Math.min(1,(t-0.45)/1.5)))+' pages'}</script>`, THEME.background);

const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
fs.rmSync('build/edit-download', { recursive: true, force: true });
fs.mkdirSync('build/edit-download/folder', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const pages = fs.readdirSync(PAGES).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort().slice(0, 30);
const urls = pages.map((f, i) => {
	const copy = `build/edit-download/t${i}.jpg`;
	run(`ffmpeg -v error -y -i "${path.join(PAGES, f)}" -vf "scale=264:-2" -q:v 4 "${copy}"`);
	return `data:image/jpeg;base64,${fs.readFileSync(copy).toString('base64')}`;
});

const browser = await chromium.launch({ executablePath: process.env.EXE });
// "node edit-download.mjs --still 3" saves the folder window alone at that moment (2x, transparent corners) for the README.
const STILLS = process.argv[2] === '--still' ? process.argv[3].split(',').map(Number) : null;
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: STILLS ? 2 : 1 });
for (const [i, b] of beats.entries()) {
	await tab.setContent(html(cover + caption));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-download/c${i}.png`, omitBackground: true });
	await tab.setContent(html(spot(b)));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-download/o${i}.png`, omitBackground: true });
	if (i === 0) {
		const [x, y, w, h] = TAB.map((v) => v * S);
		await tab.setContent(html(`<div class="ring" style="left:${x - 4}px;top:${y + 2}px;width:${w + 8}px;height:${h}px"></div>`));
		await tab.screenshot({ path: `build/edit-download/tab.png`, omitBackground: true });
	}
}
// The app's last frame (path covered), for behind the folder window.
await tab.setContent(html(cover));
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: 'build/edit-download/cover.png', omitBackground: true });
run(`ffmpeg -v error -y -ss ${(beats.at(-1).to - 0.05).toFixed(3)} -i raw/app-download.mp4 -i build/edit-download/cover.png -filter_complex overlay -frames:v 1 -q:v 2 build/edit-download/bg.jpg`);
await tab.setContent(folderPage(urls, `data:image/jpeg;base64,${fs.readFileSync('build/edit-download/bg.jpg').toString('base64')}`));
await tab.evaluate(() => document.fonts.ready);
if (STILLS) {
	await tab.addStyleTag({ content: '.bg,.lit,.ring,.cap{display:none!important}html,body{background:transparent!important}.win{box-shadow:none!important}.win:after{display:none}' });
	fs.mkdirSync('build/stills', { recursive: true });
	for (const t of STILLS) {
		await tab.evaluate((t) => window.at(t), t);
		await tab.locator('.win').screenshot({ path: `build/stills/download-${t}.png`, omitBackground: true });
		console.log(`build/stills/download-${t}.png`);
	}
	await browser.close();
	process.exit(0);
}
for (let f = 0; f < FOLDER_LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-download/folder/${String(f).padStart(4, '0')}.png` });
}
await browser.close();

// The app beats: the recording (sped up if asked) with the path cover and caption, and the outline fading in.
const lengths = beats.map((b, i) => {
	const parts = b.parts || [[b.from, b.to]];
	const speedOf = (part) => part[2] || b.speed || 1;
	const length = parts.reduce((sum, part) => sum + (part[1] - part[0]) / speedOf(part) + Math.abs(part[3] || 0), 0);
	const held = (part) => !part[3] ? '' : `,tpad=${part[3] > 0 ? 'start' : 'stop'}_mode=clone:${part[3] > 0 ? 'start' : 'stop'}_duration=${Math.abs(part[3])}`;
	const cut = parts.map((part, k) => `[0:v]trim=${part[0].toFixed(3)}:${part[1].toFixed(3)},setpts=(PTS-STARTPTS)/${speedOf(part)}${held(part)}[p${k}];`).join('') +
		`${parts.map((_, k) => `[p${k}]`).join('')}concat=n=${parts.length}[cut];`;
	run(`ffmpeg -v error -y -i raw/app-download.mp4 ` +
		`-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-download/c${i}.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-download/o${i}.png ` +
		(i === 0 ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-download/tab.png ` : '') +
		`-filter_complex "${cut}[cut]fps=${FPS}[v];[2:v]format=rgba,fade=t=in:st=${i === 0 ? 0.6 + HOLD : 0}:d=0.25:alpha=1[o];[v][1:v]overlay=0:0:shortest=1[c];[c][o]overlay=0:0:shortest=1${i === 0 ? `[co];[3:v]format=rgba,fade=t=in:st=0:d=0.15:alpha=1,fade=t=out:st=${0.5 + HOLD}:d=0.2:alpha=1[t];[co][t]overlay=0:0:shortest=1` : ''},format=yuv420p" ` +
		`-an -c:v libx264 -crf 14 -preset fast build/edit-download/b${i}.mp4`);
	return length;
});
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-download/folder/%04d.png -c:v libx264 -crf 14 -pix_fmt yuv420p -preset fast build/edit-download/b${beats.length}.mp4`);
lengths.push(FOLDER_LENGTH);

// Joined with short crossfades.
let filter = '', prev = '[0:v]', offset = 0;
for (let i = 1; i < lengths.length; i++) {
	offset += lengths[i - 1] - FADE;
	filter += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${i === lengths.length - 1 ? '[out]' : `[x${i}]`};`;
	prev = `[x${i}]`;
}
run(`ffmpeg -v error -y ${lengths.map((_, i) => `-i build/edit-download/b${i}.mp4`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "[out]" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart out/panelyze-download.mp4`);
console.log('out/panelyze-download.mp4', (offset + lengths.at(-1)).toFixed(1), 's');
