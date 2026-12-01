// Diagramas de interacción de columnas de concreto reforzado (sección rectangular y circular).
// Unidades internas: kgf, cm, kgf/cm²; momentos en kgf·m (igual que el libro de cálculo).
import { barDb, barAreaMm2 } from '../../core/rc/strip.js';

export const UNITS = {
  kgf: { force: 'kgf', moment: 'kgf·m', k: 1 },
  tonf: { force: 'tonf', moment: 'tonf·m', k: 0.001 },
  kN: { force: 'kN', moment: 'kN·m', k: 0.00980665 },
};
export const defaultMaterials = () => ({ ecu: 0.003, fc: 210, fy: 4200, Es: 2.0e6, phiT: 0.9, phiC: 0.65, alpha: 0.8 });
export const defaultRect = () => ({ b: 30, h: 50, dp: 5, rho: 0.01, cMin: 4, steps: 12 });
export const defaultCirc = () => ({ D: 40, r: 7, rho: 0.01, cMin: 3, steps: 10 });
export const beta1 = (m) => Math.max(0.65, Math.min(0.85, 0.85 - (0.05 * (m.fc * 0.0980665 - 28)) / 7));

const sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
const steelStress = (e, m) => { const a = Math.abs(e); return a < m.fy / m.Es ? a * m.Es : m.fy; };
function phiOf(et, m) {
  const ey = m.fy / m.Es;
  if (et > -ey) return m.phiC;
  if (et > -0.005) return m.phiC + ((m.phiT - m.phiC) / (0.005 - ey)) * (-ey - et);
  return m.phiT;
}
function controlOf(et, m) {
  if (et > -m.fy / m.Es) return 'Compresión';
  if (et > -0.005) return 'Transición';
  return 'Tracción';
}
function assemble(m, L, H, c, e, Cc, dc) {
  let P = Cc, M = Cc * dc;
  for (let i = 0; i < L.y.length; i++) {
    const Pi = L.As[i] * steelStress(e[i], m) * sgn(e[i]);
    P += Pi; M += Pi * (L.y[i] - H / 2);
  }
  const eT = e[e.length - 1];
  return { c, Pn: P, Mn: M / 100, eT, phi: phiOf(eT, m), control: controlOf(eT, m), phiPn: 0, phiMn: 0 };
}
function finish(cv, m, Ast) {
  cv.Po = cv.pts[0].Pn;
  cv.phiPnMax = m.phiC * m.alpha * cv.Po;
  for (const p of cv.pts) { p.phiPn = Math.min(p.phi * p.Pn, cv.phiPnMax); p.phiMn = p.phi * p.Mn; }
  cv.pts.push({ c: 0, Pn: -Ast * m.fy, Mn: 0, eT: -1, phi: m.phiT, control: 'Tracción', phiPn: Math.min(m.phiT * -Ast * m.fy, cv.phiPnMax), phiMn: 0 });
}
export function computeRect(m, s) {
  const cv = { pts: [], Po: 0, phiPnMax: 0 };
  const { b, h } = s, bt = beta1(m);
  const L = { y: [h - s.dp, h / 2, s.dp] };
  const As1 = s.rho * h * b * 0.4;
  L.As = [As1, As1 / 2, As1];
  const Ast = L.As[0] + L.As[1] + L.As[2];
  cv.pts.push(assemble(m, L, h, Infinity, [m.ecu, m.ecu, m.ecu], 0.85 * m.fc * b * h * (1 - s.rho), 0));
  for (let k = 0; k < s.steps; k++) {
    const c = h - (k * (h - s.cMin)) / s.steps;
    const e = L.y.map((y) => (m.ecu / c) * (y - (h - c)));
    cv.pts.push(assemble(m, L, h, c, e, 0.85 * m.fc * b * bt * c, h / 2 - (bt * c) / 2));
  }
  finish(cv, m, Ast);
  return cv;
}
export function computeCirc(m, s) {
  const cv = { pts: [], Po: 0, phiPnMax: 0 };
  const D = s.D, R = D / 2, bt = beta1(m), Ag = (Math.PI * D * D) / 4, n = 9;
  const L = { y: [], As: [] };
  const y1 = D - s.r, y5 = D / 2;
  for (let j = 0; j < n; j++) { L.y.push(y1 - (j * (y1 - y5)) / 4); L.As.push((s.rho * Ag) / n); }
  const Ast = s.rho * Ag;
  cv.pts.push(assemble(m, L, D, Infinity, new Array(n).fill(m.ecu), 0.85 * m.fc * Ag * (1 - s.rho), 0));
  for (let k = 0; k <= s.steps; k++) {
    const c = D - (k * (D - s.cMin)) / s.steps;
    const e = L.y.map((y) => (m.ecu / c) * (y - (D - c)));
    const a = Math.min(bt * c, D), th = Math.acos((R - a) / R);
    const area = R * R * (th - Math.sin(th) * Math.cos(th)), den = 2 * th - Math.sin(2 * th);
    const dc = den > 1e-12 ? ((4 / 3) * R * Math.sin(th) ** 3) / den : 0;
    cv.pts.push(assemble(m, L, D, c, e, 0.85 * m.fc * area, dc));
  }
  finish(cv, m, Ast);
  return cv;
}
// Pu [kgf], Mu [kgf·m] (se usa |Mu|). status: 'ok' | 'fail' | 'out' (fuera de rango)
export function checkLoad(cv, Pu, Mu) {
  const p = cv.pts, n = p.length;
  let i = -1;
  for (let k = 0; k < n; k++) { if (p[k].phiPn >= Pu) i = k; else break; }
  if (i < 0) return { status: 'out', phiMcap: 0, ratio: 0 };
  let cap;
  if (i === n - 1 || p[i].phiPn === p[i + 1].phiPn) cap = p[i].phiMn;
  else { const t = (p[i].phiPn - Pu) / (p[i].phiPn - p[i + 1].phiPn); cap = p[i].phiMn + (p[i + 1].phiMn - p[i].phiMn) * t; }
  const mu = Math.abs(Mu);
  const ratio = cap > 0 ? mu / cap : mu === 0 ? 0 : Infinity;
  return { status: ratio <= 1 ? 'ok' : 'fail', phiMcap: cap, ratio };
}
export function paramsOk(m, circ, rs, cs) {
  return m.phiC <= 1 && m.fy / m.Es < 0.005 && (circ ? cs.r < cs.D / 2 && cs.cMin < cs.D : rs.dp < rs.h / 2 && rs.cMin < rs.h);
}

// ---- selección automática de barras (mm, cm²) para el croquis y el despiece
export function autoColumnBars(AstCm2, b, h, rec) {
  const best = { idx: 2, db: 0, n: 4, nb: 2, nh: 2, areaCm2: 0 };
  for (let idx = 2; idx <= 7; idx++) {
    const db = barDb(idx), Ab = barAreaMm2(db);
    let n = Math.max(4, Math.ceil((AstCm2 * 100) / Ab - 1e-9));
    if (n % 2) n++;
    const bc = b - 2 * (rec + 10 + db / 2), hc = h - 2 * (rec + 10 + db / 2);
    const cap = Math.floor((2 * (bc + hc)) / (db + Math.max(40, 1.5 * db)));
    best.idx = idx; best.db = db; best.n = n;
    if (n <= cap || idx === 7) break;
  }
  const inter = (best.n - 4) / 2, bc = Math.max(1, b - 2 * rec), hc = Math.max(1, h - 2 * rec);
  const kb = Math.round((inter * bc) / (bc + hc));
  best.nb = kb + 2; best.nh = inter - kb + 2;
  best.areaCm2 = (best.n * barAreaMm2(best.db)) / 100;
  return best;
}
export function autoCircBars(AstCm2, D) {
  let n = 6, idx = 2;
  for (idx = 2; idx <= 7; idx++) {
    const db = barDb(idx);
    n = Math.max(6, Math.ceil((AstCm2 * 100) / barAreaMm2(db) - 1e-9));
    if (n <= Math.floor((Math.PI * (D - 2 * (40 + 10 + db / 2))) / (db + Math.max(40, 1.5 * db)))) break;
  }
  return { n, idx: Math.min(idx, 7) };
}
// Datos de entrada para el despiece de columna rectangular (cb, ch, crec en m).
export const handoffRect = (rs, L, rec) => ({ type: 1, cb: rs.b / 100, ch: rs.h / 100, crec: rec / 1000, cnb: L.nb, cnh: L.nh, cib: L.idx });
