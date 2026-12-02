// Fantoma 10 · Celda frontal supraorbitaria con mucocele frontal (?fantoma=10) · agente receso-frontal
// Base: el genérico (receso frontal de RF). Agrega: mucocele frontal expandido de pared delgada, celda supraorbitaria
// frontal (Kuhn III) con cuello hacia el receso, y fosa olfatoria profunda (Keros III): placa cribiforme medial
// unos 12 mm por debajo de la fóvea lateral, unida por una lamela lateral. Sólo medidas de docencia, sin datos de pacientes.
import { RF, CAM_OST } from './receso-frontal.js';

const PH10 = new URLSearchParams(location.search).get('fantoma') === '10';
// Parámetros geométricos que usan las pruebas de riesgo de index.html (cribr/roof). En el genérico valen 4,5 y 0.
const GEO = { lamX: PH10 ? 6.2 : 4.5, drop: PH10 ? 12 : 0 };
const KERO10 = 'Keros III (fosa olfatoria profunda, unos 12 mm): la placa cribiforme medial está unos 12 mm por debajo de la fóvea lateral. Fresá en capas y no pases la línea de la fóvea.';

const MUC_C = [9.5, 59.5, -16.5];   // centro del mucocele (dentro del seno frontal, medial-superior)
const SOFC_C = [18.6, 62.5, -13.2]; // celda supraorbitaria frontal (lateral al mucocele)
// Cámaras para ver el ostium y el mucocele desde el receso (mismo sistema que TOUR: pos, target, angle)
const CAM_MUC = { pos: [9.6, 36, -20], target: [9.5, 57, -17], angle: 45 };
const look = k => ({ look: [].concat(k) });
const cut = (k, b, thr) => ({ cut: { keys: [].concat(k), box: b, thr, side: 0 } });

export const F10 = {
  active: PH10,
  geo: GEO,
  anchors: [],   // pares [clave, [x, y, z]] que index.html agrega a ANCHORS (para resaltar cada estructura)

  // c: { add, mat, ellipsoid, sheet, yr, M, INFO }
  build(c) {
    if (!PH10) return;
    const { add, mat, ellipsoid, sheet, yr, M, INFO } = c;
    const contentM = mat('#e8cd62', { cut: true, rough: 0.3 });   // contenido amarillo pálido (moco espeso)
    const wallM = mat('#f6eedb', { cut: true, rough: 0.38 });     // pared delgada y clara
    // 1) Mucocele: contenido y pared fina (0,7 mm por fuera del contenido)
    add(ellipsoid(MUC_C, [6.0, 7.6, 7.2], 36), contentM, 'mucoc', { noMirror: true });
    add(ellipsoid(MUC_C, [6.7, 8.3, 7.9], 36), wallM, 'mucwall', { noMirror: true });
    // 2) Celda supraorbitaria frontal (Kuhn III): lateral y por encima del mucocele, con cuello hacia el receso
    add(ellipsoid(SOFC_C, [3.4, 3.4, 3.2], 26), M.cell, 'sofc', { noMirror: true });
    add(ellipsoid([14.0, 60.4, -15.2], [1.5, 1.5, 1.5], 14), M.cell, 'sofc', { noMirror: true });
    // 3) Keros III: placa cribiforme (medial, bajo) y lamela lateral que la une con la fóvea (lateral, alta)
    const DROP = GEO.drop, LX = GEO.lamX;
    add(sheet((u, v) => { const z = -24 - 28 * v; return [0.8 + (LX - 0.8) * u, yr(z) - DROP, z]; }, 8, 10), M.bone, 'cribr', { noMirror: true });
    add(sheet((u, v) => { const z = -24 - 28 * u; return [LX + 0.1 * Math.sin(v * Math.PI), yr(z) - DROP + DROP * v, z]; }, 14, 6), M.bone, 'lamlat', { noMirror: true });
    // Anclas (para resaltar y para las etiquetas) y textos de la anatomía nueva
    const zL = -40;
    F10.anchors = [['sofc', SOFC_C], ['mucoc', MUC_C], ['mucwall', [9.5, 51.55, -16.5]], ['lamlat', [LX, yr(zL) - DROP / 2, zL]]];
    Object.assign(INFO, {
      mucoc: ['Mucocele frontal (contenido)', 'Moco espeso amarillo pálido que expandió el seno frontal. Se drena por el ostium: no se diseca la pared en la órbita.'],
      mucwall: ['Pared del mucocele (delgada)', 'Mucosa adelgazada sobre hueso fino. Se incide desde el receso, por la cara que mira al ostium. La órbita queda por fuera.'],
      sofc: ['Celda frontal supraorbitaria (Kuhn III)', 'Celda lateral y por encima del mucocele, sobre el techo de la órbita. Drena por el receso frontal. La clasificación de Kuhn tiene versiones: confirmar el tipo en la TC.'],
      lamlat: ['Lamela lateral (Keros III)', 'Pared vertical que une la fóvea lateral con la placa cribiforme medial, unos 12 mm más abajo. Fresar en altura aquí es el riesgo de fístula de LCR.']
    });
  },

  // Procedimientos guiados (se registran en PROCS desde index.html). Vacío fuera del fantoma 10.
  // c: { box, TOUR }
  procs(c) {
    if (!PH10) return {};
    return {
      muco10: { name: 'Mucocele frontal: celda supraorbitaria, Keros III y drenaje', only: 'ph10', rf: true, limit: true,
        after: () => { RF.keroText = KERO10; },
        steps: [
          { t: 'Identificá el agger y la barra vertical', d: 'Objetivo: reconocer la pared medial del agger nasi (barra de Stamm) con 70°. Es la puerta del receso frontal.', hl: 'vbar', view: 6, tool: 'none', check: look(['vbar', 'agger']) },
          { t: 'Identificá la celda frontal supraorbitaria (Kuhn III)', d: 'Objetivo: ubicar la celda lateral y por encima del mucocele, sobre la órbita. No es el mucocele: su cuello drena hacia el receso frontal.', hl: 'sofc', tool: 'none', check: look('sofc') },
          { t: 'Medí el Keros antes de fresar', d: 'Objetivo: comparar la fóvea lateral con la placa cribiforme medial. Acá la fosa es profunda: Keros III (unos 12 mm). No fresar en altura.', hl: 'lamlat', tool: 'none', check: look(['lamlat', 'cribr', 'roof']) },
          { t: 'Abrí el agger y la barra vertical', d: 'Objetivo: liberar el agger para ver el ostium frontal. Sin esto no hay drenaje.', hl: 'vbar', tool: 'pinza', check: cut(['vbar', 'agger'], null, 0.4) },
          { t: 'Fresá el ostium frontal por capas', d: 'Objetivo: ampliar el pico frontal en pasadas finas. El límite es la línea de la fóvea (Keros III): no subas por encima.', hl: 'beak', view: CAM_OST, tool: 'drill', check: cut(['beak', 'frontfloor'], c.box(7, 17, 43, 49.5, -24.5, -13.5), 0.3) },
          { t: 'Incidí la pared del mucocele', d: 'Objetivo: abrir la pared fina desde el ostium, por la cara que mira al receso. No la disecciones: la órbita queda por fuera.', hl: 'mucwall', view: CAM_MUC, tool: 'pinza', check: cut('mucwall', c.box(8, 17, 44, 54, -24, -14), 0.35) },
          { t: 'Drená el contenido', d: 'Objetivo: aspirar el moco amarillo pálido por el ostium. Al terminar, el seno queda ventilado.', hl: 'mucoc', view: CAM_MUC, tool: 'aspirador', check: cut('mucoc', c.box(6, 18, 44, 60, -24, -10), 0.5) },
          { t: 'Revisá el seno y la vía de drenaje', d: 'Objetivo: mirar hacia el seno frontal y confirmar que el ostium y la celda supraorbitaria drenan. Revisá el checklist al final.', hl: 'frontsin', tool: 'none', check: look(['frontsin', 'sofc', 'mucoc']) }
        ],
        finish: () => RF.checklist([])
      }
    };
  },
};
