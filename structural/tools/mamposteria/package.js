// Exportación conjunta: genera todos los entregables como [{ name, data }] y un .zip.
import { zipStore } from '../../core/export/zip.js';
import { toDxf } from '../../core/draw/drawing.js';
import { computeAll, buildReport, buildFichas } from './report.js';
import { buildPlans } from './plans.js';
import { toIfc } from './ifc.js';
import { saveText } from './mampio.js';


export const KINDS = ['report', 'fichas', 'blank', 'plans', 'ifc', 'mamp'];
export function buildPackage(p, kinds = KINDS, R = computeAll(p)) {
  const files = [];
  if (kinds.includes('report')) files.push({ name: 'informe_calculo.docx', data: buildReport(p, R).bytes() });
  if (kinds.includes('fichas')) files.push({ name: 'fichas_datos.docx', data: buildFichas(p, true).bytes() });
  if (kinds.includes('blank')) files.push({ name: 'fichas_en_blanco.docx', data: buildFichas(p, false).bytes() });
  if (kinds.includes('plans')) {
    for (const s of buildPlans(p, R.an, R.ds, R.slab, R.fnd)) files.push({ name: `planos/${s.file}.dxf`, data: toDxf(s.dwg) });
  }
  if (kinds.includes('ifc')) files.push({ name: 'modelo.ifc', data: toIfc(p) });
  if (kinds.includes('mamp')) files.push({ name: 'proyecto.mamp', data: saveText(p) });
  return files;
}
export const buildZip = (p, kinds, R) => zipStore(buildPackage(p, kinds, R));
