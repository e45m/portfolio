// Verificación simplificada NSR-10 Título E (casas de uno y dos pisos). Herramienta independiente del diseño del Título D.
// Los ítems con verify=true usan valores aproximados: deben contrastarse con el texto oficial.
import { n } from '../../core/fmt.js';

export function moFactor(Aa) {
  const t = [[0.05, 4], [0.1, 8], [0.15, 13], [0.2, 17], [0.25, 21], [0.3, 25], [0.35, 30], [0.4, 33]];
  for (const r of t) if (Aa <= r[0] + 1e-9) return r[1];
  return 33;
}
export const defaultInput = () => ({
  project: '', Aa: 0.15, group: 1, nStories: 1, dwellings: 1, storyH: 2.6, t: 0.12, area: 60, mortarMPa: 7.5, fcConc: 21, coronaB: 0.12, coronaH: 0.2,
  walls: [
    { id: 'MX1', dir: 'X', L: 6, openArea: 2.4, minGap: 1, minEdge: 0.8 }, { id: 'MX2', dir: 'X', L: 6, openArea: 1.5, minGap: 9, minEdge: 1 },
    { id: 'MY1', dir: 'Y', L: 5, openArea: 1.2, minGap: 9, minEdge: 1 }, { id: 'MY2', dir: 'Y', L: 5, openArea: 0, minGap: 9, minEdge: 9 },
  ],
});

export function checkTitleE(inp) {
  const r = { items: [], nFail: 0, nVerify: 0, applicable: true };
  const add = (code, text, value, limit, ok, verify = false, na = false) => {
    const c = { code, text, value, limit, verify, status: na ? 'NA' : ok ? 'OK' : 'FAIL' };
    r.items.push(c);
    if (c.status === 'FAIL') r.nFail++;
    if (verify && c.status !== 'NA') r.nVerify++;
  };
  const t = inp.t, tmm = t * 1000, walls = inp.walls || [];
  r.applicable = inp.nStories <= 2 && inp.group === 1;
  add('E.1.1', 'Número de pisos', n(inp.nStories, 0), '≤ 2', inp.nStories <= 2);
  add('E.1.1', 'Grupo de uso', n(inp.group, 0), 'I', inp.group === 1);
  add('E.1.1', 'Viviendas en el edificio', n(inp.dwellings, 0), '1 (vivienda unifamiliar/bifamiliar)', inp.dwellings <= 2, true);
  const LwX = walls.filter((w) => w.dir === 'X').reduce((s, w) => s + w.L, 0), LwY = walls.filter((w) => w.dir === 'Y').reduce((s, w) => s + w.L, 0);
  const Mo = moFactor(inp.Aa), Ap = inp.area * inp.nStories, Lmin = (Mo * Ap) / tmm;
  add('E.3', 'Longitud mínima de muros en X (Lmin = Mo·Ap/t, Ap = área × pisos)', n(LwX) + ' m', '≥ ' + n(Lmin) + ' m', LwX >= Lmin, true);
  add('E.3', 'Longitud mínima de muros en Y', n(LwY) + ' m', '≥ ' + n(Lmin) + ' m', LwY >= Lmin, true);
  const tmin = inp.Aa >= 0.2 ? 110 : inp.Aa >= 0.1 ? 100 : 95;
  add('E.3', 'Espesor efectivo mínimo del muro', n(tmm, 0) + ' mm', '≥ ' + n(tmin, 0) + ' mm', tmm >= tmin, true);
  const h = inp.storyH;
  add('E.3', 'Esbeltez vertical h/t', n(h / t, 1), '≤ 25', h / t <= 25 + 1e-9);
  let Lmax = 0, Lid = '';
  for (const w of walls) if (w.L > Lmax) { Lmax = w.L; Lid = w.id; }
  add('E.3', `Esbeltez horizontal L/t del muro más largo (${Lid}): válido con arriostramiento transversal a ≤ 35 t`, n(Lmax / t, 1), '≤ 35 entre apoyos', true, true);
  let worst = 0, wid = '', gap = true, corner = true;
  for (const w of walls) {
    const ratio = (w.openArea || 0) / (h * w.L);
    if (ratio > worst) { worst = ratio; wid = w.id; }
    if ((w.minGap ?? 9) < 0.5 - 1e-9) gap = false;
    if ((w.minEdge ?? 9) < 0.5 - 1e-9) corner = false;
  }
  add('E.3', 'Área de aberturas / área del muro' + (wid ? ` (máx. en ${wid})` : ''), n(100 * worst, 0) + ' %', '≤ 35 %', worst <= 0.35 + 1e-9);
  add('E.3', 'Distancia entre aberturas', gap ? '≥ 500 mm' : '< 500 mm', '> 500 mm', gap, true);
  add('E.3', 'Aberturas alejadas de las esquinas (≥ 0.5 m al extremo)', corner ? 'sí' : 'no', 'sí', corner, true);
  const crown = inp.coronaB * inp.coronaH * 1e6;
  add('E.3', 'Viga de amarre (corona): área de concreto', n(crown, 0) + ' mm²', '≥ 20000 mm²', crown >= 20000, true);
  add('E.3', 'Columnas de confinamiento (≥ 20000 mm², 4#3 o 3#4, estribos #2 c/200)', 'no modeladas', '', true, true, true);
  add('E.3', 'Resistencia del mortero', n(inp.mortarMPa, 1) + ' MPa', '≥ 7.5 MPa', inp.mortarMPa >= 7.5);
  add('E.3', 'Resistencia del concreto de confinamiento/cimentación', n(inp.fcConc, 1) + ' MPa', '≥ 17.5 MPa', inp.fcConc >= 17.5);
  r.ok = r.nFail === 0;
  return r;
}
