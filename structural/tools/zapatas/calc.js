// Zapatas aisladas y corridas de concreto reforzado. Unidades: kN, m, MPa (igual que el núcleo C++).
// Estados: 'ok' | 'warn' | 'bad'.
export const KINDS = ['centered', 'eccX', 'eccXY', 'strip'];
export const KIND_NAME = { centered: 'Zapata centrada', eccX: 'Zapata excéntrica', eccXY: 'Zapata excéntrica doble', strip: 'Zapata corrida' };

// Datos de entrada por defecto (los del libro) para cada tipología.
export function defaultInput(kind = 'centered') {
  const cen = kind === 'centered', ecc = kind === 'eccX', dbl = kind === 'eccXY', strip = kind === 'strip';
  return {
    kind, fc: 21, fy: 420, x: 0.4, y: ecc || strip ? 1.0 : 0.4, B: cen ? 1.1 : dbl ? 1.3 : 3.6, L: cen ? 1.1 : dbl ? 1.3 : 1.0,
    h: strip ? 0.75 : 0.4, rec: 0.1, dOffsetY: 0.02, qa: cen || dbl ? 70 : 120, Lvx: ecc || strip ? 8 : 4, Lvy: 4,
    Pu: cen || dbl ? 80 : 340, Mux: 0, Muy: 0, PuD: 75, MuxD: 0, MuyD: 0, feq: 1.6, phiV: 0.85, phiInPunching: false,
    alphaS: strip ? 20 : 40, fytFactor: 2 / 3, sx: 0.15, sy: 0.11, AsxProv: 10, AsyProv: 10,
    barX: 2, barY: 2,        // índices de barra (0 = #3 … 7 = #10) para croquis y despiece
  };
}

const cantilever = (qFace, qEnd, Q) => (qFace * Q * Q) / 2 + ((qEnd - qFace) * Q * Q) / 3;

// Momento máximo en la cara de la columna por metro de ancho (voladizo a ambos lados de las dos líneas de presión).
function maxFaceMoment(qa0, qa1, qb0, qb1, len, col) {
  const Q = (len - col) / 2, Pf = (len + col) / 2, Pl = (len - col) / 2;
  let best = -1e300;
  if (Q <= 0) return 0;
  for (const e of [[qa0, qa1], [qb0, qb1]]) {
    const right = e[0] + ((e[1] - e[0]) * Pf) / len, left = e[0] + ((e[1] - e[0]) * Pl) / len;
    best = Math.max(best, cantilever(right, e[1], Q), cantilever(left, e[0], Q));
  }
  return best;
}

function designDir(inp, Pd, A, e, len, wid, colSide, d, sAdopt) {
  const r = { qmax: 0, qmin: 0, d, Vu: 0, PhiVc: 0, Vc33: 0, HalfPhiVc: 0, Vs: 0, smax: 0, AvMin: 0, AvReq: 0, AvDesign: 0, Mu: 0, k: 0, As: 0, AsMin: 0, AsDesign: 0, flexOk: true, shearBeam: 'ok', flex: 'ok' };
  const fc = inp.fc;
  r.qmax = (Pd / A) * (1 + (6 * e) / len);
  r.qmin = (Pd / A) * (1 - (6 * e) / len);
  const over = len / 2 - colSide / 2 - d;
  r.Vu = ((r.qmin + ((r.qmax - r.qmin) / len) * (len / 2 + d + colSide / 2) + r.qmax) * over * wid) / 2;
  r.PhiVc = inp.phiV * 0.17 * Math.sqrt(fc) * 1000 * d * wid;
  r.Vc33 = 0.33 * Math.sqrt(fc) * d * wid * 1000;
  r.HalfPhiVc = 0.5 * r.PhiVc;
  r.Vs = Math.max(r.Vu - r.PhiVc, 0);
  r.smax = Math.min(r.Vs < r.HalfPhiVc ? Math.min(0.6, d / 2) : Math.min(0.3, d / 4), 0.45);
  const fyt = inp.fytFactor * inp.fy;
  r.AvMin = Math.max((Math.max(0.35, 0.062 * Math.sqrt(fc)) * wid * sAdopt) / fyt, 0.0018 * d * wid) * 1e4;
  r.AvReq = ((sAdopt * r.Vs) / (fyt * d * 1000)) * 1e4;
  r.AvDesign = Math.max(r.AvMin, r.AvReq);
  r.shearBeam = r.Vu <= r.PhiVc ? 'ok' : 'warn';   // 'warn': requiere estribos
  return r;
}

export function analyzeFooting(input) {
  const inp = { ...defaultInput(input.kind || 'centered'), ...input };
  const r = { A: 0, ex: 0, ey: 0, Peq: 0, Vx: 0, Vy: 0, qu: 0, exText: '', eyText: '', quText: '', exStatus: 'ok', eyStatus: 'ok', quStatus: 'ok',
    exD: 0, eyD: 0, q1: 0, q2: 0, q3: 0, q4: 0, qMed: 0, VuP: 0, beta: 0, bo: 0, dP: 0, PhiVcP: 0, punch: 'ok', partialContact: false,
    beamMuX: 0, beamVuX: 0, beamMuY: 0, beamVuY: 0 };
  const A = inp.B * inp.L; r.A = A;

  // ---- verificación de presiones
  switch (inp.kind) {
    case 'centered':
      r.ex = inp.Muy / inp.Pu; r.ey = inp.Mux / inp.Pu; r.Peq = inp.Pu;
      r.qu = (inp.Pu / A) * (1 + (6 * r.ex) / inp.B + (6 * r.ey) / inp.L);
      r.exText = r.ex < inp.B / 6 ? 'ok' : 'Aumente B'; r.eyText = r.ey < inp.L / 6 ? 'ok' : 'Aumente L';
      break;
    case 'eccX': case 'strip':
      r.ex = (inp.B - inp.x) / 2; r.ey = inp.Mux / inp.Pu;
      r.Peq = (inp.Pu * inp.Lvx) / (inp.Lvx - r.ex);
      r.Vx = inp.Pu * (1 - inp.Lvx / (inp.Lvx - r.ex));
      r.qu = r.Peq / A;
      r.exText = r.ex < inp.B / 6 ? 'ok' : 'Requiere viga'; r.eyText = r.ey < inp.L / 6 ? 'ok' : 'Requiere viga';
      break;
    default: // eccXY
      r.ex = (inp.B - inp.x) / 2; r.ey = (inp.L - inp.y) / 2;
      r.Vx = inp.Pu * (1 - inp.Lvx / (inp.Lvx - r.ex));
      r.Vy = inp.Pu * (1 - inp.Lvy / (inp.Lvy - r.ey));
      r.Peq = inp.Pu - r.Vx - r.Vy;
      r.qu = r.Peq / A;
      r.exText = r.ex < inp.B / 6 ? 'ok' : 'Requiere viga'; r.eyText = r.ey < inp.L / 6 ? 'ok' : 'Requiere viga';
  }
  r.exStatus = r.exText === 'ok' ? 'ok' : 'warn';
  r.eyStatus = r.eyText === 'ok' ? 'ok' : 'warn';
  if (r.qu < inp.qa) { r.quText = 'ok'; r.quStatus = 'ok'; }
  else { r.quText = 'Aumentar L y B en ' + Math.round(Math.round(Math.sqrt(r.qu / inp.qa) * 100)) + '%'; r.quStatus = 'bad'; }

  // ---- excentricidades de diseño
  let Pd = inp.PuD;
  if (inp.kind === 'strip') Pd = inp.feq * inp.Pu;
  if (inp.kind === 'centered') { r.exD = inp.MuyD / Pd; r.eyD = inp.MuxD / Pd; } else { r.exD = r.ex; r.eyD = r.ey; }
  r.PdUsed = Pd;

  const dX = inp.h - inp.rec, dY = dX + inp.dOffsetY;
  r.X = designDir(inp, Pd, A, r.exD, inp.B, inp.L, inp.x, dX, inp.sx);
  r.Y = designDir(inp, Pd, A, r.eyD, inp.L, inp.B, inp.y, dY, inp.sy);

  // ---- punzonamiento (β = lado largo / corto, ACI)
  r.qMed = Pd / A;
  r.VuP = r.qMed * (A - (inp.x + dX) * (inp.y + dY));
  r.beta = Math.max(inp.x, inp.y) / Math.min(inp.x, inp.y);
  r.bo = inp.kind === 'strip' ? inp.y + dY : 2 * (inp.x + dX) + 2 * (inp.y + dY);
  r.dP = Math.min(dX, dY);
  const a1 = 0.17 * (1 + 2 / r.beta), a2 = 0.083 * ((inp.alphaS * r.dP) / r.bo + 2), a3 = 0.33;
  r.PhiVcP = Math.min(a1, a2, a3) * Math.sqrt(inp.fc) * r.bo * r.dP * 1000 * (inp.phiInPunching ? inp.phiV : 1);
  r.punch = r.VuP < r.PhiVcP ? 'ok' : 'bad';

  // ---- flexión (por metro de ancho)
  const q = (sx, sy) => (Pd / A) * (1 + (sx * 6 * r.exD) / inp.B + (sy * 6 * r.eyD) / inp.L);
  r.q1 = q(1, 1); r.q2 = q(-1, 1); r.q3 = q(1, -1); r.q4 = q(-1, -1);
  r.partialContact = Math.min(r.q1, r.q2, r.q3, r.q4) < 0;
  r.X.Mu = maxFaceMoment(r.q2, r.q1, r.q4, r.q3, inp.B, inp.x);
  r.Y.Mu = maxFaceMoment(r.q3, r.q1, r.q4, r.q2, inp.L, inp.y);
  [[r.X, inp.AsxProv], [r.Y, inp.AsyProv]].forEach(([f, prov]) => {
    f.k = 0.85 * inp.fc * f.d * 1000;
    const arg = 1 - (2 * f.Mu) / (0.9 * f.k * f.d);
    f.flexOk = arg >= 0;
    f.As = f.flexOk ? (f.k / (inp.fy * 1000)) * (1 - Math.sqrt(arg)) * 1e4 : NaN;
    f.AsMin = (1.4 / inp.fy) * f.d * 1e4;
    f.AsDesign = f.flexOk ? Math.max(f.As, f.AsMin) : NaN;
    f.flex = !f.flexOk ? 'bad' : prov >= f.AsDesign ? 'ok' : 'bad';
  });

  // ---- datos para las vigas de amarre
  if (inp.kind !== 'centered') {
    r.beamVuX = Math.abs(r.Vx) + inp.MuxD / (inp.Lvx - inp.x);
    r.beamMuX = r.beamVuX * (inp.Lvx - inp.x);
    if (inp.kind === 'eccXY') {
      r.beamVuY = Math.abs(r.Vy) + inp.MuyD / (inp.Lvy - inp.y);
      r.beamMuY = r.beamVuY * (inp.Lvy - inp.y);
    }
  }
  return r;
}

// Datos de entrada del despiece de zapata aislada ('Enviar a despiece'): dimensiones en m, barras como índice 0 = #3 … 7 = #10.
export function detailHandoff(inp, r, barAreaMm2, barDb) {
  const spacing = (db, AsPerM) => (AsPerM <= 0 ? 300 : Math.max(50, Math.min(450, Math.floor((barAreaMm2(db) / 100 / AsPerM) * 100) * 10)));
  const dbx = barDb(inp.barX), dby = barDb(inp.barY);
  return { type: 'footing', fB: inp.B, fL: inp.L, fh: inp.h, frec: inp.rec, fcx: inp.x, fcy: inp.y, fpos: inp.kind === 'centered' ? 0 : inp.kind === 'eccXY' ? 2 : 1,
    fibx: inp.barX, fsx: spacing(dbx, inp.AsxProv) / 1000, fiby: inp.barY, fsy: spacing(dby, inp.AsyProv) / 1000, fdX: r.X.d, fdY: r.Y.d };
}
export const geometryError = (inp) => (inp.x > inp.B || inp.y > inp.L || inp.h - inp.rec <= 0.05 || (inp.kind !== 'centered' && inp.Lvx <= (inp.B - inp.x) / 2)
  || (inp.kind === 'eccXY' && inp.Lvy <= (inp.L - inp.y) / 2)) ? 'Datos geométricos inconsistentes: revise x, y, B, L, h y luces de las vigas.' : null;
