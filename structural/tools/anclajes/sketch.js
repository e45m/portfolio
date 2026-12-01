// Croquis de ganchos estándar de 90°, 180° y de estribo a 135° (mm).
import { Drawing, Layer } from '../../core/draw/drawing.js';

export const tn = (v, dec = 1) => { let s = Number(v).toFixed(dec); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; };
// Polilínea con esquinas redondeadas (radio al eje)
export function roundedPolyline(v, rc, seg = 6) {
  if (v.length < 3) return v;
  const out = [v[0]];
  for (let i = 1; i + 1 < v.length; i++) {
    const a = v[i - 1], b = v[i], c = v[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (l1 < 1e-9 || l2 < 1e-9) { out.push(b); continue; }
    const d1 = { x: (b.x - a.x) / l1, y: (b.y - a.y) / l1 }, d2 = { x: (c.x - b.x) / l2, y: (c.y - b.y) / l2 };
    const th = Math.acos(Math.max(-1, Math.min(1, d1.x * d2.x + d1.y * d2.y)));
    const t = Math.min(rc * Math.tan(th / 2), Math.min(l1, l2) * 0.999);
    const p1 = { x: b.x - d1.x * t, y: b.y - d1.y * t }, p2 = { x: b.x + d2.x * t, y: b.y + d2.y * t };
    for (let k = 0; k <= seg; k++) { const u = k / seg, w = 1 - u; out.push({ x: w * w * p1.x + 2 * w * u * b.x + u * u * p2.x, y: w * w * p1.y + 2 * w * u * b.y + u * u * p2.y }); }
  }
  out.push(v[v.length - 1]);
  return out;
}
// kind: 0 = 90° · 1 = 180° · 2 = estribo 135° (eje de la barra)
export function hookPath(db, kind) {
  const rc = 3.5 * db, Lh = 9 * db;
  if (kind === 0) return [{ x: 0, y: 0 }, { x: Lh, y: 0 }, { x: Lh, y: rc + 12 * db }];
  if (kind === 1) { const ext = Math.max(4 * db, 65); return [{ x: 0, y: 0 }, { x: Lh, y: 0 }, { x: Lh, y: 2 * rc }, { x: Lh - rc - ext, y: 2 * rc }]; }
  const ext = Math.max(6 * db, 75), rcs = 2.5 * db, ts = rcs * Math.tan((67.5 * Math.PI) / 180), k = 0.70710678, v = { x: Lh, y: Lh };
  return [{ x: 0, y: 0 }, { x: Lh, y: 0 }, v, { x: v.x - k * (ts + ext), y: v.y - k * (ts + ext) }];
}
export function hooksSketch(db, name) {
  const d = new Drawing(), th = Math.max(16, db * 1.1), g = 18 * db;
  const titles = ['Gancho estándar 90°', 'Gancho estándar 180°', 'Gancho de estribo 135°'];
  for (let k = 0; k < 3; k++) {
    const ox = k * (g + 14 * db), rc = (k === 2 ? 2.5 : 3.5) * db, Lh = 9 * db;
    const path = hookPath(db, k).map((p) => ({ x: p.x + ox, y: p.y }));
    d.polyline(roundedPolyline(path, rc, 8), Layer.Rebar);
    d.text({ x: ox + 4.5 * db, y: -2.2 * th }, titles[k], th, Layer.Text);
    if (k === 0) {
      const ext = 12 * db;
      d.dimV(rc, rc + ext, ox + Lh + db, 1.6 * th, `12 db = ${tn(ext, 0)} mm`, th);
      d.text({ x: ox + Lh / 2, y: 1.6 * th }, `diám. interior = 6 db = ${tn(6 * db, 0)} mm`, th * 0.9, Layer.Dim);
    } else if (k === 1) {
      const ext = Math.max(4 * db, 65);
      d.dimH(ox + Lh - rc - ext, ox + Lh - rc, 2 * rc, 1.6 * th, `4 db (mín. 65) = ${tn(ext, 0)} mm`, th);
      d.text({ x: ox + Lh / 2, y: 1.6 * th }, `diám. interior = 6 db = ${tn(6 * db, 0)} mm`, th * 0.9, Layer.Dim);
    } else {
      const ext = Math.max(6 * db, 75);
      d.text({ x: ox + Lh * 0.5, y: Lh + 2.5 * th }, `extensión 6 db (mín. 75) = ${tn(ext, 0)} mm`, th, Layer.Dim);
      d.text({ x: ox + Lh / 2, y: 1.6 * th }, `diám. interior = 4 db = ${tn(4 * db, 0)} mm`, th * 0.9, Layer.Dim);
    }
  }
  d.text({ x: 0, y: -4.4 * th }, `Barra ${name} (db = ${tn(db, 1)} mm). Dimensiones medidas desde el final de la curva.`, th, Layer.Text, 'l');
  return d;
}
