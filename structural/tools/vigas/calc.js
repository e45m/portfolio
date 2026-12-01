// Vigas rectangulares de concreto: flexión y cortante por secciones. Unidades: kN, m, MPa (áreas en cm²).
export const defaultInput = () => ({
  fc: 28, fy: 420, Es: 210000, bw: 0.1, d: 0.55, dp: 0.02,
  crit: 0,            // 0: ρmax = 0.75·ρb (C.10.3.3) · 1: ρ con εt = límite
  etLim: 0.005, halfRhoMin: false, cc: 40, phiF: 0.9, phiV: 0.85, fytFactor: 2 / 3, vsDividePhi: false,
});
export const defaultSections = () => ([
  { name: 'A-1 izq', Mu: 162, AsProv: 4, Vd: 6.9, s: 0.1, AvProv: 1.99 }, { name: 'A-1 centro', Mu: 5, AsProv: 4, Vd: 3, s: 0.15, AvProv: 1.99 },
  { name: 'A-1 der', Mu: -6.9, AsProv: 4, Vd: 7.55, s: 0.1, AvProv: 1.99 }, { name: 'B-1 izq', Mu: 3, AsProv: 4, Vd: 6.9, s: 0.1, AvProv: 1.99 },
  { name: 'B-1 centro', Mu: 3, AsProv: 4, Vd: 3, s: 0.15, AvProv: 1.99 }, { name: 'B-1 der', Mu: 3, AsProv: 4, Vd: 7.55, s: 0.1, AvProv: 1.99 },
]);
export const beta1MPa = (fc) => Math.max(0.65, Math.min(0.85, 0.85 - (0.05 / 7) * (fc - 28)));

export function beamLimits(i) {
  const L = {};
  L.beta1 = beta1MPa(i.fc);
  L.Ec = 3900 * Math.sqrt(i.fc);
  L.rhoB = ((0.85 * L.beta1 * i.fc) / i.fy) * (0.003 / (i.fy / i.Es + 0.003));
  L.rhoMax = i.crit === 0 ? 0.75 * L.rhoB : ((0.85 * L.beta1 * i.fc) / i.fy) * (0.003 / (0.003 + i.etLim));
  L.As1 = ((0.25 * Math.sqrt(i.fc)) / i.fy) * i.bw * i.d * 1e4;
  L.As2 = ((1.4 * i.bw * i.d) / i.fy) * 1e4;
  L.AsMin = Math.max(L.As1, L.As2);
  L.rhoMin = L.AsMin / (i.bw * i.d) / 1e4 / (i.halfRhoMin ? 2 : 1);
  L.k = 0.85 * i.fc * i.bw * i.d * 1000;
  const fs = (2 / 3) * i.fy;
  L.smaxMm = Math.min(380 * (280 / fs) - 2.5 * i.cc, 300 * (280 / fs));
  L.phiVc = i.phiV * 0.17 * Math.sqrt(i.fc) * 1000 * i.bw * i.d;
  L.vc33 = 0.33 * Math.sqrt(i.fc) * i.bw * i.d * 1000;
  L.halfPhiVc = 0.5 * L.phiVc;
  return L;
}
// s = { Mu [kN·m], AsProv [cm²], Vd [kN], s [m], AvProv [cm²] }
export function beamSection(i, L, s) {
  const r = { flexOk: true };
  const arg = 1 - (2 * Math.abs(s.Mu)) / (i.phiF * L.k * i.d);
  if (arg < 0) { r.flexOk = false; r.flexStatus = 'bad'; r.flexText = 'Insuficiente'; r.rho = r.rhoDesign = r.AsReq = NaN; }
  else {
    r.rho = (L.k / i.fy) * (1 - Math.sqrt(arg)) / (i.bw * i.d) / 1000;
    r.rhoDesign = Math.max(r.rho, L.rhoMin);
    r.AsReq = r.rhoDesign * i.bw * i.d * 1e4;
    if (r.rho > L.rhoMax) { r.flexStatus = 'bad'; r.flexText = 'ρ>ρmax'; }
    else if (s.AsProv < r.AsReq) { r.flexStatus = 'bad'; r.flexText = 'As<req'; }
    else { r.flexStatus = 'ok'; r.flexText = 'OK'; }
  }
  const vs = s.Vd - L.phiVc;
  r.Vs = vs > 0 ? (i.vsDividePhi ? vs / i.phiV : vs) : 0;
  r.smax = r.Vs <= L.vc33 ? Math.min(0.6, i.d / 2) : Math.min(0.3, i.d / 4);
  const fyt = i.fytFactor * i.fy;
  r.AvMin = (Math.max(0.35, 0.062 * Math.sqrt(i.fc)) * i.bw * s.s / fyt) * 1e4;
  r.AvReq = ((r.Vs * s.s) / (i.d * fyt * 1000)) * 1e4;
  r.AvDesign = Math.max(r.AvMin, r.AvReq);
  if (s.s > r.smax + 1e-9) { r.shearStatus = 'bad'; r.shearText = 's>smax'; }
  else if (s.AvProv < r.AvDesign) { r.shearStatus = 'bad'; r.shearText = 'Av<req'; }
  else { r.shearStatus = 'ok'; r.shearText = 'OK'; }
  return r;
}
// Bloque de esfuerzos para el As suministrado: a, c y εs (m)
export function stressBlock(i, L, AsProv) {
  const a = (AsProv * 1e-4 * i.fy) / (0.85 * i.fc * i.bw), c = a / L.beta1;
  return { a, c, epsS: c > 0 ? (0.003 * (i.d - c)) / c : 0, T: AsProv * i.fy * 0.1 };
}
// Datos de entrada del despiece de viga (m; índices de barra 0 = #3 … 7 = #10)
export function handoffBeam(i, f, s, bi, si, tensionBottom, nTens) {
  return { type: 0, bbw: i.bw, bh: f.h / 1000, brec: f.rec / 1000, bn1: tensionBottom ? nTens : 2, bi1: tensionBottom ? bi : 1, bn2: tensionBottom ? 2 : nTens, bi2: tensionBottom ? 1 : bi, bn3: 0, bis: si, bs1: s, bs2: Math.min(2 * s, 0.3), bzs: (2 * f.h) / 1000 };
}
