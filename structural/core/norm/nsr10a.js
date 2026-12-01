// NSR-10 Título A: coeficientes de sitio, importancia y espectro de diseño (A.2). Compartido por las herramientas.
export function interp5(v, a) {                         // columnas a = 0.1, 0.2, 0.3, 0.4, 0.5
  if (a <= 0.1) return v[0];
  if (a >= 0.5) return v[4];
  const i = Math.floor((a - 0.1) / 0.1 + 1e-12), t = (a - (0.1 + 0.1 * i)) / 0.1;
  return v[i] + (v[i + 1] - v[i]) * t;
}
const FA = { A: [0.8, 0.8, 0.8, 0.8, 0.8], B: [1, 1, 1, 1, 1], C: [1.2, 1.2, 1.1, 1, 1], D: [1.6, 1.4, 1.2, 1.1, 1], E: [2.5, 1.7, 1.2, 0.9, 0.9] };
const FV = { A: [0.8, 0.8, 0.8, 0.8, 0.8], B: [1, 1, 1, 1, 1], C: [1.7, 1.6, 1.5, 1.4, 1.3], D: [2.4, 2, 1.8, 1.6, 1.5], E: [3.5, 3.2, 2.8, 2.4, 2.4] };
export const tableFa = (soil, Aa) => interp5(FA[soil] || FA.E, Aa);
export const tableFv = (soil, Av) => interp5(FV[soil] || FV.E, Av);
export const importanceI = (g) => (g <= 1 ? 1 : g === 2 ? 1.1 : g === 3 ? 1.25 : 1.5);

export function makeSpectrum(s) {
  const p = { Aa: s.Aa, Av: s.Av };
  p.Fa = s.FaOverride > 0 ? s.FaOverride : tableFa(s.soil, s.Aa);
  p.Fv = s.FvOverride > 0 ? s.FvOverride : tableFv(s.soil, s.Av);
  p.I = s.IOverride > 0 ? s.IOverride : importanceI(s.group);
  p.Tc = (0.48 * s.Av * p.Fv) / (s.Aa * p.Fa);
  p.T0 = (0.1 * s.Av * p.Fv) / (s.Aa * p.Fa);
  p.TL = 2.4 * p.Fv;
  p.Cu = Math.min(1.2, Math.max(0, 1.75 - 1.2 * s.Av * p.Fv));
  return p;
}
export function spectrumSa(sp, T) {
  const plateau = 2.5 * sp.Aa * sp.Fa * sp.I;
  if (T <= sp.Tc) return plateau;
  if (T <= sp.TL) return (1.2 * sp.Av * sp.Fv * sp.I) / T;
  return (1.2 * sp.Av * sp.Fv * sp.TL * sp.I) / (T * T);
}
export function spectrumCurve(sp, Tmax = 4, n = 80) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const T = (Tmax * i) / n; pts.push({ T, Sa: T <= sp.T0 && sp.T0 > 0 ? 2.5 * sp.Aa * sp.Fa * sp.I * (0.4 + (0.6 * T) / sp.T0) : spectrumSa(sp, Math.max(T, 1e-9)) }); }
  return pts;
}

