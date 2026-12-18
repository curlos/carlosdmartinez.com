// The whole demo: the approved section clips, in order, each fading into the next (the callout of one into the app
// screen the next starts on), then the end card with a longer fade.
// Output: out/panelyze-demo.mp4 (and a copy in raw/combined).
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const FPS = 30;
const HOLD = 1.0; // each section's finished callout stays this much longer (its last frame held), to take it in
const CLIPS = [
	['raw/short-clips/1 - Download v20, caption lower (9.0 s).mp4', 0.4],
	['raw/short-clips/2 - Pages to Panels v13, bar inside outline, panel next to page (14.8 s).mp4', 0.4],
	['raw/short-clips/3 - Upscale Images v11, close-up 1 s longer (13.4 s).mp4', 0.4, 0], // its extra second is in the clip
	['raw/short-clips/4 - Images to Video v8, speaker badge at the line being read (15.0 s).mp4', 0.4],
	['raw/short-clips/5 - Translate v2, label without the page count (13.0 s).mp4', 0.4],
	['raw/short-clips/6 - Pipeline v11, speaker badge on the video tile (29.3 s).mp4', 0.6, 0], // its extra time is in the clip
	['out/panelyze-end.mp4', 0],
]; // [file, the fade into the next one]

const length = (f) => Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${f}"`).toString());
const hold = (i) => (i < CLIPS.length - 1 ? CLIPS[i][2] ?? HOLD : 0);
const lengths = CLIPS.map(([f], i) => length(f) + hold(i));
let filter = CLIPS.map((_, i) => `[${i}:v]settb=AVTB,setpts=PTS-STARTPTS,fps=${FPS},format=yuv420p${hold(i) ? `,tpad=stop_mode=clone:stop_duration=${hold(i)}` : ''}[c${i}];`).join('');
let prev = '[c0]', offset = 0;
for (let i = 1; i < CLIPS.length; i++) {
	const fade = CLIPS[i - 1][1];
	offset += lengths[i - 1] - fade;
	filter += `${prev}[c${i}]xfade=transition=fade:duration=${fade}:offset=${offset.toFixed(3)}[x${i}];`;
	prev = `[x${i}]`;
}
const total = offset + lengths.at(-1);
execSync(`ffmpeg -v error -y ${CLIPS.map(([f]) => `-i "${f}"`).join(' ')} -filter_complex "${filter.slice(0, -1)}" -map "${prev}" -an -r ${FPS} -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart out/panelyze-demo.mp4`, { stdio: ['ignore', 'ignore', 'inherit'] });
const name = `raw/combined/Panelyze demo v11 (${total.toFixed(1)} s).mp4`;
fs.copyFileSync('out/panelyze-demo.mp4', name);
console.log(name, `${(fs.statSync(name).size / 1048576).toFixed(1)} MB`, 'sections start at', lengths.reduce((a, l, i) => (a.push(i ? a.at(-1) + lengths[i - 1] - CLIPS[i - 1][1] : 0), a), []).map((t) => t.toFixed(1)).join(', '));
