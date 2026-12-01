// Fuerza sísmica de diseño de elementos no estructurales (NSR-10 A.9): Fp = as·ap·(1 + 2·hx/hn)/Rp · Wp, con límites.
import { makeSpectrum } from '../../core/norm/nsr10a.js';
import { ELEMENTS } from './data.js';

export function seismicParams(s) {
  const sp = makeSpectrum({ soil: 'D', group: 1, ...s });
  return { ...sp, as: sp.Aa * sp.Fa * sp.I };
}
export function elementForce(sp, e) {
  const ap = e.ap, Rp = e.Rp, ratio = Math.min(Math.max(e.hx / Math.max(e.hn, 1e-9), 0), 1);
  const raw = (sp.as * ap * (1 + 2 * ratio)) / Rp;
  const lo = 0.75 * sp.as, hi = 4 * sp.as;                       // 0.3·SDS·I y 1.6·SDS·I con SDS = 2.5·Aa·Fa (verificar)
  const coef = Math.min(Math.max(raw, lo), hi);
  const warn = [];
  if (e.hx > e.hn + 1e-9) warn.push('hx > hn: se limita a hx/hn = 1.');
  if (raw < lo) warn.push('Rige el límite inferior de Fp.');
  if (raw > hi) warn.push('Rige el límite superior de Fp.');
  const Wp = e.Wp, Fp = coef * Wp;
  return { coef, raw, Fp, Fv: 0.5 * sp.Aa * sp.Fa * Wp, Fh: Fp, warn };
}
// Anclajes: n anclajes, brazo hacia el CG z [m] y base b [m] en dirección de la fuerza (para volcamiento).
export function anchorCheck(F, a) {
  const n = Math.max(1, a.n | 0), W = a.Wp, zc = a.zcg, b = Math.max(a.base, 1e-6);
  const V = F.Fh / n;                                                     // cortante por anclaje
  const Mo = F.Fh * zc, Mr = Math.max(0, (W - F.Fv) * (b / 2));          // volcamiento vs. estabilizante
  const Tcol = Math.max(0, Mo - Mr);                                      // par que deben tomar los anclajes
  const nT = Math.max(1, Math.floor(n / 2)), arm = b;
  const T = Tcol / (arm * nT);
  const ratioT = T / a.Tn, ratioV = V / a.Vn, inter = ratioT + ratioV;
  return { V, T, Mo, Mr, ratioT, ratioV, inter, ok: inter <= 1, overturn: Mo > Mr };
}
// Presión de viento sobre el elemento (opcional): F = p · A
export const windForce = (p, A) => p * A;
export const elementById = (id) => ELEMENTS.find((x) => x.id === id) || ELEMENTS[0];
