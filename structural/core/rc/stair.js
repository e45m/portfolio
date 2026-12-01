// Escaleras de concreto reforzado: cinco tipologías. kN, m, kPa, MPa.
import { stripDesign } from './strip.js';

export const StairType = { Straight: 0, Landing: 1, CantStep: 2, Stringers: 3, CentralBeam: 4 };
export const stairTypeName = (t) => ['Recta, losa inclinada apoyada en vigas', 'Tramo con descanso (losa quebrada)', 'Peldaños en voladizo desde un muro',
  'Peldaños apoyados en dos zancas laterales', 'Peldaños en voladizo sobre zanca central'][t];

const mk = (name, unit, a, Mu, Vu, b, h, rhoTemp = 0.0018) => ({ name, unit, Mu, Vu, b, h, o: stripDesign({ fc: a.fc, fy: a.fy, Mu, Vu, b, h, rec: a.rec, rhoTemp }) });

export function stairDesign(i) {
  const a = { type: 0, fc: 21, fy: 420, g: 0.28, r: 0.175, n: 10, B: 1.2, t: 0.15, Ll: 1.2, tl: 0.15, fin: 1, live: 3, rec: 0.025, bz: 0.25, hz: 0.4, gc: 24, ...i };
  const o = { run: a.n * a.g, rise: a.n * a.r, theta: Math.atan2(a.r, a.g), chk: [], warn: [], RA: 0, RB: 0 };
  o.incl = Math.hypot(o.run, o.rise);
  const c = Math.cos(o.theta);
  o.tv = a.t / c;
  const wlive = 1.6 * a.live;
  o.wdFlight = a.gc * (a.t / c + a.r / 2) + a.fin;
  o.wuFlight = 1.2 * o.wdFlight + wlive;
  o.wuLanding = 1.2 * (a.gc * a.tl + a.fin) + wlive;
  const two = 2 * a.r + a.g;
  if (two < 0.6 || two > 0.64) o.warn.push(`2·r + g = ${Math.round(two * 1000)} mm fuera del rango cómodo 600–640 mm.`);
  if (a.r > 0.18) o.warn.push('Contrahuella mayor de 180 mm.');
  if (a.g < 0.25) o.warn.push('Huella menor de 250 mm.');
  if (a.B < 0.9) o.warn.push('Ancho libre menor de 900 mm.');
  switch (a.type) {
    case StairType.Straight: {
      const L = o.run, w = o.wuFlight;
      o.RA = o.RB = (w * L) / 2;
      const d = a.t - a.rec - 0.0127 / 2;
      o.chk.push(mk('Losa del tramo (positivo)', 'por m de ancho', a, (w * L * L) / 8, (w * L) / 2 - w * d, 1, a.t));
      break;
    }
    case StairType.Landing: {
      const Lr = o.run, Ll = a.Ll, Lt = Lr + Ll, wf = o.wuFlight, wl = o.wuLanding;
      o.RA = (wf * Lr * (Lt - Lr / 2) + (wl * Ll * Ll) / 2) / Lt;
      o.RB = wf * Lr + wl * Ll - o.RA;
      let Mf = 0, Ml = 0;
      for (let k = 0; k <= 2000; k++) {
        const x = (Lt * k) / 2000;
        const M = x <= Lr ? o.RA * x - (wf * x * x) / 2 : o.RA * x - wf * Lr * (x - Lr / 2) - (wl * (x - Lr) * (x - Lr)) / 2;
        if (x <= Lr) Mf = Math.max(Mf, M); else Ml = Math.max(Ml, M);
      }
      const d = a.t - a.rec - 0.0127 / 2;
      o.chk.push(mk('Tramo inclinado (positivo máx.)', 'por m de ancho', a, Mf, o.RA - wf * d, 1, a.t));
      if (Ml > 0) o.chk.push(mk('Descanso (positivo máx.)', 'por m de ancho', a, Ml, o.RB - wl * (a.tl - a.rec), 1, a.tl));
      break;
    }
    case StairType.CantStep:
    case StairType.CentralBeam: {
      const Lv = a.type === StairType.CantStep ? a.B : a.B / 2, hs = a.t + a.r / 2;
      const w = 1.2 * (a.gc * a.g * hs + a.fin * a.g) + 1.6 * a.live * a.g;
      const Mu = (w * Lv * Lv) / 2, Vu = w * (Lv - (hs - a.rec - 0.0095));
      o.chk.push(mk('Peldaño en voladizo (negativo en el apoyo)', 'por peldaño', a, Mu, Vu, a.g, hs, 0.0018));
      o.RA = w * Lv;
      if (a.type === StairType.CentralBeam) {
        const wa = 1.2 * o.wdFlight + 1.6 * a.live, wb = wa * a.B + (1.2 * a.gc * a.bz * a.hz) / c, L = o.run;
        const dz = a.hz - a.rec - 0.0095 - 0.0159 / 2;
        o.chk.push(mk('Zanca central (positivo)', 'viga', a, (wb * L * L) / 8, (wb * L) / 2 - wb * dz, a.bz, a.hz, 0));
      } else if (a.B > 1.5) o.warn.push('Voladizo mayor de 1.5 m: verifique deflexiones y torsión en el muro.');
      break;
    }
    case StairType.Stringers: {
      const hs = a.t + a.r / 2;
      const w = 1.2 * (a.gc * a.g * hs + a.fin * a.g) + 1.6 * a.live * a.g, Lc = Math.max(0.2, a.B - a.bz);
      o.chk.push(mk('Peldaño entre zancas (positivo)', 'por peldaño', a, (w * Lc * Lc) / 8, (w * Lc) / 2 - w * (hs - a.rec - 0.0095), a.g, hs, 0.0018));
      const wa = 1.2 * o.wdFlight + 1.6 * a.live, wb = wa * (a.B / 2) + (1.2 * a.gc * a.bz * a.hz) / c, L = o.run, dz = a.hz - a.rec - 0.0095 - 0.0159 / 2;
      o.RA = o.RB = (wb * L) / 2;
      o.chk.push(mk('Zanca lateral (positivo)', 'por zanca', a, (wb * L * L) / 8, (wb * L) / 2 - wb * dz, a.bz, a.hz, 0));
      break;
    }
  }
  return o;
}
