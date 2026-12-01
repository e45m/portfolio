// Croquis de sección de viga y diagrama de deformaciones / bloque de esfuerzos (mm).
import { Drawing, Layer } from '../../core/draw/drawing.js';
import { BARS, barDb, barAreaMm2 } from '../../core/rc/strip.js';

export const tn = (v, dec = 1) => { let s = Number(v).toFixed(dec); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; };
export const nameOfDb = (db) => BARS.reduce((b, x) => (Math.abs(x.db - db) < Math.abs(b.db - db) ? x : b)).name;
const g4 = (v) => Number(Number(v).toPrecision(4)).toString();
const dl = (mm, cm) => (cm ? tn(mm / 10, 1) : tn(mm / 1000, 3));

// s = { bw, h, rec, ds, nBot, dbBot, nTop, dbTop, cm }
export function beamSection(d, s, o, th, dims = true) {
  d.rect({ x: o.x, y: o.y }, { x: o.x + s.bw, y: o.y + s.h }, Layer.Concrete, true);
  const s0 = s.rec + s.ds / 2;
  d.polyline([{ x: o.x + s0, y: o.y + s0 }, { x: o.x + s.bw - s0, y: o.y + s0 }, { x: o.x + s.bw - s0, y: o.y + s.h - s0 }, { x: o.x + s0, y: o.y + s.h - s0 }], Layer.Stirrup, true);
  const h135 = Math.max(6 * s.ds, 75) * 0.7;
  d.line({ x: o.x + s0, y: o.y + s.h - s0 }, { x: o.x + s0 + h135, y: o.y + s.h - s0 - h135 }, Layer.Stirrup);
  const row = (n, db, bottom) => {
    const xa = o.x + s.rec + s.ds + db / 2, xb = o.x + s.bw - s.rec - s.ds - db / 2, pitch = db + Math.max(25, db);
    const perLayer = Math.max(1, Math.floor((xb - xa) / pitch) + 1);
    let left = n, layer = 0;
    while (left > 0) {
      const m = Math.min(left, perLayer);
      const y = bottom ? o.y + s.rec + s.ds + db / 2 + layer * pitch : o.y + s.h - s.rec - s.ds - db / 2 - layer * pitch;
      for (let i = 0; i < m; i++) d.circle({ x: m === 1 ? (xa + xb) / 2 : xa + ((xb - xa) * i) / (m - 1), y }, db / 2, Layer.Rebar, true);
      left -= m; layer++;
    }
  };
  row(s.nBot, s.dbBot, true); row(s.nTop, s.dbTop, false);
  if (dims) {
    d.dimH(o.x, o.x + s.bw, o.y, -1.6 * th, `bw = ${dl(s.bw, s.cm)}`, th);
    d.dimV(o.y, o.y + s.h, o.x, -1.6 * th, `h = ${dl(s.h, s.cm)}`, th);
    d.text({ x: o.x + s.bw / 2, y: o.y - 4.2 * th }, `Inf.: ${s.nBot} ${nameOfDb(s.dbBot)}   Sup.: ${s.nTop} ${nameOfDb(s.dbTop)}`, th, Layer.Rebar);
    d.text({ x: o.x + s.bw / 2, y: o.y - 5.6 * th }, `Estribo ${nameOfDb(s.ds)}, rec. libre ${tn(s.rec / (s.cm ? 10 : 1), 1)}${s.cm ? ' cm' : ' mm'}`, th, Layer.Stirrup);
  }
}
// w = { h, d, c, a, epsS, epsCu, tensionBottom, bw, fcText, tText }
export function whitneyDiagram(d, w, o, th) {
  const Y = (t) => (w.tensionBottom ? o.y + w.h - t : o.y + t), sgn = w.tensionBottom ? 1 : -1;
  const wcu = Math.max(0.55 * w.bw, 4.2 * th), xdim = o.x + 5.6 * th, wmax = 1.1 * wcu, xa = xdim + 1.6 * th + wmax;
  d.dimV(Math.min(Y(0), Y(w.d)), Math.max(Y(0), Y(w.d)), xdim, 0, `d = ${tn(w.d / 10, 1)}`, th);
  d.text({ x: xa + wcu / 2, y: Y(0) + sgn * 2.6 * th }, 'Deformaciones (cm)', th, Layer.Text);
  d.text({ x: xa + wcu / 2, y: Y(0) + sgn * 1.2 * th }, `εcu = ${g4(w.epsCu)}`, th, Layer.Dim);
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
// f = { bw, h, d, rec, ds, nTens, dbTens, tensionBottom, nOther, dbOther, a, c, epsS, fcText, tText, title, line1, line2 } (mm)
export function flexSketch(f) {
  const d = new Drawing(), th = Math.max(14, Math.max(f.h / 12, f.bw / 8));
  const bs = { bw: f.bw, h: f.h, rec: f.rec, ds: f.ds, cm: true,
    nBot: f.tensionBottom ? f.nTens : f.nOther, dbBot: f.tensionBottom ? f.dbTens : f.dbOther, nTop: f.tensionBottom ? f.nOther : f.nTens, dbTop: f.tensionBottom ? f.dbOther : f.dbTens };
  beamSection(d, bs, { x: 0, y: 0 }, th);
  whitneyDiagram(d, { h: f.h, d: f.d, c: f.c, a: f.a, epsS: f.epsS, epsCu: 0.003, tensionBottom: f.tensionBottom, bw: f.bw, fcText: f.fcText, tText: f.tText }, { x: f.bw + 5 * th, y: 0 }, th);
  d.text({ x: f.bw / 2, y: f.h + 5 * th }, f.title, th * 1.1, Layer.Text, 'l');
  d.text({ x: f.bw / 2, y: -7.2 * th }, f.line1, th, Layer.Rebar, 'l');
  d.text({ x: f.bw / 2, y: -8.7 * th }, f.line2, th, Layer.Stirrup, 'l');
  return d;
}
export { barDb, barAreaMm2 };
