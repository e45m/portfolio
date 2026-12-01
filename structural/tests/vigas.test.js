import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInput, beamLimits, beamSection } from '../tools/vigas/calc.js';

const LIM = [0.85, 20636.86022630381, 0.02889999999999999, 0.021674999999999993, 1.7323371679589585, 1.8333333333333333, 1.8333333333333333, 0.0033333333333333327, 1309.0000000000005, 42.05421708937168, 96.04077259164465, 21.02710854468584];
const RHO = [0.016598673818277114, 0.0004389734381879618, 0.0006066846101574657, 0.00026297409320131366];
const ASREQ = [9.129270600052415, 1.833333333333333, 1.833333333333333, 1.833333333333333];
const near = (a, e, rel = 1e-6) => assert.ok(Math.abs(a - e) <= Math.max(1e-9, rel * Math.abs(e)), `${a} vs ${e}`);
test('vigas: límites contra el libro', () => {
  const L = beamLimits(defaultInput());
  ['beta1', 'Ec', 'rhoB', 'rhoMax', 'As1', 'As2', 'AsMin', 'rhoMin', 'k', 'phiVc', 'vc33', 'halfPhiVc'].forEach((k, i) => near(L[k], LIM[i]));
  near(L.smaxMm, 280);
});
test('vigas: flexión y cortante', () => {
  const i = defaultInput(), L = beamLimits(i);
  [162, 5, -6.9, 3].forEach((Mu, k) => { const r = beamSection(i, L, { Mu, AsProv: 10, Vd: 6.9, s: 0.1, AvProv: 1.99 }); near(r.rho, RHO[k]); near(r.AsReq, ASREQ[k]); });
  const s = { Mu: 10, AsProv: 10, Vd: 6.9, s: 0.1, AvProv: 1.99 }, r = beamSection(i, L, s);
  near(r.AvMin, (0.35 * 0.1 * 0.1 / 280) * 1e4, 1e-9); near(r.smax, 0.275); assert.equal(r.shearStatus, 'ok');
  assert.equal(beamSection(i, L, { ...s, Mu: 400 }).flexStatus, 'bad');
  const e = beamLimits({ ...i, crit: 1 }); near(e.rhoMax, 0.85 * 0.85 * 28 / 420 * 0.003 / 0.008, 1e-9);
});
