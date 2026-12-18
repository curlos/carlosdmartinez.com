import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Panelyze's colours (the app's Nord theme, panelyze/gui_classes/Nord.py), used by the phone shots, captions and end card.
export const THEME = {
	background: '#2E3440', // Nord's darkest: the app's background
	panel: '#3B4252',
	text: '#ECEFF4',
	accent: '#88C0D0', // Nord's frost blue: the app's buttons and links
	red: '#BF616A', // the comparison's "full page" side
	green: '#A3BE8C', // the comparison's "panel by panel" side
};

// The Panelyze repo, for its font and icon: by default next to this site's repo (GitHub Repos/panelyze/panelyze-main).
// Set PANELYZE_REPO to use another checkout.

export const PANELYZE_REPO =
	process.env.PANELYZE_REPO || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../panelyze/panelyze-main');
export const APP_FONT_FILE = path.join(PANELYZE_REPO, 'assets/fonts/InterVariable.ttf');
