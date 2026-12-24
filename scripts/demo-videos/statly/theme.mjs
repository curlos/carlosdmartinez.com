// Statly look for captions, highlights and the end card: the logo's amber on near-black.
// Shared by edit.mjs and endcard.mjs; change the look here only.
const ACCENT = '#ffba20';
export const THEME = {
	headline: '#ffffff',
	detail: ACCENT,
	pill: 'rgba(11,15,23,.82)',
	dim: 'rgba(0,0,0,.5)',
	ring: ACCENT,
	glow: 'rgba(255,186,32,.45)',
	label: { color: '#0b0f17', background: ACCENT },
	endcard: { background: '#18181b', name: '#ffffff', sub: '#d4d4d8', url: ACCENT },
};

// CSS for the overlay pages (caption + highlight), given embedded font URLs.
export const overlayCss = ({ inter700, inter600 }) => `
	@font-face{font-family:Inter;font-weight:700;src:url('${inter700}')}
	@font-face{font-family:Inter;font-weight:600;src:url('${inter600}')}
	html,body{margin:0;width:1920px;height:1080px;background:transparent;font-family:Inter;overflow:hidden}
	.cap{position:absolute;left:64px;bottom:72px;display:flex;flex-direction:column;align-items:flex-start;gap:10px}
	.cap span{background:${THEME.pill};padding:10px 18px;border-radius:6px}
	.h{color:${THEME.headline};font-weight:700;font-size:40px}
	.d{color:${THEME.detail};font-weight:600;font-size:30px}
	.ring{position:absolute;border-radius:16px;box-shadow:0 0 0 9999px ${THEME.dim},0 0 0 3px ${THEME.ring},0 0 28px 6px ${THEME.glow}}
	.label{position:absolute;background:${THEME.label.background};color:${THEME.label.color};font-weight:700;font-size:30px;padding:14px 22px;border-radius:10px;white-space:nowrap}
	.label:after{content:'';position:absolute;border:14px solid transparent}
	.label.left:after{right:-16px;top:50%;margin-top:-14px;border-left:16px solid ${THEME.label.background};border-right:0}
	.label.right:after{left:-16px;top:50%;margin-top:-14px;border-right:16px solid ${THEME.label.background};border-left:0}
	.label.below:after{top:-16px;left:36px;border-bottom:16px solid ${THEME.label.background};border-top:0}
`;
