// Croquis de la losa de puente: franja de 1 m con barras principales y de distribución, y bloque de esfuerzos (mm de modelo).
import { Drawing, Layer } from '../../core/draw/drawing.js';
import { BARS } from '../../core/rc/strip.js';
import { tn } from '../../core/rc/stair-draw.js';

const nameOfDb = (db) => BARS.reduce((b, x) => (Math.abs(x.db - db) < Math.abs(b.db - db) ? x : b)).name;

export function slabStripSection(d, width, h, rec, dbMain, sMain, dbDist, sDist, o, th) {
  d.rect({ x: o.x, y: o.y }, { x: o.x + width, y: o.y + h }, Layer.Concrete, true);
  const yM = o.y + rec + dbDist + dbMain / 2, yD = o.y + rec + dbDist / 2;
  const n = Math.max(1, Math.floor((width - 2 * rec) / sMain) + 1), x0 = o.x + (width - (n - 1) * sMain) / 2;
  for (let i = 0; i < n; i++) d.circle({ x: x0 + i * sMain, y: yM }, dbMain / 2, Layer.Rebar, true);
  d.line({ x: o.x + rec, y: yD }, { x: o.x + width - rec, y: yD }, Layer.Stirrup);
  d.dimH(o.x, o.x + width, o.y, -1.6 * th, `franja = ${tn(width / 10, 0)} cm`, th);
  d.dimV(o.y, o.y + h, o.x, -1.6 * th, `h = ${tn(h / 10, 1)} cm`, th);
  d.text({ x: o.x + width / 2, y: o.y - 4.2 * th }, `Principal: ${nameOfDb(dbMain)} @ ${tn(sMain / 10, 1)} cm  (círculos)`, th, Layer.Rebar);
  d.text({ x: o.x + width / 2, y: o.y - 5.6 * th }, `Distribución: ${nameOfDb(dbDist)} @ ${tn(sDist / 10, 1)} cm  (línea inferior)`, th, Layer.Stirrup);
}

// w: { h, d, c, a, epsS, epsCu, tensionBottom, bw, fcText, tText }
export function whitneyDiagram(d, w, o, th) {
  const Y = (t) => (w.tensionBottom ? o.y + w.h - t : o.y + t), sgn = w.tensionBottom ? 1 : -1;
  const wcu = Math.max(0.55 * w.bw, 4.2 * th), xdim = o.x + 5.6 * th, wmax = 1.1 * wcu, xa = xdim + 1.6 * th + wmax;
  d.dimV(Math.min(Y(0), Y(w.d)), Math.max(Y(0), Y(w.d)), xdim, 0, `d = ${tn(w.d / 10, 1)}`, th);
  d.text({ x: xa + wcu / 2, y: Y(0) + sgn * 2.6 * th }, 'Deformaciones (cm)', th, Layer.Text);
  d.text({ x: xa + wcu / 2, y: Y(0) + sgn * 1.2 * th }, `εcu = ${Number(w.epsCu.toPrecision(4))}`, th, Layer.Dim);
  d.line({ x: xa, y: Y(0) }, { x: xa, y: Y(w.h) }, Layer.Axis);
  d.line({ x: xa - wmax, y: Y(w.c) }, { x: xa + wcu, y: Y(w.c) }, Layer.Axis);
  const wt = Math.min((wcu * (w.d - w.c)) / Math.max(w.c, 1e-6), wmax);
  d.polyline([{ x: xa + wcu, y: Y(0) }, { x: xa - wt, y: Y(w.d) }], Layer.Concrete);
  d.line({ x: xa + wcu, y: Y(0) }, { x: xa, y: Y(0) }, Layer.Concrete);
  d.line({ x: xa, y: Y(w.d) }, { x: xa - wt, y: Y(w.d) }, Layer.Concrete);
  d.text({ x: xa + wcu + th * 0.5, y: Y(w.c) }, `c = ${tn(w.c / 10, 1)}`, th, Layer.Dim, 'l');
  d.text({ x: xa - wt - th * 0.4, y: Y(w.d) - sgn * th * 1.1 }, `εs = ${w.epsS.toFixed(4)}`, th, Layer.Dim, 'r');
  const xb = xa + wcu + 6 * th, wsb = 3.2 * th;
  d.text({ x: xb + wsb / 2, y: Y(0) + sgn * 2.6 * th }, 'Esfuerzos', th, Layer.Text);
  d.text({ x: xb + wsb / 2, y: Y(0) + sgn * 1.2 * th }, w.fcText, th, Layer.Text);
  d.rect({ x: xb, y: Y(0) }, { x: xb + wsb, y: Y(w.a) }, Layer.Concrete, true);
  d.text({ x: xb + wsb / 2, y: (Y(0) + Y(w.a)) / 2 }, 'Cc', th, Layer.Text);
  d.line({ x: xb + wsb + th, y: Y(w.d) }, { x: xb, y: Y(w.d) }, Layer.Rebar);
  d.line({ x: xb, y: Y(w.d) }, { x: xb + th * 0.8, y: Y(w.d) + th * 0.4 }, Layer.Rebar);
  d.line({ x: xb, y: Y(w.d) }, { x: xb + th * 0.8, y: Y(w.d) - th * 0.4 }, Layer.Rebar);
  d.text({ x: xb + wsb + th * 1.4, y: Y(w.d) }, w.tText, th, Layer.Rebar, 'l');
  d.dimV(Math.min(Y(0), Y(w.a)), Math.max(Y(0), Y(w.a)), xb + wsb, 1.2 * th, `a = ${tn(w.a / 10, 1)}`, th);
}

// Croquis completo de una sección de la losa (franja + bloque de esfuerzos).
export function slabScheme(inp, s, sk) {
  const dr = new Drawing(), width = 1000, th = Math.max(14, Math.max(sk.h / 9, width / 22));
  slabStripSection(dr, width, sk.h, sk.rec, sk.dbMain, sk.sM, sk.dbDist, sk.sD, { x: 0, y: 0 }, th);
  whitneyDiagram(dr, { h: sk.h, d: s.d * 10, c: sk.c * 10, a: sk.a * 10, epsS: sk.epsS, epsCu: 0.003, tensionBottom: true, bw: 300,
    fcText: `0.85 f'c = ${(0.85 * inp.fc).toFixed(0)} kgf/cm²`, tText: `T = ${((s.AsProv * inp.fy) / 1000).toFixed(1)} tonf/m` }, { x: width + 4 * th, y: 0 }, th);
  dr.text({ x: 0, y: sk.h + 5 * th }, `Franja de 1 m - ${s.name}  (d = ${s.d.toFixed(1)} cm)`, th * 1.1, Layer.Text, 'l');
  return dr;
}
