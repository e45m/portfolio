// Modelo de datos del proyecto de mampostería (NSR-10 títulos A, B, D y E). m, kN, kPa, MPa (f'm en kN/m²).
// Todas las plantas de muros son iguales.
export function newProject() {
  return {
    info: { name: 'Proyecto', owner: '', location: '', engineer: '', date: '', firm: '' },
    mat: { fm: 14000, mortarMPa: 17.5, groutMPa: 21, fy: 420, EmFactor: 750, GmFactor: 0.4, tEff: 0.15, tShear: 0.1, gammaMasonry: 13, gammaConc: 24 },
    eq: { Aa: 0.2, Av: 0.2, soil: 'C', FaOverride: 0, FvOverride: 0, group: 1, IOverride: 0, R0: 2, phiA: 1, phiP: 1, phiR: 1, Ct: 0.049, alpha: 0.75,
      TaOverride: 0, SaOverride: 0, eAcc: 0.05, driftLimit: 0.005, orthogonal: 0.3 },
    ld: { slabT: 0.15, finT: 0.04, finGamma: 22, finExtra: 1, live: 1.8, wallH: 2.6, partLen: 30, partT: 0.15, partH: 2.3, parapetLen: 66, parapetT: 0.15, parapetH: 1,
      stairW: 30, roofSlabT: 0.15, roofExtra: 2.1, roofLive: 0.35, hail: 1, roofParapet: true },
    fnd: { qadm: 100, Df: 1, slabH: 0.7, beamB: 0.3, beamH: 1, extra: 0.5, fc: 21, fy: 420, rec: 0.075 },
    det: { vertBar: 1, vertS: 0.33, horBar: 0, horS: 0.8, tieBar: 0, tieN: 2, coronaB: 0.15, coronaH: 0.1, slabBar: 1, slabS: 0.25, lap: 0.6 },
    floor: { span: 4.8, fc: 21, fy: 420, rec: 0.025, dwellings: 1 },
    stair: { landing: true, n: 8, g: 0.28, r: 0.175, t: 0.12, B: 1, Ll: 1, tl: 0.12 },
    nStories: 4, storyH: [2.8, 2.8, 2.8, 2.8],
    walls: [], otypes: [], openings: [], panels: [], voids: [],
  };
}
export const Em = (m) => m.EmFactor * m.fm;
export const Gm = (m) => m.GmFactor * Em(m);
export const Rfactor = (e) => e.R0 * e.phiA * e.phiP * e.phiR;
export const wcx = (w) => (w.dir === 'X' ? w.a + w.L / 2 : w.c);
export const wcy = (w) => (w.dir === 'X' ? w.c : w.a + w.L / 2);
export const storyHeight = (p, s) => (s >= 1 && s <= p.storyH.length ? p.storyH[s - 1] : 2.8);
export const elevation = (p, level) => { let z = 0; for (let i = 1; i <= level; i++) z += storyHeight(p, i); return z; };
export const totalHeight = (p) => elevation(p, p.nStories);
export const otype = (p, name) => p.otypes.find((t) => t.name === name) || null;
export const wallById = (p, id) => p.walls.find((w) => w.id === id) || null;
export const rectArea = (r) => r.w * r.h;

export function planInfo(p) {
  const o = { Aslab: 0, Avoid: 0, Anet: 0, cxSlab: 0, cySlab: 0, Lx: 0, Ly: 0, xmin: 0, ymin: 0, xmax: 0, ymax: 0, LwallX: 0, LwallY: 0, Lwall: 0, cxWall: 0, cyWall: 0 };
  let sx = 0, sy = 0, vx = 0, vy = 0;
  for (const r of p.panels) { const a = rectArea(r); o.Aslab += a; sx += a * (r.x0 + r.w / 2); sy += a * (r.y0 + r.h / 2); }
  for (const r of p.voids) { const a = rectArea(r); o.Avoid += a; vx += a * (r.x0 + r.w / 2); vy += a * (r.y0 + r.h / 2); }
  o.Anet = o.Aslab - o.Avoid;
  if (o.Anet > 0) { o.cxSlab = (sx - vx) / o.Anet; o.cySlab = (sy - vy) / o.Anet; }
  let x0 = 1e300, y0 = 1e300, x1 = -1e300, y1 = -1e300, wx = 0, wy = 0;
  const ext = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
  for (const w of p.walls) {
    if (w.dir === 'X') { ext(w.a, w.c, w.a + w.L, w.c); o.LwallX += w.L; } else { ext(w.c, w.a, w.c, w.a + w.L); o.LwallY += w.L; }
    wx += w.L * wcx(w); wy += w.L * wcy(w);
  }
  for (const r of p.panels) ext(r.x0, r.y0, r.x0 + r.w, r.y0 + r.h);
  o.Lwall = o.LwallX + o.LwallY;
  if (o.Lwall > 0) { o.cxWall = wx / o.Lwall; o.cyWall = wy / o.Lwall; }
  if (x1 >= x0) { o.xmin = x0; o.ymin = y0; o.xmax = x1; o.ymax = y1; o.Lx = x1 - x0; o.Ly = y1 - y0; }
  return o;
}

// Peso de cada nivel [kN] y centro de masa
export function levelWeights(p) {
  const out = [], pi = planInfo(p), L = p.ld;
  for (let i = 1; i <= p.nStories; i++) {
    const w = { level: i, roof: i === p.nStories, slab: 0, finish: 0, walls: 0, partitions: 0, parapets: 0, stair: 0, extra: 0, W: 0, xm: 0, ym: 0, areaLoad: 0 };
    const thick = w.roof ? L.roofSlabT : L.slabT;
    w.slab = thick * p.mat.gammaConc * pi.Anet;
    if (w.roof) w.extra = L.roofExtra * pi.Anet; else w.finish = (L.finT * L.finGamma + L.finExtra) * pi.Anet;
    if (!w.roof) {
      w.walls = pi.Lwall * p.mat.tEff * L.wallH * p.mat.gammaMasonry;
      w.partitions = L.partLen * L.partT * L.partH * p.mat.gammaMasonry;
      w.stair = L.stairW;
    }
    if (!w.roof || L.roofParapet) w.parapets = L.parapetLen * L.parapetT * L.parapetH * p.mat.gammaMasonry;
    w.W = w.slab + w.finish + w.walls + w.partitions + w.parapets + w.stair + w.extra;
    const rest = w.W - w.walls, den = Math.max(1e-12, w.W);
    w.xm = (rest * pi.cxSlab + w.walls * pi.cxWall) / den;
    w.ym = (rest * pi.cySlab + w.walls * pi.cyWall) / den;
    w.areaLoad = pi.Anet > 0 ? (w.W - w.walls) / pi.Anet : 0;
    out.push(w);
  }
  return out;
}
