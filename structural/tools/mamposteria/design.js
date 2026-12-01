// Diseño de muros de mampostería parcialmente reforzada (NSR-10 título D, criterio de la hoja de cálculo).
import { planInfo, storyHeight, Rfactor } from './model.js';

export const DEFAULT_DP = { phiShear: 0.6, phiFlex: 0.85, dEdge: 0.3, liveRoof: -1 };

export function designWall(p, a, story, wi, Dacc, Lacc, dp = DEFAULT_DP) {
  const w = p.walls[wi], st = a.st[story - 1];
  const d = { wall: wi, L: w.L, D: Dacc[wi], Lv: Lacc[wi], Vu: [0, 0], Mu: [0, 0], MVd: [0, 0], Vm: [0, 0], Vnmax: [0, 0], phiVm: [0, 0], shearOk: [true, true], VsReq: [0, 0] };
  d.c1 = 1.4 * d.D; d.c2 = 1.2 * d.D + 1.6 * d.Lv; d.c3 = 1.2 * d.D + d.Lv; d.c4 = 0.9 * d.D;
  const R = Rfactor(p.eq), k = p.eq.orthogonal;
  const Vx = st.dx.total[wi], Vy = st.dy.total[wi];
  d.Vux = Vx / R; d.Vuy = Vy / R; d.Mux = (Vx * st.h) / R; d.Muy = (Vy * st.h) / R;
  d.Vu = [d.Vux + k * d.Vuy, d.Vuy + k * d.Vux];
  d.Mu = [d.Mux + k * d.Muy, d.Muy + k * d.Mux];
  const fmMPa = p.mat.fm / 1000, b = w.L * p.mat.tShear * Math.sqrt(fmMPa) * 1000;
  for (let c = 0; c < 2; c++) {
    const V = d.Vu[c], X = V > 1e-12 ? d.Mu[c] / (V * 0.8 * w.L) : 1e9, base = 0.25 * d.c4;
    d.MVd[c] = X;
    if (X > 1) { d.Vm[c] = 0.2 * b + base; d.Vnmax[c] = 0.33 * b; }
    else if (X < 0.25) { d.Vm[c] = 0.3 * b + base; d.Vnmax[c] = 0.5 * b; }
    else { d.Vm[c] = (0.33 - 0.13 * X) * b + base; d.Vnmax[c] = (0.56 - 0.23 * X) * b; }
    d.phiVm[c] = dp.phiShear * d.Vm[c];
    d.shearOk[c] = d.phiVm[c] >= V && V / dp.phiShear <= d.Vnmax[c] + 1e-9;
    d.VsReq[c] = Math.max(0, V / dp.phiShear - d.Vm[c]);
  }
  const Mmax = Math.max(d.Mu[0], d.Mu[1]);
  d.AsReq = (Mmax / ((w.L - dp.dEdge) * p.mat.fy * 1000 * dp.phiFlex)) * 1e4;
  d.sigma = (d.c2 / (p.mat.tEff * w.L) + (6 * Mmax) / (p.mat.tEff * w.L * w.L)) / 1000;
  d.needsEdge = d.sigma >= 0.2 * fmMPa;
  d.ok = d.shearOk[0] && d.shearOk[1];
  return d;
}

export function design(p, a, dp = DEFAULT_DP) {
  const r = { st: new Array(p.nStories), nFail: 0, nEdge: 0, base: [] };
  const n = p.walls.length, L = p.ld;
  const Dacc = new Array(n).fill(0), Lacc = new Array(n).fill(0);
  for (let s = p.nStories; s >= 1; s--) {
    const lw = a.lw[s - 1];
    const liveArea = lw.roof ? (dp.liveRoof >= 0 ? dp.liveRoof : L.roofLive + L.hail) : L.live;
    const sd = { story: s, w: [], nFail: 0, nEdge: 0 };
    p.walls.forEach((w, i) => {
      const tribArea = w.L * w.trib;
      Dacc[i] += lw.areaLoad * tribArea + storyHeight(p, s) * p.mat.tEff * w.L * p.mat.gammaMasonry;
      Lacc[i] += liveArea * tribArea;
    });
    for (let i = 0; i < n; i++) {
      const d = designWall(p, a, s, i, Dacc, Lacc, dp);
      if (!d.ok) sd.nFail++;
      if (d.needsEdge) sd.nEdge++;
      sd.w.push(d);
    }
    r.nFail += sd.nFail; r.nEdge += sd.nEdge; r.st[s - 1] = sd;
    if (s === 1) {
      for (let i = 0; i < n; i++) {
        const b = { D: Dacc[i], L: Lacc[i], Vx: 0, Vy: 0, Mx: 0, My: 0 };
        b.c2 = 1.2 * b.D + 1.6 * b.L; b.c3 = 1.2 * b.D + b.L; b.c4 = 0.9 * b.D;
        r.base.push(b);
      }
    }
  }
  const R = Rfactor(p.eq);
  for (let i = 0; i < n; i++) {
    const b = r.base[i];
    for (let s = 1; s <= p.nStories; s++) {
      const st = a.st[s - 1], h = storyHeight(p, s);
      if (s === 1) { b.Vx = st.dx.total[i] / R; b.Vy = st.dy.total[i] / R; }
      b.Mx += (st.dx.total[i] * h) / R; b.My += (st.dy.total[i] * h) / R;
    }
  }
  r.ok = r.nFail === 0;
  return r;
}
