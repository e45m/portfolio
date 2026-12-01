import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInput, hook180Ext, hook90Ext, stirrup90Ext, stirrup135Ext, ldSimpleRatio, ldSimple, ldGeneralRatio, anchorTable } from '../tools/anclajes/calc.js';

const K = [49.13538149119953, 60.69664772442296, 63.8759959385594, 78.90564204174986, 314.46644154367704, 624.019344938234, 1347.4655794821897, 811.2251484197043, 2548.65223794852];
const near = (a, e, rel = 1e-6) => assert.ok(Math.abs(a - e) <= Math.max(1e-9, rel * Math.abs(e)), `${a} vs ${e}`);
test('anclajes: longitudes de desarrollo contra el libro', () => {
  const a = defaultInput();
  near(ldSimpleRatio(a, 12.7, false), K[0]); near(ldSimpleRatio(a, 25.4, false), K[1]); near(ldSimpleRatio(a, 12.7, true), K[2]); near(ldSimpleRatio(a, 25.4, true), K[3]);
  near(ldSimple(a, 6.4, false), K[4]); near(ldSimple(a, 12.7, false), K[5]); near(ldSimple(a, 22.2, false), K[6]); near(ldSimple(a, 12.7, true), K[7]); near(ldSimple(a, 32.3, true), K[8]);
  near(ldGeneralRatio(a, 12.7), (420 / (1.1 * Math.sqrt(28))) * 0.8 / 2.5, 1e-9);
});
test('anclajes: ganchos', () => {
  near(hook180Ext(12.7), 65); near(hook180Ext(25.4), 101.6); near(hook90Ext(12.7), 152.4); near(stirrup90Ext(12.7), 76.2); near(stirrup90Ext(22.2), 266.4); near(stirrup135Ext(12.7), 76.2);
  assert.equal(anchorTable(defaultInput()).length, 9);
});
