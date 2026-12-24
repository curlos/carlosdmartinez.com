// Records each shot of the Statly demo as its own video file (guest demo only, never a real account).
// Usage: node record.mjs [shot …]   (no names: record every shot; with names: re-record only those, keep the rest)
// Shots: stats, rings, medals, challenges, emotions, search, completed, themes.
// Pipeline, run from this folder: record.mjs → endcard.mjs → edit.mjs (needs ffmpeg and cwebp on PATH).
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = 'https://statly-pi.vercel.app';
// The page lays out at 1280x720 CSS px but renders natively at 1920x1080: Chrome's own page zoom at 150% (the
// profile's default zoom level) in new-headless Chromium. Mouse, boundingBox and scroll values are CSS px.
const SCALE = 1.5;
const VIDEO = { width: 1920, height: 1080 };
const CSS_VIEW = { width: VIDEO.width / SCALE, height: VIDEO.height / SCALE }; // 1280x720
const PARALLEL = 2; // takes recorded at once; more could drop frames
const OUT = 'raw';
const wanted = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const shotsFile = `${OUT}/shots.json`;
const previous = fs.existsSync(shotsFile) ? JSON.parse(fs.readFileSync(shotsFile, 'utf8')) : [];

// Each take gets a fresh temp profile whose default page zoom is 150% (Chrome stores it as log base 1.2).
async function takeContext(recordDir) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statly-take-'));
	fs.mkdirSync(path.join(dir, 'Default'));
	fs.writeFileSync(path.join(dir, 'Default', 'Preferences'), JSON.stringify({ partition: { default_zoom_level: { x: Math.log(SCALE) / Math.log(1.2) } } }));
	const ctx = await chromium.launchPersistentContext(dir, {
		executablePath: process.env.EXE,
		channel: process.env.EXE ? undefined : 'chromium',
		viewport: VIDEO,
		recordVideo: { dir: recordDir, size: VIDEO },
	});
	ctx.setDefaultTimeout(15000);
	ctx.profileDir = dir;
	return ctx;
}

// Visible cursor (Playwright videos have none), and the demo banner hidden. The banner's height variable is forced
// to 0 too: once hidden, the app measures it as NaN, which breaks the full-height pages.
const initScript = () => {
	window.addEventListener('DOMContentLoaded', () => {
		const style = document.createElement('style');
		style.textContent = `
			:root{--demo-banner-height:0px !important}
			#root div[role=status].bg-color-gray-300.text-center{display:none !important}
			#demo-cursor{position:fixed;z-index:2147483647;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;
				background:rgba(255,255,255,.85);border:2px solid rgba(0,0,0,.6);pointer-events:none;transition:transform .12s}
			#demo-cursor.down{transform:scale(.7)}`;
		document.head.appendChild(style);
		const dot = document.createElement('div');
		dot.id = 'demo-cursor';
		dot.style.left = '-50px';
		document.body.appendChild(dot);
		document.addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
		document.addEventListener('mousedown', () => dot.classList.add('down'), true);
		document.addEventListener('mouseup', () => dot.classList.remove('down'), true);
	});
};

const pause = (p, ms) => p.waitForTimeout(ms);
const glide = (p, x, y, steps = 30) => p.mouse.move(x, y, { steps });
// Smooth wheel scroll by `total` CSS px (ease in-out).
const scrollBy = async (p, total, ms = 1500) => {
	const n = Math.max(1, Math.round(ms / 40));
	for (let i = 0; i < n; i++) {
		const a = 0.5 - Math.cos((Math.PI * i) / n) / 2;
		const b = 0.5 - Math.cos((Math.PI * (i + 1)) / n) / 2;
		await p.mouse.wheel(0, total * (b - a));
		await pause(p, 40);
	}
	await pause(p, 250);
};
// Click like a person. Statly's checkboxes and radios are invisible inputs over their label, so this clicks by position.
const clickHuman = async (p, locator, steps = 25) => {
	await locator.waitFor();
	const box = await locator.boundingBox();
	if (box.y < 0 || box.y + box.height > CSS_VIEW.height) throw new Error(`click target is off screen: ${locator}`);
	await glide(p, box.x + box.width / 2, box.y + box.height / 2, steps);
	await pause(p, 250);
	await p.mouse.down();
	await pause(p, 90);
	await p.mouse.up();
};
const imagesLoaded = (p) =>
	p.waitForFunction(() => [...document.images].filter((i) => i.offsetWidth > 0).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 });
// Highlight box in video px, around everything given.
const rectOf = async (locators, pad = 0) => {
	const boxes = [];
	for (const l of locators) boxes.push(await l.boundingBox());
	const x = Math.min(...boxes.map((b) => b.x)) - pad;
	const y = Math.min(...boxes.map((b) => b.y)) - pad;
	const r = Math.max(...boxes.map((b) => b.x + b.width)) + pad;
	const bt = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
	return [x, y, r - x, bt - y].map((v) => Math.round(v * SCALE));
};
const recordsHeading = (p, text) => p.getByRole('heading', { level: 1, name: text });
// Stops the take if a raw project ID like "inbox130406260" can be seen (being under the sticky header is fine).
const assertNoRawInbox = async (p) => {
	const seen = await p.evaluate(() => {
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let node; (node = walker.nextNode()); ) {
			if (!/inbox\d+/i.test(node.data)) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const r = range.getBoundingClientRect();
			const x = r.left + r.width / 2;
			if (r.width && [r.top + 1, r.top + r.height / 2, r.bottom - 1].some((y) => node.parentElement.contains(document.elementFromPoint(x, y)))) return node.data;
		}
		return null;
	});
	if (seen) throw new Error(`"${seen}" is visible; scroll further past that day`);
};
const openFilters = async (p) => {
	await clickHuman(p, p.getByRole('button', { name: 'Open filter and sort panel' }));
	const panel = p.getByRole('dialog', { name: 'Filter & Sort' });
	await panel.getByRole('checkbox', { name: 'Exercise' }).waitFor();
	await pause(p, 700);
	return panel;
};
// Brings a control of the filter panel into view by scrolling the panel itself.
const panelScrollTo = async (p, control) => {
	const box = await control.boundingBox();
	if (box.y + box.height < CSS_VIEW.height - 60) return;
	// Down the panel's right side, clear of the search help, which opens a tooltip on hover.
	const right = await p.getByRole('button', { name: 'Close filter panel' }).boundingBox();
	await glide(p, right.x, 500, 20);
	await scrollBy(p, box.y - 380, 900);
};

const shots = {
	// 1. Stats: totals and breakdown, then down to the curves, timeline and year grid.
	stats: {
		url: '/stats/focus',
		prepare: (p) => p.getByRole('region', { name: 'Overview' }).getByText('604h43m').waitFor(),
		run: async (p) => {
			await pause(p, 2300);
			await glide(p, 640, 470);
			await scrollBy(p, 520, 2200);
			await pause(p, 1200);
			await scrollBy(p, 640, 2200);
			await pause(p, 2000);
		},
	},

	// 2. Goal rings: over the goals and streaks, then the rings.
	rings: {
		url: '/focus-time-goal',
		run: async (p) => {
			await pause(p, 800);
			for (const name of ['All', 'Exercise', 'LEGO']) {
				const b = await p.getByRole('button', { name: `View details for ${name}` }).boundingBox();
				await glide(p, b.x + b.width / 2, b.y + b.height / 2, 25);
				await pause(p, 650);
			}
			const s = await p.getByRole('button', { name: 'View combined streak details' }).boundingBox();
			await glide(p, s.x + s.width / 2, s.y + s.height / 2, 30);
			await pause(p, 1400);
		},
	},

	// 3. Medals: one medal's details, then weekly, then the task medals (details highlighted).
	medals: {
		url: '/medals/focus/daily',
		prepare: imagesLoaded,
		run: async (p, at, m) => {
			await pause(p, 700);
			await clickHuman(p, p.getByText('Focus 6h', { exact: true }).first());
			await p.getByText('Focus 6h in a day').waitFor();
			await pause(p, 1700);
			await clickHuman(p, p.getByRole('link', { name: 'Focus Weekly medals' }));
			await pause(p, 600);
			await imagesLoaded(p);
			await pause(p, 1300);
			await clickHuman(p, p.getByRole('link', { name: /^Tasks .*medals$/ }).first());
			await pause(p, 600);
			await imagesLoaded(p);
			await pause(p, 700);
			// This medal's list of weeks is short enough to fit in the frame, so the box holds all of its details.
			const weeks = p.getByText(/^\w{3} \d+, \d{4} - \w{3} \d+, \d{4}$/);
			m.spots = [{ from: at(), label: 'How often, and when', side: 'left', rect: await rectOf([p.getByText(/in a week$/).last(), p.getByText('Times Earned:'), ...(await weeks.all())], 4) }];
			await pause(p, 2600);
			m.spots[0].to = at();
			await pause(p, 500);
		},
	},

	// 4. Challenges: one challenge, then down the grid to the ones still locked.
	challenges: {
		url: '/challenges/focus',
		prepare: imagesLoaded,
		run: async (p) => {
			await pause(p, 700);
			await clickHuman(p, p.getByText('Focus 100 Hours', { exact: true }).first());
			await p.getByText('Focus 100 Hours in total').waitFor();
			await pause(p, 1900);
			await glide(p, 430, 420, 20);
			await scrollBy(p, 420, 1800);
			await pause(p, 1700);
		},
	},

	// 5. Emotions: filter by Joy, sort by intensity; the first record's tag is highlighted.
	emotions: {
		url: '/focus-records',
		run: async (p, at, m) => {
			await pause(p, 500);
			const panel = await openFilters(p);
			await clickHuman(p, panel.getByRole('radio', { name: 'Emotional Intensity: High-Low' }));
			await pause(p, 400);
			const joy = panel.getByRole('checkbox', { name: 'JOY' });
			await panelScrollTo(p, joy);
			await clickHuman(p, joy);
			await recordsHeading(p, /Focus Records \(94\)/).waitFor();
			await pause(p, 600);
			m.closeAt = at();
			await p.keyboard.press('Escape');
			await panel.waitFor({ state: 'hidden' });
			await pause(p, 600);
			const tag = p.getByText(/^JOY - \d+%$/).first();
			m.spots = [{ from: at(), label: 'Tagged by an AI model', side: 'right', rect: await rectOf([tag], 6) }];
			await pause(p, 2400);
			m.spots[0].to = at();
			await pause(p, 200);
			await glide(p, 640, 420);
			await scrollBy(p, 480, 1800);
			await pause(p, 1000);
		},
	},

	// 6. Search: type a word, add a project; the filters and the new total are highlighted.
	search: {
		url: '/focus-records',
		run: async (p, at, m) => {
			await pause(p, 300);
			const panel = await openFilters(p);
			const box = panel.getByRole('searchbox', { name: 'Search' });
			await clickHuman(p, box);
			await box.pressSequentially('sunrise', { delay: 110 });
			await p.waitForURL(/sunrise/);
			await pause(p, 700);
			const project = panel.getByRole('checkbox', { name: 'Exercise' });
			await panelScrollTo(p, project);
			await clickHuman(p, project);
			await p.waitForURL(/project/i);
			await p.waitForLoadState('networkidle');
			await pause(p, 500);
			await p.keyboard.press('Escape');
			await panel.waitFor({ state: 'hidden' });
			await pause(p, 500);
			const heading = recordsHeading(p, /^Focus Records/);
			m.count = await heading.textContent();
			m.spots = [{ from: at(), label: 'Applied filters and the new total', side: 'below', rect: await rectOf([heading, p.getByText(/^Projects \(TickTick\):/).last().locator('xpath=..')], 8) }];
			await pause(p, 2300);
			m.spots[0].to = at();
			await pause(p, 200);
			await glide(p, 640, 420);
			await scrollBy(p, 380, 1700);
			await pause(p, 1000);
		},
	},

	// 7. Completed tasks: starts scrolled past the first day, whose Inbox project shows a raw ID as its name.
	completed: {
		url: '/completed-tasks',
		prepare: async (p) => {
			const day = p.getByRole('heading', { level: 2 }).nth(1);
			await day.waitFor();
			await p.mouse.move(640, 420);
			await p.mouse.wheel(0, (await day.boundingBox()).y - 88);
			await pause(p, 600);
			await assertNoRawInbox(p);
		},
		run: async (p) => {
			await pause(p, 1300);
			// The day with 6 tasks: open the project, then the set inside it.
			const project = p.getByRole('button', { name: 'Toggle LEGO (6)' }).first();
			await clickHuman(p, project);
			await pause(p, 900);
			await clickHuman(p, p.getByRole('button', { name: /^Toggle LEGO® .*\(6\)$/ }).first());
			await pause(p, 1500);
			await glide(p, 760, 430);
			await assertNoRawInbox(p);
			await scrollBy(p, 260, 1500);
			await pause(p, 1900);
			await assertNoRawInbox(p);
		},
	},

	// 8. Themes: the picture grid, one click on Neon Cave, then the Stats page in the new theme.
	themes: {
		url: '/stats/focus',
		prepare: async (p) => {
			await p.getByRole('button', { name: 'Open main menu' }).click();
			await p.getByRole('button', { name: /^User menu for/ }).click();
			await p.getByRole('menuitem', { name: 'Settings' }).click();
			await p.getByRole('tab', { name: 'Appearance' }).click();
			await p.getByRole('tab', { name: 'UI Theme' }).click();
			await p.getByRole('button', { name: /Neon Cave/ }).waitFor();
			await imagesLoaded(p);
		},
		run: async (p, at, m) => {
			await pause(p, 1300);
			await glide(p, 640, 420, 15);
			const neon = p.getByRole('button', { name: /Neon Cave/ });
			await scrollBy(p, (await neon.boundingBox()).y - 260, 2400);
			await clickHuman(p, neon);
			m.pickedAt = at();
			await p.locator('button[aria-pressed=true]', { hasText: 'Neon Cave' }).waitFor();
			await pause(p, 1500);
			m.closeAt = at();
			// Close the settings window, then the menu behind it.
			for (let i = 0; i < 3 && (await p.getByRole('dialog').count()); i++) {
				await p.keyboard.press('Escape');
				await pause(p, 450);
			}
			m.closedAt = at();
			m.dialogsLeft = await p.getByRole('dialog').count();
			await glide(p, 640, 420, 20);
			await pause(p, 2600);
		},
	},
};

const names = wanted.length ? wanted : Object.keys(shots);
for (const n of names) if (!shots[n]) throw new Error(`unknown shot "${n}" (${Object.keys(shots).join(', ')})`);

// Off camera: enter the guest demo and turn the emotion tags on. Every take starts from a copy of this state.
const setupBrowser = await chromium.launch({ executablePath: process.env.EXE });
const setupCtx = await setupBrowser.newContext({ viewport: CSS_VIEW });
const setup = await setupCtx.newPage();
await setup.goto(`${BASE}/demo`, { waitUntil: 'domcontentloaded' });
await setup.waitForURL(/\/stats\/overview/);
await setup.goto(`${BASE}/focus-records`, { waitUntil: 'domcontentloaded' });
await recordsHeading(setup, /Focus Records \(488\)/).waitFor();
await setup.getByRole('button', { name: 'Open page settings' }).click();
for (const name of ['Show Focus Record Emotions', 'Show Emotion Count']) {
	await setup.getByRole('checkbox', { name }).click();
	await pause(setup, 700);
}
await setup.waitForLoadState('networkidle');
const state = await setupCtx.storageState();
await setupBrowser.close();

const results = Object.fromEntries(previous.map((s) => [s.name, s]));
async function take(name) {
	const def = shots[name];
	// Recorded next to the previous take, which is only replaced once this one succeeds.
	const finalDir = `${OUT}/${name}`;
	const dir = `${finalDir}.tmp`;
	fs.rmSync(dir, { recursive: true, force: true });
	const ctx = await takeContext(dir);
	try {
		await ctx.addInitScript(initScript);
		// The blank page a persistent context opens with is used to copy the guest state in, then closed.
		const [seed] = ctx.pages();
		await ctx.addCookies(state.cookies);
		await seed.goto(`${BASE}/logo-dark.svg`);
		await seed.evaluate((items) => items.forEach(({ name, value }) => localStorage.setItem(name, value)), state.origins.find((o) => o.origin === BASE).localStorage);
		const t0 = Date.now();
		const at = () => (Date.now() - t0) / 1000;
		const p = await ctx.newPage();
		await seed.close();
		if ((await p.evaluate(() => innerWidth)) !== CSS_VIEW.width) throw new Error('page zoom 150% did not apply');
		await p.goto(BASE + def.url, { waitUntil: 'domcontentloaded' });
		await p.getByRole('button', { name: 'Open main menu' }).waitFor();
		await p.waitForLoadState('networkidle');
		await p.evaluate(() => document.fonts.ready);
		if (def.prepare) await def.prepare(p);
		await pause(p, 1000);
		await p.mouse.move(1000, 600);
		const m = {};
		const start = at();
		await def.run(p, at, m);
		const end = at();
		const video = p.video();
		await p.close();
		const recorded = path.basename(await video.path());
		await ctx.close();
		for (const f of fs.readdirSync(dir)) if (f !== recorded) fs.rmSync(path.join(dir, f));
		fs.rmSync(finalDir, { recursive: true, force: true });
		fs.renameSync(dir, finalDir);
		const file = `${finalDir}/${recorded}`;
		results[name] = { name, file, start, end, ...m };
		console.log(`${name}: ${start.toFixed(1)}s → ${end.toFixed(1)}s`, JSON.stringify(m));
		fs.writeFileSync(shotsFile, JSON.stringify(Object.keys(shots).filter((n) => results[n]).map((n) => results[n]), null, 2));
	} finally {
		await ctx.close().catch(() => {});
		fs.rmSync(dir, { recursive: true, force: true });
		fs.rmSync(ctx.profileDir, { recursive: true, force: true, maxRetries: 3 });
	}
}

const queue = [...names];
await Promise.all(
	Array.from({ length: PARALLEL }, async () => {
		for (let name; (name = queue.shift()); ) {
			await take(name).catch((e) => {
				console.error(`${name}: FAILED ${e.message.slice(0, 600)}`);
				process.exitCode = 1;
			});
		}
	}),
);
console.log('done');
