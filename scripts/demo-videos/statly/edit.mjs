// Trims the Playwright takes, adds two-line captions and highlights, joins them with crossfades, and exports
// MP4, WebM and a poster. Silent: no audio track. Captions are rendered as PNGs (Homebrew's ffmpeg has no drawtext).
// Usage: node edit.mjs [crf]
import { chromium } from 'playwright';
import { exec, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { overlayCss } from './theme.mjs';

const SLUG = 'statly';
const FONTS = path.resolve('../../../src/assets/fonts');
const FADE = 0.5;
const CARD = 4; // end card seconds
const CRF = process.argv[2] || '27';
const FPS = 30;

const run = promisify(exec);
const fileLength = (file) => Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${file}"`).toString());

// Marks in shots.json are seconds since just before the page opened; the video starts a moment later, and it
// ends when the page closes (right after `end`). Shift every mark by that difference so it is in file seconds.
const shots = JSON.parse(fs.readFileSync('raw/shots.json', 'utf8')).map((s) => {
	const len = fileLength(s.file);
	const shift = Math.max(0, s.end - len);
	const fix = (v) => (typeof v === 'number' ? Math.max(0, v - shift) : v);
	const r = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, fix(v)]));
	r.end = Math.min(r.end, len) - 0.15;
	r.spots = (s.spots ?? []).map((sp) => ({ ...sp, from: fix(sp.from), to: fix(sp.to) }));
	return r;
});
const S = (name) => {
	const shot = shots.find((s) => s.name === name);
	if (!shot) throw new Error(`no take for "${name}"; run: node record.mjs ${name}`);
	return shot;
};

const segments = [
	{ shot: 'stats', headline: 'Statly: analytics for your TickTick history', detail: 'Focus time by project, day and hour' },
	{ shot: 'rings', headline: 'Daily goal rings', detail: 'Each with its own projects and streak' },
	{ shot: 'medals', headline: 'Medals for every milestone', detail: 'See how often you earned each one, and when' },
	{ shot: 'challenges', headline: 'Challenges track lifetime totals', detail: 'From 1 hour to 20,000' },
	{ shot: 'emotions', headline: 'AI tags each note with an emotion', detail: 'Filter by Joy, strongest first' },
	{ shot: 'search', headline: 'Search every focus record', detail: 'Combine search with filters' },
	{ shot: 'completed', headline: 'Every finished task', detail: 'Grouped by day and project' },
	{ shot: 'themes', headline: '18 themes', detail: 'One click restyles the whole app' },
].map((seg) => ({ ...seg, from: S(seg.shot).start + 0.2, to: S(seg.shot).end, spots: S(seg.shot).spots }));

fs.rmSync('build', { recursive: true, force: true });
fs.mkdirSync('build');
fs.mkdirSync('out', { recursive: true });

// --- Overlays: captions and highlights (look in theme.mjs) ---
const escape = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const font = (f) => `data:font/ttf;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')}`;
const css = overlayCss({ inter700: font('Inter-700.ttf'), inter600: font('Inter-600.ttf') });
{
	const browser = await chromium.launch({ executablePath: process.env.EXE });
	const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
	const render = async (body, file) => {
		await tab.setContent(`<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`);
		await tab.evaluate(() => document.fonts.ready);
		await tab.screenshot({ path: file, omitBackground: true });
	};
	for (const [i, seg] of segments.entries()) {
		await render(`<div class="cap"><span class="h">${escape(seg.headline)}</span><span class="d">${escape(seg.detail)}</span></div>`, `build/cap${i}.png`);
		for (const [k, { rect: [x, y, w, h], label, side }] of seg.spots.entries()) {
			const pos = {
				left: `right:${1920 - x + 36}px;top:${y + h / 2 - 34}px`,
				right: `left:${x + w + 36}px;top:${y + h / 2 - 34}px`,
				below: `left:${x + 24}px;top:${y + h + 34}px`,
			}[side];
			await render(
				`<div class="ring" style="left:${x - 8}px;top:${y - 8}px;width:${w + 16}px;height:${h + 16}px"></div><div class="label ${side}" style="${pos}">${escape(label)}</div>`,
				`build/spot${i}_${k}.png`,
			);
		}
	}
	await browser.close();
}

// --- Segments, three at a time ---
const encode = '-an -c:v libx264 -crf 14 -preset fast';
async function buildSegment(seg, i) {
	const length = seg.to - seg.from;
	const loop = (png) => `-loop 1 -framerate ${FPS} -t ${length.toFixed(3)} -i ${png} `;
	let inputs = `-ss ${seg.from.toFixed(3)} -to ${seg.to.toFixed(3)} -i "${S(seg.shot).file}" ` + loop(`build/cap${i}.png`);
	let filter = `[0:v]fps=${FPS},scale=1920:1080,setsar=1[v0];`;
	seg.spots.forEach((sp, k) => {
		inputs += loop(`build/spot${i}_${k}.png`);
		const st = sp.from - seg.from;
		const en = sp.to - seg.from;
		filter += `[${k + 2}:v]format=rgba,fade=t=in:st=${st.toFixed(3)}:d=0.3:alpha=1,fade=t=out:st=${(en - 0.3).toFixed(3)}:d=0.3:alpha=1[s${k}];`;
		filter += `[v${k}][s${k}]overlay=0:0:shortest=1:enable='between(t,${st.toFixed(3)},${en.toFixed(3)})'[v${k + 1}];`;
	});
	filter += `[1:v]format=rgba,fade=t=in:st=0:d=0.4:alpha=1[cap];[v${seg.spots.length}][cap]overlay=0:0:shortest=1,format=yuv420p[v]`;
	await run(`ffmpeg -v error -y ${inputs}-filter_complex "${filter}" -map "[v]" ${encode} build/seg${i}.mkv`);
}
const queue = [...segments.entries()];
await Promise.all(Array.from({ length: 3 }, async () => {
	for (let job; (job = queue.shift()); ) await buildSegment(job[1], job[0]);
}));
await run(`ffmpeg -v error -y -loop 1 -framerate ${FPS} -t ${CARD} -i endcard.png -vf format=yuv420p ${encode} build/seg${segments.length}.mkv`);
const durations = [...segments, null].map((_, i) => fileLength(`build/seg${i}.mkv`));

// --- Join with crossfades and export ---
const inputs = durations.map((_, i) => `-i build/seg${i}.mkv`).join(' ');
let chain = '';
let offset = 0;
const starts = [0];
for (let i = 1; i < durations.length; i++) {
	offset += durations[i - 1] - FADE;
	starts.push(offset);
	chain += `[${i === 1 ? '0:v' : `x${i - 1}`}][${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}[x${i}];`;
}
const total = offset + durations.at(-1);
chain += `[x${durations.length - 1}]fade=t=out:st=${(total - 0.6).toFixed(3)}:d=0.6[vout]`;

const MP4 = `out/${SLUG}-demo.mp4`;
const WEBM = `out/${SLUG}-demo.webm`;
const POSTER = `out/${SLUG}-demo-poster.png`;
const join = `ffmpeg -v error -y ${inputs} -filter_complex "${chain}" -map "[vout]" -r ${FPS} -an`;
await Promise.all([
	run(`${join} -c:v libx264 -profile:v high -pix_fmt yuv420p -crf ${CRF} -preset slow -movflags +faststart ${MP4}`),
	run(`${join} -pix_fmt yuv420p -c:v libvpx-vp9 -b:v 0 -crf 40 -row-mt 1 -tile-columns 2 -threads 8 -deadline good -cpu-used 4 ${WEBM}`),
]);
// Poster: the Stats page before any scrolling, without a caption.
await run(`ffmpeg -v error -y -ss ${(S('stats').start + 1.5).toFixed(2)} -i "${S('stats').file}" -frames:v 1 ${POSTER}`);
await run(`cwebp -quiet -q 80 ${POSTER} -o out/${SLUG}-demo.webp`);

fs.writeFileSync('build/timeline.json', JSON.stringify({ segments: segments.map((s, i) => ({ ...s, at: starts[i], length: durations[i] })), total }, null, 2));
segments.forEach((s, i) => console.log(`${starts[i].toFixed(1).padStart(5)}s ${s.shot.padEnd(10)} ${durations[i].toFixed(1)}s${s.spots.length ? `  + "${s.spots[0].label}"` : ''}`));
for (const f of [MP4, WEBM, `out/${SLUG}-demo.webp`]) console.log(f, (fs.statSync(f).size / 1e6).toFixed(2) + ' MB');
console.log('duration', total.toFixed(1), 's');
