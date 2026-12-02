// Fantoma 9 · Variantes de la vía de drenaje (módulo aparte: se carga desde index.html sólo con ?fantoma=9).
//  - Concha bullosa del cornete medio (aire dentro del cornete; puede ocupar el meato medio).
//  - Celda de Haller sobre el infundíbulo (estrecha el drenaje desde arriba).
//  - Celda de Onodi (etmoidal posterior neumatizada sobre el seno esfenoidal) con el nervio óptico y la carótida
//    en su pared lateral: se reconocen antes de abrirla, usando el ostium esfenoidal como referencia.
// Coordenadas de diseño (como buildAnatomy): add() las lleva a la escala del fantoma con WZ.
// Recibe CENS_CTX (ganchos del simulador) en init(); no toca variables internas directamente.

// Geometría (diseño). Son esquemáticas: revisar con el docente antes de usarlas como referencia anatómica.
const CONCHA = { c: [5.4, 31.0, -33.5], r: [2.6, 4.3, 6.4] };
const HALLER = { c: [15.2, 32.0, -27.0], r: [3.0, 2.6, 3.6] };
const ONODI = { c: [10.5, 36.0, -78.0], r: [7.0, 6.0, 9.0] };

// Vistas (diseño). Sirven para ubicar la cruz; el usuario puede moverse libremente.
const VISTA = {
  concha: { pos: [4.5, 22, -13], target: [5.4, 30, -33], angle: 0 },
  bulla: { pos: [8.3, 25, -22], target: [13.6, 30, -34.6], angle: 0 },
  haller: { pos: [9.5, 22, -20], target: [15.2, 32, -27], angle: 30, roll: -90 },
  esfenoides: { pos: [2.3, 31, -47], target: [3.2, 33, -66], angle: 0 },
  onodi: { pos: [4, 31, -63], target: [12, 33, -79], angle: 0 }
};

function elipsoidoDentro(p, E) {   // índice normalizado: 1 = sobre la superficie
  return Math.sqrt(((p.x - E.c[0]) / E.r[0]) ** 2 + ((p.y - E.c[1]) / E.r[1]) ** 2 + ((p.z - E.c[2]) / E.r[2]) ** 2);
}

export function init(C) {
  const { V, M, INFO, PROCS, add, ellipsoid, WZ, WZi, box, CUT, fracCut, toast } = C;

  // ---- geometría: se agrega como el resto del fantoma (mismos materiales, cortables con la pinza y el drill) ----
  add(ellipsoid(CONCHA.c, CONCHA.r, 30), M.turbC, 'concha');
  add(ellipsoid(HALLER.c, HALLER.r, 30), M.cell, 'haller');
  add(ellipsoid(ONODI.c, ONODI.r, 36), M.cell, 'onodi');
  C.rebuildKeys();   // las claves nuevas entran en el registro que usan los cortes y los pasos guiados

  INFO.concha = ['Concha bullosa (cornete medio neumatizado)', 'Cornete medio con aire dentro: su pared de hueso fino puede ocupar el meato medio y tapar el acceso al infundíbulo. No es la bulla: la bulla está detrás de la unciforme.'];
  INFO.haller = ['Celda de Haller (etmoidal infraorbitaria)', 'Celda que se apoya sobre el infundíbulo y lo estrecha desde arriba. Su pared inferior puede obstruir el drenaje del seno maxilar y del frontal. Resecarla de a poco amplía el infundíbulo.'];
  INFO.onodi = ['Celda de Onodi (etmoidal posterior neumatizada)', 'Celda etmoidal posterior que se extiende sobre el seno esfenoidal. El nervio óptico y la carótida interna corren por su pared lateral: identificalos antes de abrirla. El ostium esfenoidal es la referencia.'];

  // ---- seguimiento de la mirada y del tiempo mirando cada estructura (para los pasos de reconocimiento) ----
  const mirada = {}, aim = {};
  C.frame.push(dt => {
    const k = C.lookKey; if (k) mirada[k] = (mirada[k] || 0) + dt;
    if (!C.G.on || C.G.done || !C.G.hlp) return;
    const cam = C.camL(), dir = C.camFwdL(), to = C.G.hlp.clone().sub(cam), dist = to.length();
    if (dist > 1e-3 && dist < 120 && dir.dot(to.normalize()) > Math.cos(10 * Math.PI / 180)) aim[C.G.i] = (aim[C.G.i] || 0) + dt;
  });
  const apuntado = i => () => (aim[i] || 0) >= 0.8;                       // la cruz sobre el objetivo del paso i
  const mirado = (...ks) => () => ks.every(k => (mirada[k] || 0) >= 1);   // cada estructura mirada al menos 1 s

  // ---- pared de Onodi: aviso antes de abrir, y registro si se abre sin haberlos reconocido ----
  let avisoT = 0, registrado = false, cortT = 0;
  C.frame.push(dt => {
    if (C.model !== 'generic') return;
    const identificados = (mirada.optic || 0) >= 1 && (mirada.carotid || 0) >= 1;
    if (C.using && ['pinza', 'drill', 'retro', 'grasp'].includes(C.tool)) {
      const lp = C.toolContactLocal();
      if (lp) {
        const p = V(Math.abs(lp.x), lp.y, WZi(lp.z)), s = elipsoidoDentro(p, ONODI);
        const ahora = performance.now();
        if (Math.abs(s - 1) < 0.2 && !identificados && ahora - avisoT > 4000) {
          avisoT = ahora;
          toast('Pared de la celda de Onodi: el nervio óptico y la carótida corren por ella. Identificalos con la óptica antes de abrir.', 5500, true);
        }
      }
    }
    cortT += dt; if (cortT < 1) return; cortT = 0;
    if (!registrado && !identificados && fracCut(['onodi'], null, 0) > 0.08) {
      registrado = true;
      C.reportDanger({ id: 'onodi_sin_id', msg: 'Abriste la pared de la celda de Onodi sin reconocer el nervio óptico y la carótida: riesgo de lesión', bad: 2 });
    }
  });

  // ---- recorrido guiado ----
  const hp = p => () => [p[0], p[1], WZ(p[2])];   // punto de diseño → coordenadas de la escena (para la cruz)
  const pasos = [
    { t: 'Cornete medio: concha bullosa', d: 'Objetivo: reconocer si el cornete medio tiene aire dentro. La concha es una burbuja de hueso fino que puede ocupar el meato medio. Centrá la cruz sobre ella.', hlp: hp(CONCHA.c), view: VISTA.concha, tool: 'none', check: { fn: apuntado(0) } },
    { t: 'Unciforme y bulla', d: 'Objetivo: distinguir la unciforme (lateral al meato) de la bulla, que queda detrás. La bulla tiene su pared anterior (lamela bullar) hacia el infundíbulo.', hl: 'bulla', view: VISTA.bulla, tool: 'none', check: { fn: apuntado(1) } },
    { t: 'Abrí la unciforme', d: 'Objetivo: entrar al infundíbulo y ver lo que lo estrecha. Con pinza retrógrada, cortá la unciforme de arriba hacia abajo.', hl: 'unc', view: 2, tool: 'retro', check: CUT('unc', box(9, 16, 14, 30, -36, -18), 0.3) },
    { t: 'Celda de Haller sobre el infundíbulo', d: 'Objetivo: reconocer la celda de Haller: está por encima del infundíbulo y lo estrecha desde arriba. Miralá con la óptica angulada hasta identificarla.', hlp: hp(HALLER.c), view: VISTA.haller, tool: 'none', check: { fn: mirado('haller') } },
    { t: 'Ensanchá el infundíbulo', d: 'Objetivo: dejar libre el infundíbulo. Resecá la pared inferior de la celda de Haller con pinza, de a poco. Lateral a ella está la lámina papirácea: no empujes hacia lateral.', hlp: hp(HALLER.c), view: VISTA.haller, tool: 'pinza', check: CUT('haller', box(10, 17, 23, 29.5, -35, -21), 0.4) },
    { t: 'Ostium esfenoidal: la referencia', d: 'Objetivo: ubicar el ostium del seno esfenoidal. Es la referencia: la celda de Onodi queda lateral y posterior a él. Centrá la cruz sobre el ostium.', hl: 'sphost', view: VISTA.esfenoides, tool: 'none', check: { fn: apuntado(5) } },
    { t: 'Nervio óptico y carótida', d: 'Objetivo: antes de abrir la celda de Onodi, reconocé el nervio óptico y la carótida interna: corren por su pared lateral. Miralos hasta que el sistema los identifique.', hlp: hp([16, 38, -75]), view: VISTA.onodi, tool: 'none', check: { fn: mirado('optic', 'carotid') } },
    { t: 'Abrí la pared medial de Onodi', d: 'Objetivo: entrar a la celda de Onodi por su cara medial, sin tocar la pared lateral. Pinza o drill de a poco. Si la pared lateral cede, el nervio óptico o la carótida quedan expuestos.', hlp: hp(ONODI.c), view: VISTA.onodi, tool: 'pinza', check: CUT('onodi', box(2, 10.5, 29, 43, -88, -70), 0.25) }
  ];
  PROCS.variantes = {
    name: 'Variantes de la vía de drenaje (concha, Haller, Onodi)', guide: 'none', steps: pasos,
    finish: () => 'Recorrido completado. Repasá: la concha no es la bulla; la celda de Haller estrecha el infundíbulo; y en la celda de Onodi el nervio óptico y la carótida estuvieron a la vista antes de abrir.'
  };
  const sel = document.querySelector('#procSel');
  if (sel) { sel.add(new Option(PROCS.variantes.name, 'variantes')); sel.value = 'variantes'; }

  // ---- modo y título del fantoma (igual que los demás fantomas) ----
  C.segOn('model', 'generic');
  document.querySelector('h1').textContent = 'EndoNasal 3DSim · Fantoma 9 (variantes)';
  setTimeout(() => toast('Fantoma 9 · Variantes de la vía de drenaje: concha bullosa, celda de Haller sobre el infundíbulo y celda de Onodi. Elegí "Cirugía guiada" para el recorrido.', 9000), 800);
}
