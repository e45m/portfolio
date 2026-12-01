// Espectro NSR-10 A.2 y fuerza horizontal equivalente (A.4).
import { levelWeights, elevation, totalHeight, Rfactor } from './model.js';
import { tableFa, tableFv, importanceI, makeSpectrum, spectrumSa, spectrumCurve } from '../../core/norm/nsr10a.js';
export { tableFa, tableFv, importanceI, makeSpectrum, spectrumSa, spectrumCurve };

export function fhe(p) {
  const f = { sp: makeSpectrum(p.eq), R: Rfactor(p.eq), H: totalHeight(p), lv: [], W: 0 };
  f.Ta = p.eq.TaOverride > 0 ? p.eq.TaOverride : p.eq.Ct * Math.pow(f.H, p.eq.alpha);
  f.T = f.Ta;
  f.k = f.T <= 0.5 ? 1 : f.T <= 2.5 ? 0.75 + 0.5 * f.T : 2;
  f.Sa = p.eq.SaOverride > 0 ? p.eq.SaOverride : spectrumSa(f.sp, f.T);
  let sum = 0;
  for (const w of levelWeights(p)) {
    const l = { level: w.level, W: w.W, z: elevation(p, w.level), F: 0, Cvx: 0, Vstory: 0 };
    l.wk = l.W * Math.pow(l.z, f.k); sum += l.wk; f.W += l.W; f.lv.push(l);
  }
  f.Vs = f.Sa * f.W;
  let acc = 0;
  for (let i = f.lv.length - 1; i >= 0; i--) {
    f.lv[i].Cvx = sum > 0 ? f.lv[i].wk / sum : 0;
    f.lv[i].F = f.lv[i].Cvx * f.Vs;
    acc += f.lv[i].F; f.lv[i].Vstory = acc;
  }
  return f;
}
