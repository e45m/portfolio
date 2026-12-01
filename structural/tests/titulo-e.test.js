import test from 'node:test';
import assert from 'node:assert/strict';
import { checkTitleE, defaultInput, moFactor } from '../tools/titulo-e/calc.js';

test('Título E: ejemplo por defecto y límites', () => {
  const r = checkTitleE(defaultInput());
  assert.equal(r.items.length, 15); assert.ok(r.applicable);
  assert.equal(moFactor(0.15), 13);
  const bad = checkTitleE({ ...defaultInput(), nStories: 3, t: 0.08, mortarMPa: 5 });
  assert.ok(!bad.applicable && !bad.ok && bad.nFail >= 3);
});
test('Título E: aberturas', () => {
  const i = defaultInput(); i.walls[0].openArea = 10; i.walls[1].minEdge = 0.2;
  const r = checkTitleE(i);
  assert.ok(r.items.some((x) => x.text.startsWith('Área de aberturas') && x.status === 'FAIL'));
  assert.ok(r.items.some((x) => x.text.startsWith('Aberturas alejadas') && x.status === 'FAIL'));
});
