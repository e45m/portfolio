// Análisis por rigidez de la planta de muros: rigidez, centros, torsión, cortante por muro y derivas.
import { Em, Gm, wcx, wcy, storyHeight, elevation, planInfo } from './model.js';
import { fhe } from './seismic.js';
import { levelWeights } from './model.js';

// voladizo desde la base hasta H (flexión + cortante)
export function wallStiffness(m, L, H) {
  const I = (m.tEff * L ** 3) / 12, A = m.tEff * L;
  return 1 / (H ** 3 / (3 * Em(m) * I) + (1.2 * H) / (A * Gm(m)));
}
// entrepiso de muro biempotrado de altura h (derivas)
export function wallStoryStiffness(m, L, h) {
  const I = (m.tEff * L ** 3) / 12, A = m.tEff * L;
  return 1 / (h ** 3 / (12 * Em(m) * I) + (1.2 * h) / (A * Gm(m)));
}

export function levelRigidity(p, story, Hc) {
  const r = { story, H: Hc, R: [], sumRx: 0, sumRy: 0, Xr: 0, Yr: 0, Xm: 0, Ym: 0, ex: 0, ey: 0, J: 0 };
  let sRxY = 0, sRyX = 0;
  for (const w of p.walls) {
    const k = wallStiffness(p.mat, w.L, Hc);
    r.R.push(k);
    if (w.dir === 'X') { r.sumRx += k; sRxY += k * wcy(w); } else { r.sumRy += k; sRyX += k * wcx(w); }
  }
  r.Xr = r.sumRy > 0 ? sRyX / r.sumRy : 0;
  r.Yr = r.sumRx > 0 ? sRxY / r.sumRx : 0;
  p.walls.forEach((w, i) => {
    if (w.dir === 'X') { const dy = wcy(w) - r.Yr; r.J += r.R[i] * dy * dy; } else { const dx = wcx(w) - r.Xr; r.J += r.R[i] * dx * dx; }
  });
  return r;
}

export function distributeShear(p, r, Ly, Lx, V, dir) {
  const n = p.walls.length, z = () => new Array(n).fill(0);
  const d = { dir, V, direct: z(), torP: z(), torM: z(), total: z() };
  const sumR = dir === 'X' ? r.sumRx : r.sumRy;
  d.ea = p.eq.eAcc * (dir === 'X' ? Ly : Lx);
  for (let c = 0; c < 2; c++) {
    const ea = c === 0 ? d.ea : -d.ea;
    const M = dir === 'X' ? -V * (r.Ym - r.Yr + ea) : V * (r.Xm - r.Xr + ea);
    for (let i = 0; i < n; i++) {
      const w = p.walls[i];
      let vt = 0;
      if (r.J > 0) vt = w.dir === 'X' ? (-M * r.R[i] * (wcy(w) - r.Yr)) / r.J : (M * r.R[i] * (wcx(w) - r.Xr)) / r.J;
      (c === 0 ? d.torP : d.torM)[i] = vt;
    }
  }
  for (let i = 0; i < n; i++) {
    const w = p.walls[i];
    if (w.dir === dir && sumR > 0) d.direct[i] = (V * r.R[i]) / sumR;
    let best = 0;
    for (let c = 0; c < 2; c++) {
      const vt = (c === 0 ? d.torP : d.torM)[i];
      const tot = w.dir === dir ? d.direct[i] + (vt > 0 ? vt : 0) : Math.abs(vt);   // la torsión que alivia se desprecia
      best = Math.max(best, tot);
    }
    d.total[i] = best;
  }
  return d;
}

export function analyze(p) {
  const a = { f: fhe(p), lw: levelWeights(p), st: [] };
  const pi = planInfo(p);
  for (let s = 1; s <= p.nStories; s++) {
    const st = { story: s, H: elevation(p, s), h: storyHeight(p, s) };
    st.rig = levelRigidity(p, s, st.H);
    st.rig.Xm = a.lw[s - 1].xm; st.rig.Ym = a.lw[s - 1].ym;
    st.rig.ex = st.rig.Xm - st.rig.Xr; st.rig.ey = st.rig.Ym - st.rig.Yr;
    const V = a.f.lv[s - 1].Vstory;
    st.dx = distributeShear(p, st.rig, pi.Ly, pi.Lx, V, 'X');
    st.dy = distributeShear(p, st.rig, pi.Ly, pi.Lx, V, 'Y');
    for (const [d, key, wkey] of [[st.dx, 'driftX', 'wallDriftX'], [st.dy, 'driftY', 'wallDriftY']]) {
      let best = 0, bw = -1;
      p.walls.forEach((w, i) => {
        if (w.dir !== d.dir) return;
        const dr = d.total[i] / wallStoryStiffness(p.mat, w.L, st.h) / st.h;
        if (dr > best) { best = dr; bw = i; }
      });
      st[key] = best; st[wkey] = bw;
    }
    a.st.push(st);
  }
  a.maxDrift = Math.max(0, ...a.st.map((s) => Math.max(s.driftX, s.driftY)));
  return a;
}
