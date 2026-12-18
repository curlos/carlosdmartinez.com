// Cuts the Pipeline section from raw/app-pipeline.mp4 (record-pipeline.mjs), like edit-translate.mjs: it starts on
// the Translate tab (where that clip ends), the cursor clicks the Pipeline tab, ticks four steps (Translate stays off),
// pastes the chapter link and clicks Run Pipeline; the run then plays sped up, but slowed to real time around each
// step's check (Download, Pages to Panels, Upscale Images, Images to Video), so each one is seen finishing; the green
// line; then a callout from the steps and that line: the four folders the Pipeline made, each with a real picture.
// Output: out/panelyze-pipeline.mp4.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME, APP_FONT_FILE } from './theme.mjs';

const RAW = 'raw/app-pipeline.mp4';
const M = JSON.parse(fs.readFileSync('raw/app-pipeline.json', 'utf8'));
const S = 1.5;
const FADE = 0.25;
const FPS = 30;
const HEAD = 'Pipeline';
const DETAIL = 'All of it, in one click';
const BASE = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video');
const OUT = path.join(BASE, 'Pipeline');
const CHAPTER = 'Spy x Family/Chapter_1_MISSION 1';
// Only for the Translate tab before the switch.
const PATH_COVER = { x: 81, y: 335, w: 800, h: 22, color: 'rgb(151,174,181)' };
const RESULT_LENGTH = 12.6; // the four results one at a time, then about 3.5 s all together, the video still playing
// The Activity's finished line, where the callout points.
const LINE = [16, 522, 1248, 88];
// The steps under Run Pipeline (CSS y 348, 372, 396, 420 once the run starts) and the Activity's finished line.
const STEPS_Y = [348, 372, 396, 420];
const LIT = [16, 336, 1248, 280];

const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
// When each step's check first turns green (its pixels at CSS (22-34, y-6..y+6)).
const checks = STEPS_Y.map((y) => {
	const px = execSync(`ffmpeg -v error -ss ${M.pipelinePress} -i ${RAW} -vf "fps=10,crop=18:18:33:${Math.round((y - 6) * S)},scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 28 });
	for (let i = 0; i < px.length; i += 3) if (px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15) return M.pipelinePress + i / 3 / 10;
	throw new Error(`no check at y ${y}`);
});
// Translate's green line stays (covering this fresh session's "Ready" line) until the Pipeline's own line shows.
const greenGone = (() => {
	const px = execSync(`ffmpeg -v error -ss ${M.pipelinePress} -t 6 -i ${RAW} -vf "fps=30,crop=600:40:40:785,scale=60:4" -f rawvideo -pix_fmt gray -`, { maxBuffer: 1 << 26 });
	const n = 240, diff = (f) => { let d = 0; for (let i = 0; i < n; i++) d += Math.abs(px[f * n + i] - px[i]); return d; };
	for (let f = 1; f < px.length / n; f++) if (diff(f) > 300) return M.pipelinePress + f / 30;
	throw new Error("the Pipeline's line never showed");
})();
const TAB = [662, 3, 95, 33];
const SWITCH = M.pipeline + 0.05;
// The run: from the start to each check, sped up to 0.8 s (0.5 s for Download's short wait), then 0.3 s before to
// 0.5 s after the check in real time.
const runParts = [];
let at = M.pipelinePress + 1.1;
checks.forEach((c, k) => {
	runParts.push([at, c - 0.3, (c - 0.3 - at) / (k ? 0.8 : 0.5)], [c - 0.3, c + 0.5, 1]);
	at = c + 0.5;
});
const beats = [
	// The click on the tab, then the four steps ticked, all at real speed, up to the cursor heading for the link field.
	{ from: M.tabGlide - 0.1, to: M.link + 0.15, rect: [16, 157, 200, 157], downloadLine: true },
	// The link pasted. The field's box moves when it's clicked (its label goes up, at 9.05 s of the recording), so the
	// outline moves with it: then = [when, the rect after].
	{ from: M.link - 0.1, to: M.pipelinePress - 0.3, rect: [20, 332, 1240, 47], then: [M.link + 0.645, [20, 323, 1240, 49]], downloadLine: true },
	// The click on "Run Pipeline".
	{ from: M.pipelinePress - 0.3, to: M.pipelinePress + 0.9, rect: [20, 398, 99, 32], downloadLine: true },
	// The run, each step seen finishing.
	{ from: runParts[0][0], to: runParts.at(-1)[1], parts: runParts, rect: [16, 338, 200, 94], downloadLine: true },
	// The green line, with all four steps checked.
	{ from: at, to: at + 1.5, rect: LIT },
];
const lengthOf = (b) => b.parts ? b.parts.reduce((s, [f, t, sp]) => s + (t - f) / sp, 0) : (b.to - b.from) / (b.speed || 1);
// A time in the recording, as a time in the beat's output.
const outTime = (b, t) => {
	if (!b.parts) return (t - b.from) / (b.speed || 1);
	let out = 0;
	for (const [f, e, sp] of b.parts) { if (t <= e) return out + Math.max(0, t - f) / sp; out += (e - f) / sp; }
	return out;
};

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
// The Pipeline tab shows no "Save to" path, so nothing to cover once it's open.
const cover = '';
const spot = (b) => {
	const [x, y, w, h] = b.rect.map((v) => v * S);
	const pad = 10;
	return `<div class="ring" style="left:${x - pad}px;top:${y - pad}px;width:${w + 2 * pad}px;height:${h + 2 * pad}px"></div>`;
};

// The result: a callout above the green line (the app dimmed around it): the four folders the Pipeline made, one after
// the other, each a small version of its own section's result: the pages, page 27 and its panels, a panel before and
// after upscaling, the made video on a phone.
const PIC_W = 698, PIC_H = 252, PLAYER_W = 400;
const resultPage = (bg, tiles, took) => {
	const line = [LINE[0] * S - 10, LINE[1] * S - 10, LINE[2] * S + 20, LINE[3] * S + 20];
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
.tiles{display:grid;grid-template-columns:${PIC_W}px ${PIC_W}px;gap:22px 24px;justify-content:center;padding-top:20px}
.tile{opacity:0;transform:translateY(14px)}
/* one result at a time, each about 1.5 s on its own before the next */
.tile:nth-child(1){animation:in .35s ease-out .5s forwards}.tile:nth-child(2){animation:in .35s ease-out 2.3s forwards}
.tile:nth-child(3){animation:in .35s ease-out 4.1s forwards}.tile:nth-child(4){animation:in .35s ease-out 5.9s forwards}
@keyframes in{to{opacity:1;transform:none}}
.name{display:flex;align-items:center;gap:10px;font-family:AppInter;font-size:23px;color:${THEME.text};margin-bottom:10px;white-space:nowrap}
.name .what{color:${THEME.accent};font-weight:600;margin-left:6px}
.name .ok{margin-left:auto;width:28px;height:28px;border-radius:50%;background:#A3BE8C;display:flex;align-items:center;justify-content:center}
.pic{position:relative;width:${PIC_W}px;height:${PIC_H}px;border-radius:8px;overflow:hidden;background:#242933;box-shadow:0 0 0 1px #4C566A;display:flex;align-items:center;justify-content:center;gap:12px}
.pic>img{max-width:100%;max-height:100%}
.page{position:relative;height:${PIC_H - 24}px}.page img{height:100%;border-radius:3px}.page span{position:absolute;left:6px;bottom:6px;padding:2px 8px;border-radius:4px;background:rgba(11,11,11,.72);color:#fff;font-weight:700;font-size:17px}
.page.on img{box-shadow:0 0 0 3px #5E81AC}
.split{position:relative;width:100%;height:100%}.split img{position:absolute;inset:0;width:100%;height:100%}
.split .after{clip-path:inset(0 0 0 50%)}.split .divider{position:absolute;top:0;bottom:0;left:50%;width:4px;margin-left:-2px;background:${THEME.accent};box-shadow:0 0 12px rgba(136,192,208,.8)}
.tag.r{left:auto;right:8px}
.p27{height:${PIC_H - 16}px;border-radius:3px}.rows{display:flex;flex-direction:column;gap:8px}.row{display:flex;gap:8px}
.pn{position:relative}.pn img{display:block;height:100%;width:100%;box-shadow:0 0 0 2px #5E81AC}.pn span{position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#5E81AC;color:#fff;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center}
.hl{position:absolute;width:0;border-radius:4px;background:#88C0D0;mix-blend-mode:multiply}
.phone{padding:8px;border-radius:26px;background:#0B0B0B;box-shadow:0 0 0 2px #4C566A}
.screen{position:relative;width:${PLAYER_W}px;height:${PLAYER_W * 9 / 16}px;border-radius:18px;overflow:hidden;background:#000}
.screen img{position:absolute;inset:0;width:100%;height:100%}
.play{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:rgba(11,11,11,.6);box-shadow:0 0 0 3px #fff;display:flex;align-items:center;justify-content:center}
.snd{margin-left:auto}
/* The speaker badge next to the line being read, as in the Images to Video section. */
.bdg{position:absolute;width:26px;height:26px;border-radius:50%;background:${THEME.accent};display:flex;align-items:center;justify-content:center;opacity:0;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.bar2{position:absolute;left:0;right:0;bottom:0;padding:16px 14px 8px;background:linear-gradient(transparent,rgba(0,0,0,.75));font-family:AppInter;font-size:15px;color:#fff;display:flex;align-items:center;gap:10px}
.bar2 b{font-family:Inter}.track{position:absolute;left:14px;right:14px;bottom:4px;height:3px;border-radius:2px;background:rgba(255,255,255,.3)}.track i{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:${THEME.accent}}
.tag{position:absolute;top:8px;left:8px;padding:3px 10px;border-radius:5px;background:rgba(11,11,11,.72);font-weight:700;font-size:18px;color:#fff}.tag.r{color:${THEME.accent}}
</style><div class="bg"></div><div class="lit"></div><div class="ring" style="left:${line[0]}px;top:${line[1]}px;width:${line[2]}px;height:${line[3]}px"></div>
<div class="win"><div class="bar"><svg width="34" height="28" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg><span>Documents</span><span class="sep">›</span><span>Panelyze</span><span class="sep">›</span><b>Pipeline</b><span class="count">4 steps in ${took}</span></div>
<div class="tiles">${tiles.map((t) => `<div class="tile"><div class="name"><svg width="26" height="22" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg>${t.folder}<span class="what">${t.what}</span><span class="ok"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5" stroke="#2E3440" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div><div class="pic">${t.pic}</div></div>`).join('')}</div></div>${caption}
<script>
const PLAY=${JSON.stringify(PLAY)}, TOTAL=${TOTAL}, SWEEP=${PLAY[1].from + 0.35}, ROW=0.2;
const fmt=(s)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
window.at=(t)=>{
	for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}
	// The video tile: the second panel fades in at its time; the clock runs from each panel's place in the video.
	const k=t>=PLAY[1].from?1:0, now=PLAY[k].at+Math.max(0,t-PLAY[k].from);
	document.getElementById('v1').style.opacity=Math.max(0,Math.min(1,(t-PLAY[1].from)/0.25));
	document.getElementById('vt').textContent=fmt(now)+' / '+fmt(TOTAL);
	document.querySelectorAll('.hl').forEach((h,i)=>{const f=Math.max(0,Math.min(1,(t-SWEEP-i*ROW)/ROW));h.style.width=(f*h.dataset.w)+'px'});
	// The play button: shown when the tile comes in, pressed (it grows and fades), then the video plays with its sound.
	const p=Math.max(0,Math.min(1,(t-PLAY[0].from+0.2)/0.25)), pl=document.getElementById('pl');
	pl.style.opacity=1-p; pl.style.transform='scale('+(1+0.4*p)+')';
	const on=t>=PLAY[0].from;
	document.getElementById('pz').style.opacity=on?1:0;
	document.getElementById('w1').style.opacity=on?0.35+0.65*Math.abs(Math.sin(t*7)):0.35;
	document.getElementById('w2').style.opacity=on?0.35+0.65*Math.abs(Math.sin(t*7+1.2)):0.35;
	document.getElementById('vb').style.width=(now/TOTAL*100).toFixed(2)+'%';
	// The badge shows as the line starts being read, its waves pulsing with the player's.
	document.getElementById('bdg').style.opacity=Math.max(0,Math.min(1,(t-SWEEP)/0.15));
	document.getElementById('b1').style.opacity=0.35+0.65*Math.abs(Math.sin(t*7));
	document.getElementById('b2').style.opacity=0.35+0.65*Math.abs(Math.sin(t*7+1.2));
};
</script>`, THEME.background);
};

fs.rmSync('build/edit-pipeline', { recursive: true, force: true });
fs.mkdirSync('build/edit-pipeline/result', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const dataUrl = (file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
const jpeg = (input, out, vf, ss = '') => { run(`ffmpeg -v error -y ${ss} -i "${input}" -frames:v 1 -vf "${vf}" -q:v 2 build/edit-pipeline/${out}`); return dataUrl(`build/edit-pipeline/${out}`); };
// Panel 2 of page 27 (panel_109) up close, before and after: Anya's face, as in the Upscale section (x, y, w, h of the
// original).
const CROP = [335, 84, 200, 72]; // just her eyes, closer still; the before / after line runs down the middle of her face
const k = 2560 / Number(execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "${path.join(OUT, '3-panels', CHAPTER, 'panel_109.png')}"`).toString().trim());
const face = CROP.map((v) => Math.round(v * k));
const VIDEO = path.join(OUT, '5-videos', 'Spy x Family', 'Chapter_1_MISSION 1.mp4');
const videoMinutes = Math.round(Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${VIDEO}"`).toString()) / 60);
const H2 = (PIC_H - 24) * 2;
// The Pages to Panels and Images to Video tiles: those sections' results without their folder bar (2x stills from
// "node edit-panels.mjs --still 9.5" and "node edit-video.mjs --still 0.6", made from the same chapter's files).
// The Pages to Panels tile: that section's result, cropped to the page and its panels, with bigger numbers (a 2x still
// from "node edit-panels.mjs --still 9.51 <bigger .num CSS>", made from the same chapter's files).
const page27 = jpeg(path.join(OUT, '1-downloads', CHAPTER, '027.webp'), 't1.jpg', `scale=-2:${(PIC_H - 16) * 2}:flags=lanczos`);
// Page 27 as downloaded, an arrow, then its 7 panels in two rows that each fill the tile's width (so the panels keep their shapes, at different heights).
const [p27w, p27h] = execSync(`ffprobe -v error -show_entries stream=width,height -of csv=p=0 "${path.join(OUT, '1-downloads', CHAPTER, '027.webp')}"`).toString().trim().split(',').map(Number);
const ARROW = 44, pageW = Math.round((PIC_H - 16) * p27w / p27h), rowsW = PIC_W - 40 - 2 * 12 - ARROW - pageW;
const panelRow = (nums) => {
	const ps = nums.map((n) => { const f = path.join(OUT, '3-panels', CHAPTER, `panel_${n}.png`); const [w, h] = execSync(`ffprobe -v error -show_entries stream=width,height -of csv=p=0 "${f}"`).toString().trim().split(',').map(Number); return { n, f, a: w / h }; });
	const h = (rowsW - 8 * (ps.length - 1)) / ps.reduce((sum, p) => sum + p.a, 0);
	return `<div class="row" style="height:${h.toFixed(1)}px">${ps.map((p) => `<div class="pn" style="width:${(h * p.a).toFixed(1)}px"><img src="${jpeg(p.f, `pn${p.n}.jpg`, `scale=-2:${Math.round(h * 2)}:flags=lanczos`)}"><span>${p.n - 107}</span></div>`).join('')}</div>`;
};
const panelsPic = `<img class="p27" src="${page27}"><svg width="${ARROW}" height="34" viewBox="0 0 44 34"><path d="M2 17h32M24 5l14 12-14 12" stroke="${THEME.accent}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="rows">${panelRow([108, 109, 110])}${panelRow([111, 112, 113, 114])}</div>`;
const pages = [25, 26, 27, 28].map((n) => ({ n, url: jpeg(path.join(OUT, '1-downloads', CHAPTER, `0${n}.webp`), `p${n}.jpg`, `scale=-2:${H2}`) }));
// The Images to Video tile plays: two of page 27's panels from this run's video, the time running.
const PLAY = [{ at: 735, from: 6.35 }, { at: 757, from: 7.2 }];
// The deary bubble's text rows in panel_112 upscaled (2560x1685, from edit-video.mjs), placed on the phone's screen.
const DEARY = [[1653,155,2418,285],[1746,330,2339,449],[1662,504,2418,620],[1748,677,2332,796],[1700,851,2372,969],[1661,1025,2429,1144],[1766,1197,2312,1317],[1790,1373,2224,1508]];
const onScreen = ([x1, y1, x2, y2]) => { const k = Math.min(1920 / 2560, 1080 / 1685), z = PLAYER_W / 1920, ox = (1920 - 2560 * k) / 2, oy = (1080 - 1685 * k) / 2; return [(ox + x1 * k) * z - 2, (oy + y1 * k) * z - 1, (x2 - x1) * k * z + 4, (y2 - y1) * k * z + 2].map((v) => v.toFixed(1)); };
const sweep = DEARY.map((r) => { const [x, y, w, h] = onScreen(r); return `<div class="hl" style="left:${x}px;top:${y}px;height:${h}px" data-w="${w}"></div>`; }).join('') + (() => {
	// The speaker badge: right of the first row (no room above it), kept on the screen.
	const [x, y, w, h] = onScreen(DEARY[0]).map(Number), left = Math.min(x + w + 4, PLAYER_W - 30), top = y + h / 2 - 13;
	return `<div class="bdg" id="bdg" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M0.5 8H5L11 2.5V21.5L5 16H0.5z" fill="${THEME.background}"/><path id="b1" d="M15.2 8.3a4.5 4.5 0 0 1 0 7.4" stroke="${THEME.background}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path id="b2" d="M18.3 4.2a9.5 9.5 0 0 1 0 15.6" stroke="${THEME.background}" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg></div>`;
})();
const TOTAL = Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${VIDEO}"`).toString());
const shots = PLAY.map((c, i) => jpeg(VIDEO, `v${i}.jpg`, `scale=${PLAYER_W * 2}:-2`, `-ss ${c.at}`));
const tiles = [
	{ folder: '1-downloads', what: '71 pages', pic: pages.map((p) => `<div class="page${p.n === 27 ? ' on' : ''}"><img src="${p.url}"><span>${p.n}</span></div>`).join('') },
	{ folder: '3-panels', what: '325 panels', pic: panelsPic },
	{ folder: '4-upscaled-images', what: 'all sharp at 1440p', pic: `<div class="split"><img src="${jpeg(path.join(OUT, '3-panels', CHAPTER, 'panel_109.png'), 'before.jpg', `crop=${CROP[2]}:${CROP[3]}:${CROP[0]}:${CROP[1]},scale=${PIC_W * 2}:-2:flags=bicubic`)}"><img class="after" src="${jpeg(path.join(OUT, '4-upscaled-images', CHAPTER, 'panel_109.webp'), 'after.jpg', `crop=${face[2]}:${face[3]}:${face[0]}:${face[1]},scale=${PIC_W * 2}:-2:flags=lanczos`)}"><div class="divider"></div><span class="tag">Before</span><span class="tag r">After</span></div>` },
	{ folder: '5-videos', what: `${videoMinutes}-minute video, ${(fs.statSync(VIDEO).size / 1048576).toFixed(0)} MB`, pic: `<div class="phone"><div class="screen">${shots.map((u, i) => `<img id="v${i}" src="${u}" style="opacity:${i ? 0 : 1}">`).join('')}${sweep}<div class="bar2"><svg id="pz" width="12" height="14" viewBox="0 0 20 22"><rect x="2" y="1" width="5" height="20" rx="1" fill="#fff"/><rect x="13" y="1" width="5" height="20" rx="1" fill="#fff"/></svg><b>Page 27</b><span id="vt"></span><svg class="snd" width="22" height="18" viewBox="0 0 22 18"><path d="M1 6h4l5-4v14l-5-4H1z" fill="#fff"/><path id="w1" d="M13.5 5.5a5 5 0 0 1 0 7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path id="w2" d="M16.5 2.5a9 9 0 0 1 0 13" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg></div><div class="play" id="pl"><svg width="34" height="38" viewBox="0 0 34 38"><path d="M6 3l26 16L6 35z" fill="#fff"/></svg></div><div class="track"><i id="vb"></i></div></div></div>` },
];
const fmt = (s) => `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`;
const TOOK = fmt(checks.at(-1) - M.pipelinePress);

// The green line Translate left (from its own recording, 3 lines tall), for the beats before this run starts.
const P = JSON.parse(fs.readFileSync('raw/app-translate.json', 'utf8'));
run(`ffmpeg -v error -y -ss ${P.translateDone + 2} -i raw/app-translate.mp4 -frames:v 1 -vf "crop=1920:240:0:760" build/edit-pipeline/line.png`);
// And its settings column (Gemini, as its clip ends), over this fresh session's (Ollama) until the tab switches.
run(`ffmpeg -v error -y -ss ${P.translateDone + 2} -i raw/app-translate.mp4 -frames:v 1 -vf "crop=548:600:1372:90" build/edit-pipeline/settings.png`);
const browser = await chromium.launch({ executablePath: process.env.EXE });
// "node edit-pipeline.mjs --still 5" saves the callout alone at that moment (2x, transparent corners) for the README.
const STILLS = process.argv[2] === '--still' ? process.argv[3].split(',').map(Number) : null;
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: STILLS ? 2 : 1 });
for (const [i, b] of beats.entries()) {
	await tab.setContent(html(cover + caption));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-pipeline/c${i}.png`, omitBackground: true });
	await tab.setContent(html(spot(b)));
	await tab.screenshot({ path: `build/edit-pipeline/o${i}.png`, omitBackground: true });
	if (b.then) {
		await tab.setContent(html(spot({ rect: b.then[1] })));
		await tab.screenshot({ path: `build/edit-pipeline/o${i}b.png`, omitBackground: true });
	}
	if (i === 0) {
		await tab.setContent(html(`<div class="cover" style="left:${PATH_COVER.x * S}px;top:${PATH_COVER.y * S}px;width:${PATH_COVER.w * S}px;height:${PATH_COVER.h * S}px">Documents\\Panelyze\\Translated</div><img src="data:image/png;base64,${fs.readFileSync('build/edit-pipeline/settings.png').toString('base64')}" style="position:absolute;left:1372px;top:90px"><div class="cap"><span class="h">Translate</span><span class="d">Every page, from Japanese to English</span></div>`));
		await tab.evaluate(() => document.fonts.ready);
		await tab.screenshot({ path: `build/edit-pipeline/c-download.png`, omitBackground: true });
		const [x, y, w, h] = TAB.map((v) => v * S);
		await tab.setContent(html(`<div class="ring" style="left:${x - 4}px;top:${y + 2}px;width:${w + 8}px;height:${h}px"></div>`));
		await tab.screenshot({ path: `build/edit-pipeline/tab.png`, omitBackground: true });
	}
}
run(`ffmpeg -v error -y -ss ${(beats.at(-1).to - 0.05).toFixed(3)} -i ${RAW} -frames:v 1 -q:v 2 build/edit-pipeline/bg.jpg`);
await tab.setContent(resultPage(dataUrl('build/edit-pipeline/bg.jpg'), tiles, TOOK));
await tab.evaluate(() => document.fonts.ready);
if (STILLS) {
	await tab.addStyleTag({ content: '.bg,.lit,.ring,.cap{display:none!important}html,body{background:transparent!important}.win{box-shadow:none!important}.win:after{display:none}' });
	fs.mkdirSync('build/stills', { recursive: true });
	for (const t of STILLS) {
		await tab.evaluate((t) => window.at(t), t);
		await tab.locator('.win').screenshot({ path: `build/stills/pipeline-${t}.png`, omitBackground: true });
		console.log(`build/stills/pipeline-${t}.png`);
	}
	await browser.close();
	process.exit(0);
}
for (let f = 0; f < RESULT_LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-pipeline/result/${String(f).padStart(4, '0')}.png` });
}
await browser.close();

// The first beat's overlays: Translate's cover and caption until the switch, then this tab's caption; the tab's
// outline as the cursor reaches it; the steps' outline after.
const first = (sw) => `[5:v]format=rgba[cd];[v][cd]overlay=0:0:shortest=1:enable='lt(t,${sw.toFixed(3)})'[v1];` +
	`[v1][1:v]overlay=0:0:shortest=1:enable='gte(t,${sw.toFixed(3)})'[c];` +
	`[4:v]format=rgba,fade=t=in:st=${(sw - 0.3).toFixed(3)}:d=0.15:alpha=1,fade=t=out:st=${(sw + 0.5).toFixed(3)}:d=0.2:alpha=1[t];[c][t]overlay=0:0:shortest=1[ct];` +
	`[2:v]format=rgba,fade=t=in:st=${(sw + 0.5).toFixed(3)}:d=0.25:alpha=1[o];[ct][o]overlay=0:0:shortest=1`;
// The recording for one beat: one speed, or several parts each at its own speed, joined.
const footage = (b) => {
	if (!b.parts) return `[0:v]setpts=(PTS-STARTPTS)/${b.speed || 1},fps=${FPS}`;
	const n = b.parts.length;
	return `[0:v]split=${n}${b.parts.map((_, j) => `[s${j}]`).join('')};` +
		b.parts.map(([f, e, sp], j) => `[s${j}]trim=start=${(f - b.from).toFixed(3)}:end=${(e - b.from).toFixed(3)},setpts=(PTS-STARTPTS)/${sp.toFixed(4)}[p${j}];`).join('') +
		`${b.parts.map((_, j) => `[p${j}]`).join('')}concat=n=${n}:v=1:a=0,fps=${FPS}`;
};
const lengths = beats.map((b, i) => {
	const length = lengthOf(b);
	run(`ffmpeg -v error -y -ss ${b.from.toFixed(3)} -to ${b.to.toFixed(3)} -i ${RAW} ` +
		`-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-pipeline/c${i}.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-pipeline/o${i}.png ` +
		(b.downloadLine ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-pipeline/line.png ` : '') +
		(b.then ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-pipeline/o${i}b.png ` : '') +
		(i === 0 ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-pipeline/tab.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-pipeline/c-download.png ` : '') +
		`-filter_complex "${footage(b)}${b.downloadLine ? `[raw];[raw][3:v]overlay=0:760:shortest=1:enable='lt(t,${(outTime(b, greenGone) - 0.02).toFixed(3)})'` : ''}[v];${i === 0 ? first(SWITCH - b.from) : `[2:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1[o];[v][1:v]overlay=0:0:shortest=1[c];[c][o]overlay=0:0:shortest=1${b.then ? `:enable='lt(t,${outTime(b, b.then[0]).toFixed(3)})'[co];[co][${b.downloadLine ? 4 : 3}:v]overlay=0:0:shortest=1:enable='gte(t,${outTime(b, b.then[0]).toFixed(3)})'` : ''}`},format=yuv420p" ` +
		`-an -c:v libx264 -crf 14 -preset fast build/edit-pipeline/b${i}.mp4`);
	return length;
});
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-pipeline/result/%04d.png -c:v libx264 -crf 14 -pix_fmt yuv420p -preset fast build/edit-pipeline/b${beats.length}.mp4`);
lengths.push(RESULT_LENGTH);

let filter = '', prev = '[0:v]', offset = 0;
for (let i = 1; i < lengths.length; i++) {
	offset += lengths[i - 1] - FADE;
	filter += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${i === lengths.length - 1 ? '[out]' : `[x${i}]`};`;
	prev = `[x${i}]`;
}
run(`ffmpeg -v error -y ${lengths.map((_, i) => `-i build/edit-pipeline/b${i}.mp4`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "[out]" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart out/panelyze-pipeline.mp4`);
console.log('out/panelyze-pipeline.mp4', (offset + lengths.at(-1)).toFixed(1), 's', `(checks at ${checks.map((c) => c.toFixed(1)).join(', ')} s)`);
