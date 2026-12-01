// Presiones de viento, procedimiento simplificado NSR-10 B.6.4 (SPRFV): ps = λ · Kzt · I · ps10
import { ZONES, SPEEDS, PS10, THETAS, LAMBDA_H, LAMBDA, IMPORTANCE, PS_MIN_HORIZ } from './data.js';

const lerp = (x, x0, x1, y0, y1) => (x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
export function lambdaFactor(h, exposure) {
  const col = LAMBDA[exposure];
  if (h <= LAMBDA_H[0]) return col[0];
  if (h >= LAMBDA_H[LAMBDA_H.length - 1]) return col[col.length - 1];
  const i = LAMBDA_H.findIndex((x) => x >= h);
  return lerp(h, LAMBDA_H[i - 1], LAMBDA_H[i], col[i - 1], col[i]);
}
// ps10 para velocidad V [km/h] y ángulo θ [°]. Interpola linealmente en θ y en V² entre velocidades tabuladas.
function rowAt(V, theta, kase) {
  const get = (v) => {
    const T = PS10[v], tt = Math.min(Math.max(theta, 0), 45), key = tt >= 30 ? 30 : tt;
    const pick = (t) => {
      if (kase === 2 && T.c2 && T.c2[t]) { const a = new Array(10).fill(null); T.c2[t].forEach((x, k) => { a[4 + k] = x; }); const c1 = T[t]; return a.map((x, k) => (x == null ? c1[k] : x)); }
      return T[t];
    };
    let lo = THETAS[0], hi = THETAS[THETAS.length - 1];
    for (const t of THETAS) { if (t <= key) lo = t; }
    for (const t of [...THETAS].reverse()) { if (t >= key) hi = t; }
    const a = pick(lo), b = pick(hi);
    return a.map((x, k) => lerp(key, lo, hi, x, b[k]));
  };
  const vs = SPEEDS;
  if (V <= vs[0]) return get(vs[0]).map((x) => x * (V / vs[0]) ** 2);
  if (V >= vs[vs.length - 1]) return get(vs[vs.length - 1]).map((x) => x * (V / vs[vs.length - 1]) ** 2);
  let k = 1; while (vs[k] < V) k++;
  const a = get(vs[k - 1]), b = get(vs[k]);
  return a.map((x, i) => lerp(V * V, vs[k - 1] * vs[k - 1], vs[k] * vs[k], x, b[i]));
}

export function windPressures(inp) {
  const g = { V: 100, exposure: 'B', group: 'II', Kzt: 1, h: 6, theta: 0, L: 10, B: 8, ...inp };
  const lam = lambdaFactor(g.h, g.exposure), I = IMPORTANCE[g.group] ?? 1, k = lam * g.Kzt * I;
  const out = { lambda: lam, I, factor: k, warnings: [], cases: [] };
  const dimMin = Math.min(g.L, g.B);
  out.a = Math.max(Math.min(0.1 * dimMin, 0.4 * g.h), 0.04 * dimMin, 0.9);
  const needs2 = g.theta >= 25 - 1e-9;
  for (const kase of needs2 ? [1, 2] : [1]) {
    const ps10 = rowAt(g.V, g.theta, kase);
    out.cases.push({ kase, ps10, ps: ps10.map((x) => x * k) });
  }
  if (g.h > 18) out.warnings.push('h > 18 m: fuera del alcance del procedimiento simplificado (B.6.4.1).');
  if (g.theta > 45) out.warnings.push('Pendiente de cubierta > 45°: fuera del alcance.');
  if (g.V < SPEEDS[0] || g.V > SPEEDS[SPEEDS.length - 1]) out.warnings.push('V fuera del rango tabulado (60–130 km/h): se extrapola con V².');
  if (g.Kzt < 1) out.warnings.push('Kzt < 1 no es válido; use Kzt ≥ 1.');
  // Cortante horizontal orientativo (viento perpendicular a la cumbrera): zonas A,C en el muro y B,D en la proyección vertical de la cubierta
  const c = out.cases[0].ps, he = Math.max(0, g.h - (g.B / 4) * Math.tan((g.theta * Math.PI) / 180)), hr = (g.B / 2) * Math.tan((g.theta * Math.PI) / 180);
  const Lw = g.L, a2 = Math.min(2 * out.a, Lw);
  out.base = { he, hr, V: (c[0] * a2 + c[2] * Math.max(0, Lw - a2)) * he + (c[1] * a2 + c[3] * Math.max(0, Lw - a2)) * hr };
  out.minLoad = { horizontal: PS_MIN_HORIZ, vertical: 0, text: `Caso mínimo: ps = +${PS_MIN_HORIZ.toFixed(2)} kN/m² en zonas A–D y 0 en E–H.` };
  out.input = g;
  return out;
}
export { ZONES };
