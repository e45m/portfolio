// Croquis de zapatas: planta, cortes X-X / Y-Y, secciones críticas y presión del suelo (mm de modelo).
import { Drawing, Layer } from '../../core/draw/drawing.js';
import { BARS } from '../../core/rc/strip.js';
import { tn } from '../../core/rc/stair-draw.js';

export const nameOfDb = (db) => BARS.reduce((b, x) => (Math.abs(x.db - db) < Math.abs(b.db - db) ? x : b)).name;
export const colX0 = (g) => (g.colPos === 0 ? (g.B - g.cx) / 2 : 0);
export const colY0 = (g) => (g.colPos === 2 ? 0 : (g.L - g.cy) / 2);
export const footBarCount = (len, rec, s) => Math.max(1, Math.floor((len - 2 * rec) / Math.max(s, 1) + 1e-9) + 1);
const barLabel = (n, db, s) => `${n} ${nameOfDb(db)} c/${tn(s / 1000, 3)} m`;

export function footingPlan(d, g, o, th, dX, dY) {
  d.rect({ x: o.x, y: o.y }, { x: o.x + g.B, y: o.y + g.L }, Layer.Concrete);
  const nx = footBarCount(g.L, g.rec, g.sbx), ny = footBarCount(g.B, g.rec, g.sby);
  const offY = (g.L - 2 * g.rec - (nx - 1) * g.sbx) / 2, offX = (g.B - 2 * g.rec - (ny - 1) * g.sby) / 2;
  const stepX = Math.max(1, Math.floor(nx / 40)), stepY = Math.max(1, Math.floor(ny / 40));
  for (let i = 0; i < nx; i += stepX) { const y = o.y + g.rec + Math.max(0, offY) + i * g.sbx; d.line({ x: o.x + g.rec, y }, { x: o.x + g.B - g.rec, y }, Layer.Rebar); }
  for (let i = 0; i < ny; i += stepY) { const x = o.x + g.rec + Math.max(0, offX) + i * g.sby; d.line({ x, y: o.y + g.rec }, { x, y: o.y + g.L - g.rec }, Layer.Stirrup); }
  const cx0 = o.x + colX0(g), cy0 = o.y + colY0(g);
  d.rect({ x: cx0, y: cy0 }, { x: cx0 + g.cx, y: cy0 + g.cy }, Layer.Concrete, true);
  d.text({ x: cx0 + g.cx / 2, y: cy0 + g.cy * 0.22 }, `col. ${tn(g.cx / 1000, 2)}×${tn(g.cy / 1000, 2)}`, th * 0.8, Layer.Text);
  const dm = (dX + dY) / 2;
  d.rect({ x: cx0 - dm / 2, y: cy0 - dm / 2 }, { x: cx0 + g.cx + dm / 2, y: cy0 + g.cy + dm / 2 }, Layer.Axis);
  const xs0 = cx0 - dX, xs1 = cx0 + g.cx + dX, ys0 = cy0 - dY, ys1 = cy0 + g.cy + dY;
  if (xs0 > o.x) d.line({ x: xs0, y: o.y }, { x: xs0, y: o.y + g.L }, Layer.Axis);
  if (xs1 < o.x + g.B) d.line({ x: xs1, y: o.y }, { x: xs1, y: o.y + g.L }, Layer.Axis);
  if (ys0 > o.y) d.line({ x: o.x, y: ys0 }, { x: o.x + g.B, y: ys0 }, Layer.Axis);
  if (ys1 < o.y + g.L) d.line({ x: o.x, y: ys1 }, { x: o.x + g.B, y: ys1 }, Layer.Axis);
  const my = o.y + g.L / 2, mx = o.x + g.B / 2;
  d.line({ x: o.x - 1.2 * th, y: my }, { x: o.x + g.B + 1.2 * th, y: my }, Layer.Dim);
  d.line({ x: mx, y: o.y - 1.2 * th }, { x: mx, y: o.y + g.L + 1.2 * th }, Layer.Dim);
  d.text({ x: o.x - 2 * th, y: my }, 'X', th, Layer.Dim); d.text({ x: o.x + g.B + 2 * th, y: my }, 'X', th, Layer.Dim);
  d.text({ x: mx, y: o.y - 2 * th }, 'Y', th, Layer.Dim); d.text({ x: mx, y: o.y + g.L + 2 * th }, 'Y', th, Layer.Dim);
  if (g.colPos !== 0) {
    d.line({ x: o.x - 0.5 * th, y: o.y - 0.6 * th }, { x: o.x - 0.5 * th, y: o.y + g.L + 0.6 * th }, Layer.Soil);
    d.text({ x: o.x - 0.8 * th, y: o.y + g.L + 3.2 * th }, 'lindero', th * 0.9, Layer.Soil, 'l');
  }
  d.dimH(o.x, o.x + g.B, o.y, -4 * th, `B = ${tn(g.B / 1000, 3)} m`, th);
  d.dimV(o.y, o.y + g.L, o.x, -4.2 * th, `L = ${tn(g.L / 1000, 3)} m`, th);
  const tx = o.x + g.B + 3.4 * th, ty = o.y + g.L * 0.72;
  d.text({ x: tx, y: ty }, 'Barras X:', th, Layer.Rebar, 'l');
  d.text({ x: tx, y: ty - 1.4 * th }, barLabel(nx, g.dbx, g.sbx), th, Layer.Rebar, 'l');
  d.text({ x: tx, y: ty - 3.2 * th }, 'Barras Y:', th, Layer.Stirrup, 'l');
  d.text({ x: tx, y: ty - 4.6 * th }, barLabel(ny, g.dby, g.sby), th, Layer.Stirrup, 'l');
  d.text({ x: tx, y: ty - 6.6 * th }, '- - cortante (d de la cara)', th * 0.9, Layer.Axis, 'l');
  d.text({ x: tx, y: ty - 8 * th }, '- - punzonamiento (d/2)', th * 0.9, Layer.Axis, 'l');
}

export function footingSection(d, g, dirX, o, th, dd, qmax, qmin, pressure) {
  const len = dirX ? g.B : g.L, col = dirX ? g.cx : g.cy, c0 = dirX ? colX0(g) : colY0(g);
  const lineDb = dirX ? g.dbx : g.dby, dotDb = dirX ? g.dby : g.dbx, dotS = dirX ? g.sby : g.sbx;
  const yLine = dirX ? g.rec + g.dby + g.dbx / 2 : g.rec + g.dby / 2;
  const yDot = dirX ? g.rec + g.dby / 2 : g.rec + g.dby + g.dbx / 2;
  const stub = Math.max(1 * g.h, 4 * th);
  d.rect({ x: o.x, y: o.y }, { x: o.x + len, y: o.y + g.h }, Layer.Concrete, true);
  d.rect({ x: o.x + c0, y: o.y + g.h }, { x: o.x + c0 + col, y: o.y + g.h + stub }, Layer.Concrete, true);
  const leg = Math.min(12 * lineDb, g.h - g.rec - yLine - lineDb / 2), xe = g.rec + lineDb / 2;
  d.polyline([{ x: o.x + xe, y: o.y + yLine + leg }, { x: o.x + xe, y: o.y + yLine }, { x: o.x + len - xe, y: o.y + yLine }, { x: o.x + len - xe, y: o.y + yLine + leg }], Layer.Rebar);
  const n = footBarCount(len, g.rec, dotS), off = Math.max(0, (len - 2 * g.rec - (n - 1) * dotS) / 2), step = Math.max(1, Math.floor(n / 30));
  for (let i = 0; i < n; i += step) d.circle({ x: o.x + g.rec + off + i * dotS, y: o.y + yDot }, dotDb / 2, Layer.Stirrup, true);
  if (g.nd > 0) {
    const xi = 50 + g.dbd / 2, top = g.h + g.lap, base = Math.max(g.rec + g.dbd / 2, Math.max(yLine, yDot) + Math.max(lineDb, dotDb) / 2 + g.dbd / 2);
    const foot = Math.min(12 * g.dbd, col / 2 - xi);
    for (let s = 0; s < 2; s++) {
      const x = s === 0 ? c0 + xi : c0 + col - xi, dir = s === 0 ? 1 : -1;
      d.polyline([{ x: o.x + x + dir * foot, y: o.y + base }, { x: o.x + x, y: o.y + base }, { x: o.x + x, y: o.y + Math.min(top, g.h + stub * 0.95) }], Layer.Rebar);
    }
    d.text({ x: o.x + c0 + col + 0.9 * th, y: o.y + g.h + stub * 0.5 }, `${g.nd} ${nameOfDb(g.dbd)} arranque`, th * 0.85, Layer.Rebar, 'l');
  }
  d.line({ x: o.x + c0 - dd, y: o.y - 0.5 * th }, { x: o.x + c0 - dd, y: o.y + g.h + 0.5 * th }, Layer.Axis);
  d.line({ x: o.x + c0 + col + dd, y: o.y - 0.5 * th }, { x: o.x + c0 + col + dd, y: o.y + g.h + 0.5 * th }, Layer.Axis);
  d.text({ x: o.x + c0 - dd, y: o.y + g.h + 1.5 * th }, 'Vu', th * 0.9, Layer.Axis);
  d.text({ x: o.x + c0 + col + dd, y: o.y + g.h + 1.5 * th }, 'Vu', th * 0.9, Layer.Axis);
  d.line({ x: o.x + c0, y: o.y - 0.5 * th }, { x: o.x + c0, y: o.y + g.h }, Layer.Axis);
  d.line({ x: o.x + c0 + col, y: o.y - 0.5 * th }, { x: o.x + c0 + col, y: o.y + g.h }, Layer.Axis);
  d.text({ x: o.x + c0, y: o.y - 1.5 * th }, 'Mu', th * 0.9, Layer.Axis);
  d.text({ x: o.x + c0 + col, y: o.y - 1.5 * th }, 'Mu', th * 0.9, Layer.Axis);
  const top = g.h + stub;
  d.dimH(o.x, o.x + len, o.y + top, 0, `${dirX ? 'B' : 'L'} = ${tn(len / 1000, 3)} m`, th);
  d.dimH(o.x + c0, o.x + c0 + col, o.y + top, 3.6 * th, `${dirX ? 'x' : 'y'} = ${tn(col / 1000, 2)} m`, th);
  d.dimV(o.y, o.y + g.h, o.x + len, 2 * th, `h = ${tn(g.h / 1000, 2)} m`, th);
  d.dimV(o.y + g.h - dd, o.y + g.h, o.x, -2 * th, `d = ${tn(dd / 1000, 3)}`, th);
  d.text({ x: o.x + len / 2, y: o.y + g.h + stub + 7.8 * th }, dirX ? 'CORTE X-X' : 'CORTE Y-Y', th * 1.2, Layer.Text);
  const gy = -2.8 * th;
  if (pressure && qmax > 0) {
    const sc = Math.max(0.8 * g.h, 4 * th) / qmax, y0 = o.y + gy, qL = qmax, qR = Math.max(qmin, 0);
    d.polyline([{ x: o.x, y: y0 }, { x: o.x + len, y: y0 }, { x: o.x + len, y: y0 - qR * sc }, { x: o.x, y: y0 - qL * sc }], Layer.Soil, true);
    for (let k = 0; k <= 6; k++) {
      const x = o.x + (len * k) / 6, q = qL + ((qR - qL) * k) / 6;
      d.line({ x, y: y0 - q * sc }, { x, y: y0 }, Layer.Soil);
      d.line({ x, y: y0 }, { x: x - th * 0.35, y: y0 - th * 0.8 }, Layer.Soil);
      d.line({ x, y: y0 }, { x: x + th * 0.35, y: y0 - th * 0.8 }, Layer.Soil);
    }
    d.text({ x: o.x - 0.6 * th, y: y0 - (qL * sc) / 2 }, `qmax = ${tn(qmax, 1)}`, th, Layer.Soil, 'r');
    d.text({ x: o.x + len + 0.6 * th, y: y0 - Math.max((qR * sc) / 2, 0.9 * th) }, `qmin = ${tn(qmin, 1)}`, th, Layer.Soil, 'l');
    d.text({ x: o.x + len / 2, y: y0 - Math.max(qL, qR) * sc - 1.6 * th }, 'Presión del suelo (kN/m²)', th * 0.9, Layer.Soil);
  } else d.line({ x: o.x - 2 * th, y: o.y }, { x: o.x + len + 2 * th, y: o.y }, Layer.Soil);
}

// g: FootGeom en mm; s = { dX, dY (mm), qmaxX, qminX, qmaxY, qminY (kN/m²), pressure }
export function sketchFooting(g, s) {
  const th = Math.max(14, Math.sqrt(g.B * g.L) / 20), pressure = s.pressure !== false;
  const plan = new Drawing(), sx = new Drawing(), sy = new Drawing(), all = new Drawing();
  footingPlan(plan, g, { x: 0, y: 0 }, th, s.dX, s.dY);
  footingSection(sx, g, true, { x: 0, y: 0 }, th, s.dX, s.qmaxX, s.qminX, pressure);
  footingSection(sy, g, false, { x: 0, y: 0 }, th, s.dY, s.qmaxY, s.qminY, pressure);
  all.append(plan, 0, 0);
  const pb = plan.bounds(), gap = 3 * th;
  let b = sx.bounds();
  const dyx = pb.y0 - gap - b.y1;
  all.append(sx, 0, dyx);
  const xlo = b.y0 + dyx;
  b = sy.bounds();
  if (g.B > 1.7 * g.L) all.append(sy, 0, xlo - gap - b.y1);
  else all.append(sy, pb.x1 + gap - b.x0, pb.y1 - b.y1);
  return all;
}
