// Despiece básico de refuerzo: barras (marcas), longitudes de corte, cuadro de despiece y dibujo (exportable a DXF).
// Las funciones detail* reciben un objeto en mm con índices de barra (0 = #3 … 7 = #10), como el núcleo del programa de escritorio.
// run(type, params) y defaults(type) trabajan con las unidades del formulario (m) y devuelven/aceptan el mismo formato del handoff.
import { Drawing, Layer } from '../../core/draw/drawing.js';
import { stairOutline } from '../../core/rc/stair-draw.js';
import { barDbIdx, nameOfDb, barMassKgM, roundedPolyline, tn, beamSection, colRectSection, footingPlan, footingSection, footBarCount, defaultFoot } from '../../core/rc/rebar-sketch.js';

// Radio de doblez al eje (mm): interior 6db (#3–#8), 8db (#9–#10), 4db en estribos ≤ #5
export function bendRadius(db, stirrup) {
  const rin = stirrup && db <= 16 ? 2 * db : db <= 25.5 ? 3 * db : 4 * db;
  return rin + db / 2;
}
// Longitud desarrollada de un eje poligonal con doblez de radio rc en cada vértice interior
export function developedLength(v, rc) {
  let len = 0;
  for (let i = 0; i + 1 < v.length; i++) len += Math.hypot(v[i + 1].x - v[i].x, v[i + 1].y - v[i].y);
  for (let i = 1; i + 1 < v.length; i++) {
    const a = v[i - 1], b = v[i], c = v[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (l1 < 1e-9 || l2 < 1e-9) continue;
    const dot = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / (l1 * l2);
    const th = Math.acos(Math.max(-1, Math.min(1, dot)));
    len -= 2 * rc * Math.tan(th / 2) - th * rc;
  }
  return len;
}

export function makeMark(mk, desc, qty, db, path, stirrup) {
  const m = { mark: mk, desc, qty, db, path, stirrup, cut: 0 };
  m.cut = Math.ceil(developedLength(path, bendRadius(db, stirrup)) / 10 - 1e-9) * 10;
  return m;
}
export const markTotalM = (m) => (m.qty * m.cut) / 1000;
export const markMassKg = (m) => markTotalM(m) * barMassKgM(m.db);
export function markDims(m) {
  const s = [];
  for (let i = 0; i + 1 < m.path.length; i++) s.push(tn(Math.hypot(m.path[i + 1].x - m.path[i].x, m.path[i + 1].y - m.path[i].y) / 1000, 2));
  return s.join('+');
}
export const totalMassKg = (r) => r.marks.reduce((s, m) => s + markMassKg(m), 0);
export const totalLengthM = (r) => r.marks.reduce((s, m) => s + markTotalM(m), 0);

// Estribo cerrado con ganchos de 135° (eje) de bc × hc [mm], esquina del gancho arriba a la izquierda
export function stirrupPath(bc, hc, db, x0, y0) {
  const rc = bendRadius(db, true), ext = Math.max(6 * db, 75), t = rc * Math.tan((67.5 * Math.PI) / 180), k = 0.70710678;
  const V = { x: x0, y: y0 + hc }, q = { x: V.x + k * (t + ext), y: V.y - k * (t + ext) };
  return [{ ...q }, V, { x: x0 + bc, y: y0 + hc }, { x: x0 + bc, y: y0 }, { x: x0, y: y0 }, { ...V }, { ...q }];
}
function zonePositions(len, s1, s2, zone, first) {
  const p = [];
  for (let x = first; x < len / 2 - 1e-6; x += x < zone ? s1 : s2) p.push(x);
  return p;
}
const newResult = () => ({ marks: [], dwg: new Drawing(), warn: [], th: 20 });
const P = (x, y) => ({ x, y });

// ============================================================================ Viga
export function detailBeam(inp) {
  const a = { L: 4000, ap: 400, bw: 300, h: 500, rec: 40, n1: 3, i1: 2, n2: 2, i2: 1, n3: 2, i3: 2, Lb: 1000, is: 0, s1: 100, s2: 200, zs: 1000, ...inp };
  const r = newResult(), Lt = a.L + 2 * a.ap, h = a.h, th = Math.max(14, Lt / 75);
  r.th = th;
  const ds = barDbIdx(a.is), d1 = barDbIdx(a.i1), d2 = barDbIdx(a.i2), d3 = barDbIdx(a.i3);
  const yb = a.rec + ds + d1 / 2, yt = h - (a.rec + ds + d2 / 2), yt3 = h - (a.rec + ds + d3 / 2);
  const rc1 = bendRadius(d1, false), rc2 = bendRadius(d2, false), rc3 = bendRadius(d3, false);
  const e1 = 12 * d1, e2 = 12 * d2, e3 = 12 * d3;
  const chk = (nm, yv, rc, ext, up) => {
    const reach = up ? yv + rc + ext : h - yv + rc + ext;
    if (reach > h - a.rec - ds) r.warn.push(`El gancho de ${nm} (12db) no cabe en la altura h.`);
  };
  chk('las barras inferiores', yb, rc1, e1, true); chk('las barras superiores', yt, rc2, e2, false); chk('los bastones', yt3, rc3, e3, false);
  const xe1 = a.rec + d1 / 2, xe2 = a.rec + d2 / 2, xe3 = a.rec + d3 / 2;
  r.marks.push(makeMark(1, 'Inferior recta con ganchos 90° a ambos lados', a.n1, d1, [P(xe1, yb + rc1 + e1), P(xe1, yb), P(Lt - xe1, yb), P(Lt - xe1, yb + rc1 + e1)], false));
  r.marks.push(makeMark(2, 'Superior corrida con ganchos 90° a ambos lados', a.n2, d2, [P(xe2, yt - rc2 - e2), P(xe2, yt), P(Lt - xe2, yt), P(Lt - xe2, yt - rc2 - e2)], false));
  if (a.n3 > 0) r.marks.push(makeMark(3, 'Bastón en apoyo, gancho 90° y extremo recto', 2 * a.n3, d3, [P(xe3, yt3 - rc3 - e3), P(xe3, yt3), P(a.ap + a.Lb, yt3)], false));
  const bc = a.bw - 2 * a.rec - ds, hc = h - 2 * a.rec - ds, pos = zonePositions(a.L, a.s1, a.s2, a.zs, 50);
  const mkS = a.n3 > 0 ? 4 : 3;
  r.marks.push(makeMark(mkS, 'Estribo cerrado con ganchos 135°', 2 * pos.length, ds, stirrupPath(bc, hc, ds, 0, 0), true));
  if (a.L / 2 > 0 && a.bw - 2 * a.rec - 2 * ds - d1 < 0) r.warn.push('El ancho bw es insuficiente para el recubrimiento y el estribo.');
  {
    const xa = a.rec + ds + d1 / 2, xb = a.bw - a.rec - ds - d1 / 2;
    const clear = a.n1 > 1 ? (xb - xa) / (a.n1 - 1) - d1 : 1e9;
    if (clear < Math.max(25, d1)) r.warn.push('Separación libre entre barras inferiores menor que max(db, 25 mm): se requieren dos capas.');
    const topN = a.n2 + a.n3, clearT = topN > 1 ? (xb - xa) / (topN - 1) - Math.max(d2, d3) : 1e9;
    if (clearT < Math.max(25, Math.max(d2, d3))) r.warn.push('Separación libre entre barras superiores en el apoyo menor que max(db, 25 mm).');
  }
  const d = r.dwg;
  d.rect(P(0, -0.7 * h), P(a.ap, 1.7 * h), Layer.Concrete, true);
  d.rect(P(Lt - a.ap, -0.7 * h), P(Lt, 1.7 * h), Layer.Concrete, true);
  d.rect(P(a.ap, 0), P(Lt - a.ap, h), Layer.Concrete, true);
  for (const m of r.marks) if (!m.stirrup) {
    d.polyline(roundedPolyline(m.path, bendRadius(m.db, false)), Layer.Rebar);
    if (m.mark === 3) d.polyline(roundedPolyline(m.path.map((p) => P(Lt - p.x, p.y)), bendRadius(m.db, false)), Layer.Rebar);
  }
  for (const p of pos) {
    d.line(P(a.ap + p, a.rec), P(a.ap + p, h - a.rec), Layer.Stirrup);
    d.line(P(Lt - a.ap - p, a.rec), P(Lt - a.ap - p, h - a.rec), Layer.Stirrup);
  }
  d.text(P(Lt / 2, yb - 2 * th), `Mk1: ${a.n1} ${nameOfDb(d1)}`, th, Layer.Rebar);
  d.text(P(Lt / 2, yt + 2 * th), `Mk2: ${a.n2} ${nameOfDb(d2)}`, th, Layer.Rebar);
  if (a.n3 > 0) d.text(P(a.ap + a.Lb / 2, yt3 + 4 * th), `Mk3: ${a.n3} ${nameOfDb(d3)} por apoyo`, th, Layer.Rebar);
  d.text(P(Lt / 2, h / 2), `Mk${mkS}: ${nameOfDb(ds)} c/${tn(a.s1 / 1000, 2)} (apoyos) · c/${tn(a.s2 / 1000, 2)} (centro)`, th, Layer.Stirrup);
  d.dimH(0, Lt, 1.7 * h, 2 * th, `Longitud total = ${tn(Lt / 1000, 2)} m`, th);
  d.dimH(a.ap, Lt - a.ap, 0, -2.2 * th, `Luz libre = ${tn(a.L / 1000, 2)} m`, th);
  d.dimH(a.ap, a.ap + Math.min(a.zs, a.L / 2), -0.7 * h - th, 0, `zona de apoyo ${tn(a.zs / 1000, 2)} m`, th * 0.9);
  d.dimV(0, h, 0, -2 * th, `h = ${tn(h / 1000, 2)}`, th);
  if (a.n3 > 0) d.dimH(a.ap, a.ap + a.Lb, h, 1.6 * th, `Lb = ${tn(a.Lb / 1000, 2)} m`, th * 0.9);
  const secW = a.bw, gapY = -0.7 * h - 6 * th, ks = Math.max(1, (0.11 * Lt) / a.bw), secY = gapY - h * ks - 8 * th;
  const s1 = { bw: a.bw, h, rec: a.rec, ds, nBot: a.n1, dbBot: d1, nTop: a.n2 + a.n3, dbTop: Math.max(d2, d3) }, s2 = { ...s1, nTop: a.n2, dbTop: d2 };
  const x1 = Lt * 0.5 - secW * ks - 6 * th, x2 = Lt * 0.5 + 6 * th;
  { const A = new Drawing(), B = new Drawing(); beamSection(A, s1, P(0, 0), th / ks); beamSection(B, s2, P(0, 0), th / ks); d.append(A, x1, secY, ks); d.append(B, x2, secY, ks); }
  d.text(P(x1 + (secW * ks) / 2, secY + h * ks + 2 * th), 'SECCIÓN 1-1 (apoyo)', th, Layer.Text);
  d.text(P(x2 + (secW * ks) / 2, secY + h * ks + 2 * th), 'SECCIÓN 2-2 (centro)', th, Layer.Text);
  for (let k = 0; k < 2; k++) {
    const x = k === 0 ? a.ap + 0.5 * a.zs * 0.3 : Lt / 2;
    d.line(P(x, -0.2 * h), P(x, 1.25 * h), Layer.Dim); d.text(P(x, 1.25 * h + th), k === 0 ? '1' : '2', th, Layer.Dim);
  }
  d.text(P(Lt / 2, 1.7 * h + 6 * th), 'DESPIECE DE VIGA - ELEVACIÓN', th * 1.25, Layer.Text);
  return r;
}

// ============================================================================ Columna
export function detailColumn(inp) {
  const a = { H: 3000, b: 400, h: 400, rec: 40, nb: 3, nh: 3, ib: 3, lap: 600, emb: 400, is: 0, s1: 100, s2: 150, lo: 600, ...inp };
  const r = newResult(), H = a.H, th = Math.max(14, H / 55);
  r.th = th;
  const ds = barDbIdx(a.is), db = barDbIdx(a.ib), rc = bendRadius(db, false), xa = a.rec + ds + db / 2, xb = a.b - xa, ext = 12 * db;
  const n = 2 * a.nb + 2 * a.nh - 4, foot = rc + ext;
  r.marks.push(makeMark(1, 'Longitudinal con pie 90° en la cimentación y empalme', n, db, [P(xa + foot, -a.emb), P(xa, -a.emb), P(xa, H + a.lap)], false));
  const bc = a.b - 2 * a.rec - ds, hc = a.h - 2 * a.rec - ds, pos = zonePositions(H, a.s1, a.s2, a.lo, 50);
  r.marks.push(makeMark(2, 'Estribo cerrado con ganchos 135°', 2 * pos.length, ds, stirrupPath(bc, hc, ds, 0, 0), true));
  if (foot - rc > a.b / 2 - xa) r.warn.push('El pie del gancho (12db) invade el eje de la columna; verifique la cimentación.');
  if (a.nb < 2 || a.nh < 2) r.warn.push('Se requieren al menos 2 barras por cara.');
  {
    const clear = a.nb > 1 ? (xb - xa) / (a.nb - 1) - db : 1e9, clearH = a.nh > 1 ? (a.h - 2 * xa) / (a.nh - 1) - db : 1e9;
    if (Math.min(clear, clearH) < Math.max(40, 1.5 * db)) r.warn.push('Separación libre entre barras menor que max(40 mm, 1.5db).');
    if (Math.max(clear, clearH) > 150) r.warn.push('Barras separadas más de 150 mm: se requieren ganchos suplementarios (no dibujados).');
  }
  const d = r.dwg, fh = Math.max(0.9 * a.b, a.emb + 4 * th);
  d.rect(P(-0.6 * a.b, -fh), P(1.6 * a.b, 0), Layer.Concrete, true);
  d.rect(P(0, 0), P(a.b, H), Layer.Concrete, true);
  for (let s = 0; s < 2; s++) {
    const dir = s === 0 ? 1 : -1, x0 = s === 0 ? xa : a.b - xa;
    d.polyline(roundedPolyline([P(x0 + dir * foot, -a.emb), P(x0, -a.emb), P(x0, H + a.lap)], rc), Layer.Rebar);
  }
  for (const p of pos) { d.line(P(a.rec, p), P(a.b - a.rec, p), Layer.Stirrup); d.line(P(a.rec, H - p), P(a.b - a.rec, H - p), Layer.Stirrup); }
  d.text(P(a.b + 1.2 * th, H * 0.5), `Mk1: ${n} ${nameOfDb(db)}`, th, Layer.Rebar, 'l');
  d.text(P(a.b + 1.2 * th, H * 0.5 - 1.6 * th), `Mk2: ${nameOfDb(ds)} c/${tn(a.s1 / 1000, 2)} (zonas)`, th, Layer.Stirrup, 'l');
  d.text(P(a.b + 1.2 * th, H * 0.5 - 3.2 * th), `c/${tn(a.s2 / 1000, 2)} (centro)`, th, Layer.Stirrup, 'l');
  d.dimV(0, H, 0, -3 * th, `H = ${tn(H / 1000, 2)} m`, th);
  d.dimV(H, H + a.lap, a.b, 3 * th, `empalme ${tn(a.lap / 1000, 2)}`, th);
  d.dimV(-a.emb, 0, a.b, 3 * th, `embebido ${tn(a.emb / 1000, 2)}`, th);
  d.dimV(0, Math.min(a.lo, H / 2), 0, -9 * th, `zona confinada ${tn(a.lo / 1000, 2)}`, th * 0.9);
  d.dimH(0, a.b, H + a.lap, 2 * th, `b = ${tn(a.b / 1000, 2)}`, th);
  d.text(P(a.b / 2, -fh + 1.5 * th), 'cimentación', th, Layer.Text);
  const kc = Math.max(1, (0.22 * H) / a.b), sx = a.b + 26 * th;
  { const A = new Drawing(); colRectSection(A, { b: a.b, h: a.h, rec: a.rec, ds, nb: a.nb, nh: a.nh, db }, P(0, 0), th / kc); d.append(A, sx, H * 0.4, kc); }
  d.text(P(sx + (a.b * kc) / 2, H * 0.4 + a.h * kc + 2 * th), 'SECCIÓN', th, Layer.Text);
  d.text(P(a.b / 2, H + a.lap + 6.5 * th), 'DESPIECE DE COLUMNA - ELEVACIÓN', th * 1.25, Layer.Text);
  return r;
}

// ============================================================================ Zapata aislada
export function detailFooting(inp) {
  const g = { ...defaultFoot(), ...(inp && inp.g) }, dX = inp?.dX ?? 300, dY = inp?.dY ?? 320;
  const r = newResult(), th = Math.max(14, Math.sqrt(g.B * g.L) / 20);
  r.th = th;
  const rcx = bendRadius(g.dbx, false), rcy = bendRadius(g.dby, false), rcd = bendRadius(g.dbd, false);
  const yX = g.rec + g.dby + g.dbx / 2, yY = g.rec + g.dby / 2;
  const hookLeg = (y, db, rc, nm) => {
    const avail = g.h - g.rec - y - rc - db / 2, ext = 12 * db;
    if (avail < ext) r.warn.push(`El gancho de las barras ${nm} se recorta a ${tn(Math.max(avail, 0), 0)} mm (12db no cabe en h).`);
    return Math.max(0, Math.min(ext, avail));
  };
  const lx = hookLeg(yX, g.dbx, rcx, 'X'), ly = hookLeg(yY, g.dby, rcy, 'Y');
  const xeX = g.rec + g.dbx / 2, xeY = g.rec + g.dby / 2;
  const nx = footBarCount(g.L, g.rec, g.sbx), ny = footBarCount(g.B, g.rec, g.sby);
  r.marks.push(makeMark(1, 'Paralela a X, gancho 90° arriba en ambos extremos', nx, g.dbx, [P(xeX, yX + rcx + lx), P(xeX, yX), P(g.B - xeX, yX), P(g.B - xeX, yX + rcx + lx)], false));
  r.marks.push(makeMark(2, 'Paralela a Y, gancho 90° arriba en ambos extremos', ny, g.dby, [P(xeY, yY + rcy + ly), P(xeY, yY), P(g.L - xeY, yY), P(g.L - xeY, yY + rcy + ly)], false));
  if (g.nd > 0) {
    const base = g.rec + g.dbd / 2 + Math.max(g.dbx, g.dby), foot = rcd + 12 * g.dbd;
    r.marks.push(makeMark(3, 'Arranque de columna con pie 90°', g.nd, g.dbd, [P(foot, base), P(0, base), P(0, g.h + g.lap)], false));
  }
  if (g.sbx > 300 || g.sby > 300) r.warn.push('Separación de barras mayor que 300 mm.');
  if (g.rec < 70) r.warn.push('Recubrimiento menor que 70 mm (concreto vaciado contra el suelo).');
  const all = new Drawing(), plan = new Drawing(), sx = new Drawing(), sy = new Drawing();
  footingPlan(plan, g, P(0, 0), th, dX, dY);
  footingSection(sx, g, true, P(0, 0), th, dX, 0, 0, false);
  footingSection(sy, g, false, P(0, 0), th, dY, 0, 0, false);
  plan.text(P(g.B / 2, g.L + 6.5 * th), 'PLANTA', th * 1.25, Layer.Text);
  all.append(plan, 0, 0);
  const lo = plan.bounds(), hi = lo, sxb = sx.bounds(), gap = 3 * th, dy1 = lo.y0 - gap - sxb.y1;
  all.append(sx, 0, dy1);
  const t = new Drawing(); t.append(sx, 0, dy1);
  const xb = t.bounds(), syb = sy.bounds();
  if (g.B > 1.7 * g.L) all.append(sy, 0, xb.y0 - gap - syb.y1);
  else all.append(sy, hi.x1 + gap - syb.x0, hi.y1 - syb.y1);
  r.dwg = all;
  return r;
}

// ============================================================================ Escalera (losa inclinada con descanso)
export function detailStair(inp) {
  const a = { n: 10, g: 280, r: 175, t: 150, Ll: 1200, tl: 150, B: 1200, ap: 250, hb: 400, rec: 25, im: 2, sm: 150, id: 0, sd: 250, it: 1, st: 250, Ln: 0, ...inp };
  const r = newResult(), Lr = a.n * a.g, H = a.n * a.r, th = Math.max(14, (Lr + a.Ll) / 70);
  r.th = th;
  const ang = Math.atan2(a.r, a.g), cs = Math.cos(ang), tn_ = Math.tan(ang), tv = a.t / cs, tl = a.Ll > 0 ? a.tl : tv;
  const dm = barDbIdx(a.im), dd = barDbIdx(a.id), dt = barDbIdx(a.it), cm = a.rec + dm / 2, ct = a.rec + dt / 2;
  const Ln = a.Ln > 0 ? a.Ln : (Lr + a.Ll) / 4, xe = a.ap - a.rec, em = 12 * dm, et = 12 * dt, yl = H + tv - tl, xEnd = Lr + a.Ll + xe;
  const y0 = cm / cs;
  let xk = tn_ > 1e-9 ? (yl + cm - y0) / tn_ : 0; xk = Math.max(0, Math.min(Lr, xk));
  const p1 = [P(-xe, y0 + em), P(-xe, y0), P(0, y0), P(xk, tn_ * xk + y0), P(xEnd, yl + cm), P(xEnd, yl + cm + em)];
  if (a.Ll <= 0) p1[3] = P(Lr, tn_ * Lr + y0);
  const nm = Math.max(2, Math.floor((a.B - 2 * a.rec) / a.sm) + 1);
  r.marks.push(makeMark(1, 'Principal inferior, ganchos 90°, quiebre en el descanso', nm, dm, p1, false));
  const yt0 = tv - ct / cs, nt = Math.max(2, Math.floor((a.B - 2 * a.rec) / a.st) + 1), xl = Math.min(Ln, Lr);
  r.marks.push(makeMark(2, 'Bastón negativo apoyo inferior, gancho 90° hacia abajo', nt, dt, [P(-xe, yt0 - et), P(-xe, yt0), P(0, yt0), P(xl, tn_ * xl + yt0)], false));
  const ytl = H + tv - ct, xu0 = Math.max(0, Lr - Ln), xku = tn_ > 1e-9 ? (ytl - yt0) / tn_ : Lr;
  let p3 = [P(xu0, tn_ * xu0 + yt0), P(xku, ytl), P(Lr + a.Ll + xe, ytl), P(Lr + a.Ll + xe, ytl - et)];
  if (xku > Lr + a.Ll) p3 = [P(xu0, tn_ * xu0 + yt0), P(Lr + a.Ll, ytl), P(Lr + a.Ll + xe, ytl), P(Lr + a.Ll + xe, ytl - et)];
  r.marks.push(makeMark(3, 'Bastón negativo apoyo superior, gancho 90° hacia abajo', nt, dt, p3, false));
  const Linc = Math.hypot(Lr, H) + a.Ll, nd = Math.ceil(Linc / a.sd - 1e-9) + 1;
  r.marks.push(makeMark(4, 'Retracción y temperatura, recta', nd, dd, [P(0, 0), P(a.B - 2 * a.rec, 0)], false));
  if (em + cm > a.hb - a.rec) r.warn.push('El gancho de 12db del refuerzo inferior no cabe en la altura de la viga de apoyo.');
  if (a.B < 2 * a.rec + 2 * a.sm * 0.2) r.warn.push('Ancho insuficiente.');
  if (a.ap < 12 * dm) r.warn.push('El apoyo es menor que 12db: revise el anclaje.');
  const d = r.dwg;
  d.polyline(stairOutline(a.n, a.g, a.r, tv, tl, a.Ll, Lr, H), Layer.Concrete, true);
  d.rect(P(-a.ap, tv - a.hb), P(0, tv), Layer.Concrete, true);
  d.rect(P(Lr + a.Ll, H + tv - a.hb), P(Lr + a.Ll + a.ap, H + tv), Layer.Concrete, true);
  for (let k = 1; k <= 3; k++) d.polyline(roundedPolyline(r.marks[k - 1].path, bendRadius(r.marks[k - 1].db, false)), Layer.Rebar);
  const off = (dm + dd) / 2, inclLen = Math.hypot(Lr, H);
  for (let i = 0; i < nd; i++) {
    const s = (i * Linc) / Math.max(1, nd - 1);
    let x, y;
    if (s <= inclLen) { x = s * cs - off * Math.sin(ang); y = s * Math.sin(ang) + y0 + off * cs; } else { x = Lr + (s - inclLen); y = yl + cm + off; }
    d.circle(P(x, y), dd / 2, Layer.Rebar, true);
  }
  d.text(P(0.62 * Lr, 0.3 * H), `Mk1: ${nm} ${nameOfDb(dm)} c/${tn(a.sm / 1000, 2)} m`, th, Layer.Rebar, 'l');
  d.text(P(0.62 * Lr, 0.3 * H - 1.6 * th), `Mk2 y Mk3: ${nameOfDb(dt)} c/${tn(a.st / 1000, 2)} m   Lbastón = ${tn(Ln / 1000, 2)} m`, th, Layer.Rebar, 'l');
  d.text(P(0.62 * Lr, 0.3 * H - 3.2 * th), `Mk4: ${nameOfDb(dd)} c/${tn(a.sd / 1000, 2)} m (transversal, puntos en el corte)`, th, Layer.Rebar, 'l');
  d.dimH(0, Lr + a.Ll, tv - a.hb, -2 * th, `Proyección horizontal = ${tn((Lr + a.Ll) / 1000, 2)} m`, th);
  d.dimV(0, H, Lr + a.Ll + a.ap, 2 * th, `H = ${tn(H / 1000, 2)} m`, th);
  d.text(P(Lr / 2, H + 7.5 * th), `${a.n} contrahuellas de ${tn(a.r, 0)} mm · huella ${tn(a.g, 0)} mm · garganta ${tn(a.t, 0)} mm`, th, Layer.Text);
  return r;
}

// ============================================================================ Peldaño en voladizo
export function detailStep(inp) {
  const a = { n: 10, g: 280, r: 175, t: 100, Lv: 1200, tw: 200, rec: 25, nt: 3, it: 2, nb: 2, ib: 0, is: 0, ss: 150, ...inp };
  const r = newResult(), hs = a.t + a.r / 2, th = Math.max(12, a.Lv / 55);
  r.th = th;
  const dt = barDbIdx(a.it), db = barDbIdx(a.ib), ds = barDbIdx(a.is);
  const yt = hs - a.rec - ds - dt / 2, yb = a.rec + ds + db / 2, e = 12 * dt, xw = a.tw - a.rec, rct = bendRadius(dt, false);
  if (a.tw < 12 * dt + a.rec) r.warn.push('Espesor del muro insuficiente para el gancho de anclaje.');
  r.marks.push(makeMark(1, 'Superior (tracción) con gancho 90° en el muro', a.nt * a.n, dt, [P(-xw, yt - rct - e), P(-xw, yt), P(a.Lv - a.rec, yt)], false));
  r.marks.push(makeMark(2, 'Inferior recta anclada en el muro', a.nb * a.n, db, [P(-xw, yb), P(a.Lv - a.rec, yb)], false));
  const bc = a.g - 2 * a.rec - ds, hc = hs - 2 * a.rec - ds, ne = Math.floor((a.Lv - a.rec) / a.ss) + 1;
  r.marks.push(makeMark(3, 'Estribo cerrado ganchos 135° (por peldaño)', ne * a.n, ds, stirrupPath(bc, hc, ds, 0, 0), true));
  const d = r.dwg;
  d.rect(P(-a.tw, -hs), P(0, 2 * hs), Layer.Concrete, true);
  d.rect(P(0, 0), P(a.Lv, hs), Layer.Concrete, true);
  d.polyline(roundedPolyline(r.marks[0].path, rct), Layer.Rebar);
  d.polyline(r.marks[1].path, Layer.Rebar);
  for (let i = 0; i < ne; i++) { const x = a.rec + i * a.ss; if (x <= a.Lv - a.rec) d.line(P(x, a.rec), P(x, hs - a.rec), Layer.Stirrup); }
  d.text(P(0, hs + 2 * th), `Mk1: ${a.nt} ${nameOfDb(dt)} por peldaño`, th, Layer.Rebar, 'l');
  d.text(P(0, hs + 3.6 * th), `Mk3: ${nameOfDb(ds)} c/${tn(a.ss / 1000, 2)} m`, th, Layer.Stirrup, 'l');
  d.text(P(0, -1.8 * th), `Mk2: ${a.nb} ${nameOfDb(db)}`, th, Layer.Rebar, 'l');
  d.dimH(0, a.Lv, 0, -3.4 * th, `Voladizo = ${tn(a.Lv / 1000, 2)} m`, th);
  d.dimV(0, hs, a.Lv, 1.8 * th, `h = ${tn(hs, 0)} mm`, th);
  d.text(P(a.Lv / 2, hs + 6 * th), `CORTE POR EL PELDAÑO (por peldaño; el total multiplica por ${a.n})`, th * 1.1, Layer.Text);
  const ks = Math.max(1, (0.3 * a.Lv) / Math.max(a.g, hs)), sec = new Drawing();
  beamSection(sec, { bw: a.g, h: hs, rec: a.rec, ds, nTop: a.nt, dbTop: dt, nBot: a.nb, dbBot: db }, P(0, 0), th / ks);
  d.append(sec, 0.4 * a.Lv - (a.g * ks) / 2, -9 * th - hs * ks, ks);
  return r;
}

// ============================================================================ Muro de contención en voladizo
export function detailWall(inp) {
  const a = { H: 3000, hf: 450, Bt: 800, tt: 250, tb: 400, Bh: 1800, rec: 50, iv: 4, sv: 200, ivf: 1, svf: 300, ih: 1, sh: 250, ib: 3, sb: 200, it: 3, st: 200, il: 1, sl: 300, ...inp };
  const r = newResult(), B = a.Bt + a.tb + a.Bh, hb = a.tb - a.tt, th = Math.max(14, B / 85);
  r.th = th;
  const dv = barDbIdx(a.iv), dvf = barDbIdx(a.ivf), dh = barDbIdx(a.ih), dbb = barDbIdx(a.ib), dtt = barDbIdx(a.it), dl = barDbIdx(a.il), top = a.hf + a.H;
  const cnt = (len, s) => Math.ceil(len / s - 1e-9);
  const xT = a.Bt + a.tt - a.rec - dv / 2, xB = a.Bt + a.tb - a.rec - dv / 2, yBot = a.rec + dbb + dv / 2, leg = Math.max(12 * dv, 300);
  r.marks.push(makeMark(1, 'Pantalla, cara del relleno, en L hacia la puntera', cnt(1000, a.sv), dv, [P(xT, top - a.rec), P(xB, a.hf), P(xB, yBot), P(xB - leg, yBot)], false));
  const xf = a.Bt + a.rec + dvf / 2, embed = Math.max(0, a.hf - a.rec - dbb - dvf);
  r.marks.push(makeMark(2, 'Pantalla, cara frontal, recta embebida en la zapata', cnt(1000, a.svf), dvf, [P(xf, top - a.rec), P(xf, a.hf - embed)], false));
  const rows = cnt(a.H - 2 * a.rec, a.sh) + 1;
  r.marks.push(makeMark(3, 'Horizontal de la pantalla, ambas caras (por m de muro)', 2 * rows, dh, [P(0, 0), P(1000, 0)], false));
  const yb = a.rec + dbb / 2;
  r.marks.push(makeMark(4, 'Inferior de la zapata, transversal', cnt(1000, a.sb), dbb, [P(a.rec, yb), P(B - a.rec, yb)], false));
  const ytp = a.hf - a.rec - dtt / 2, x5 = a.Bt + a.tb / 2;
  r.marks.push(makeMark(5, 'Superior del talón, transversal, anclada en la pantalla', cnt(1000, a.st), dtt, [P(x5, ytp), P(B - a.rec, ytp)], false));
  const nlb = Math.floor((B - 2 * a.rec) / a.sl) + 1;
  r.marks.push(makeMark(6, 'Longitudinal de la zapata (sup. e inf.) por m', 2 * nlb, dl, [P(0, 0), P(1000, 0)], false));
  if (a.hf - a.rec - dbb - dvf < 12 * dvf) r.warn.push('Embebido de la cara frontal menor que 12db: aumente el espesor de la zapata.');
  if (a.hf < 12 * dv + a.rec + dbb) r.warn.push('El espesor de la zapata no alcanza para el desarrollo de las barras de la pantalla (revisar ld).');
  if (xB - leg < a.rec) r.warn.push('La pata de la barra Mk1 sobrepasa la puntera.');
  const d = r.dwg;
  d.polyline([P(0, 0), P(B, 0), P(B, a.hf), P(a.Bt + a.tb, a.hf), P(a.Bt + a.tt, top), P(a.Bt, top), P(a.Bt, a.hf), P(0, a.hf)], Layer.Concrete, true);
  d.polyline(roundedPolyline(r.marks[0].path, bendRadius(dv, false)), Layer.Rebar);
  d.polyline(r.marks[1].path, Layer.Rebar); d.polyline(r.marks[3].path, Layer.Rebar); d.polyline(r.marks[4].path, Layer.Rebar);
  for (let i = 0; i < rows; i++) {
    const y = a.hf + a.rec + (i * (a.H - 2 * a.rec)) / Math.max(1, rows - 1), u = (y - a.hf) / a.H;
    d.circle(P(a.Bt + a.tb - hb * u - a.rec - dv - dh / 2, y), dh / 2, Layer.Rebar, true);
    d.circle(P(a.Bt + a.rec + dvf + dh / 2, y), dh / 2, Layer.Rebar, true);
  }
  for (let i = 0; i < nlb; i++) {
    const x = a.rec + dbb + dl / 2 + (i * (B - 2 * a.rec - 2 * dbb - dl)) / Math.max(1, nlb - 1);
    d.circle(P(x, a.rec + dbb + dl / 2), dl / 2, Layer.Rebar, true); d.circle(P(x, a.hf - a.rec - dtt - dl / 2), dl / 2, Layer.Rebar, true);
  }
  const labs = [[`Mk1: ${nameOfDb(dv)} c/${tn(a.sv / 1000, 2)}`], [`Mk2: ${nameOfDb(dvf)} c/${tn(a.svf / 1000, 2)}`], [`Mk3: ${nameOfDb(dh)} c/${tn(a.sh / 1000, 2)} (2 caras)`],
    [`Mk4: ${nameOfDb(dbb)} c/${tn(a.sb / 1000, 2)}`], [`Mk5: ${nameOfDb(dtt)} c/${tn(a.st / 1000, 2)}`], [`Mk6: ${nameOfDb(dl)} c/${tn(a.sl / 1000, 2)}`]];
  labs.forEach((s, i) => d.text(P(B + 2 * th, top - (1 + 1.8 * i) * th), s[0], th, Layer.Rebar, 'l'));
  d.dimH(0, B, 0, -2.2 * th, `B = ${tn(B / 1000, 2)} m`, th);
  d.dimH(0, a.Bt, 0, -4.8 * th, tn(a.Bt / 1000, 2), th * 0.9);
  d.dimH(a.Bt, a.Bt + a.tb, 0, -4.8 * th, tn(a.tb / 1000, 2), th * 0.9);
  d.dimH(a.Bt + a.tb, B, 0, -4.8 * th, tn(a.Bh / 1000, 2), th * 0.9);
  d.dimV(0, a.hf, 0, -2.2 * th, tn(a.hf / 1000, 2), th * 0.9);
  d.dimV(a.hf, top, 0, -2.2 * th, `H = ${tn(a.H / 1000, 2)}`, th);
  d.text(P(B / 2, top + 3 * th), 'SECCIÓN DEL MURO · cantidades por metro de longitud de muro', th * 1.1, Layer.Text);
  return r;
}

// ============================================================================ Cuadro de despiece
export function scheduleDrawing(r, tl, th) {
  const d = new Drawing(), colW = [7, 7, 6, 46, 26, 11, 11, 11];
  const hdr = ['Marca', 'Cant.', 'Barra', 'Descripción', 'Tramos (m)', 'L corte', 'L total', 'Masa kg'];
  const rowH = 2 * th, x = [tl.x];
  for (let i = 0; i < 8; i++) x.push(x[i] + colW[i] * th);
  let y = tl.y;
  d.text(P(tl.x, y + 1.6 * th), 'CUADRO DE DESPIECE', th * 1.2, Layer.Text, 'l');
  const row = (cells, bold) => {
    for (let i = 0; i < 9; i++) d.line(P(x[i], y), P(x[i], y - rowH), Layer.Concrete);
    d.line(P(x[0], y), P(x[8], y), Layer.Concrete); d.line(P(x[0], y - rowH), P(x[8], y - rowH), Layer.Concrete);
    for (let i = 0; i < 8; i++) {
      const left = i === 3 || i === 4;
      d.text(P(left ? x[i] + 0.4 * th : (x[i] + x[i + 1]) / 2, y - rowH / 2), cells[i], th * 0.9, bold ? Layer.Dim : Layer.Text, left ? 'l' : 'c');
    }
    y -= rowH;
  };
  row(hdr, true);
  for (const m of r.marks) row([String(m.mark), String(m.qty), nameOfDb(m.db), m.desc, markDims(m), tn(m.cut / 1000, 2), tn(markTotalM(m), 1), tn(markMassKg(m), 1)], false);
  row(['', '', '', 'TOTAL', '', '', tn(totalLengthM(r), 1), tn(totalMassKg(r), 1)], true);
  return d;
}
export function withSchedule(r) {
  const d = new Drawing(); d.append(r.dwg, 0, 0);
  const lo = d.bounds();
  if (!lo) return d;
  d.append(scheduleDrawing(r, P(lo.x0, lo.y0 - 5 * r.th), r.th), 0, 0);
  for (const w of r.warn) { const b = d.bounds(); d.text(P(lo.x0, b.y0 - 1.8 * r.th), 'AVISO: ' + w, r.th * 0.9, Layer.Rebar, 'l'); }
  return d;
}
export function scheduleCsv(r) {
  let o = '﻿Marca;Cantidad;Barra;Descripción;Tramos (m);L corte (m);L total (m);Masa (kg)\n';
  for (const m of r.marks) o += `${m.mark};${m.qty};${nameOfDb(m.db)};${m.desc};${markDims(m)};${tn(m.cut / 1000, 2)};${tn(markTotalM(m), 2)};${tn(markMassKg(m), 2)}\n`;
  return o + `;;;TOTAL;;;${tn(totalLengthM(r), 2)};${tn(totalMassKg(r), 2)}\n`;
}

// ============================================================================ Parámetros del formulario (m, índices de barra) → mm
export const TYPES = [
  { id: 'viga', name: 'Viga' }, { id: 'columna', name: 'Columna' }, { id: 'zapata', name: 'Zapata aislada' },
  { id: 'escalera', name: 'Escalera (losa inclinada)' }, { id: 'peldano', name: 'Peldaño en voladizo' }, { id: 'muro', name: 'Muro en voladizo' },
];
const DEFAULTS = {
  viga: { L: 4, ap: 0.4, bw: 0.3, h: 0.5, rec: 0.04, n1: 3, i1: 2, n2: 2, i2: 1, n3: 2, i3: 2, Lb: 1, is: 0, s1: 0.1, s2: 0.2, zs: 1 },
  columna: { H: 3, b: 0.4, h: 0.4, rec: 0.04, nb: 3, nh: 3, ib: 3, lap: 0.6, emb: 0.4, is: 0, s1: 0.1, s2: 0.15, lo: 0.6 },
  zapata: { B: 1.1, L: 1.1, h: 0.4, rec: 0.075, cx: 0.4, cy: 0.4, pos: 0, ibx: 2, sx: 0.15, iby: 2, sy: 0.15, nd: 4, id: 2, lap: 0.6, dX: 0.3, dY: 0.32 },
  escalera: { n: 10, g: 0.28, r: 0.175, t: 0.15, Ll: 1.2, tl: 0.15, B: 1.2, ap: 0.25, hb: 0.4, rec: 0.025, im: 1, sm: 0.15, it: 1, st: 0.25, Ln: 0, id: 0, sd: 0.25 },
  peldano: { n: 10, g: 0.28, r: 0.175, t: 0.1, Lv: 1.2, tw: 0.2, rec: 0.025, nt: 3, it: 1, nb: 2, ib: 0, is: 0, ss: 0.15 },
  muro: { H: 3, hf: 0.45, Bt: 0.8, tt: 0.25, tb: 0.4, Bh: 1.8, rec: 0.05, iv: 3, sv: 0.2, ivf: 1, svf: 0.3, ih: 1, sh: 0.25, ib: 3, sb: 0.2, it: 3, st: 0.2, il: 1, sl: 0.3 },
};
export const defaults = (type) => ({ ...(DEFAULTS[type] || DEFAULTS.viga) });
const INTS = new Set(['n1', 'i1', 'n2', 'i2', 'n3', 'i3', 'is', 'nb', 'nh', 'ib', 'pos', 'ibx', 'iby', 'nd', 'id', 'im', 'it', 'nt', 'n', 'iv', 'ivf', 'ih', 'il']);
const M = (p, k) => p[k] * 1000;
function toMm(type, p) {
  const out = {};
  for (const [k, v] of Object.entries(p)) out[k] = INTS.has(k) ? Math.round(v) : v * 1000;
  if (type === 'viga') out.zs = Math.min(out.zs, out.L / 2);
  if (type === 'muro') out.tb = Math.max(out.tb, out.tt);
  return out;
}
export function run(type, params) {
  const p = { ...defaults(type), ...params };
  if (type === 'viga') return detailBeam(toMm(type, p));
  if (type === 'columna') return detailColumn(toMm(type, p));
  if (type === 'escalera') return detailStair(toMm(type, p));
  if (type === 'peldano') return detailStep(toMm(type, p));
  if (type === 'muro') return detailWall(toMm(type, p));
  if (type === 'zapata') {
    const g = { B: M(p, 'B'), L: M(p, 'L'), h: M(p, 'h'), rec: M(p, 'rec'), cx: M(p, 'cx'), cy: M(p, 'cy'), colPos: Math.round(p.pos), dbx: barDbIdx(Math.round(p.ibx)), sbx: M(p, 'sx'),
      dby: barDbIdx(Math.round(p.iby)), sby: M(p, 'sy'), nd: Math.round(p.nd), dbd: barDbIdx(Math.round(p.id)), lap: M(p, 'lap') };
    return detailFooting({ g, dX: M(p, 'dX'), dY: M(p, 'dY') });
  }
  throw new Error('Tipo de elemento desconocido: ' + type);
}
