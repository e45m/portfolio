// Muro de contención en voladizo («muro pantalla»): estabilidad (Rankine) y diseño estructural.
// Unidades: kN, m, kPa, MPa; análisis por metro de longitud de muro (igual que el núcleo C++).
import { stripDesign, barSpacing, barAreaMm2, barDb } from '../../core/rc/strip.js';

export const defaultInput = () => ({
  H: 3.0, hf: 0.45, Bt: 0.8, tt: 0.25, tb: 0.4, Bh: 1.8, Df: 0.5,
  gs: 18, phi: 30, beta: 0, q: 10, mu: 0, phiFound: 30, qadm: 200, passive: false, FSv: 2.0, FSd: 1.5,
  fc: 21, fy: 420, gc: 24, rec: 0.05,
  // barras (0 = #3 … 7 = #10) para separaciones y despiece
  bv: 3, bvf: 1, bh: 1, bb: 3, bt: 3, bl: 1,
});

// Presión de contacto de servicio a la distancia x de la punta [kPa]
export function pressureAt(o, x) {
  if (x < 0 || x > o.B) return 0;
  if (o.e <= o.B / 6 + 1e-12) return o.qmin + (o.qmax - o.qmin) * (1 - x / o.B);
  return x < o.contact ? o.qmax * (1 - x / o.contact) : 0;
}
function integ(o, a, b, moment, ref) {
  if (b <= a) return 0;
  const N = 400, hh = (b - a) / N; let s = 0;
  for (let i = 0; i < N; i++) { const x = a + (i + 0.5) * hh; s += pressureAt(o, x) * (moment ? Math.abs(x - ref) : 1) * hh; }
  return s;
}

export function wallDesign(inp0) {
  const inp = { ...defaultInput(), ...inp0 };
  const o = { B: 0, Ka: 0, Kp: 0, Hp: 0, Pa: 0, Pah: 0, Pav: 0, Pq: 0, Pp: 0, sumV: 0, sumH: 0, Mr: 0, Mo: 0, FSv: 0, FSd: 0, xbar: 0, e: 0, qmax: 0, qmin: 0, contact: 0,
    okV: true, okD: true, okQ: true, okE: true, chk: [], warn: [] };
  const ph = (inp.phi * Math.PI) / 180, bt = (inp.beta * Math.PI) / 180;
  o.B = inp.Bt + inp.tb + inp.Bh;
  const B = o.B, hb = inp.tb - inp.tt, cb = Math.cos(bt), root = Math.sqrt(Math.max(0, cb * cb - Math.cos(ph) * Math.cos(ph)));
  o.Ka = (cb * (cb - root)) / (cb + root);
  o.Kp = (1 + Math.sin(ph)) / (1 - Math.sin(ph));
  o.Hp = inp.H + inp.hf + (inp.Bh + hb) * Math.tan(bt);
  o.Pa = 0.5 * o.Ka * inp.gs * o.Hp * o.Hp;
  o.Pah = o.Pa * Math.cos(bt); o.Pav = o.Pa * Math.sin(bt);
  o.Pq = o.Ka * inp.q * o.Hp * cb;

  const fs = [], add = (v, x) => { if (v > 0) fs.push({ v, x }); };
  add(inp.gc * B * inp.hf, B / 2);
  add(inp.gc * inp.tt * inp.H, inp.Bt + inp.tt / 2);
  add(inp.gc * 0.5 * hb * inp.H, inp.Bt + inp.tt + hb / 3);
  add(inp.gs * inp.Bh * inp.H, inp.Bt + inp.tb + inp.Bh / 2);
  add(inp.gs * 0.5 * hb * inp.H, inp.Bt + inp.tt + (2 * hb) / 3);
  add(inp.gs * 0.5 * inp.Bh * inp.Bh * Math.tan(bt), inp.Bt + inp.tb + (2 * inp.Bh) / 3);
  add(inp.q * (B - inp.Bt - inp.tt), inp.Bt + inp.tt + (B - inp.Bt - inp.tt) / 2);
  add(inp.gs * inp.Df * inp.Bt, inp.Bt / 2);
  let sv = 0, mr = 0;
  for (const f of fs) { sv += f.v; mr += f.v * f.x; }
  sv += o.Pav; mr += o.Pav * B;
  const wToe = inp.gc * inp.hf + inp.gs * inp.Df;
  o.Pp = inp.passive ? 0.5 * o.Kp * inp.gs * (inp.Df + inp.hf) * (inp.Df + inp.hf) : 0;
  o.sumV = sv; o.Mr = mr; o.sumH = o.Pah + o.Pq;
  o.Mo = (o.Pah * o.Hp) / 3 + (o.Pq * o.Hp) / 2;
  o.FSv = o.Mo > 0 ? o.Mr / o.Mo : 1e9;
  const mu = inp.mu > 0 ? inp.mu : Math.tan(((2 / 3) * inp.phiFound * Math.PI) / 180);
  o.FSd = o.sumH > 0 ? (mu * sv + o.Pp) / o.sumH : 1e9;
  o.xbar = (mr - o.Mo) / sv;
  o.e = B / 2 - o.xbar;
  if (o.xbar <= 0) { o.okE = false; o.qmax = 1e9; o.qmin = 0; o.contact = 1e-9; }
  else if (o.e <= B / 6) { o.qmax = (sv / B) * (1 + (6 * o.e) / B); o.qmin = (sv / B) * (1 - (6 * o.e) / B); o.contact = B; }
  else { o.contact = 3 * o.xbar; o.qmax = (2 * sv) / o.contact; o.qmin = 0; }
  o.okV = o.FSv >= inp.FSv; o.okD = o.FSd >= inp.FSd; o.okQ = o.qmax <= inp.qadm;
  o.okE = o.okE && o.e <= B / 3 + 1e-9;
  if (!o.okE) o.warn.push('La resultante cae fuera del tercio medio (e > B/3).');
  else if (o.e > B / 6) o.warn.push('La resultante cae fuera del núcleo central (e > B/6): contacto parcial.');
  if (!o.okV) o.warn.push('No cumple el factor de seguridad al volcamiento.');
  if (!o.okD) o.warn.push('No cumple el factor de seguridad al deslizamiento: aumente la base o agregue dentellón.');
  if (!o.okQ) o.warn.push('La presión máxima supera la capacidad admisible.');
  if (inp.tt < 0.2) o.warn.push('Espesor en la corona menor de 200 mm.');

  // ---- diseño estructural (franja de 1 m)
  const mk = (name, Mu, Vu, hh, rho, rec) => {
    const c = { name, Mu: Math.max(0, Mu), Vu: Math.max(0, Vu), h: hh };
    c.o = stripDesign({ fc: inp.fc, fy: inp.fy, Mu: c.Mu, Vu: c.Vu, b: 1, h: hh, rec, rhoTemp: rho }); o.chk.push(c);
  };
  const stem = (y, hh, nm) => {
    const Mu = 1.6 * ((o.Ka * inp.gs * y * y * y) / 6 + (o.Ka * inp.q * y * y) / 2) * cb;
    const Vu = 1.6 * ((o.Ka * inp.gs * y * y) / 2 + o.Ka * inp.q * y) * cb;
    mk(nm, Mu, Vu, hh, 0.0012, inp.rec);
  };
  stem(inp.H, inp.tb, 'Pantalla, base (cara del relleno)');
  stem(inp.H / 2, (inp.tb + inp.tt) / 2, 'Pantalla, media altura');
  { // puntera
    const d = inp.hf - inp.rec - 0.0127 / 2, xs = Math.max(0, inp.Bt - d);
    const Mu = 1.6 * integ(o, 0, inp.Bt, true, inp.Bt) - (0.9 * wToe * inp.Bt * inp.Bt) / 2;
    const Vu = 1.6 * integ(o, 0, xs, false, 0) - 0.9 * wToe * xs;
    mk('Puntera (flexión inferior)', Mu, Vu, inp.hf, 0.0018, inp.rec);
  }
  { // talón
    const xb = inp.Bt + inp.tb, W = inp.gc * inp.hf + inp.gs * (inp.H + (inp.Bh * Math.tan(bt)) / 2);
    const Mu = 1.2 * W * inp.Bh * inp.Bh / 2 + (1.6 * inp.q * inp.Bh * inp.Bh) / 2 - 0.9 * integ(o, xb, B, true, xb);
    const Vu = (1.2 * W + 1.6 * inp.q) * inp.Bh - 0.9 * integ(o, xb, B, false, 0);
    mk('Talón (flexión superior)', Mu, Vu, inp.hf, 0.0018, inp.rec);
  }
  for (const c of o.chk) {
    if (!c.o.flexOk) o.warn.push(c.name + ': sección insuficiente a flexión.');
    if (!c.o.shearOk) o.warn.push(c.name + ': cortante mayor que ΦVc (sin estribos).');
  }
  return o;
}

// Armado sugerido con las barras elegidas (cm²/m → separación en m) y datos para el despiece.
export function reinforcement(inp, o) {
  const ab = (idx) => barAreaMm2(barDb(idx)), tavg = (inp.tb + inp.tt) / 2;
  const idxs = [inp.bv, inp.bv, inp.bb, inp.bt];
  const main = o.chk.map((c, i) => (c.o.flexOk ? { name: c.name, idx: idxs[i], s: barSpacing(c.o.AsNeed, ab(idxs[i])) } : null));
  const minimum = [
    { name: 'Pantalla, cara frontal (vertical)', idx: inp.bvf, As: 0.0012 * tavg * 1e4 },
    { name: 'Pantalla, horizontal (cada cara)', idx: inp.bh, As: 0.5 * 0.002 * tavg * 1e4 },
    { name: 'Zapata, longitudinal (cada cara)', idx: inp.bl, As: 0.5 * 0.0018 * inp.hf * 1e4 },
  ].map((m) => ({ ...m, s: barSpacing(m.As, ab(m.idx), 0.45) }));
  const sv = main[0]?.s ?? 0.2, sb = main[2]?.s ?? 0.2, st = main[3]?.s ?? 0.2;
  const handoff = { type: 'wall', wH: inp.H, whf: inp.hf, wBt: inp.Bt, wtt: inp.tt, wtb: inp.tb, wBh: inp.Bh, wrec: inp.rec,
    wiv: inp.bv, wsv: sv, wivf: inp.bvf, wsvf: minimum[0].s, wih: inp.bh, wsh: minimum[1].s, wib: inp.bb, wsb: sb, wit: inp.bt, wst: st, wil: inp.bl, wsl: minimum[2].s };
  return { main, minimum, handoff };
}
export const inputError = (inp) => (inp.beta >= inp.phi ? 'β debe ser menor que φ.' : null);
