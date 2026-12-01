// Placa de entrepiso maciza (franja de 1 m), escalera y cimentación.
import { stripDesign, barAreaMm2, barDb } from '../../core/rc/strip.js';
import { stairDesign, StairType } from '../../core/rc/stair.js';
import { planInfo, wcx, wcy } from './model.js';

export function designSlab(p) {
  const f = p.floor, r = { span: f.span, h: p.ld.slabT };
  r.wD = p.ld.slabT * p.mat.gammaConc + p.ld.finT * p.ld.finGamma + p.ld.finExtra;
  r.wL = p.ld.live;
  r.wu = 1.2 * r.wD + 1.6 * r.wL;
  r.Mu = (r.wu * f.span * f.span) / 12;
  r.Vu = (r.wu * f.span) / 2;
  r.o = stripDesign({ fc: f.fc, fy: f.fy, Mu: r.Mu, Vu: r.Vu, b: 1, h: r.h, rec: f.rec, rhoTemp: 0.0018 });
  r.flexOk = r.o.flexOk; r.shearOk = r.o.shearOk;
  r.Ec = 3900 * Math.sqrt(f.fc) * 1000;
  r.I = r.h ** 3 / 12;
  r.deflL = (r.wL * f.span ** 4) / (384 * r.Ec * r.I);
  r.deflLimit = f.span / 360;
  r.deflOk = r.deflL <= r.deflLimit;
  r.hMin = f.span / 28;
  r.hOk = r.h >= r.hMin - 1e-9;
  r.AsProvided = barAreaMm2(barDb(p.det.slabBar)) / 100 / p.det.slabS;
  r.ok = r.flexOk && r.shearOk && (r.hOk || r.deflOk);          // h ≥ hmin exime del cálculo de deflexiones
  return r;
}

export function stairInput(p) {
  const s = p.stair;
  return { type: s.landing ? StairType.Landing : StairType.Straight, fc: p.floor.fc, fy: p.floor.fy, g: s.g, r: s.r, n: s.n, B: s.B, t: s.t, Ll: s.Ll, tl: s.tl, fin: 1, live: 3, gc: p.mat.gammaConc, rec: p.floor.rec };
}
export function designStair(p) { const input = stairInput(p); return { input, out: stairDesign(input) }; }

export function designFoundation(p, a, d, localSpan = 2) {
  const F = p.fnd, pi = planInfo(p), g = p.mat.gammaConc;
  const f = { walls: [], P: 0, Pu: 0 };
  f.Lx = pi.Lx + 2 * F.extra; f.Ly = pi.Ly + 2 * F.extra; f.A = f.Lx * f.Ly;
  f.xc = (pi.xmin + pi.xmax) / 2; f.yc = (pi.ymin + pi.ymax) / 2;
  f.Wplate = f.A * F.slabH * g;
  let Lw = 0;
  p.walls.forEach((w, i) => {
    Lw += w.L;
    const fw = { wall: w.id, P: 0, w: 0, wu: 0 };
    if (i < d.base.length) {
      const b = d.base[i];
      fw.P = b.D + b.L;
      fw.wu = Math.max(b.c2, b.c3, 1.4 * b.D) / w.L;
      fw.w = fw.P / w.L;
    }
    fw.Vu = (fw.wu * localSpan) / 2;
    fw.Mu = (fw.wu * localSpan * localSpan) / 12;
    fw.o = stripDesign({ fc: F.fc, fy: F.fy, Mu: fw.Mu, Vu: fw.Vu, b: F.beamB, h: F.beamH, rec: F.rec, rhoTemp: 0 });
    f.walls.push(fw); f.P += fw.P; f.Pu += fw.wu * w.L;
  });
  f.Wbeams = Lw * F.beamB * Math.max(0, F.beamH - F.slabH) * g;
  const W = f.P + f.Wplate + f.Wbeams;
  f.qStatic = W / f.A; f.okStatic = f.qStatic <= F.qadm;
  let sx = 0, sy = 0, sp = 0;
  for (let i = 0; i < p.walls.length && i < d.base.length; i++) { const P = d.base[i].D + d.base[i].L; sx += P * wcx(p.walls[i]); sy += P * wcy(p.walls[i]); sp += P; }
  f.ex = 0; f.ey = 0;
  if (sp > 0) { f.ex = sx / sp - f.xc; f.ey = sy / sp - f.yc; }
  let M = 0; for (const l of a.f.lv) M += l.F * l.z;
  M /= a.f.R; f.Mx = f.My = M;
  const Ix = (f.Lx * f.Ly ** 3) / 12, Iy = (f.Ly * f.Lx ** 3) / 12;
  let qmax = 0, qmin = 1e18;
  for (let dir = 0; dir < 2; dir++) {
    const mx = (dir === 1 ? 0.7 * M : 0) + W * f.ey, my = (dir === 0 ? 0.7 * M : 0) + W * f.ex;
    for (const sx2 of [-1, 1]) for (const sy2 of [-1, 1]) {
      const q = W / f.A + (sy2 * Math.abs(mx) * (f.Ly / 2)) / Ix + (sx2 * Math.abs(my) * (f.Lx / 2)) / Iy;
      qmax = Math.max(qmax, q); qmin = Math.min(qmin, q);
    }
  }
  f.qSeismicMax = qmax; f.qSeismicMin = qmin; f.noUplift = qmin >= 0;
  f.okSeismic = qmax <= 1.33 * F.qadm && f.noUplift;
  const topT = 0.1;
  f.plate = stripDesign({ fc: F.fc, fy: F.fy, b: 1, h: topT, rec: 0.03, rhoTemp: 0.0018 });
  f.plateAsMin = 0.0018 * 100 * topT * 100;
  f.concreteM3 = f.A * F.slabH + Lw * F.beamB * Math.max(0, F.beamH - F.slabH);
  return f;
}
