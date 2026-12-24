// Renders the end card (logo + "Statly" + one line of context + live demo URL) to a 1920x1080 PNG.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { THEME } from './theme.mjs';

const svg = fs.readFileSync('statly-logo.svg', 'utf8');
const font = (f) => `data:font/ttf;base64,${fs.readFileSync(path.resolve('../../../src/assets/fonts', f)).toString('base64')}`;
const html = `<!doctype html><html><head><style>
@font-face{font-family:Inter;font-weight:700;src:url('${font('Inter-700.ttf')}')}
@font-face{font-family:Inter;font-weight:600;src:url('${font('Inter-600.ttf')}')}
html,body{margin:0;width:1920px;height:1080px;background:${THEME.endcard.background};font-family:Inter}
.wrap{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:32px}
.brand{display:flex;align-items:center;gap:36px}
.brand svg{width:170px;height:170px}
.name{color:${THEME.endcard.name};font-weight:700;font-size:150px;letter-spacing:-2px;line-height:1}
.sub{color:${THEME.endcard.sub};font-weight:600;font-size:40px}
.url{color:${THEME.endcard.url};font-weight:600;font-size:46px}
</style></head><body><div class="wrap">
<div class="brand">${svg}<div class="name">Statly</div></div>
<div class="sub">Stats, medals and goal rings for your TickTick history</div>
<div class="url">statly-pi.vercel.app/demo</div>
</div></body></html>`;

const browser = await chromium.launch({ executablePath: process.env.EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'endcard.png' });
await browser.close();
console.log('endcard.png');
