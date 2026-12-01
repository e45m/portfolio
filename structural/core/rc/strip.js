// Diseño de una franja rectangular de concreto reforzado (ACI 318 / NSR-10). kN, m, MPa.
export const BARS = [{ name: '#2', db: 6.4 }, { name: '#3', db: 9.5 }, { name: '#4', db: 12.7 }, { name: '#5', db: 15.9 }, { name: '#6', db: 19.1 },
  { name: '#7', db: 22.2 }, { name: '#8', db: 25.4 }, { name: '#9', db: 28.7 }, { name: '#10', db: 32.3 }];
// idx 0 = #3 … 7 = #10 (como en la app de escritorio)
export const barDb = (idx) => BARS[Math.max(0, Math.min(7, idx)) + 1].db;
export const barName = (idx) => BARS[Math.max(0, Math.min(7, idx)) + 1].name;
export const barAreaMm2 = (db) => (Math.PI / 4) * db * db;

export function stripDesign(i) {
  const a = { fc: 21, fy: 420, Mu: 0, Vu: 0, b: 1, h: 0.15, rec: 0.025, db: 0.0127, phiF: 0.9, phiV: 0.75, rhoTemp: 0.0018, ...i };
  const o = { d: 0, rho: 0, AsReq: 0, AsMin: 0, AsNeed: 0, phiVc: 0, flexOk: true, shearOk: true };
  o.d = a.h - a.rec - a.db / 2;
  if (o.d <= 0 || a.b <= 0) { o.flexOk = o.shearOk = false; o.rho = o.AsReq = o.AsMin = o.AsNeed = NaN; return o; }
  const Rn = (Math.abs(a.Mu) * 1e-3) / (a.phiF * a.b * o.d * o.d);
  const arg = 1 - (2 * Rn) / (0.85 * a.fc);
  if (arg < 0) { o.flexOk = false; o.rho = o.AsReq = NaN; }
  else {
    o.rho = ((0.85 * a.fc) / a.fy) * (1 - Math.sqrt(arg));
    o.AsReq = o.rho * a.b * o.d * 1e4;
    const b1 = Math.max(0.65, 0.85 - 0.05 * Math.max(0, (a.fc - 28) / 7));
    const rhoMax = ((0.85 * b1 * a.fc) / a.fy) * (0.003 / (0.003 + 0.004));
    if (o.rho > rhoMax) o.flexOk = false;
  }
  const asFlexMin = Math.max((0.25 * Math.sqrt(a.fc)) / a.fy, 1.4 / a.fy) * a.b * o.d * 1e4;
  o.AsMin = a.rhoTemp > 0 ? a.rhoTemp * a.b * a.h * 1e4 : asFlexMin;
  o.AsNeed = Number.isNaN(o.AsReq) ? NaN : Math.max(o.AsReq, o.AsMin);
  o.phiVc = a.phiV * 0.17 * Math.sqrt(a.fc) * 1000 * a.b * o.d;
  o.shearOk = Math.abs(a.Vu) <= o.phiVc + 1e-9;
  return o;
}
// Separación de barras (m) para As [cm²/m] con barras de área Ab [mm²], múltiplos de 25 mm
export function barSpacing(AsPerM, AbMm2, smax = 0.45) {
  if (!(AsPerM > 0)) return smax;
  let s = AbMm2 / 100 / AsPerM;
  s = Math.floor(s * 40) / 40;
  return Math.max(0.05, Math.min(smax, s));
}
