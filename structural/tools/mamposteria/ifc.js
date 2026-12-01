// IFC4 mínimo: proyecto, sitio, edificio, pisos, muros y placas como sólidos extruidos.
import { wcx, wcy, elevation, storyHeight } from './model.js';

const A64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
const M64 = (1n << 64n) - 1n;
const mix = (x) => { x = (x + 0x9e3779b97f4a7c15n) & M64; x = ((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n) & M64; x = ((x ^ (x >> 27n)) * 0x94d049bb133111ebn) & M64; return x ^ (x >> 31n); };
export function ifcGuid(seed) {
  let hi = mix(BigInt(seed)), lo = mix(BigInt(seed) ^ 0xabcdef12345n);
  const o = new Array(22).fill('0');
  for (let i = 21; i >= 0; i--) { const v = Number(lo & 63n); lo = ((lo >> 6n) | (hi << 58n)) & M64; hi >>= 6n; o[i] = A64[v]; }
  o[0] = A64[A64.indexOf(o[0]) & 3];
  return o.join('');
}
const num = (v) => v.toFixed(4);
const esc = (s) => [...String(s)].map((c) => (c === "'" ? "''" : c.charCodeAt(0) < 128 ? c : '?')).join('');

export function toIfc(p) {
  const lines = []; let cnt = 0;
  const add = (b) => { cnt++; lines.push(`#${cnt}=${b};`); return cnt; };
  const R = (id) => '#' + id;
  let gid = 1;
  const G = () => `'${ifcGuid(gid++)}'`;
  const origin = add('IFCCARTESIANPOINT((0.,0.,0.))');
  const dz = add('IFCDIRECTION((0.,0.,1.))'), dx = add('IFCDIRECTION((1.,0.,0.))'), dy = add('IFCDIRECTION((0.,1.,0.))');
  const ax0 = add(`IFCAXIS2PLACEMENT3D(${R(origin)},${R(dz)},${R(dx)})`);
  const ctx = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${R(ax0)},$)`);
  const body = add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${R(ctx)},$,.MODEL_VIEW.,$)`);
  const uL = add('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'), uA = add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'), uV = add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'), uR = add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)');
  const units = add(`IFCUNITASSIGNMENT((${R(uL)},${R(uA)},${R(uV)},${R(uR)}))`);
  const proj = add(`IFCPROJECT(${G()},$,'${esc(p.info.name)}',$,$,$,$,(${R(ctx)}),${R(units)})`);
  const pl0 = add(`IFCLOCALPLACEMENT($,${R(ax0)})`);
  const site = add(`IFCSITE(${G()},$,'Sitio',$,$,${R(pl0)},$,$,.ELEMENT.,$,$,$,$,$)`);
  const bpl = add(`IFCLOCALPLACEMENT(${R(pl0)},${R(ax0)})`);
  const bld = add(`IFCBUILDING(${G()},$,'${esc(p.info.name)}',$,$,${R(bpl)},$,$,.ELEMENT.,$,$,$)`);
  add(`IFCRELAGGREGATES(${G()},$,$,$,${R(proj)},(${R(site)}))`);
  add(`IFCRELAGGREGATES(${G()},$,$,$,${R(site)},(${R(bld)}))`);
  const storeys = [];
  for (let s = 1; s <= p.nStories; s++) {
    const z = elevation(p, s - 1);
    const pt = add(`IFCCARTESIANPOINT((0.,0.,${num(z)}))`);
    const ax = add(`IFCAXIS2PLACEMENT3D(${R(pt)},${R(dz)},${R(dx)})`);
    const pl = add(`IFCLOCALPLACEMENT(${R(pl0)},${R(ax)})`);
    const bs = add(`IFCBUILDINGSTOREY(${G()},$,'Piso ${s}',$,$,${R(pl)},$,$,.ELEMENT.,${num(z)})`);
    storeys.push(R(bs));
    const elems = [];
    const extruded = (cx, cy, L, T, z0, depth, alongX, name, cls) => {
      const pt2 = add(`IFCCARTESIANPOINT((${num(cx)},${num(cy)},${num(z0)}))`);
      const ax2 = add(`IFCAXIS2PLACEMENT3D(${R(pt2)},${R(dz)},${R(alongX ? dx : dy)})`);
      const lp = add(`IFCLOCALPLACEMENT(${R(pl)},${R(ax2)})`);
      const c2 = add('IFCCARTESIANPOINT((0.,0.))'), a2 = add(`IFCAXIS2PLACEMENT2D(${R(c2)},$)`);
      const prof = add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${R(a2)},${num(L)},${num(T)})`);
      const sax = add(`IFCAXIS2PLACEMENT3D(${R(origin)},$,$)`);
      const sol = add(`IFCEXTRUDEDAREASOLID(${R(prof)},${R(sax)},${R(dz)},${num(depth)})`);
      const sr = add(`IFCSHAPEREPRESENTATION(${R(body)},'Body','SweptSolid',(${R(sol)}))`);
      const pds = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${R(sr)}))`);
      const e = cls === 'WALL' ? add(`IFCWALL(${G()},$,'${esc(name)}',$,$,${R(lp)},${R(pds)},$,.SOLIDWALL.)`) : add(`IFCSLAB(${G()},$,'${esc(name)}',$,$,${R(lp)},${R(pds)},$,.FLOOR.)`);
      elems.push(R(e));
    };
    const h = storyHeight(p, s);
    for (const w of p.walls) extruded(wcx(w), wcy(w), w.L, p.mat.tEff, 0, h, w.dir === 'X', w.id, 'WALL');
    for (const r of p.panels) extruded(r.x0 + r.w / 2, r.y0 + r.h / 2, r.w, r.h, h - p.ld.slabT, p.ld.slabT, true, 'Placa ' + r.id, 'SLAB');
    if (elems.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${G()},$,$,$,(${elems.join(',')}),${R(bs)})`);
  }
  add(`IFCRELAGGREGATES(${G()},$,$,$,${R(bld)},(${storeys.join(',')}))`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('modelo.ifc','2026-01-01T00:00:00',('${esc(p.info.engineer)}'),('${esc(p.info.firm)}'),'mamposteria','mamposteria','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${lines.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
