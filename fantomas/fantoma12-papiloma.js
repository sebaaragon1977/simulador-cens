// Fantoma 12 · Papiloma invertido (?fantoma=12). Módulo propio: anatomía, peligros, cirugía guiada y cierre.
// Se integra desde index.html con un objeto de contexto (add, M, mat, state, LOOK, CUT, fracCut, bleeds, addBleed,
// ANCHORS, DANGERS, PROCS, INFO). Coordenadas de diseño en mm, fosa derecha (x lateral, y cefálico, z anterior).
// Anatomía: el papiloma nace de la pared lateral del meato medio (base ancha en x ≈ 17 mm) y asoma leve por el ostium
// hacia el seno maxilar. Superficie cerebriforme (pliegues y hondonadas) generada por funciones seno; sin imágenes.
import * as THREE from 'three';
import { applyTumorLook } from './tumor-visual.js';

// Lóbulos del cuerpo (elipsoides lobulados) y origen (placa de inserción en la pared lateral)
const BODY = [
  { c: [12.6, 18.2, -38.0], r: [4.4, 5.6, 9.0], ph: 0.0 },    // cuerpo principal (medial al meato)
  { c: [11.0, 21.6, -31.0], r: [2.6, 2.6, 3.0], ph: 1.3 },    // lóbulo anterior
  { c: [11.6, 14.2, -46.0], r: [2.8, 2.6, 3.4], ph: 2.1 },    // lóbulo posterior
  { c: [18.3, 17.0, -39.0], r: [2.2, 2.9, 4.4], ph: 0.7 }     // extensión leve al seno maxilar por el ostium
];
const PLATE = { c: [16.9, 18.0, -38.0], rY: 6.2, rZ: 10.0, h: 0.9 };    // origen: placa ancha sobre la pared lateral
const CUFF = { c: [17.06, 18.0, -38.0], outer: [13.5, 17.0], inner: [8.5, 11.5] };   // margen de mucosa sana (~5 mm), [y, z]

// Superficie cerebriforme: pliegues y hondonadas (sin ruido aleatorio, reproducible)
function lobedSphere(c, r, ph, seg = 56) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L;
    const folds = 0.085 * Math.sin(7.5 * y + 1.7 * Math.sin(4.2 * z + ph)) * Math.cos(6.1 * z - 0.8 * x);
    const ridge = 0.05 * Math.sin(12 * x + 3 * y + ph);
    const f = 1 + folds + ridge;
    p.setXYZ(i, c[0] + x * r[0] * f, c[1] + y * r[1] * f, c[2] + z * r[2] * f);
  }
  g.computeVertexNormals();
  return g;
}

function plateGeometry() {   // disco ancho: cilindro con eje en X (la placa se apoya en la pared lateral)
  const g = new THREE.CylinderGeometry(1, 1, 1, 48, 1, false);
  g.scale(PLATE.rY, PLATE.h, PLATE.rZ);
  g.rotateZ(Math.PI / 2);
  g.translate(PLATE.c[0], PLATE.c[1], PLATE.c[2]);
  return g;
}

function cuffGeometry() {    // anillo de mucosa sana sobre la pared lateral (plano YZ)
  const s = new THREE.Shape();
  s.absellipse(0, 0, CUFF.outer[1], CUFF.outer[0], 0, Math.PI * 2, false, 0);
  const h = new THREE.Path();
  h.absellipse(0, 0, CUFF.inner[1], CUFF.inner[0], 0, Math.PI * 2, true, 0);
  s.holes.push(h);
  const g = new THREE.ShapeGeometry(s, 72);
  g.rotateY(Math.PI / 2);                       // el plano XY pasa a YZ; normal hacia +X
  g.translate(CUFF.c[0], CUFF.c[1], CUFF.c[2]);
  return g;
}

// Estado de la cirugía (se reinicia al empezar el procedimiento)
const PAP = { bites: 0, lastBite: 0 };
export function resetPap() { PAP.bites = 0; PAP.lastBite = 0; }

function inBody(p, r) {
  return BODY.some(L => ((p.x - L.c[0]) / (L.r[0] + r * 0.5)) ** 2 + ((p.y - L.c[1]) / (L.r[1] + r * 0.5)) ** 2 + ((p.z - L.c[2]) / (L.r[2] + r * 0.5)) ** 2 < 1);
}

/** Geometría del Fantoma 12 (se llama desde buildAnatomy). */
export function buildPapiloma(ctx) {
  const { add, mat } = ctx;
  // Cuerpo: superficie húmeda, rosada y vascularizada (textura compartida con el Fantoma 3)
  const mBody = applyTumorLook(mat('#ffffff', { cut: true }), 'pap');
  mBody.userData.tissue = 'tumor';
  const mBase = applyTumorLook(mat('#d9a39b', { cut: true }), 'pap');
  mBase.userData.tissue = 'tumor';
  const mCuff = mat('#f2b1a4', { cut: true });
  BODY.forEach(L => add(lobedSphere(L.c, L.r, L.ph), mBody, 'pap'));
  add(plateGeometry(), mBase, 'papbase');
  add(cuffGeometry(), mCuff, 'papcuff');
}

/** Piezas que dependen de funciones del programa cargadas después (peligros, anclas, procedimiento, textos). */
export function papExtras(ctx) {
  const { LOOK, CUT, fracCut, bleeds, state, toast } = ctx;
  const dangers = [
    { id: 'papvasc', name: 'Masa del papiloma', rate: 1.4, max: 9, ven: true,
      test: (p, r) => {
        const hit = inBody(p, r) && state.tool === 'pinza';
        if (hit) { const now = performance.now(); if (now - PAP.lastBite > 800) { PAP.bites++; PAP.lastBite = now; } }
        return hit;
      },
      msg: 'Sangrado de la masa: la mordida en el papiloma sangra por sus vasos superficiales. Coagulá con bipolar y aspirá antes de seguir.' }
  ];
  const anchors = [
    { key: 'papor', p: [17.0, 18.0, -38.0] }, { key: 'papcuff', p: [16.9, 18.0, -52.0] }, { key: 'pap', p: [11.0, 18.0, -38.0] }
  ].map(a => ({ key: a.key, p: ctx.V(...a.p), el: null }));
  const info = {
    pap: ['Papiloma invertido', 'Tumor epitelial benigno de la pared lateral del meato medio, con superficie cerebriforme. Se extirpa con su origen; si la base queda, recidiva. Tiene potencial de malignidad: biopsia y orientación de la pieza.'],
    papbase: ['Origen del papiloma (inserción en la pared lateral)', 'Base ancha sobre la pared lateral del meato medio. Determina la cirugía: si se deja, el tumor vuelve.'],
    papcuff: ['Margen de mucosa sana (~5 mm)', 'Cuña de mucosa alrededor de la base. Se marca con monopolar en corte y se extirpa en bloque con el tumor.']
  };
  const ORIG_BOX = [16.0, 17.7, 12, 24.5, -50, -26];
  const BODY_BOX = [7.5, 16.6, 6, 30, -52, -24];
  const CUFF_BOX = [15.8, 18.5, 4, 32, -56, -20];
  const proc = {
    name: 'Papiloma invertido: extirpación en bloque con su origen', only: 'ph12', after: () => resetPap(),
    steps: [
      { t: 'Identificá la masa', d: 'Masa rosada, lobulada y de superficie cerebriforme en el meato medio. Antes de operar: el papiloma invertido se confirma con biopsia y tiene potencial de malignidad.',
        hl: 'pap', view: { pos: [6, 20, -22], target: [13, 18, -38], angle: 0 }, tool: 'none', check: LOOK(['pap', 'papbase']) },
      { t: 'Encontrá el origen en la pared lateral', d: 'Seguí la masa hasta su inserción: la base ancha sobre la pared lateral del meato medio. Ese es el origen. De él depende la cirugía: se extirpa con su base, no sólo la parte visible.',
        hl: 'papor', view: { pos: [7, 16, -30], target: [17, 18, -38], angle: 0 }, tool: 'none', check: LOOK(['papbase']) },
      { t: 'Mirá la extensión al seno maxilar', d: 'La masa asoma leve por el ostium hacia el seno maxilar. Lo que está en el seno se extirpa junto con lo medial: no debe quedar un remanente.',
        hl: 'pap', view: { pos: [10, 20, -30], target: [19, 17, -39], angle: 0 }, tool: 'none', check: LOOK(['pap']) },
      { t: 'Marcá el margen con una cuña de mucosa', d: 'Incidí con monopolar en corte alrededor de la base, dejando unos 5 mm de mucosa sana. Ese es el margen. Si el corte pasa por el tumor, queda tejido en el origen.',
        hl: 'papcuff', view: { pos: [9, 18, -46], target: [17, 18, -50], angle: 0 }, tool: 'monopolar', mono: 'cut', check: CUT(['papcuff'], CUFF_BOX, 0.5, 1) },
      { t: 'Controlá el sangrado con bipolar', d: 'La masa tiene vasos superficiales: si sangra y no lo coagulás, la sangre tapa el campo. Coagulá con bipolar y aspirá. Si no sangra, seguí.',
        tool: 'bipolar', check: { fn: () => !bleeds.some(b => b.active) } },
      { t: 'Resecá la masa en bloque, sin morderla', d: 'Tomala con la pinza desde el lado lateral y traela hacia medial en bloques grandes. Cada mordida dentro de la masa la fragmenta, y los fragmentos dejan el origen atrás.',
        hl: 'pap', view: { pos: [7, 16, -30], target: [12, 18, -38], angle: 0 }, tool: 'pinza', check: CUT(['pap'], BODY_BOX, 0.6, 1) },
      { t: 'Resecá el origen con su base', d: 'Con la pinza o el drill despegá la base de la pared lateral, por dentro del margen de 5 mm, hasta sacar la inserción completa. Es el paso que evita la recidiva.',
        hl: 'papor', tool: 'drill', check: CUT(['papbase'], ORIG_BOX, 0.5, 1) },
      { t: 'Revisá la hemostasia y el margen', d: 'Aspirá y coagulá los puntos que sangran. Dejá a la vista el margen de mucosa sana y la base limpia. Orientá la pieza antes de sacarla.',
        tool: 'bipolar', check: { fn: () => !bleeds.some(b => b.active) } }
    ],
    finish: () => {
      const orig = Math.round(fracCut(['papbase'], ORIG_BOX, 1) * 100);
      const body = Math.round(fracCut(['pap'], BODY_BOX, 1) * 100);
      const marg = Math.round(fracCut(['papcuff'], CUFF_BOX, 1) * 100);
      const bites = PAP.bites, active = bleeds.some(b => b.active);
      return `Origen (base) resecado: ${orig}% ${orig >= 50 ? '✔' : '✘ · recidiva probable'}` +
        `<br>Masa resecada: ${body}% · Mordidas dentro de la masa: ${bites} ${bites >= 4 ? '· fragmentada (el origen puede quedar)' : '· en bloque ✔'}` +
        `<br>Margen de mucosa marcado: ${marg}% · Sangrado activo: ${active ? 'sí ⚠' : 'no ✔'}` +
        '<br>Pieza: marcá la orientación con un punto (anterior-superior), fijala y enviala a anatomía patológica. El papiloma invertido puede asociar carcinoma.';
    }
  };
  return { dangers, anchors, info, proc, toast };
}
