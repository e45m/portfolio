// Croquis de la sección de columna (dibujo vectorial en mm).
import { Drawing, Layer } from '../../core/draw/drawing.js';
import { BARS } from '../../core/rc/strip.js';

export const tn = (v, dec = 1) => { let s = Number(v).toFixed(dec); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; };
const dl = (mm, cm) => (cm ? tn(mm / 10, 1) : tn(mm / 1000, 3));
export const nameOfDb = (db) => BARS.reduce((b, x) => (Math.abs(x.db - db) < Math.abs(b.db - db) ? x : b)).name;

// c = { b, h, rec, ds, nb, nh, db, cm }  (rec: recubrimiento libre al estribo)
export function colRectSection(d, c, o, th, dims = true) {
  d.rect({ x: o.x, y: o.y }, { x: o.x + c.b, y: o.y + c.h }, Layer.Concrete, true);
  const s0 = c.rec + c.ds / 2;
  d.polyline([{ x: o.x + s0, y: o.y + s0 }, { x: o.x + c.b - s0, y: o.y + s0 }, { x: o.x + c.b - s0, y: o.y + c.h - s0 }, { x: o.x + s0, y: o.y + c.h - s0 }], Layer.Stirrup, true);
  const h135 = Math.max(6 * c.ds, 75) * 0.7;
  d.line({ x: o.x + s0, y: o.y + c.h - s0 }, { x: o.x + s0 + h135, y: o.y + c.h - s0 - h135 }, Layer.Stirrup);
  const xa = o.x + c.rec + c.ds + c.db / 2, xb = o.x + c.b - c.rec - c.ds - c.db / 2;
  const ya = o.y + c.rec + c.ds + c.db / 2, yb = o.y + c.h - c.rec - c.ds - c.db / 2;
  const nb = Math.max(2, c.nb), nh = Math.max(2, c.nh);
  for (let i = 0; i < nb; i++) { const x = xa + ((xb - xa) * i) / (nb - 1); d.circle({ x, y: ya }, c.db / 2, Layer.Rebar, true); d.circle({ x, y: yb }, c.db / 2, Layer.Rebar, true); }
  for (let j = 1; j < nh - 1; j++) { const y = ya + ((yb - ya) * j) / (nh - 1); d.circle({ x: xa, y }, c.db / 2, Layer.Rebar, true); d.circle({ x: xb, y }, c.db / 2, Layer.Rebar, true); }
  if (dims) {
    d.dimH(o.x, o.x + c.b, o.y, -1.6 * th, `b = ${dl(c.b, c.cm)}`, th);
    d.dimV(o.y, o.y + c.h, o.x, -1.6 * th, `h = ${dl(c.h, c.cm)}`, th);
    d.text({ x: o.x + c.b / 2, y: o.y - 4.2 * th }, `${2 * nb + 2 * nh - 4} ${nameOfDb(c.db)}  (${nb} en b, ${nh} en h)`, th, Layer.Rebar);
    d.text({ x: o.x + c.b / 2, y: o.y - 5.6 * th }, `Estribo ${nameOfDb(c.ds)}, recubrimiento libre ${tn(c.rec / (c.cm ? 10 : 1), 1)}${c.cm ? ' cm' : ' mm'}`, th, Layer.Stirrup);
  }
}
// c = { D, rec, ds, n, db, cm }
export function colCircSection(d, c, o, th, dims = true) {
  const ctr = { x: o.x + c.D / 2, y: o.y + c.D / 2 };
  d.circle(ctr, c.D / 2, Layer.Concrete);
  d.circle(ctr, c.D / 2 - c.rec - c.ds / 2, Layer.Stirrup);
  const R = c.D / 2 - c.rec - c.ds - c.db / 2;
  for (let i = 0; i < c.n; i++) { const a = (2 * Math.PI * i) / c.n + Math.PI / 2; d.circle({ x: ctr.x + R * Math.cos(a), y: ctr.y + R * Math.sin(a) }, c.db / 2, Layer.Rebar, true); }
  if (dims) {
    d.dimH(o.x, o.x + c.D, o.y, -1.6 * th, `D = ${dl(c.D, c.cm)}`, th);
    d.text({ x: ctr.x, y: o.y - 4.2 * th }, `${c.n} ${nameOfDb(c.db)} distribuidas`, th, Layer.Rebar);
    d.text({ x: ctr.x, y: o.y - 5.6 * th }, `Espiral/aro ${nameOfDb(c.ds)}, recubrimiento libre ${tn(c.rec / (c.cm ? 10 : 1), 1)}${c.cm ? ' cm' : ' mm'}`, th, Layer.Stirrup);
  }
}
export { Drawing, Layer };
