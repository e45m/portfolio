// Losa de puente (refuerzo perpendicular al tráfico y de distribución).
// Unidades del libro: kgf/cm², cm, tonf, tonf·m (νu en tonf/m²). Estados: 'ok' | 'warn' | 'bad'.
export const defaultInput = () => ({ fc: 280, fy: 4200, Es: 2040000, bw: 100, phiF: 0.9, phiV: 0.85, distFraction: 1 / 3, rhoMinDist: 0.0018, ccMm: 25, barMain: 1, barDist: 0 });
export const defaultSections = () => [
  { name: 'Centro', d: 16, Mu: 0.27, AsProv: 5.4, AsDistProv: 5.4, Vd: 1.82 },
  { name: 'Apoyo', d: 16, Mu: 0.44, AsProv: 5.4, AsDistProv: 5.4, Vd: 1.82 },
];

export function slabLimits(inp) {
  const L = {};
  L.beta1 = Math.max(0.65, Math.min(0.85, 0.85 - (0.05 / 70) * (inp.fc - 280)));
  L.rhoB = ((0.85 * L.beta1 * inp.fc) / inp.fy) * (0.003 / (inp.fy / inp.Es + 0.003));
  L.rhoMax = 0.75 * L.rhoB;
  L.rhoMin = Math.max(0.8 * Math.sqrt(inp.fc), 14) / inp.fy;
  const fsMPa = (2 / 3) * inp.fy * 0.0980665;
  L.smaxMm = (380 * 280) / fsMPa - 2.5 * inp.ccMm;
  L.phiVc = inp.phiV * 0.53 * Math.sqrt(inp.fc) * 10;      // tonf/m²
  L.vsLimit = 2.1 * Math.sqrt(inp.fc) * 10;
  return L;
}

function flexure(inp, d, MuTm) {
  const k = 0.85 * inp.fc * d * inp.bw, arg = 1 - (2 * Math.abs(MuTm) * 1e5) / (0.9 * k * d);
  if (arg < 0) return null;
  const rho = (k / inp.fy) * (1 - Math.sqrt(arg)) / (d * inp.bw);
  return { rho, As: rho * inp.bw * d };
}

export function slabSection(inp, L, s) {
  const r = { rho: NaN, rhoDesign: NaN, AsReq: NaN, flex: 'ok', flexText: '', rhoDist: NaN, AsDistReq: NaN, dist: 'ok', distText: '', nuU: 0, shear: 'ok', shearText: '' };
  const f = flexure(inp, s.d, s.Mu);
  if (!f) { r.flex = 'bad'; r.flexText = 'Insuficiente'; }
  else {
    r.rho = f.rho; r.rhoDesign = Math.max(f.rho, L.rhoMin); r.AsReq = r.rhoDesign * inp.bw * s.d;
    if (f.rho > L.rhoMax) { r.flex = 'bad'; r.flexText = 'ρ > ρmax'; }
    else if (s.AsProv < r.AsReq) { r.flex = 'bad'; r.flexText = 'As < req'; }
    else { r.flex = 'ok'; r.flexText = 'OK'; }
  }
  const g = flexure(inp, s.d, s.Mu * inp.distFraction);
  if (!g) { r.dist = 'bad'; r.distText = 'Insuficiente'; }
  else {
    r.rhoDist = g.rho; r.AsDistReq = Math.max(g.rho, inp.rhoMinDist) * inp.bw * s.d;
    if (s.AsDistProv < r.AsDistReq) { r.dist = 'bad'; r.distText = 'As < req'; } else { r.dist = 'ok'; r.distText = 'OK'; }
  }
  r.nuU = s.Vd / ((inp.bw / 100) * (s.d / 100));
  if (r.nuU <= L.phiVc) { r.shear = 'ok'; r.shearText = 'OK'; }
  else if (r.nuU - L.phiVc <= L.vsLimit) { r.shear = 'warn'; r.shearText = 'Requiere Vs'; }
  else { r.shear = 'bad'; r.shearText = 'Sec. insuf.'; }
  return r;
}

// Datos del croquis de una sección (mm): espesor, separaciones y bloque de Whitney.
export function sectionSketchData(inp, L, s, dbMain, dbDist, barAreaMm2) {
  const sp = (db, AsPerM) => Math.max(30, Math.min(450, Math.floor((barAreaMm2(db) / 100 / AsPerM) * 100) * 10));
  const sM = sp(dbMain, s.AsProv), sD = sp(dbDist, s.AsDistProv);
  const rec = inp.ccMm, h = s.d * 10 + rec + dbDist + dbMain / 2;
  const a = (s.AsProv * inp.fy) / (0.85 * inp.fc * inp.bw), c = a / L.beta1;      // cm
  return { sM, sD, rec, h, a, c, epsS: c > 0 ? (0.003 * (s.d - c)) / c : 0 };
}
