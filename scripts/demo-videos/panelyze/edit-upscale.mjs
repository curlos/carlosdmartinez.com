// Cuts the Upscale Images section from raw/app-upscale.mp4 (record-upscale.mjs), the same way as edit-panels.mjs: it
// starts on the Pages to Panels tab (where that clip ends), the cursor clicks the Upscale Images tab, the input is
// already filled in with the 325 panels, the click on Upscale, the run sped up, the green result line; then a callout
// from that line: panel 2 of page 27 up close (a wipe, original → upscaled), then one of the page's small panels on
// two phones: tiny as it was, then big and sharp.
// Output: out/panelyze-upscale.mp4. The "Save to" path is covered with the installed app's.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME, APP_FONT_FILE } from './theme.mjs';

const RAW = 'raw/app-upscale.mp4';
const M = JSON.parse(fs.readFileSync('raw/app-upscale.json', 'utf8'));
const S = 1.5;
const FADE = 0.25;
const FPS = 30;
const HEAD = 'Upscale Images';
const DETAIL = 'Every panel, sharp at 1440p';
const BASE = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video');
// First panel 2 of page 27 (Panelyze's panel_109) up close: the part of it shown (x, y, w, h in the original's px).
const FACE_ORIGINAL = path.join(BASE, 'Panels/Spy x Family/Chapter_1_MISSION 1/panel_109.png');
const FACE_UPSCALED = path.join(BASE, 'Upscaled Images/Spy x Family/Chapter_1_MISSION 1/panel_109.webp');
const CROP = [297, 10, 420, 227]; // Anya's face and the bubble
// Then panel 5 of page 27 (Panelyze's panel_112, "Come now, deary…"), one of the page's small panels, before and after.
const ORIGINAL = path.join(BASE, 'Panels/Spy x Family/Chapter_1_MISSION 1/panel_112.png');
const UPSCALED = path.join(BASE, 'Upscaled Images/Spy x Family/Chapter_1_MISSION 1/panel_112.webp');
const PATH_COVER = { x: 81, y: 335, w: 800, h: 22, text: 'Documents\\Panelyze\\Upscaled Images', color: 'rgb(151,174,181)' };
const RESULT_LENGTH = 8.4; // the close-up holds 1 s longer (the phones as before)

const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
// When the green check of the result line first shows (its pixels at CSS (23-37, 530-543)).
const greenAt = (from) => {
	const px = execSync(`ffmpeg -v error -ss ${from} -i ${RAW} -vf "fps=10,crop=20:20:35:795,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15) return from + i / 3 / 10;
	throw new Error('no green check found');
};
const DONE_SHOWN = greenAt(M.upscalePress + 5) + 0.05;
// When the skipped split's green line goes (the split starting), found the same way.
const greenGone = (() => {
	const px = execSync(`ffmpeg -v error -ss ${M.upscalePress} -i ${RAW} -vf "fps=30,crop=20:20:35:795,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (!(px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15)) return M.upscalePress + i / 3 / 30;
	throw new Error('the green line never went');
})();
// The section starts on the Pages to Panels tab: the cursor glides up and clicks the Upscale Images tab, which lights
// up. Until the tab switches (SWITCH, ~0.05 s after the click), the last tab's path cover and caption stay.
const TAB = [372, 3, 134, 33];
const SWITCH = M.upscale + 0.05;
const beats = [
	// The click on the tab, then the input, already filled in with the panels.
	{ from: M.tabGlide - 0.1, to: M.upscale + 1.4, rect: [16, 68, 888, 255], downloadLine: true },
	// The click on "Upscale".
	{ from: M.upscalePress - 0.3, to: M.upscalePress + 0.9, rect: [196, 371, 170, 32], downloadLine: true },
	// The run, sped up to about a second.
	{ from: M.upscalePress + 1.1, to: DONE_SHOWN - 0.1, speed: Math.round((DONE_SHOWN - 0.1 - M.upscalePress - 1.1) / 1.1), rect: [16, 522, 1248, 66] },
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

// The result: a callout above the green line (the app dimmed around it) with two phones held sideways. Each screen is
// 1080 px tall; on the left the original panel at its real size (tiny, the way a reader shows it), on the right the
// same tiny panel grows to fill the screen (soft, just enlarged), then turns into the upscaled one (sharp).
const VIEW_W = 960, VIEW_H = Math.round(VIEW_W * CROP[3] / CROP[2]);
const SCREEN_W = 612, SCREEN_H = 282, PX = SCREEN_H / 1080;
const resultPage = (before, after, bg, [ow, oh], [uw, uh], faceBefore, faceAfter) => {
	const line = [16 * S - 10, 522 * S - 10, 1248 * S + 20, 66 * S + 20];
	const small = [ow * PX, oh * PX], big = [SCREEN_H * ow / oh, SCREEN_H];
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
.body{position:absolute;left:0;right:0;top:78px;display:flex;flex-direction:column;align-items:center;padding:56px 0 0}
.one{padding-top:16px;animation:out .3s ease-in-out 4.1s forwards}.two{opacity:0;animation:show .3s ease-in-out 4.1s forwards}
@keyframes out{to{opacity:0}}
@property --x{syntax:'<percentage>';inherits:true;initial-value:100%}
.view{position:relative;width:${VIEW_W}px;height:${VIEW_H}px;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px #4C566A;--x:100%;animation:wipe .8s ease-in-out .5s forwards,back .4s ease-in-out 1.3s forwards}
.view img{position:absolute;inset:0;width:100%;height:100%}
.after{clip-path:inset(0 0 0 var(--x))}
.divider{position:absolute;top:0;bottom:0;left:var(--x);width:4px;margin-left:-2px;background:${THEME.accent};box-shadow:0 0 12px rgba(136,192,208,.8)}
.tag{position:absolute;top:14px;padding:6px 14px;border-radius:6px;background:rgba(11,11,11,.72);font-weight:700;font-size:24px}
.tag.l{left:14px;color:#fff}.tag.r{right:14px;color:${THEME.accent}}
@keyframes wipe{from{--x:100%}to{--x:0%}}
@keyframes back{from{--x:0%}to{--x:33%}}
.label{font-family:AppInter;font-size:28px;color:#D8DEE9;margin-bottom:36px;width:${2 * SCREEN_W + 2 * 14 * 2 + 80}px}.one .label{width:${VIEW_W}px;margin-bottom:16px}.label b{color:${THEME.text}}
.phones{display:flex;gap:80px}
.phone{display:flex;flex-direction:column;align-items:center;gap:22px}
.frame{padding:14px;border-radius:44px;background:#0B0B0B;box-shadow:0 0 0 3px #4C566A}
.screen{position:relative;width:${SCREEN_W}px;height:${SCREEN_H}px;border-radius:30px;overflow:hidden;background:#000}
.screen img{position:absolute;left:50%;top:50%;width:${small[0]}px;height:${small[1]}px;transform:translate(-50%,-50%)}
.grows{animation:big .7s cubic-bezier(.4,0,.2,1) 4.6s forwards}
@keyframes big{to{width:${big[0]}px;height:${big[1]}px}}
.sharp{width:${big[0]}px!important;height:${big[1]}px!important;opacity:0;clip-path:inset(0 0 0 var(--y));animation:show .01s 5.4s forwards}
@property --y{syntax:'<percentage>';inherits:true;initial-value:100%}
.screen.wipes{--y:100%;animation:wipe2 .8s ease-in-out 5.4s forwards,back2 .4s ease-in-out 6.2s forwards}
@keyframes wipe2{from{--y:100%}to{--y:0%}}
@keyframes back2{from{--y:0%}to{--y:10%}}
.line2{position:absolute;left:50%;top:50%;width:${big[0]}px;height:${big[1]}px;transform:translate(-50%,-50%);opacity:0;animation:show .01s 5.4s forwards}
.line2 .divider{left:var(--y)}.line2 .tag{top:6px;padding:3px 7px;font-size:15px}.line2 .tag.l{left:auto;right:calc(100% + 6px)}.line2 .tag.r{right:auto;left:calc(100% + 6px)}
@keyframes show{to{opacity:1}}
.name{font-weight:700;font-size:30px}.name small{font-family:AppInter;font-weight:400;font-size:24px;color:#A3AEC2;margin-left:12px}
</style><div class="bg"></div><div class="lit"></div><div class="ring" style="left:${line[0]}px;top:${line[1]}px;width:${line[2]}px;height:${line[3]}px"></div>
<div class="win"><div class="bar"><svg width="34" height="28" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg><span>Documents</span><span class="sep">›</span><span>Panelyze</span><span class="sep">›</span><span>Upscaled Images</span><span class="sep">›</span><span>Spy x Family</span><span class="sep">›</span><b>Chapter 1</b><span class="count">325 panels at 1440p</span></div>
<div class="body one"><div class="label">For example, <b>panel 2 of page 27</b>, up close</div><div class="view"><img src="${faceBefore}"><img class="after" src="${faceAfter}"><div class="divider"></div><span class="tag l">Before</span><span class="tag r">After</span></div></div>
<div class="body two"><div class="label">And <b>panel 5 of page 27</b>, on a phone</div><div class="phones">
<div class="phone"><div class="frame"><div class="screen"><img src="${before}"></div></div><div class="name" style="color:#fff">Before<small>${ow} × ${oh} px</small></div></div>
<div class="phone"><div class="frame"><div class="screen wipes"><img class="grows" src="${before}"><img class="sharp" src="${after}"><div class="line2"><div class="divider"></div><span class="tag l">Stretched</span><span class="tag r">Upscaled</span></div></div></div><div class="name" style="color:${THEME.accent}">After<small>${uw} × ${uh} px</small></div></div>
</div></div></div>${caption}
<script>window.at=(t)=>{for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}}</script>`, THEME.background);
};

fs.rmSync('build/edit-upscale', { recursive: true, force: true });
fs.mkdirSync('build/edit-upscale/result', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const size = (file) => execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "${file}"`).toString().trim().split(',').map(Number);
const asJpeg = (file, out, height) => {
	run(`ffmpeg -v error -y -i "${file}" -vf "scale=-2:${height}" -q:v 3 "${out}"`);
	return `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}`;
};
const OSIZE = size(ORIGINAL), USIZE = size(UPSCALED);
const k = size(FACE_UPSCALED)[0] / size(FACE_ORIGINAL)[0];
const ffCrop = (c) => [c[2], c[3], c[0], c[1]].join(':');
run(`ffmpeg -v error -y -i "${FACE_ORIGINAL}" -vf "crop=${ffCrop(CROP)}" build/edit-upscale/face-before.png`);
run(`ffmpeg -v error -y -i "${FACE_UPSCALED}" -vf "crop=${ffCrop(CROP.map((v) => Math.round(v * k)))},scale=${VIEW_W * 2}:-2:flags=lanczos" build/edit-upscale/face-after.png`);
fs.copyFileSync(ORIGINAL, 'build/edit-upscale/before.png');
run(`ffmpeg -v error -y -i "${UPSCALED}" -vf "scale=-2:${SCREEN_H * 2}:flags=lanczos" build/edit-upscale/after.png`);
const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;

// The green line Pages to Panels left (from its own recording), for the beats before this run starts.
const P = JSON.parse(fs.readFileSync('raw/app-panels.json', 'utf8'));
run(`ffmpeg -v error -y -ss ${P.panelsDone - 2} -i raw/app-panels.mp4 -frames:v 1 -vf "crop=1920:170:0:760" build/edit-upscale/line.png`);
const browser = await chromium.launch({ executablePath: process.env.EXE });
// "node edit-X.mjs --still 5.2,8" saves the callout alone at those moments (2x, transparent corners) for the README.
const STILLS = process.argv[2] === '--still' ? process.argv[3].split(',').map(Number) : null;
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: STILLS ? 2 : 1 });
for (const [i, b] of beats.entries()) {
	await tab.setContent(html(cover + caption));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-upscale/c${i}.png`, omitBackground: true });
	await tab.setContent(html(spot(b)));
	await tab.screenshot({ path: `build/edit-upscale/o${i}.png`, omitBackground: true });
	if (i === 0) {
		await tab.setContent(html(`<div class="cover" style="left:${PATH_COVER.x * S}px;top:${335 * S}px;width:${PATH_COVER.w * S}px;height:${PATH_COVER.h * S}px">Documents\\Panelyze\\Panels</div><div class="cap"><span class="h">Pages to Panels</span><span class="d">Every page, cut into its panels</span></div>`));
		await tab.evaluate(() => document.fonts.ready);
		await tab.screenshot({ path: `build/edit-upscale/c-download.png`, omitBackground: true });
		const [x, y, w, h] = TAB.map((v) => v * S);
		await tab.setContent(html(`<div class="ring" style="left:${x - 4}px;top:${y + 2}px;width:${w + 8}px;height:${h}px"></div>`));
		await tab.screenshot({ path: `build/edit-upscale/tab.png`, omitBackground: true });
	}
}
// The app's last frame (path covered), for behind the callout.
await tab.setContent(html(cover));
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: 'build/edit-upscale/cover.png', omitBackground: true });
run(`ffmpeg -v error -y -ss ${(beats.at(-1).to - 0.05).toFixed(3)} -i ${RAW} -i build/edit-upscale/cover.png -filter_complex overlay -frames:v 1 -q:v 2 build/edit-upscale/bg.jpg`);
await tab.setContent(resultPage(dataUrl('build/edit-upscale/before.png'), dataUrl('build/edit-upscale/after.png'), `data:image/jpeg;base64,${fs.readFileSync('build/edit-upscale/bg.jpg').toString('base64')}`, OSIZE, USIZE, dataUrl('build/edit-upscale/face-before.png'), dataUrl('build/edit-upscale/face-after.png')));
await tab.evaluate(() => document.fonts.ready);
if (STILLS) {
	await tab.addStyleTag({ content: '.bg,.lit,.ring,.cap{display:none!important}html,body{background:transparent!important}.win{box-shadow:none!important}.win:after{display:none}' });
	fs.mkdirSync('build/stills', { recursive: true });
	for (const t of STILLS) {
		await tab.evaluate((t) => window.at(t), t);
		await tab.locator('.win').screenshot({ path: `build/stills/upscale-${t}.png`, omitBackground: true });
		console.log(`build/stills/upscale-${t}.png`);
	}
	await browser.close();
	process.exit(0);
}
for (let f = 0; f < RESULT_LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-upscale/result/${String(f).padStart(4, '0')}.png` });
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
		`-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-upscale/c${i}.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-upscale/o${i}.png ` +
		(b.downloadLine ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-upscale/line.png ` : '') +
		(i === 0 ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-upscale/tab.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-upscale/c-download.png ` : '') +
		`-filter_complex "[0:v]setpts=(PTS-STARTPTS)/${b.speed || 1},fps=${FPS}${b.downloadLine ? `[raw];[raw][3:v]overlay=0:760:shortest=1:enable='lt(t,${(greenGone - b.from - 0.02).toFixed(3)})'` : ''}[v];${i === 0 ? first(SWITCH - b.from) : `[2:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1[o];[v][1:v]overlay=0:0:shortest=1[c];[c][o]overlay=0:0:shortest=1`},format=yuv420p" ` +
		`-an -c:v libx264 -crf 14 -preset fast build/edit-upscale/b${i}.mp4`);
	return length;
});
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-upscale/result/%04d.png -c:v libx264 -crf 14 -pix_fmt yuv420p -preset fast build/edit-upscale/b${beats.length}.mp4`);
lengths.push(RESULT_LENGTH);

let filter = '', prev = '[0:v]', offset = 0;
for (let i = 1; i < lengths.length; i++) {
	offset += lengths[i - 1] - FADE;
	filter += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${i === lengths.length - 1 ? '[out]' : `[x${i}]`};`;
	prev = `[x${i}]`;
}
run(`ffmpeg -v error -y ${lengths.map((_, i) => `-i build/edit-upscale/b${i}.mp4`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "[out]" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart out/panelyze-upscale.mp4`);
console.log('out/panelyze-upscale.mp4', (offset + lengths.at(-1)).toFixed(1), 's', `(done shown at ${DONE_SHOWN.toFixed(2)} s)`);
