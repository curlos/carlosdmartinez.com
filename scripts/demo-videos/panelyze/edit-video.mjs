// Cuts the Images to Video section from raw/app-video.mp4 (record-video.mjs), the same way as edit-upscale.mjs: it
// starts on the Upscale Images tab (where that clip ends), the cursor clicks the Images to Video tab, the input is
// already filled in with the 325 upscaled panels, the click on Create Video, the run sped up (its four steps), the green
// result line; then a callout from that line: the video it made playing on a phone (two of page 27's panels, at their
// real times in it), and next to it what the voice reads at that moment (from the app's own transcript).
// Output: out/panelyze-video.mp4. The "Save to" path is covered with the installed app's.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME, APP_FONT_FILE } from './theme.mjs';

const RAW = 'raw/app-video.mp4';
const M = JSON.parse(fs.readFileSync('raw/app-video.json', 'utf8'));
const S = 1.5;
const FADE = 0.25;
const FPS = 30;
const HEAD = 'Images to Video';
const DETAIL = 'Every panel, read aloud in a video';
const BASE = path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video');
const MADE = path.join(BASE, 'Videos/Spy x Family/Chapter_1_MISSION 1.mp4');
// Page 27 in the made video: when each of its 7 panels starts (ffmpeg's scene detection; the last time is the next
// page's start), for the panel strip under the phone.
const PAGE27 = [725.2, 728.2, 735.4, 744.8, 753.4, 759.6, 762.6, 772.8];
const PAGE27_PANELS = [108, 109, 110, 111, 112, 113, 114]; // Panelyze's file numbers
// The two panels played on the phone: when each starts in the made video, how long it shows here, the upscaled panel's
// size, and what the voice reads over it (the app's transcript.txt) with the lettered rows of each line's bubble (in
// the upscaled panel's px: find-text-rows.py on the app's text boxes, magi-data.json). The "HOP"s are sound effects:
// not read.
const CLIPS = [
	{ at: 728.2, length: 4.3, size: [2560, 1432], lines: [
		{ text: 'I want a silenced pistol!', rows: [[2086, 822, 2327, 880], [2018, 906, 2389, 963], [2086, 987, 2320, 1046]] },
		{ text: 'Yes, fine.', rows: [[158, 534, 272, 577], [179, 598, 292, 644]] },
		{ text: 'If we see one on sale.', rows: [[142, 874, 314, 926], [176, 949, 280, 999], [116, 1024, 336, 1074], [150, 1098, 302, 1149]] },
	] },
	{ at: 753.4, length: 4.1, size: [2560, 1685], lines: [
		{ text: "Come now, deary. A little girl like you needs to hold your daddy's hand.", rows: [ // (rows 5 and 8 trimmed by hand: a dot and the bubble's edge counted as lettering)
			[1653, 155, 2418, 285], [1746, 330, 2339, 449], [1662, 504, 2418, 620], [1748, 677, 2332, 796], [1700, 851, 2372, 969], [1661, 1025, 2429, 1144], [1766, 1197, 2312, 1317], [1790, 1373, 2224, 1508]] },
	] },
];
const PATH_COVER = { x: 81, y: 335, w: 800, h: 22, text: 'Documents\\Panelyze\\Videos', color: 'rgb(151,174,181)' };
// The highlighter: the app's accent, multiplied onto the page like a marker (the black lettering stays black).
const MARK = '#88C0D0';
const RESULT_LENGTH = 0.5 + CLIPS.reduce((sum, c) => sum + c.length, 0) + 0.2;
// The voice's pace here: about the real voice's (seconds a word, the pause between lines, before the first word).
const WORD = 0.24, GAP = 0.3, LEAD = 0.3;

const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
// When the green check of the result line first shows (its pixels at CSS (23-37, 530-543)).
const greenAt = (from) => {
	const px = execSync(`ffmpeg -v error -ss ${from} -i ${RAW} -vf "fps=10,crop=20:20:35:795,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15) return from + i / 3 / 10;
	throw new Error('no green check found');
};
const DONE_SHOWN = greenAt(M.videoPress + 5) + 0.05;
// When the skipped split's green line goes (the split starting), found the same way.
const greenGone = (() => {
	const px = execSync(`ffmpeg -v error -ss ${M.videoPress} -i ${RAW} -vf "fps=30,crop=20:20:35:795,scale=1:1" -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 1 << 26 });
	for (let i = 0; i < px.length; i += 3) if (!(px[i + 1] > px[i] + 15 && px[i + 1] > px[i + 2] + 15)) return M.videoPress + i / 3 / 30;
	throw new Error('the green line never went');
})();
// The section starts on the Upscale Images tab: the cursor glides up and clicks the Images to Video tab, which lights
// up. Until the tab switches (SWITCH, ~0.05 s after the click), the last tab's path cover and caption stay.
const TAB = [511, 3, 151, 33];
const SWITCH = M.video + 0.05;
const beats = [
	// The click on the tab, then the input, already filled in with the upscaled panels.
	{ from: M.tabGlide - 0.1, to: M.video + 1.4, rect: [16, 68, 888, 255], downloadLine: true },
	// The click on "Create Video".
	{ from: M.videoPress - 0.3, to: M.videoPress + 0.9, rect: [196, 371, 170, 32], downloadLine: true },
	// The run (8 minutes), sped up to 2 s: its four steps tick off underneath (outlined with the line).
	{ from: M.videoPress + 1.1, to: DONE_SHOWN - 0.1, speed: (DONE_SHOWN - 0.1 - M.videoPress - 1.1) / 2, rect: [16, 522, 1248, 88] },
	{ from: DONE_SHOWN, to: DONE_SHOWN + 1.5, rect: [16, 522, 1248, 88] },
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

// The result: a callout above the green line (the app dimmed around it): a phone held sideways playing the made video
// (two of page 27's panels, one after the other) with page 27's panel strip under it (each panel as wide as it plays,
// a playhead moving along; each panel whole, never cropped). As the voice reads a bubble, a highlighter sweeps across
// its lettering on the phone, row by row. The timing is made up (the voice's pace); the
// words and rows are real.
const SCREEN_W = 1008, SCREEN_H = 567, STRIP_H = 40;
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const resultPage = (frames, thumbs, bg, total) => {
	const line = [16 * S - 10, 522 * S - 10, 1248 * S + 20, 88 * S + 20];
	const stripW = SCREEN_W + 20, span = PAGE27.at(-1) - PAGE27[0];
	const strip = thumbs.map((t, i) => `<div class="seg" id="g${i}" style="width:${((PAGE27[i + 1] - PAGE27[i]) / span * stripW - 4).toFixed(1)}px;background-image:url(${t})"></div>`).join('');
	// Where a box (in the upscaled panel's px) lands on the screen: the panel is fitted into the 1920x1080 video, shown
	// at SCREEN_W.
	const onScreen = (c, [x1, y1, x2, y2], pad) => {
		const [w, h] = c.size, k = Math.min(1920 / w, 1080 / h), z = SCREEN_W / 1920;
		const ox = (1920 - w * k) / 2, oy = (1080 - h * k) / 2;
		return [(ox + x1 * k) * z - pad, (oy + y1 * k) * z - pad / 2, (x2 - x1) * k * z + 2 * pad, (y2 - y1) * k * z + pad].map((v) => v.toFixed(1));
	};
	const shots = frames.map((f, i) => `<div class="shot" id="s${i}"><img src="${f}">${CLIPS[i].lines.map((l, j) => l.rows.map((r, n) => { const [x, y, w, h] = onScreen(CLIPS[i], r, 5); return `<div class="hl" id="h${i}_${j}_${n}" style="left:${x}px;top:${y}px;height:${h}px" data-w="${w}"></div>`; }).join('')).join('')}</div>`).join('');
	// Where the speaker badge sits for each line: just above its last letters, on the right (in screen px); when that's
	// off the top of the screen, right of its first row instead.
	const badges = CLIPS.map((c) => c.lines.map((l) => {
		const b = l.rows.map((r) => onScreen(c, r, 0).map(Number)), right = Math.max(...b.map(([x, , w]) => x + w)), top = Math.min(...b.map(([, y]) => y));
		return top - 60 >= 10 ? [right - 22, top - 60] : [right + 12, top + b[0][3] / 2 - 26];
	}));
	return html(`<style>
.bg{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;animation:dim .4s ease-out forwards}
@keyframes dim{to{filter:brightness(.45)}}
.lit{position:absolute;inset:0;background:url(${bg}) 0 0/1920px 1080px;clip-path:inset(${line[1]}px ${1920 - line[0] - line[2]}px ${1080 - line[1] - line[3]}px ${line[0]}px round 12px)}
.win{position:absolute;left:406px;top:12px;width:1108px;height:730px;background:${THEME.panel};border-radius:18px;box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.55),0 20px 60px rgba(0,0,0,.5);transform-origin:120px 780px;opacity:0;transform:scale(.25);animation:grow .4s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes grow{to{opacity:1;transform:none}}
.win:after{content:'';position:absolute;left:96px;bottom:-26px;border:24px solid transparent;border-top:26px solid ${THEME.accent};border-bottom:0}
.bar{height:64px;display:flex;align-items:center;gap:14px;padding:0 28px;white-space:nowrap;border-bottom:2px solid #434C5E;font-family:AppInter;font-size:24px;color:#D8DEE9}
.bar b{color:${THEME.text};font-weight:600}.sep{color:#7B88A1}
.count{margin-left:auto;color:${THEME.accent};font-weight:600}
.row{display:flex;justify-content:center;padding:14px 0 0}
.frame{padding:10px;border-radius:40px;background:#0B0B0B;box-shadow:0 0 0 3px #4C566A}
.screen{position:relative;width:${SCREEN_W}px;height:${SCREEN_H}px;border-radius:30px;overflow:hidden;background:#000}
.shot{position:absolute;inset:0;opacity:0}
.shot img{position:absolute;inset:0;width:100%;height:100%}
.hl{position:absolute;width:0;border-radius:6px;background:${MARK};mix-blend-mode:multiply}
/* The voice: a speaker badge next to the line being read (the video is silent, so this says it has sound). */
.spk{position:absolute;width:52px;height:52px;border-radius:50%;background:${THEME.accent};display:flex;align-items:center;justify-content:center;opacity:0;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.player{position:absolute;left:0;right:0;bottom:0;padding:30px 26px 14px;background:linear-gradient(transparent,rgba(0,0,0,.7));display:flex;align-items:center;gap:14px;font-family:AppInter;font-size:20px;color:#fff}
.strip{display:flex;gap:4px;margin-top:10px;position:relative;width:${stripW}px}
.seg{height:${STRIP_H}px;border-radius:4px;background-color:#242933;background-size:contain;background-repeat:no-repeat;background-position:center;opacity:.4;box-shadow:0 0 0 1px #4C566A}
.seg.on{opacity:1;box-shadow:0 0 0 2px ${THEME.accent}}
.head{position:absolute;top:-6px;bottom:-6px;width:4px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 0 8px rgba(255,255,255,.8)}
.pg{font-weight:700}
</style><div class="bg"></div><div class="lit"></div><div class="ring" style="left:${line[0]}px;top:${line[1]}px;width:${line[2]}px;height:${line[3]}px"></div>
<div class="win"><div class="bar"><svg width="34" height="28" viewBox="0 0 24 20"><path d="M2 2h7l2 2.5h11v13.5H2z" fill="${THEME.accent}"/><path d="M2 6h20v12H2z" fill="#8FBCBB"/></svg><span>Documents</span><span class="sep">›</span><span>Panelyze</span><span class="sep">›</span><span>Videos</span><span class="sep">›</span><b>Spy x Family</b><span class="count">Chapter 1 · ${Math.round(total / 60)}-minute video</span></div>
<div class="row"><div><div class="frame"><div class="screen">${shots}<div class="spk" id="spk"><svg width="32" height="32" viewBox="0 0 24 24"><path d="M0.5 8H5L11 2.5V21.5L5 16H0.5z" fill="${THEME.background}"/><path id="w1" d="M15.2 8.3a4.5 4.5 0 0 1 0 7.4" stroke="${THEME.background}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path id="w2" d="M18.3 4.2a9.5 9.5 0 0 1 0 15.6" stroke="${THEME.background}" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg></div><div class="player"><svg width="20" height="22" viewBox="0 0 20 22"><rect x="2" y="1" width="5" height="20" rx="1" fill="#fff"/><rect x="13" y="1" width="5" height="20" rx="1" fill="#fff"/></svg><span class="pg">Page 27</span><span><span id="now">0:00</span> / ${fmt(total)}</span><svg width="24" height="24" viewBox="0 0 24 24"><path d="M0.5 8H5L11 2.5V21.5L5 16H0.5z" fill="#fff"/><path id="w3" d="M15.2 8.3a4.5 4.5 0 0 1 0 7.4" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/><path id="w4" d="M18.3 4.2a9.5 9.5 0 0 1 0 15.6" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg></div></div></div>
<div class="strip">${strip}<div class="head" id="head"></div></div></div>
</div></div>${caption}
<script>
const CLIPS=${JSON.stringify(CLIPS.map((c) => ({ at: c.at, length: c.length, words: c.lines.map((l) => l.text.split(' ').length), rows: c.lines.map((l) => l.rows.map((r) => r[2] - r[0])) })))};
const BADGES=${JSON.stringify(badges)}, PAGE27=${JSON.stringify(PAGE27)}, START=0.5, STRIP_W=${stripW}, WORD=${WORD}, GAP=${GAP}, LEAD=${LEAD};
const fmt=${fmt.toString()};
const clamp=(x)=>Math.max(0,Math.min(1,x));
window.at=(t)=>{
	for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}
	// Which clip, and how far into it.
	let k=0,into=t-START;
	while(k<CLIPS.length-1&&into>=CLIPS[k].length){into-=CLIPS[k].length;k++}
	into=Math.max(0,into);
	CLIPS.forEach((c,i)=>{
		const on=i===k?(i===0?1:clamp(into/0.25)):(i===k-1?clamp(1-into/0.25):0);
		document.getElementById('s'+i).style.opacity=on;
	});
	// The voice's pace: which line is being read and how far into it (0-1); lineNow is x.5 between lines.
	const c=CLIPS[k];
	let clock=into-LEAD, lineNow=-0.5, part=0, talking=false;
	c.words.forEach((n,l)=>{ if(clock<0) return; if(clock<n*WORD){lineNow=l;part=clock/(n*WORD);talking=true} else lineNow=l+0.5; clock-=n*WORD+GAP; });
	// The highlighter: across the line's rows in order (each row's share by its width); read lines stay lightly marked.
	CLIPS.forEach((cc,i)=>cc.rows.forEach((widths,l)=>{
		const total=widths.reduce((a,b)=>a+b,0); let left=(i===k&&l===lineNow)?part*total:0;
		widths.forEach((w,n)=>{
			const el=document.getElementById('h'+i+'_'+l+'_'+n), full=+el.dataset.w;
			const done=i===k&&l<lineNow, now=i===k&&l===lineNow;
			const f=done?1:now?Math.max(0,Math.min(1,left/w)):0; left-=w;
			el.style.width=(full*f).toFixed(1)+'px'; el.style.opacity=done?0.5:1;
		});
	}));
	// The speaker badge: next to the line being read, from its first word; it stays there in the pause after it. The
	// waves pulse while a line is read.
	const spk=document.getElementById('spk'), shown=lineNow>=0?Math.floor(lineNow):-1;
	if(shown>=0){const [x,y]=BADGES[k][shown];spk.style.left=x+'px';spk.style.top=y+'px'}
	spk.style.opacity=shown>=0?1:0;
	['w1','w3'].forEach((id)=>document.getElementById(id).style.opacity=talking?0.35+0.65*Math.abs(Math.sin(t*7)):1);
	['w2','w4'].forEach((id)=>document.getElementById(id).style.opacity=talking?0.35+0.65*Math.abs(Math.sin(t*7+1.2)):1);
	// The video's time, the strip's lit panel and its playhead.
	const now=c.at+0.3+into;
	document.getElementById('now').textContent=fmt(now);
	PAGE27.slice(0,-1).forEach((s,i)=>document.getElementById('g'+i).classList.toggle('on',now>=s&&now<PAGE27[i+1]));
	document.getElementById('head').style.left=((now-PAGE27[0])/(PAGE27.at(-1)-PAGE27[0])*STRIP_W).toFixed(1)+'px';
};
</script>`, THEME.background);
};

fs.rmSync('build/edit-video', { recursive: true, force: true });
fs.mkdirSync('build/edit-video/result', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const size = (file) => execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "${file}"`).toString().trim().split(',').map(Number);
const asJpeg = (file, out, height) => {
	run(`ffmpeg -v error -y -i "${file}" -vf "scale=-2:${height}" -q:v 3 "${out}"`);
	return `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}`;
};
const TOTAL = +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${MADE}"`).toString().trim();
// Each panel is a still in the made video: one frame from the middle of each clip is enough.
CLIPS.forEach((c, i) => run(`ffmpeg -v error -y -ss ${c.at + 1} -i "${MADE}" -frames:v 1 -vf "scale=${SCREEN_W * 2}:-2:flags=lanczos" -q:v 2 build/edit-video/clip${i}.jpg`));
const UPSCALED = path.join(BASE, 'Upscaled Images/Spy x Family/Chapter_1_MISSION 1');
const thumbs = PAGE27_PANELS.map((n) => {
	run(`ffmpeg -v error -y -i "${path.join(UPSCALED, `panel_${n}.webp`)}" -vf "scale=-2:${STRIP_H * 3}:flags=lanczos" -q:v 2 build/edit-video/t${n}.jpg`);
	return `data:image/jpeg;base64,${fs.readFileSync(`build/edit-video/t${n}.jpg`).toString('base64')}`;
});
const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;

// The green line Upscale Images left (from its own recording), for the beats before this run starts.
const U = JSON.parse(fs.readFileSync('raw/app-upscale.json', 'utf8'));
run(`ffmpeg -v error -y -ss ${U.upscaleDone - 2} -i raw/app-upscale.mp4 -frames:v 1 -vf "crop=1920:170:0:760" build/edit-video/line.png`);
const browser = await chromium.launch({ executablePath: process.env.EXE });
// "node edit-X.mjs --still 5.2,8" saves the callout alone at those moments (2x, transparent corners) for the README.
const STILLS = process.argv[2] === '--still' ? process.argv[3].split(',').map(Number) : null;
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: STILLS ? 2 : 1 });
for (const [i, b] of beats.entries()) {
	await tab.setContent(html(cover + caption));
	await tab.evaluate(() => document.fonts.ready);
	await tab.screenshot({ path: `build/edit-video/c${i}.png`, omitBackground: true });
	await tab.setContent(html(spot(b)));
	await tab.screenshot({ path: `build/edit-video/o${i}.png`, omitBackground: true });
	if (i === 0) {
		await tab.setContent(html(`<div class="cover" style="left:${PATH_COVER.x * S}px;top:${335 * S}px;width:${PATH_COVER.w * S}px;height:${PATH_COVER.h * S}px">Documents\\Panelyze\\Upscaled Images</div><div class="cap"><span class="h">Upscale Images</span><span class="d">Every panel, sharp at 1440p</span></div>`));
		await tab.evaluate(() => document.fonts.ready);
		await tab.screenshot({ path: `build/edit-video/c-download.png`, omitBackground: true });
		const [x, y, w, h] = TAB.map((v) => v * S);
		await tab.setContent(html(`<div class="ring" style="left:${x - 4}px;top:${y + 2}px;width:${w + 8}px;height:${h}px"></div>`));
		await tab.screenshot({ path: `build/edit-video/tab.png`, omitBackground: true });
	}
}
// The app's last frame (path covered), for behind the callout.
await tab.setContent(html(cover));
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: 'build/edit-video/cover.png', omitBackground: true });
run(`ffmpeg -v error -y -ss ${(beats.at(-1).to - 0.05).toFixed(3)} -i ${RAW} -i build/edit-video/cover.png -filter_complex overlay -frames:v 1 -q:v 2 build/edit-video/bg.jpg`);
await tab.setContent(resultPage(CLIPS.map((_, i) => `data:image/jpeg;base64,${fs.readFileSync(`build/edit-video/clip${i}.jpg`).toString('base64')}`), thumbs, `data:image/jpeg;base64,${fs.readFileSync('build/edit-video/bg.jpg').toString('base64')}`, TOTAL));
await tab.evaluate(() => document.fonts.ready);
if (STILLS) {
	await tab.addStyleTag({ content: '.bg,.lit,.ring,.cap{display:none!important}html,body{background:transparent!important}.win{box-shadow:none!important}.win:after{display:none}' });
	fs.mkdirSync('build/stills', { recursive: true });
	for (const t of STILLS) {
		await tab.evaluate((t) => window.at(t), t);
		await tab.locator('.win').screenshot({ path: `build/stills/video-${t}.png`, omitBackground: true });
		console.log(`build/stills/video-${t}.png`);
	}
	await browser.close();
	process.exit(0);
}
for (let f = 0; f < RESULT_LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-video/result/${String(f).padStart(4, '0')}.png` });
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
		`-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-video/c${i}.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-video/o${i}.png ` +
		(b.downloadLine ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-video/line.png ` : '') +
		(i === 0 ? `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-video/tab.png -loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i build/edit-video/c-download.png ` : '') +
		`-filter_complex "[0:v]setpts=(PTS-STARTPTS)/${b.speed || 1},fps=${FPS}${b.downloadLine ? `[raw];[raw][3:v]overlay=0:760:shortest=1:enable='lt(t,${(greenGone - b.from - 0.02).toFixed(3)})'` : ''}[v];${i === 0 ? first(SWITCH - b.from) : `[2:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1[o];[v][1:v]overlay=0:0:shortest=1[c];[c][o]overlay=0:0:shortest=1`},format=yuv420p" ` +
		`-an -c:v libx264 -crf 14 -preset fast build/edit-video/b${i}.mp4`);
	return length;
});
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-video/result/%04d.png -c:v libx264 -crf 14 -pix_fmt yuv420p -preset fast build/edit-video/b${beats.length}.mp4`);
lengths.push(RESULT_LENGTH);

let filter = '', prev = '[0:v]', offset = 0;
for (let i = 1; i < lengths.length; i++) {
	offset += lengths[i - 1] - FADE;
	filter += `${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${i === lengths.length - 1 ? '[out]' : `[x${i}]`};`;
	prev = `[x${i}]`;
}
run(`ffmpeg -v error -y ${lengths.map((_, i) => `-i build/edit-video/b${i}.mp4`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "[out]" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart out/panelyze-video.mp4`);
console.log('out/panelyze-video.mp4', (offset + lengths.at(-1)).toFixed(1), 's', `(done shown at ${DONE_SHOWN.toFixed(2)} s)`);
