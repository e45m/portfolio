// Croquis vectoriales de secciones, plantas y cortes de elementos de concreto reforzado (mm). Compartido por despiece y croquis.
import { Drawing, Layer } from '../draw/drawing.js';
import { BARS } from './strip.js';
import { tn } from './stair-draw.js';

export { tn };
export const dl = (mm, cm) => (cm ? tn(mm / 10, 1) : tn(mm / 1000, 3));
// idx 0 = #3 … 7 = #10 → diámetro [mm]
export const barDbIdx = (idx) => BARS[Math.max(0, Math.min(7, idx)) + 1].db;
export function nameOfDb(db) {
  let best = 0, bd = 1e9;
  BARS.forEach((b, i) => { if (Math.abs(b.db - db) < bd) { bd = Math.abs(b.db - db); best = i; } });
  return BARS[best].name;
}
export const barAreaMm2 = (db) => (Math.PI / 4) * db * db;
export const barMassKgM = (db) => barAreaMm2(db) * 7.85e-3;       // acero 7850 kg/m³

// Esquinas redondeadas (radio al eje) con curvas de Bézier cuadráticas
export function roundedPolyline(v, rc, seg = 6) {
  if (v.length < 3) return v.map((p) => ({ ...p }));
  const out = [{ ...v[0] }];
  for (let i = 1; i + 1 < v.length; i++) {
    const a = v[i - 1], b = v[i], c = v[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (l1 < 1e-9 || l2 < 1e-9) { out.push({ ...b }); continue; }
    const d1 = { x: (b.x - a.x) / l1, y: (b.y - a.y) / l1 }, d2 = { x: (c.x - b.x) / l2, y: (c.y - b.y) / l2 };
    const th = Math.acos(Math.max(-1, Math.min(1, d1.x * d2.x + d1.y * d2.y)));
    const t = Math.min(rc * Math.tan(th / 2), Math.min(l1, l2) * 0.999);
    const p1 = { x: b.x - d1.x * t, y: b.y - d1.y * t }, p2 = { x: b.x + d2.x * t, y: b.y + d2.y * t };
    for (let k = 0; k <= seg; k++) {
      const u = k / seg, w = 1 - u;
      out.push({ x: w * w * p1.x + 2 * w * u * b.x + u * u * p2.x, y: w * w * p1.y + 2 * w * u * b.y + u * u * p2.y });
    }
  }
  out.push({ ...v[v.length - 1] });
  return out;
}

// ---- Columna rectangular: { b, h, rec, ds, nb, nh, db, cm }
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
    d.dimH(o.x, o.x + c.b, o.y, -1.6 * th, 'b = ' + dl(c.b, c.cm), th);
    d.dimV(o.y, o.y + c.h, o.x, -1.6 * th, 'h = ' + dl(c.h, c.cm), th);
    const n = 2 * nb + 2 * nh - 4;
    d.text({ x: o.x + c.b / 2, y: o.y - 4.2 * th }, `${n} ${nameOfDb(c.db)}  (${nb} en b, ${nh} en h)`, th, Layer.Rebar);
    d.text({ x: o.x + c.b / 2, y: o.y - 5.6 * th }, `Estribo ${nameOfDb(c.ds)}, recubrimiento libre ${tn(c.rec / (c.cm ? 10 : 1), 1)}${c.cm ? ' cm' : ' mm'}`, th, Layer.Stirrup);
  }
}

// ---- Viga: { bw, h, rec, ds, nBot, dbBot, nTop, dbTop, cm }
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
    d.dimH(o.x, o.x + s.bw, o.y, -1.6 * th, 'bw = ' + dl(s.bw, s.cm), th);
    d.dimV(o.y, o.y + s.h, o.x, -1.6 * th, 'h = ' + dl(s.h, s.cm), th);
    d.text({ x: o.x + s.bw / 2, y: o.y - 4.2 * th }, `Inf.: ${s.nBot} ${nameOfDb(s.dbBot)}   Sup.: ${s.nTop} ${nameOfDb(s.dbTop)}`, th, Layer.Rebar);
    d.text({ x: o.x + s.bw / 2, y: o.y - 5.6 * th }, `Estribo ${nameOfDb(s.ds)}, rec. libre ${tn(s.rec / (s.cm ? 10 : 1), 1)}${s.cm ? ' cm' : ' mm'}`, th, Layer.Stirrup);
  }
}

// ---- Zapata: { B, L, h, rec, cx, cy, colPos, dbx, sbx, dby, sby, nd, dbd, lap }
export const defaultFoot = () => ({ B: 1100, L: 1100, h: 400, rec: 75, cx: 400, cy: 400, colPos: 0, dbx: 15.9, sbx: 150, dby: 15.9, sby: 150, nd: 4, dbd: 15.9, lap: 600 });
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
  d.dimH(o.x, o.x + g.B, o.y, -4 * th, 'B = ' + tn(g.B / 1000, 3) + ' m', th);
  d.dimV(o.y, o.y + g.L, o.x, -4.2 * th, 'L = ' + tn(g.L / 1000, 3) + ' m', th);
  const x = o.x + g.B + 3.4 * th, y = o.y + g.L * 0.72;
  d.text({ x, y }, 'Barras X:', th, Layer.Rebar, 'l'); d.text({ x, y: y - 1.4 * th }, barLabel(nx, g.dbx, g.sbx), th, Layer.Rebar, 'l');
  d.text({ x, y: y - 3.2 * th }, 'Barras Y:', th, Layer.Stirrup, 'l'); d.text({ x, y: y - 4.6 * th }, barLabel(ny, g.dby, g.sby), th, Layer.Stirrup, 'l');
  d.text({ x, y: y - 6.6 * th }, '- - cortante (d de la cara)', th * 0.9, Layer.Axis, 'l');
  d.text({ x, y: y - 8 * th }, '- - punzonamiento (d/2)', th * 0.9, Layer.Axis, 'l');
}

export function footingSection(d, g, dirX, o, th, dd, qmax, qmin, pressure) {
  const len = dirX ? g.B : g.L, col = dirX ? g.cx : g.cy, c0 = dirX ? colX0(g) : colY0(g);
  const lineDb = dirX ? g.dbx : g.dby, dotDb = dirX ? g.dby : g.dbx, dotS = dirX ? g.sby : g.sbx;
  const yLine = dirX ? g.rec + g.dby + g.dbx / 2 : g.rec + g.dby / 2, yDot = dirX ? g.rec + g.dby / 2 : g.rec + g.dby + g.dbx / 2;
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
  d.text({ x: o.x + c0 - dd, y: o.y + g.h + 1.5 * th }, 'Vu', th * 0.9, Layer.Axis); d.text({ x: o.x + c0 + col + dd, y: o.y + g.h + 1.5 * th }, 'Vu', th * 0.9, Layer.Axis);
  d.line({ x: o.x + c0, y: o.y - 0.5 * th }, { x: o.x + c0, y: o.y + g.h }, Layer.Axis);
  d.line({ x: o.x + c0 + col, y: o.y - 0.5 * th }, { x: o.x + c0 + col, y: o.y + g.h }, Layer.Axis);
  d.text({ x: o.x + c0, y: o.y - 1.5 * th }, 'Mu', th * 0.9, Layer.Axis); d.text({ x: o.x + c0 + col, y: o.y - 1.5 * th }, 'Mu', th * 0.9, Layer.Axis);
  const topY = g.h + stub;
  d.dimH(o.x, o.x + len, o.y + topY, 0, (dirX ? 'B = ' : 'L = ') + tn(len / 1000, 3) + ' m', th);
  d.dimH(o.x + c0, o.x + c0 + col, o.y + topY, 3.6 * th, (dirX ? 'x = ' : 'y = ') + tn(col / 1000, 2) + ' m', th);
  d.dimV(o.y, o.y + g.h, o.x + len, 2 * th, 'h = ' + tn(g.h / 1000, 2) + ' m', th);
  d.dimV(o.y + g.h - dd, o.y + g.h, o.x, -2 * th, 'd = ' + tn(dd / 1000, 3), th);
  d.text({ x: o.x + len / 2, y: o.y + g.h + stub + 7.8 * th }, dirX ? 'CORTE X-X' : 'CORTE Y-Y', th * 1.2, Layer.Text);
  const gy = -2.8 * th;
  if (pressure && qmax > 0) {
    const sc = Math.max(0.8 * g.h, 4 * th) / qmax, y0 = o.y + gy, qL = qmax, qR = Math.max(qmin, 0);
    d.polyline([{ x: o.x, y: y0 }, { x: o.x + len, y: y0 }, { x: o.x + len, y: y0 - qR * sc }, { x: o.x, y: y0 - qL * sc }], Layer.Soil, true);
    for (let k = 0; k <= 6; k++) {
      const x = o.x + (len * k) / 6, q = qL + ((qR - qL) * k) / 6;
      d.line({ x, y: y0 - q * sc }, { x, y: y0 }, Layer.Soil);
      d.line({ x, y: y0 }, { x: x - th * 0.35, y: y0 - th * 0.8 }, Layer.Soil); d.line({ x, y: y0 }, { x: x + th * 0.35, y: y0 - th * 0.8 }, Layer.Soil);
    }
    d.text({ x: o.x - 0.6 * th, y: y0 - (qL * sc) / 2 }, 'qmax = ' + tn(qmax, 1), th, Layer.Soil, 'r');
    d.text({ x: o.x + len + 0.6 * th, y: y0 - Math.max((qR * sc) / 2, 0.9 * th) }, 'qmin = ' + tn(qmin, 1), th, Layer.Soil, 'l');
    d.text({ x: o.x + len / 2, y: y0 - Math.max(qL, qR) * sc - 1.6 * th }, 'Presión del suelo (kN/m²)', th * 0.9, Layer.Soil);
  } else d.line({ x: o.x - 2 * th, y: o.y }, { x: o.x + len + 2 * th, y: o.y }, Layer.Soil);
}
export { Drawing };
