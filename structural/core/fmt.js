// Utilidades de formato numérico (equivalentes a printf de C) y helpers pequeños.
export const n = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '–');
export const pct = (v, d = 1) => n(100 * v, d) + ' %';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const num = (v) => { const s = Number(v.toPrecision(10)).toString(); return s; };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
