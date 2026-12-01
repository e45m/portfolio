// Elementos no estructurales, NSR-10 A.9. ap = amplificación del componente, Rp = capacidad de disipación.
// ATENCIÓN: valores de las tablas A.9.5-1 / A.9.6-1 transcritos de forma aproximada: verificar con el texto oficial.
export const ELEMENTS = [
  { id: 'muro-div', name: 'Muro divisorio / fachada no estructural (mampostería)', ap: 1.0, Rp: 1.5, type: 'arq' },
  { id: 'muro-liv', name: 'Muro divisorio liviano (drywall)', ap: 1.0, Rp: 2.5, type: 'arq' },
  { id: 'fachada-v', name: 'Fachada vidriada / muro cortina', ap: 1.0, Rp: 2.5, type: 'arq' },
  { id: 'parapeto', name: 'Parapeto / antepecho en voladizo', ap: 2.5, Rp: 2.5, type: 'arq' },
  { id: 'cielo', name: 'Cielo raso suspendido', ap: 1.0, Rp: 2.5, type: 'arq' },
  { id: 'tanque', name: 'Tanque / equipo anclado a placa', ap: 1.0, Rp: 2.5, type: 'mec' },
  { id: 'equipo-r', name: 'Equipo mecánico rígido (bomba, chiller)', ap: 1.0, Rp: 2.5, type: 'mec' },
  { id: 'equipo-f', name: 'Equipo flexible o con aisladores', ap: 2.5, Rp: 2.5, type: 'mec' },
  { id: 'tuberia', name: 'Tubería / ductos', ap: 2.5, Rp: 3.0, type: 'mec' },
  { id: 'bandeja', name: 'Bandeja portacables', ap: 2.5, Rp: 3.0, type: 'mec' },
  { id: 'aviso', name: 'Aviso / valla sobre cubierta', ap: 2.5, Rp: 2.5, type: 'arq' },
];
export const GROUPS = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
export const SOILS = ['A', 'B', 'C', 'D', 'E'];
