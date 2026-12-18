// Cuts the Pages to Panels section from raw/app-panels.mp4 (record-panels.mjs), the same way as edit-download.mjs: a
// short look at the app (the input already filled in by the Download, the click, the run sped up, the green result
// line), then what it made, in a callout growing out of that line: page 27 with its panels outlined one by one, and
// each panel popping out beside it. Output: out/panelyze-pages-to-panels.mp4.
// The "Save to" path is covered with the installed app's (Documents\Panelyze\Panels). Outlines only, no labels: the app's
// own text says what's happening. Rects are the app's CSS px (1280x720, recorded at 1.5x), times 1.5 for the frame.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME, APP_FONT_FILE } from './theme.mjs';

const RAW = 'raw/app-panels.mp4';
const M = JSON.parse(fs.readFileSync('raw/app-panels.json', 'utf8'));
const S = 1.5;
const FADE = 0.25;
const FPS = 30;
const HEAD = 'Pages to Panels';
const DETAIL = 'Every page, cut into its panels';
const BASE = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video');
const PAGE = path.join(BASE, 'Downloads/Spy x Family/Chapter_1_MISSION 1/027.webp');
const PANELS = path.join(BASE, 'Panels/Spy x Family/Chapter_1_MISSION 1');
const COMPARE = JSON.parse(fs.readFileSync('pages.json', 'utf8'))['compare-1-27'];
const ORDER = Object.keys(COMPARE.boxes).map(Number).sort((a, b) => a - b); // reading order: 108 (top) to 114 (left)
const PATH_COVER = { x: 81, y: 335, w: 800, h: 22, text: 'Documents\\Panelyze\\Panels', color: 'rgb(151,174,181)' };
const RESULT_LENGTH = 9.8; // 0.6 s in, 7 panels × 1.0 s, then all 7 together for ~1.8 s
// The panels' outlines and numbers: Nord's darker blue, which stands out on white pages (the light accent doesn't).
const SPLIT = '#5E81AC';

const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
// When the green check of the result line first shows (its pixels at CSS (23-37, 530-543)).
const greenAt = (from) => {
	const px = execSync(`ffmpeg -v error -ss ${from} -i ${RAW} -vf "fps=10,crop=20:20:35:795,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15) return from + i / 3 / 10;
	throw new Error('no green check found');
};
const DONE_SHOWN = greenAt(M.panelsPress + 5) + 0.05;
// When the skipped download's green line goes (the split starting), found the same way.
const greenGone = (() => {
	const px = execSync(`ffmpeg -v error -ss ${M.panelsPress} -i ${RAW} -vf "fps=30,crop=20:20:35:795,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (!(px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15)) return M.panelsPress + i / 3 / 30;
	throw new Error('the green line never went');
})();
// The section starts on the Download tab: the cursor glides up and clicks the Pages to Panels tab, which lights up.
// Until the tab switches (SWITCH, ~0.05 s after the click), the Download's path cover and caption stay.
const TAB = [213, 3, 151, 33];
const SWITCH = M.panels + 0.05;
const beats = [
	// The click on the tab, then the input, already filled in with the downloaded chapter.
	{ from: M.tabGlide - 0.1, to: M.panels + 1.4, rect: [16, 68, 888, 255], downloadLine: true },
	// The click on "Split into Panels".
	{ from: M.panelsPress - 0.3, to: M.panelsPress + 0.9, rect: [196, 371, 170, 32], downloadLine: true },
	// The run, sped up to about a second.
	{ from: M.panelsPress + 1.1, to: DONE_SHOWN - 0.1, speed: Math.round((DONE_SHOWN - 0.1 - M.panelsPress - 1.1) / 1.1), rect: [16, 522, 1248, 66] },
	{ from: DONE_SHOWN, to: DONE_SHOWN + 1.5, rect: [16, 522, 1248, 66] },
];

const FONTS = path.resolve('../../../src/assets/fonts');
const font = (f) => `data:font/ttf;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')}`;
const STYLE = `
@font-face{font-family:Inter;font-weight:700;src:url('${font('Inter-700.ttf')}')}
@font-face{font-family:Inter;font-weight:600;src:url('${font('Inter-600.ttf')}')}
@font-face{font-family:AppInter;src:url('data:font/ttf;base64,${fs.readFileSync(APP_FONT_FILE).toString('base64')}')}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;font-family:Inter}
.ring{position:absolute;border-radius:12px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55)}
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
	return `<div class="ring" style="left:${x - pad}px;top:${y - pad}px;width:${w + 2 * pad}px;height:${h + 2 * pad}px"></div>`;
};

// The result: a callout above the green line (the app dimmed around it): page 27 on the left and, one panel at a time
// in reading order, the page dimmed except that panel (a spotlight) while the panel shows big on the right. Each
// outline stays once lit; at the end the spotlight lifts and all 7 panels show together.
const PAGE_H = 500, STAGE_W = 900, PANEL_H = 175, STEP = 1.0, FIRST = 0.6;
const resultPage = (page, panels, bg, count) => {
	const k = PAGE_H / page.h;
	const at = (i) => FIRST + i * STEP;
	const end = at(panels.length);
	const boxes = ORDER.map((n, i) => {
		const [x, y, w, h] = COMPARE.boxes[n];
		return `<div class="box" style="left:${x * k}px;top:${y * k}px;width:${w * k}px;height:${h * k}px;animation-delay:${at(i).toFixed(2)}s"><div class="hole" style="animation-delay:${at(i).toFixed(2)}s"></div><span class="num">${i + 1}</span></div>`;
	}).join('');
	const fit = (p) => Math.min(STAGE_W / p.w, PAGE_H / p.h);
	const big = panels.map((p, i) => `<div class="big" style="animation-delay:${at(i).toFixed(2)}s"><div class="panel"><img src="${p.url}" style="width:${(p.w * fit(p)).toFixed(0)}px;height:${(p.h * fit(p)).toFixed(0)}px"><span class="num">${i + 1}</span></div></div>`).join('');
	const shown = panels.map((p, i) => `<div class="panel"><img src="${p.url}" style="height:${PANEL_H}px;width:${(PANEL_H * p.w / p.h).toFixed(0)}px"><span class="num">${i + 1}</span></div>`).join('');
	const line = [16 * S - 10, 522 * S - 10, 1248 * S + 20, 66 * S + 20];
	return html(`<style>
.bg{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;animation:dim .4s ease-out forwards}
@keyframes dim{to{filter:brightness(.45)}}
.lit{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;clip-path:inset(${line[1]}px ${1920 - line[0] - line[2]}px ${1080 - line[1] - line[3]}px ${line[0]}px round 12px)}
.win{position:absolute;left:180px;top:52px;width:1480px;height:690px;background:${THEME.panel};border-radius:18px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55),0 20px 60px rgba(0,0,0,.5);transform-origin:120px 740px;opacity:0;transform:scale(.25);animation:grow .4s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes grow{to{opacity:1;transform:none}}
.win:after{content:'';position:absolute;left:96px;bottom:-26px;border:24px solid transparent;border-top:26px solid ${THEME.accent};border-bottom:0}
.bar{height:76px;display:flex;align-items:center;gap:18px;padding:0 34px;border-bottom:2px solid #434C5E;font-family:AppInter;font-size:28px;color:#D8DEE9}
.bar b{color:${THEME.text};font-weight:600}.sep{color:#7B88A1}
.count{margin-left:auto;color:${THEME.accent};font-weight:600}
.body{display:flex;align-items:center;gap:24px;padding:20px 52px}
.page{position:relative;flex:none;overflow:hidden;width:${(page.w * k).toFixed(0)}px;height:${PAGE_H}px;background:url(${page.url}) 0 0/100% 100%;border-radius:4px;box-shadow:0 0 0 1px #4C566A}
.box{position:absolute;box-sizing:border-box;border:4px solid ${SPLIT};border-radius:3px;box-shadow:0 0 0 1px rgba(255,255,255,.7);opacity:0;animation:light .2s ease-out forwards}
@keyframes light{to{opacity:1}}
.hole{position:absolute;inset:-4px;box-shadow:0 0 0 2000px rgba(46,52,64,.72);opacity:0;animation:spot ${STEP + 0.15}s ease-in-out forwards}
@keyframes spot{0%{opacity:0}20%{opacity:1}80%{opacity:1}100%{opacity:0}}
.arrow{flex:none;color:${THEME.accent};font-size:64px;font-weight:700}
.label{font-family:AppInter;font-size:26px;color:#D8DEE9;margin-bottom:12px}.label b{color:${THEME.text}}
.stage{position:relative;width:${STAGE_W}px;height:${PAGE_H}px}
.big{position:absolute;inset:0;display:flex;align-items:center;justify-content:flex-start;opacity:0;animation:step ${STEP + 0.15}s ease-in-out forwards}
@keyframes step{0%{opacity:0;transform:scale(.94)}20%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0}}
.all{position:absolute;inset:0;display:flex;flex-wrap:wrap;gap:18px 14px;align-content:center;opacity:0;animation:light .35s ease-out ${end.toFixed(2)}s forwards}
.panel{position:relative}
.panel img{display:block;border-radius:4px;box-shadow:0 0 0 1px #4C566A}
.num{position:absolute;left:6px;top:6px;min-width:30px;height:30px;border-radius:15px;background:${SPLIT};color:#fff;font-family:Inter;font-weight:700;font-size:20px;line-height:30px;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.big .num{left:10px;top:10px;min-width:40px;height:40px;border-radius:20px;line-height:40px;font-size:26px}
.box .num{left:2px;top:2px;min-width:24px;height:24px;line-height:24px;font-size:16px}
</style><div class="bg"></div><div class="lit"></div><div class="ring" style="left:${line[0]}px;top:${line[1]}px;width:${line[2]}px;height:${line[3]}px"></div>
<div class="win"><div class="bar"><svg width="34" height="28" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg><span>Documents</span><span class="sep">›</span><span>Panelyze</span><span class="sep">›</span><span>Panels</span><span class="sep">›</span><span>Spy x Family</span><span class="sep">›</span><b>Chapter 1</b><span class="count">71 pages → ${count} panels</span></div>
<div class="body"><div><div class="label">For example, <b>page 27</b></div><div class="page">${boxes}</div></div><div class="arrow">→</div><div><div class="label">becomes <b>7 panels</b></div><div class="stage">${big}<div class="all">${shown}</div></div></div></div></div>${caption}
<script>window.at=(t)=>{for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}}</script>`, THEME.background);
};

fs.rmSync('build/edit-panels', { recursive: true, force: true });
fs.mkdirSync('build/edit-panels/result', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const size = (file) => execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "${file}"`).toString().trim().split(',').map(Number);
const asJpeg = (file, out, height) => {
	run(`ffmpeg -v error -y -i "${file}" -vf "scale=-2:${height}" -q:v 3 "${out}"`);
	return `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}`;
};
const [pw, ph] = size(PAGE);
const page = { w: pw, h: ph, url: asJpeg(PAGE, 'build/edit-panels/page.jpg', PAGE_H * 2) };
const panels = ORDER.map((n) => {
	const file = path.join(PANELS, `panel_${n}.png`);
	const [w, h] = size(file);
	return { w, h, url: asJpeg(file, `build/edit-panels/p${n}.jpg`, Math.min(h, PAGE_H * 2)) };
});
const count = fs.readdirSync(PANELS).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).length;

// The green line the Download left (from its own recording), for the beats before this split starts.
const D = JSON.parse(fs.readFileSync('raw/app-download.json', 'utf8'));
run(`ffmpeg -v error -y -ss ${D.done - 2} -i raw/app-download.mp4 -frames:v 1 -vf "crop=1920:90:0:760" build/edit-panels/line.png`);
const browser = await chromium.launch({ executablePath: process.env.EXE });
// "node edit-X.mjs --still 5.2,8 [extra CSS]" saves the callout alone at those moments (2x, transparent corners) for the README.
const STILLS = process.argv[2] === '--still' ? process.argv[3].split(',').map(Number) : null;
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: STILLS ? 2 : 1 });
for (const [i, b] of beats.entries()) {
	await tab.setContent(html(cover + caption));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-panels/c${i}.png`, omitBackground: true });
	await tab.setContent(html(spot(b)));
	await tab.screenshot({ path: `build/edit-panels/o${i}.png`, omitBackground: true });
	if (i === 0) {
		await tab.setContent(html(`<div class="cover" style="left:${PATH_COVER.x * S}px;top:${125 * S}px;width:${PATH_COVER.w * S}px;height:${PATH_COVER.h * S}px">Documents\\Panelyze\\Downloads</div><div class="cap"><span class="h">Download</span><span class="d">Paste a link, get the pages</span></div>`));
		await tab.evaluate(() => document.fonts.ready);
		await tab.screenshot({ path: `build/edit-panels/c-download.png`, omitBackground: true });
		const [x, y, w, h] = TAB.map((v) => v * S);
		await tab.setContent(html(`<div class="ring" style="left:${x - 4}px;top:${y + 2}px;width:${w + 8}px;height:${h}px"></div>`));
		await tab.screenshot({ path: `build/edit-panels/tab.png`, omitBackground: true });
	}
}
// The app's last frame (path covered), for behind the callout.
await tab.setContent(html(cover));
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: 'build/edit-panels/cover.png', omitBackground: true });
run(`ffmpeg -v error -y -ss ${(beats.at(-1).to - 0.05).toFixed(3)} -i ${RAW} -i build/edit-panels/cover.png -filter_complex overlay -frames:v 1 -q:v 2 build/edit-panels/bg.jpg`);
await tab.setContent(resultPage(page, panels, `data:image/jpeg;base64,${fs.readFileSync('build/edit-panels/bg.jpg').toString('base64')}`, count));
await tab.evaluate(() => document.fonts.ready);
if (STILLS) {
	await tab.addStyleTag({ content: '.bg,.lit,.ring,.cap{display:none!important}html,body{background:transparent!important}.win{box-shadow:none!important}.win:after{display:none}' + (process.argv[4] || '') });
	fs.mkdirSync('build/stills', { recursive: true });
	for (const t of STILLS) {
		await tab.evaluate((t) => window.at(t), t);
		await tab.locator('.win').screenshot({ path: `build/stills/panels-${t}.png`, omitBackground: true });
		console.log(`build/stills/panels-${t}.png`);
	}
	await browser.close();
	process.exit(0);
}
for (let f = 0; f < RESULT_LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-panels/result/${String(f).padStart(4, '0')}.png` });
}
await browser.close();

// The first beat's overlays: the Download's cover and caption until the switch, then this tab's; the tab's outline as
// the cursor reaches it; the input's outline after.
const first = (sw) => `[5:v]format=rgba[cd];[v][cd]overlay=0:0:shortest=1:enable='lt(t,${sw.toFixed(3)})'[v1];` +
	`[v1][1:v]overlay=0:0:shortest=1:enable='gte(t,${sw.toFixed(3)})'[c];` +
	`[4:v]format=rgba,fade=t=in:st=${(sw - 0.3).toFixed(3)}:d=0.15:alpha=1,fade=t=out:st=${(sw + 0.5).toFixed(3)}:d=0.2:alpha=1[t];[c][t]overlay=0:0:shortest=1[ct];` +
	`[2:v]format=rgba,fade=t=in:st=${(sw + 0.5).toFixed(3)}:d=0.25:alpha=1[o];[ct][o]overlay=0:0:shortest=1`;
// The app beats: the recording (sped up if asked) with the path cover and caption, and the outline fading in.
const lengths = beats.map((b, i) => {
	const length = (b.to - b.from) / (b.speed || 1);
	run(`ffmpeg -v error -y -ss ${b.from.toFixed(3)} -to ${b.to.toFixed(3)} -i ${RAW} ` +
		`-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-panels/c${i}.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-panels/o${i}.png ` +
		(b.downloadLine ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-panels/line.png ` : '') +
		(i === 0 ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-panels/tab.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-panels/c-download.png ` : '') +
		`-filter_complex "[0:v]setpts=(PTS-STARTPTS)/${b.speed || 1},fps=${FPS}${b.downloadLine ? `[raw];[raw][3:v]overlay=0:760:shortest=1:enable='lt(t,${(greenGone - b.from - 0.02).toFixed(3)})'` : ''}[v];${i === 0 ? first(SWITCH - b.from) : `[2:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1[o];[v][1:v]overlay=0:0:shortest=1[c];[c][o]overlay=0:0:shortest=1`},format=yuv420p" ` +
		`-an -c:v libx264 -crf 14 -preset fast build/edit-panels/b${i}.mp4`);
	return length;
});
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-panels/result/%04d.png -c:v libx264 -crf 14 -pix_fmt yuv420p -preset fast build/edit-panels/b${beats.length}.mp4`);
lengths.push(RESULT_LENGTH);

let filter = '', prev = '[0:v]', offset = 0;
for (let i = 1; i < lengths.length; i++) {
	offset += lengths[i - 1] - FADE;
	filter += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${i === lengths.length - 1 ? '[out]' : `[x${i}]`};`;
	prev = `[x${i}]`;
}
run(`ffmpeg -v error -y ${lengths.map((_, i) => `-i build/edit-panels/b${i}.mp4`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "[out]" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart out/panelyze-pages-to-panels.mp4`);
console.log('out/panelyze-pages-to-panels.mp4', (offset + lengths.at(-1)).toFixed(1), 's', `(done shown at ${DONE_SHOWN.toFixed(2)} s, ${count} panels)`);
