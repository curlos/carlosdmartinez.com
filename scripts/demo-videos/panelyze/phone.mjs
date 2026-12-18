// Renders the phone shots: Panelyze's upscaled panels on a phone, swiped like in a comic reader. The phone turns
// sideways for wide panels and upright for tall ones, the way people read panels (most panels are wider than tall).
// Frames are drawn one by one (no screen recording), so the motion is exact and the panels stay sharp.
//   compare-<chapter>-<page>: two phones, the whole page on the left (tiny text, the current panel highlighted) and
//            the same page panel by panel on the right. The pages are in pages.json (made by find-panels.py).
//   swipe:   one phone, a run of panels across the chapter.
// Usage: node phone.mjs [shot …]   (default all; needs ffmpeg on PATH; EXE = a Chrome/Edge to use). Each shot has its
// own build folder, so several copies can run at once (one shot each).
// Input: Spy x Family from Panelyze's Pipeline (PIPELINE env, default below).
// Output: raw/<name>.mp4 (1920x1080, for the video) and out/panelyze-<name>.webp (looping, for the README).
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { THEME } from './theme.mjs';

const PIPELINE = process.env.PIPELINE || path.join(os.homedir(), 'Documents/Panelyze/54-simpler-readme-and-demo-video/Pipeline');
const SERIES = 'Spy x Family';
// The comparison pages: a page, its panels (back to the first for the loop) and where each panel is on the page.
const pages = JSON.parse(fs.readFileSync('pages.json', 'utf8'));
const SHOTS = {
	...Object.fromEntries(Object.entries(pages).map(([name, shot]) => [name, { ...shot, scale: 0.95, webpWidth: 1280 }])),
	// The color opening (Loid, Anya, Yor), the telepath reveal, "Papa!", two action panels, "Mission clear!!", back to the first.
	swipe: { chapter: 'Chapter_1_MISSION 1', panels: [1, 2, 3, 93, 99, 197, 260, 304, 1], scale: 1, webpWidth: 480 },
};
const HOLD = Number(process.env.HOLD || 1.1); // seconds on each panel
const SWIPE = 0.42; // seconds per swipe
const TURN = 0.7; // seconds to turn the phone
const FPS = 30;
const W = 1920;
const H = 1080;
const SCREEN = { w: 430, h: 900 }; // upright; the body adds a 14 px bezel
const FONTS = path.resolve('../../../src/assets/fonts');
const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
const out = (cmd) => execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();

// A smaller JPEG copy (the originals are up to 2560 px) as a data URL, with its shape.
function image(file, name, build) {
	const copy = `${build}/${name}.jpg`;
	run(`ffmpeg -v error -y -i "${file}" -vf "scale='min(1400,iw)':-2" -q:v 3 "${copy}"`);
	const [w, h] = out(`ffprobe -v error -show_entries stream=width,height -of csv=p=0 "${copy}"`).trim().split(',').map(Number);
	return { src: `data:image/jpeg;base64,${fs.readFileSync(copy).toString('base64')}`, wide: w > h, w, h };
}

// One phone: its body turns; inside it, each panel sits in a layer laid out upright or sideways (turned back by 90°).
const phone = (id, cx, cy, scale) => `<div class="dev" id="${id}" style="left:${cx}px;top:${cy}px;--s:${scale}">
	<div class="body"><div class="screen" id="${id}-screen"></div></div></div>`;

function page(shot, panels, full) {
	const two = Boolean(full);
	const right = two ? 1350 : W / 2;
	const cy = two ? 595 : H / 2;
	// The full page fitted in the upright screen; the highlight is drawn in the page's own pixels, scaled to it.
	const fit = full && Math.min(SCREEN.w / full.w, SCREEN.h / full.h);
	const pageW = full && full.w * fit;
	const pageH = full && full.h * fit;
	const font = (f) => `data:font/ttf;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')}`;
	return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:700;src:url('${font('Inter-700.ttf')}')}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:Inter;
	background:${THEME.background}}
.dev{position:absolute;width:0;height:0}
.body{position:absolute;left:${-SCREEN.w / 2 - 14}px;top:${-SCREEN.h / 2 - 14}px;width:${SCREEN.w}px;height:${SCREEN.h}px;
	border:14px solid #0c0d10;border-radius:58px;background:#000;box-shadow:0 0 0 2px #4C566A;
	transform:scale(var(--s)) rotate(var(--a,0deg));transform-origin:${SCREEN.w / 2 + 14}px ${SCREEN.h / 2 + 14}px}
.screen{position:absolute;inset:0;border-radius:44px;overflow:hidden}
.layer{position:absolute;display:flex;align-items:center;justify-content:center}
.layer.up{left:0;top:0;width:${SCREEN.w}px;height:${SCREEN.h}px}
.layer.side{left:${(SCREEN.w - SCREEN.h) / 2}px;top:${(SCREEN.h - SCREEN.w) / 2}px;width:${SCREEN.h}px;height:${SCREEN.w}px}
.layer img{max-width:100%;max-height:100%}
.touch{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.35);
	border:2px solid rgba(255,255,255,.7);z-index:4}
.label{position:absolute;top:22px;transform:translateX(-50%);text-align:center;white-space:nowrap}
.label b{display:block;font-weight:700;font-size:42px}
.label i{display:block;font-style:normal;font-weight:700;font-size:26px;color:${THEME.text};opacity:.85;margin-top:4px}
.bad b{color:${THEME.red}} .good b{color:${THEME.green}}
.pagebox{position:relative;width:${pageW}px;height:${pageH}px}
.pagebox img{width:100%;height:100%;max-width:none;max-height:none}
#hl{position:absolute;border-radius:4px;box-shadow:0 0 0 9999px rgba(0,0,0,.6),0 0 0 3px ${THEME.green},0 0 18px 4px ${THEME.green}}
</style></head><body>
${two ? phone('full', 560, cy, SHOTS[shot].scale) + `<div class="label bad" style="left:560px"><b>✗ Full page</b><i>Tiny text: zoom in to read</i></div><div class="label good" style="left:${right}px"><b>✓ Panel by panel (Panelyze)</b><i>Big and readable, no zooming</i></div>` : ''}
${phone('panels', right, cy, SHOTS[shot].scale)}
<script>
const P=${JSON.stringify(panels)}, FULL=${JSON.stringify(full ?? null)}, FIT=${fit || 0};
const HOLD=${HOLD}, SWIPE=${SWIPE}, TURN=${TURN};
const ease=(x)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const angle=(p)=>p.wide?-90:0;
// The timeline: hold each panel, then swipe to the next (same shape) or turn the phone (other shape).
const steps=[];let t0=0;
P.forEach((p,i)=>{steps.push({kind:'hold',i,t0,d:HOLD});t0+=HOLD;
	if(i<P.length-1){const d=P[i+1].wide===p.wide?SWIPE:TURN;steps.push({kind:P[i+1].wide===p.wide?'swipe':'turn',i,t0,d});t0+=d}});
window.total=t0;
const layer=(p,style)=>'<div class="layer '+(p.wide?'side':'up')+'" style="'+(p.wide?'transform:rotate(90deg) ':'transform:')+style+'"><img src="'+p.src+'"></div>';
if(FULL){document.getElementById('full-screen').innerHTML='<div class="layer up"><div class="pagebox"><img src="'+FULL.src+'"><div id="hl"></div></div></div>'}
// The highlight on the full page: on the current panel, gliding to the next with the swipe or turn.
const highlight=(a,b,e)=>{if(!FULL)return;const box=a.box.map((v,k)=>v+(b?(b.box[k]-v)*e:0)*1);
	const hl=document.getElementById('hl');['left','top','width','height'].forEach((s,k)=>hl.style[s]=(box[k]*FIT)+'px')};
const screen=document.getElementById('panels-screen'), body=screen.parentElement;
window.at=(t)=>{
	const s=steps.find((s)=>t<s.t0+s.d)||steps[steps.length-1];
	const x=Math.min(1,(t-s.t0)/s.d), e=ease(x), a=P[s.i], b=P[s.i+1];
	let html='', deg=angle(a);
	if(s.kind==='hold') html=layer(a,'');
	else if(s.kind==='swipe'){
		const len=a.wide?${SCREEN.h}:${SCREEN.w};
		html=layer(a,'translateX('+(-e*len)+'px)')+layer(b,'translateX('+((1-e)*len)+'px)');
		const f=Math.min(1,x*1.15);
		html+='<div class="layer '+(a.wide?'side':'up')+'" style="'+(a.wide?'transform:rotate(90deg)':'')+'"><div class="touch" style="left:'+(len*0.8-len*0.5*ease(f))+'px;top:62%;opacity:'+Math.min(1,(1-f)*5,x*8)+'"></div></div>';
	} else {
		deg=angle(a)+(angle(b)-angle(a))*e;
		html=layer(a,'').replace('style="','style="opacity:'+(1-e)+';')+layer(b,'').replace('style="','style="opacity:'+e+';');
	}
	screen.innerHTML=html;
	highlight(a,s.kind==='hold'?null:b,e);
	body.style.setProperty('--a',deg+'deg');
};
</script></body></html>`;
}

fs.mkdirSync('raw', { recursive: true });
fs.mkdirSync('out', { recursive: true });
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
const browser = await chromium.launch({ executablePath: process.env.EXE });
for (const shot of wanted) {
	const { chapter, page: pageFile, panels, webpWidth, boxes } = SHOTS[shot];
	const build = `build/${shot}`;
	fs.rmSync(build, { recursive: true, force: true });
	fs.mkdirSync(`${build}/frames`, { recursive: true });
	const panelsFolder = path.join(PIPELINE, '4-upscaled-images', SERIES, chapter);
	const list = panels.map((n, i) => ({ ...image(path.join(panelsFolder, `panel_${n}.webp`), `p${i}`, build), box: boxes?.[n] }));
	const full = pageFile ? image(path.join(PIPELINE, '1-downloads', SERIES, chapter, pageFile), 'page', build) : null;
	fs.writeFileSync(`${build}/phone.html`, page(shot, list, full));
	const tab = await browser.newPage({ viewport: { width: W, height: H } });
	await tab.goto('file://' + path.resolve(`${build}/phone.html`));
	await tab.evaluate(() => document.fonts.ready);
	const total = await tab.evaluate(() => window.total);
	const frames = Math.round(total * FPS);
	for (let k = 0; k < frames; k++) {
		await tab.evaluate((t) => window.at(t), k / FPS);
		await tab.evaluate(() => Promise.all([...document.images].map((im) => im.decode())));
		await tab.screenshot({ path: `${build}/frames/${String(k).padStart(4, '0')}.png` });
	}
	await tab.close();
	run(`ffmpeg -v error -y -framerate ${FPS} -i ${build}/frames/%04d.png -c:v libx264 -crf 14 -preset fast -pix_fmt yuv420p raw/${shot}.mp4`);
	// The README picture: the phones only (a square around one phone, or the whole frame for two), 20 fps, looping.
	const crop = shot.startsWith('compare') ? 'crop=1520:1080:316:0' : 'crop=1000:1000:460:40';
	run(`ffmpeg -v error -y -i raw/${shot}.mp4 -vf "${crop},fps=20,scale=${webpWidth}:-2:flags=lanczos" -c:v libwebp_anim -quality 72 -loop 0 -an out/panelyze-${shot}.webp`);
	for (const f of [`raw/${shot}.mp4`, `out/panelyze-${shot}.webp`]) console.log(f, (fs.statSync(f).size / 1e6).toFixed(2) + ' MB');
	console.log(shot, total.toFixed(1), 's,', frames, 'frames');
}
await browser.close();
