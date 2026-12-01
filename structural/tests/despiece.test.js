import test from 'node:test';
import assert from 'node:assert/strict';
import { bendRadius, developedLength, detailBeam, detailColumn, detailFooting, detailStair, detailStep, detailWall, withSchedule, scheduleCsv, totalMassKg, markMassKg, run, defaults, TYPES } from '../tools/despiece/calc.js';
import { toDxf, dxfText } from '../core/draw/drawing.js';

const close = (a, b, t = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= t, `${m} ${a} vs ${b}`);
const count = (s, l) => s.split('\n').filter((x) => x === l).length;
const wellFormed = (s) => { const L = s.split('\n'); if (L[L.length - 1] === '') L.pop(); return L.length % 2 === 0 && L.filter((_, i) => i % 2 === 0).every((c) => /^\s*-?\d+$/.test(c)) && L.length / 2 > 10; };

test('longitud desarrollada y radios', () => {
  const db = 15.9, rc = bendRadius(db, false);
  close(rc, 3.5 * db, 1e-9);
  close(developedLength([{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 500 }], rc), 1500 - (2 * rc - (Math.PI / 2) * rc), 1e-9);
  close(developedLength([{ x: 0, y: 0 }, { x: 1000, y: 0 }], rc), 1000, 1e-9);
  close(bendRadius(9.5, true), 2.5 * 9.5, 1e-9);
});
test('viga por defecto', () => {
  const r = detailBeam({});
  assert.equal(r.marks.length, 4); assert.equal(r.marks[0].qty, 3);
  const db = 15.9, rc = 3.5 * db, xe = 40 + db / 2, exp = 4800 - 2 * xe + 2 * (rc + 12 * db) - 2 * (2 - Math.PI / 2) * rc;
  close(r.marks[0].cut, Math.ceil(exp / 10) * 10, 1e-6);
  close(r.marks[3].cut, 1360, 1e-6); assert.equal(r.marks[3].qty, 30);
  close(markMassKg(r.marks[0]), (r.marks[0].qty * r.marks[0].cut / 1000) * 0.006165 * 15.9 * 15.9, 0.05);
  assert.ok(totalMassKg(r) > 50 && totalMassKg(r) < 90); assert.equal(r.warn.length, 0);
});
test('columna por defecto', () => {
  const r = detailColumn({});
  assert.equal(r.marks[0].qty, 8); assert.ok(r.marks[1].qty > 10);
  close(r.marks[1].cut, Math.ceil(developedLength(r.marks[1].path, bendRadius(9.5, true)) / 10) * 10);
});
test('zapata aislada y corrida', () => {
  const r = detailFooting({});
  assert.deepEqual([r.marks[0].qty, r.marks[1].qty, r.marks[2].qty], [7, 7, 4]); assert.ok(r.warn.length > 0);
  const r2 = detailFooting({ g: { B: 3600, L: 1000, colPos: 1, h: 750, rec: 75 } });
  assert.equal(r2.marks[0].qty, 6); assert.equal(r2.marks[1].qty, 24);
});
test('DXF y CSV', () => {
  const r = detailBeam({}), d = toDxf(withSchedule(r));
  assert.ok(wellFormed(d)); assert.ok(d.endsWith('EOF\n'));
  assert.equal(count(d, 'ENTITIES'), 1); assert.equal(count(d, 'ENDSEC'), 3);
  assert.ok(count(d, 'POLYLINE') === count(d, 'SEQEND') && count(d, 'POLYLINE') > 4);
  assert.ok(count(d, 'ACERO') >= 2 && count(d, 'ESTRIBOS') >= 2); assert.ok(count(d, 'SOLID') >= 24);
  assert.ok(!/[^\x00-\x7f]/.test(d));
  assert.equal(dxfText('ø 12 mm'), '%%c 12 mm'); assert.equal(dxfText('Sección ρ'), 'Seccion rho');
  assert.equal(scheduleCsv(r).split('\n').length - 1, 6);
});
test('escalera, peldaño y muro', () => {
  const Lr = 2800, H = 1750, r = detailStair({});
  assert.equal(r.marks.length, 4); assert.ok(r.marks[0].cut > Math.hypot(Lr, H) + 1200);
  assert.equal(r.marks[0].qty, Math.floor((1200 - 50) / 150) + 1);
  assert.equal(r.marks[3].qty, Math.ceil((Math.hypot(Lr, H) + 1200) / 250) + 1);
  const r0 = detailStair({ Ll: 0 }); assert.ok(r0.marks.length === 4 && r0.marks[0].cut > Math.hypot(Lr, H));
  assert.ok(toDxf(withSchedule(r)).includes('ENDSEC'));
  const p = { Lv: 1200 }, rp = detailStep(p);
  assert.ok(rp.marks.length === 3 && rp.marks[0].qty === 30 && rp.marks[0].cut > 1200);
  const rw = detailWall({});
  assert.equal(rw.marks.length, 6); assert.equal(rw.marks[0].qty, 5);
  assert.ok(rw.marks[3].cut > 3000 - 100 - 1 && Number.isInteger(rw.marks[3].cut)); assert.ok(totalMassKg(rw) > 0);
  assert.ok(scheduleCsv(rw).includes('TOTAL'));
});
test('run(type, params) con valores por defecto y handoff', () => {
  for (const t of TYPES) { const r = run(t.id, defaults(t.id)); assert.ok(r.marks.length >= 2 && r.dwg.ents.length > 20, t.id); }
  assert.equal(run('viga', {}).marks[3].cut, detailBeam({}).marks[3].cut);
  assert.equal(run('muro', { sv: 0.1 }).marks[0].qty, 10);
  assert.throws(() => run('otro', {}));
});
