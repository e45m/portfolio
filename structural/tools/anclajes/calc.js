// Ganchos estándar, doblado de estribos y longitudes de desarrollo (ACI 318 / NSR-10 C.12). Unidades: mm, MPa.
import { BARS } from '../../core/rc/strip.js';

export const defaultInput = () => ({
  fy: 420, fc: 28, psiTbottom: 1.0, psiTtop: 1.3, psiE: 1.3, lambda: 1.0,
  // ecuación general (C.12.2.3)
  cb: 40, Atr: 258, s: 150, n: 4, psiTgen: 1.0, psiEgen: 1.0,
});
export const hook180Ext = (db) => Math.max(4 * db, 65);
export const hook90Ext = (db) => 12 * db;
export const stirrup90Ext = (db) => (db <= 15.9 ? 6 * db : 12 * db);
export const stirrup135Ext = (db) => Math.max(6 * db, 75);

export function ldSimpleRatio(a, db, top) {
  const psiT = top ? a.psiTtop : a.psiTbottom, psiTE = Math.min(psiT * a.psiE, 1.7), den = db <= 19.1 ? 2.1 : 1.7;
  return (a.fy * psiTE) / (den * a.lambda * Math.sqrt(a.fc));
}
export const ldSimple = (a, db, top) => Math.max(ldSimpleRatio(a, db, top) * db, 300);
export function ldGeneralRatio(a, db) {
  const ktr = (40 * a.Atr) / (a.s * a.n), conf = Math.min((a.cb + ktr) / db, 2.5), psiS = db <= 19.1 ? 0.8 : 1;
  return (a.fy / (1.1 * a.lambda * Math.sqrt(a.fc))) * Math.min(a.psiTgen * a.psiEgen, 1.7) * psiS / conf;
}
export const ldGeneral = (a, db) => Math.max(ldGeneralRatio(a, db) * db, 300);
// Tabla completa por barra (#2 … #10)
export const anchorTable = (a) => BARS.map((b) => ({ name: b.name, db: b.db, h180: hook180Ext(b.db), h90: hook90Ext(b.db), e90: stirrup90Ext(b.db), e135: stirrup135Ext(b.db),
  rBot: ldSimpleRatio(a, b.db, false), ldBot: ldSimple(a, b.db, false), rTop: ldSimpleRatio(a, b.db, true), ldTop: ldSimple(a, b.db, true), rGen: ldGeneralRatio(a, b.db), ldGen: ldGeneral(a, b.db) }));
