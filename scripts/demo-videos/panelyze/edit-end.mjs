// The end card: the app's icon and name, what it does, the six tabs, free and open source, where to get it, and the
// manga's credit. Things come in one after the other; once it's all in, the address's outline glows once and the
// download arrow bounces, to draw the eye to it; then it holds long enough to read (and for a YouTube end screen, which needs 5 s).
// Output: out/panelyze-end.mp4, and out/panelyze-end-preview.mp4 (the Pipeline section's last 3 s fading into it).
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { THEME, PANELYZE_REPO as REPO } from './theme.mjs';

const FPS = 30;
const LENGTH = 8.0;
const FADE = 0.6;
const run = (cmd) => execSync(cmd, { stdio: ['ignore', 'ignore', 'inherit'] });
const b64 = (f) => fs.readFileSync(f).toString('base64');

const TABS = ['Download', 'Translate', 'Pages to Panels', 'Upscale Images', 'Images to Video', 'Pipeline'];
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:AppInter;src:url('data:font/ttf;base64,${b64(`${REPO}/assets/fonts/InterVariable.ttf`)}')}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:${THEME.background};font-family:AppInter;color:${THEME.text}}
.card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0}
.in{opacity:0;transform:translateY(18px);animation:in .5s ease-out forwards}
@keyframes in{to{opacity:1;transform:none}}
.logo{display:flex;align-items:center;gap:34px;animation-delay:.2s}
.logo img{width:150px;height:150px}
.logo h1{margin:0;font-size:120px;font-weight:700;letter-spacing:-2px}
.tag{margin-top:34px;font-size:50px;font-weight:600;color:${THEME.accent};animation-delay:.6s}
.tabs{margin-top:52px;display:flex;gap:16px}
.tabs span{padding:12px 24px;border-radius:10px;background:${THEME.panel};box-shadow:0 0 0 2px #4C566A;font-size:30px;color:#D8DEE9}
.free{margin-top:52px;font-size:36px;color:#D8DEE9;animation-delay:2.1s}
.free b{color:${THEME.text};font-weight:600}
.free{display:flex;align-items:center;gap:12px}.free svg{fill:#D8DEE9}
.url{margin-top:30px;display:flex;align-items:center;gap:22px;padding:16px 34px;border-radius:14px;background:${THEME.panel};box-shadow:0 0 0 3px ${THEME.accent},0 0 28px 6px rgba(136,192,208,.45);font-size:44px;font-weight:600;animation:in .5s ease-out 2.5s forwards,glow 1s ease-in-out 3.6s}
@keyframes glow{50%{box-shadow:0 0 0 4px #A9D6E3,0 0 56px 18px rgba(136,192,208,.8)}}
.url .dl svg{animation:bob .7s ease-in-out 3.9s}
@keyframes bob{30%{transform:translateY(7px)}60%{transform:translateY(-2px)}}
.url .dl{display:flex;align-items:center;gap:12px;padding:10px 24px;border-radius:10px;background:${THEME.accent};color:${THEME.background};font-size:34px;font-weight:700}
.credit{position:absolute;left:0;right:0;bottom:34px;text-align:center;font-size:22px;color:#7B88A1;animation-delay:2.9s}
</style></head><body><div class="card">
<div class="logo in"><img src="data:image/svg+xml;base64,${b64(`${REPO}/assets/panelyze-icon.svg`)}"><h1>Panelyze</h1></div>
<div class="tag in">Turn any manga into phone-sized panels.</div>
<div class="tabs">${TABS.map((t, i) => `<span class="in" style="animation-delay:${(1.0 + i * 0.12).toFixed(2)}s">${t}</span>`).join('')}</div>
<div class="free in"><b>Open source</b> · runs on your computer ·<svg width="30" height="30" viewBox="0 0 24 24"><rect x="1" y="1" width="10.5" height="10.5"/><rect x="12.5" y="1" width="10.5" height="10.5"/><rect x="1" y="12.5" width="10.5" height="10.5"/><rect x="12.5" y="12.5" width="10.5" height="10.5"/></svg>Windows ·<svg width="30" height="34" viewBox="0 0 24 24" style="margin-top:-2px"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>Mac</div>
<div class="url in">github.com/curlos/panelyze<span class="dl"><svg width="30" height="30" viewBox="0 0 24 24"><path d="M12 3v12M6 10l6 6 6-6M4 21h16" stroke="${THEME.background}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Download free</span></div>
</div><div class="credit in">Spy x Family © Tatsuya Endo / Shueisha. Shown to demonstrate the tool. Read it officially on Shonen Jump+, MANGA Plus or VIZ.</div>
<script>window.at=(t)=>{for(const a of document.getAnimations()){a.pause();a.currentTime=t*1000}}</script></body></html>`;

fs.rmSync('build/edit-end', { recursive: true, force: true });
fs.mkdirSync('build/edit-end', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.EXE });
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await tab.setContent(page);
await tab.evaluate(() => document.fonts.ready);
for (let f = 0; f < LENGTH * FPS; f++) {
	await tab.evaluate((t) => window.at(t), f / FPS);
	await tab.screenshot({ path: `build/edit-end/${String(f).padStart(4, '0')}.png` });
}
await browser.close();
run(`ffmpeg -v error -y -framerate ${FPS} -i build/edit-end/%04d.png -c:v libx264 -crf 16 -pix_fmt yuv420p -preset slow out/panelyze-end.mp4`);

// The preview: the Pipeline section's last 3 s, fading into the card.
const PIPE = 'out/panelyze-pipeline.mp4';
const pipeLength = Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${PIPE}`).toString());
run(`ffmpeg -v error -y -ss ${(pipeLength - 3).toFixed(3)} -i ${PIPE} -i out/panelyze-end.mp4 -filter_complex "[0:v]settb=AVTB,setpts=PTS-STARTPTS,fps=${FPS}[a];[1:v]settb=AVTB,setpts=PTS-STARTPTS,fps=${FPS}[b];[a][b]xfade=transition=fade:duration=${FADE}:offset=${(3 - FADE).toFixed(3)},format=yuv420p" -an -c:v libx264 -crf 16 -preset slow -movflags +faststart out/panelyze-end-preview.mp4`);
console.log('out/panelyze-end.mp4', LENGTH, 's; out/panelyze-end-preview.mp4', (3 - FADE + LENGTH).toFixed(1), 's');
