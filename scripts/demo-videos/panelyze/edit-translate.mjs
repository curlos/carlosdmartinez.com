// Cuts the Translate section from raw/app-translate.mp4 (record-translate.mjs), the same way as edit-translate.mjs: it
// starts on the Images to Video tab (where that clip ends), the cursor clicks the Translate tab, the input is already
// filled in with the 3 Japanese pages, the click on Translate, the run sped up, the green result line; then a callout
// from that line: page 24, its top row then its bottom row, Japanese and English side by side (the English wiping in
// over a copy of the Japanese).
// Output: out/panelyze-translate.mp4. The "Save to" path is covered with the installed app's.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME, APP_FONT_FILE } from './theme.mjs';

const RAW = 'raw/app-translate.mp4';
const M = JSON.parse(fs.readFileSync('raw/app-translate.json', 'utf8'));
const S = 1.5;
const FADE = 0.25;
const FPS = 30;
const HEAD = 'Translate';
const DETAIL = 'Every page, from Japanese to English';
const BASE = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video');
const JAPANESE = path.join(BASE, 'Downloads/Spy x Family (Japanese)/Chapter 1/024.png');
const ENGLISH = path.join(BASE, 'Translated/Spy x Family (Japanese)/Chapter 1/024.png');
// Page 24's two rows (x, y, w, h in the page's px): Anya's close-up, then the rest.
const ROWS = [[0, 0, 766, 679], [0, 681, 766, 519]];
const PATH_COVER = { x: 81, y: 335, w: 800, h: 22, text: 'Documents\\Panelyze\\Translated', color: 'rgb(151,174,181)' };
const RESULT_LENGTH = 7.6;
// The finished line is 3 lines long, so its green check sits lower than the other tabs' (CSS (23-37, 550-564)).
const LINE = [16, 522, 1248, 135];

const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
// When the green check of the result line first shows (its pixels at CSS (23-37, 530-543)).
const greenAt = (from) => {
	const px = execSync(`ffmpeg -v error -ss ${from} -i ${RAW} -vf "fps=10,crop=20:20:35:826,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15) return from + i / 3 / 10;
	throw new Error('no green check found');
};
const DONE_SHOWN = greenAt(M.translatePress + 5) + 0.05;
// Images to Video's green line stays (covering this fresh session's "Ready" line) until Translate's own line shows
// (its Activity line first changing after the click).
const greenGone = (() => {
	const px = execSync(`ffmpeg -v error -ss ${M.translatePress} -t 6 -i ${RAW} -vf "fps=30,crop=600:40:40:785,scale=60:4" -f rawvideo -pix_fmt gray -`, { maxBuffer: 1 << 26 });
	const n = 240, diff = (f) => { let d = 0; for (let i = 0; i < n; i++) d += Math.abs(px[f * n + i] - px[i]); return d; };
	for (let f = 1; f < px.length / n; f++) if (diff(f) > 300) return M.translatePress + f / 30;
	throw new Error("Translate's line never showed");
})();
// The section starts on the Images to Video tab: the cursor glides up and clicks the Translate tab, which lights
// up. Until the tab switches (SWITCH, ~0.05 s after the click), the last tab's path cover and caption stay.
const TAB = [109, 3, 104, 33];
const SWITCH = M.translate + 0.05;
const beats = [
	// The click on the tab, then the input, already filled in with the Japanese pages.
	{ from: M.tabGlide - 0.1, to: M.translate + 1.4, rect: [16, 68, 888, 255], downloadLine: true },
	// The click on "Translate".
	{ from: M.translatePress - 0.3, to: M.translatePress + 0.9, rect: [196, 371, 170, 32], downloadLine: true },
	// The run, sped up to about 1.5 s.
	{ from: M.translatePress + 1.1, to: DONE_SHOWN - 0.1, speed: (DONE_SHOWN - 0.1 - M.translatePress - 1.1) / 1.5, rect: LINE, downloadLine: true },
	{ from: DONE_SHOWN, to: DONE_SHOWN + 1.5, rect: LINE },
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

// The result: a callout above the green line (the app dimmed around it): page 24's top row, then its bottom row, each
// Japanese on the left and English on the right; the right one starts as the Japanese and the English wipes in.
const VIEW_W = 660, VIEW_H = 586;
const resultPage = (bg, rows) => {
	const line = [LINE[0] * S - 10, LINE[1] * S - 10, LINE[2] * S + 20, LINE[3] * S + 20];
	const fit = ([, , w, h]) => { const k = Math.min(VIEW_W / w, VIEW_H / h); return [Math.round(w * k), Math.round(h * k)]; };
	const scene = (r, i) => { const [w, h] = fit(ROWS[i]); return `<div class="body s${i}"><div class="label">${i ? 'And the <b>bottom of page 24</b>' : 'For example, <b>page 24</b>'}</div><div class="pair">
<div class="view" style="width:${w}px;height:${h}px"><img src="${r.ja}"><span class="tag l">Japanese</span></div>
<div class="view wipes" style="width:${w}px;height:${h}px"><img src="${r.ja}"><img class="after" src="${r.en}"><div class="divider"></div><span class="tag r">English</span></div></div></div>`; };
	return html(`<style>
.bg{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;animation:dim .4s ease-out forwards}
@keyframes dim{to{filter:brightness(.45)}}
.lit{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;clip-path:inset(${line[1]}px ${1920 - line[0] - line[2]}px ${1080 - line[1] - line[3]}px ${line[0]}px round 12px)}
.win{position:absolute;left:180px;top:12px;width:1480px;height:730px;background:${THEME.panel};border-radius:18px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55),0 20px 60px rgba(0,0,0,.5);transform-origin:120px 780px;opacity:0;transform:scale(.25);animation:grow .4s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes grow{to{opacity:1;transform:none}}
.win:after{content:'';position:absolute;left:96px;bottom:-26px;border:24px solid transparent;border-top:26px solid ${THEME.accent};border-bottom:0}
.bar{height:64px;display:flex;align-items:center;gap:16px;padding:0 30px;border-bottom:2px solid #434C5E;font-family:AppInter;font-size:26px;color:#D8DEE9;white-space:nowrap}
.bar b{color:${THEME.text};font-weight:600}.sep{color:#7B88A1}
.count{margin-left:auto;color:${THEME.accent};font-weight:600}
.body{position:absolute;left:0;right:0;top:66px;display:flex;flex-direction:column;align-items:center;padding-top:14px}
.s0{animation:out .3s ease-in-out 3.7s forwards}.s1{opacity:0;animation:show .3s ease-in-out 3.7s forwards}
@keyframes out{to{opacity:0}}
@keyframes show{to{opacity:1}}
.label{font-family:AppInter;font-size:26px;color:#D8DEE9;margin-bottom:12px;width:${2 * VIEW_W + 40}px}.label b{color:${THEME.text}}
.pair{display:flex;gap:40px;height:${VIEW_H}px;align-items:center}
@property --x{syntax:'<percentage>';inherits:true;initial-value:0%}
.view{position:relative;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px #4C566A}
.view img{position:absolute;inset:0;width:100%;height:100%}
.wipes{--x:0%}.s0 .wipes{animation:wipe 1s ease-in-out .7s forwards}.s1 .wipes{animation:wipe 1s ease-in-out 4.3s forwards}
.after{clip-path:inset(0 calc(100% - var(--x)) 0 0)}
.divider{position:absolute;top:0;bottom:0;left:var(--x);width:4px;margin-left:-2px;background:${THEME.accent};box-shadow:0 0 12px rgba(136,192,208,.8);opacity:0;animation:inherit}
.s0 .divider{animation:line 1s ease-in-out .7s}.s1 .divider{animation:line 1s ease-in-out 4.3s}
@keyframes line{0%,100%{opacity:0}10%,90%{opacity:1}}
@keyframes wipe{from{--x:0%}to{--x:100%}}
.tag{position:absolute;top:12px;padding:6px 14px;border-radius:6px;background:rgba(11,11,11,.72);font-weight:700;font-size:24px;z-index:1}
.tag.l{left:12px;color:#fff}.tag.r{right:12px;color:${THEME.accent}}
</style><div class="bg"></div><div class="lit"></div><div class="ring" style="left:${line[0]}px;top:${line[1]}px;width:${line[2]}px;height:${line[3]}px"></div>
<div class="win"><div class="bar"><svg width="34" height="28" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg><span>Documents</span><span class="sep">›</span><span>Panelyze</span><span class="sep">›</span><span>Translated</span><span class="sep">›</span><span>Spy x Family (Japanese)</span><span class="sep">›</span><b>Chapter 1</b><span class="count">Japanese pages, now in English</span></div>
${rows.map(scene).join('')}</div>${caption}
<script>window.at=(t)=>{for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}}</script>`, THEME.background);
};

fs.rmSync('build/edit-translate', { recursive: true, force: true });
fs.mkdirSync('build/edit-translate/result', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const size = (file) => execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "${file}"`).toString().trim().split(',').map(Number);
const asJpeg = (file, out, height) => {
	run(`ffmpeg -v error -y -i "${file}" -vf "scale=-2:${height}" -q:v 3 "${out}"`);
	return `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}`;
};
const ffCrop = (c) => [c[2], c[3], c[0], c[1]].join(':');
ROWS.forEach((r, i) => {
	for (const [name, file] of [['ja', JAPANESE], ['en', ENGLISH]]) run(`ffmpeg -v error -y -i "${file}" -vf "crop=${ffCrop(r)},scale=${VIEW_W * 2}:-2:flags=lanczos" build/edit-translate/${name}${i}.png`);
});
const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;

// The green line Images to Video left (from its own recording), for the beats before this run starts.
const P = JSON.parse(fs.readFileSync('raw/app-video.json', 'utf8'));
run(`ffmpeg -v error -y -ss ${P.videoDone + 2} -i raw/app-video.mp4 -frames:v 1 -vf "crop=1920:170:0:760" build/edit-translate/line.png`);
const browser = await chromium.launch({ executablePath: process.env.EXE });
// "node edit-X.mjs --still 5.2,8" saves the callout alone at those moments (2x, transparent corners) for the README.
const STILLS = process.argv[2] === '--still' ? process.argv[3].split(',').map(Number) : null;
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: STILLS ? 2 : 1 });
for (const [i, b] of beats.entries()) {
	await tab.setContent(html(cover + caption));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-translate/c${i}.png`, omitBackground: true });
	await tab.setContent(html(spot(b)));
	await tab.screenshot({ path: `build/edit-translate/o${i}.png`, omitBackground: true });
	if (i === 0) {
		await tab.setContent(html(`<div class="cover" style="left:${PATH_COVER.x * S}px;top:${335 * S}px;width:${PATH_COVER.w * S}px;height:${PATH_COVER.h * S}px">Documents\\Panelyze\\Videos</div><div class="cap"><span class="h">Images to Video</span><span class="d">Every panel, read aloud in a video</span></div>`));
		await tab.evaluate(() => document.fonts.ready);
		await tab.screenshot({ path: `build/edit-translate/c-download.png`, omitBackground: true });
		const [x, y, w, h] = TAB.map((v) => v * S);
		await tab.setContent(html(`<div class="ring" style="left:${x - 4}px;top:${y + 2}px;width:${w + 8}px;height:${h}px"></div>`));
		await tab.screenshot({ path: `build/edit-translate/tab.png`, omitBackground: true });
	}
}
// The app's last frame (path covered), for behind the callout.
await tab.setContent(html(cover));
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: 'build/edit-translate/cover.png', omitBackground: true });
run(`ffmpeg -v error -y -ss ${(beats.at(-1).to - 0.05).toFixed(3)} -i ${RAW} -i build/edit-translate/cover.png -filter_complex overlay -frames:v 1 -q:v 2 build/edit-translate/bg.jpg`);
await tab.setContent(resultPage(`data:image/jpeg;base64,${fs.readFileSync('build/edit-translate/bg.jpg').toString('base64')}`, ROWS.map((_, i) => ({ ja: dataUrl(`build/edit-translate/ja${i}.png`), en: dataUrl(`build/edit-translate/en${i}.png`) }))));
await tab.evaluate(() => document.fonts.ready);
if (STILLS) {
	await tab.addStyleTag({ content: '.bg,.lit,.ring,.cap{display:none!important}html,body{background:transparent!important}.win{box-shadow:none!important}.win:after{display:none}' });
	fs.mkdirSync('build/stills', { recursive: true });
	for (const t of STILLS) {
		await tab.evaluate((t) => window.at(t), t);
		await tab.locator('.win').screenshot({ path: `build/stills/translate-${t}.png`, omitBackground: true });
		console.log(`build/stills/translate-${t}.png`);
	}
	await browser.close();
	process.exit(0);
}
for (let f = 0; f < RESULT_LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-translate/result/${String(f).padStart(4, '0')}.png` });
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
		`-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-translate/c${i}.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-translate/o${i}.png ` +
		(b.downloadLine ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-translate/line.png ` : '') +
		(i === 0 ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-translate/tab.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-translate/c-download.png ` : '') +
		`-filter_complex "[0:v]setpts=(PTS-STARTPTS)/${b.speed || 1},fps=${FPS}${b.downloadLine ? `[raw];[raw][3:v]overlay=0:760:shortest=1:enable='lt(t,${((greenGone - b.from - 0.02) / (b.speed || 1)).toFixed(3)})'` : ''}[v];${i === 0 ? first(SWITCH - b.from) : `[2:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1[o];[v][1:v]overlay=0:0:shortest=1[c];[c][o]overlay=0:0:shortest=1`},format=yuv420p" ` +
		`-an -c:v libx264 -crf 14 -preset fast build/edit-translate/b${i}.mp4`);
	return length;
});
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-translate/result/%04d.png -c:v libx264 -crf 14 -pix_fmt yuv420p -preset fast build/edit-translate/b${beats.length}.mp4`);
lengths.push(RESULT_LENGTH);

let filter = '', prev = '[0:v]', offset = 0;
for (let i = 1; i < lengths.length; i++) {
	offset += lengths[i - 1] - FADE;
	filter += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${i === lengths.length - 1 ? '[out]' : `[x${i}]`};`;
	prev = `[x${i}]`;
}
run(`ffmpeg -v error -y ${lengths.map((_, i) => `-i build/edit-translate/b${i}.mp4`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "[out]" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart out/panelyze-translate.mp4`);
console.log('out/panelyze-translate.mp4', (offset + lengths.at(-1)).toFixed(1), 's', `(done shown at ${DONE_SHOWN.toFixed(2)} s)`);
