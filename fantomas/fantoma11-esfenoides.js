/* EndoNasal 3DSim · Fantoma 11 (?fantoma=11): mucocele esfenoidal con dehiscencia del canal óptico,
   y procedimientos del esfenoides (esfenoidotomía guiada con modo prueba y puntaje de seguridad).

   Módulo ES cargado desde index.html. No importa nada del simulador: recibe un contexto `ctx` con las
   funciones de geometría, materiales y estado que ya existen en index.html. Todas las coordenadas de este
   archivo son de DISEÑO (mm, fosa derecha: x lateral, y cefálico, z anterior/posterior), igual que en index.html;
   ctx.WZ(z) pasa de diseño a coordenadas de la maqueta cuando hace falta un punto de anclaje.

   Contexto esperado (ver bloque "FANTOMA 11" en index.html):
     THREE, V, add, mat, M, tube, ellipsoid, quad, keepTris, inSphSinus, OPTIC, CAROTID, WZ, distPoly,
     ANCHORS, state, LOOK, CUT, box, runStats.
   Materiales y geometría compartidos con el simulador: no se duplican. Triángulos añadidos: ~3 mil. */

// Información de la estructura nueva (se suma a INFO del simulador).
export const INFO11 = {
  mucocele: ['Mucocele esfenoidal', 'Seno esfenoidal expandido por contenido mucoide pálido. La pared está adelgazada y empuja el nervio óptico (superolateral) y la carótida (lateral). Se drena abriendo su pared con pinza, sin fresar el hueso sobre el nervio.']
};

// Cobertura ósea del nervio óptico: en el tramo de dehiscencia no hay lámina ósea encima.
// Se usa en index.html para el tubo de hueso que cubre el canal óptico (sólo en el fantoma 11).
export function coverKeep11(x, y, z) {
  return !(x > 13 && z > -80 && z < -71);
}

/* Construye la geometría propia del fantoma 11. Se llama desde buildAnatomy(), después de la pared,
   el canal óptico y la carótida del seno esfenoidal, y antes de que index.html cree las etiquetas. */
export function buildSphenoid11(ctx) {
  const { add, mat, M, tube, ellipsoid, quad } = ctx;

  // 1) Mucocele: el seno esfenoidal está ocupado por contenido pálido (mucoide), hasta el borde lateral.
  //    Corte habilitado: la pared y el contenido se retiran con pinza o aspirador (drenaje).
  const mucMat = mat('#ebe2c0', { cut: true, rough: 0.5, map: false });
  add(ellipsoid([8.0, 31.0, -78.0], [7.6, 9.5, 9.5], 44), mucMat, 'mucocele');

  // 2) Tabique intersfenoidal desviado hacia la carótida (dos planos unidos en un codo).
  //    Usa la misma key 'septsph' que el tabique del simulador: las guías de esa key siguen funcionando.
  add(quad([2.0, 19.0, -66.5], [8.0, 19.0, -76.0], [2.0, 42.0, -66.5], 0.2), M.bone, 'septsph', { noMirror: true });
  add(quad([8.0, 19.0, -76.0], [13.0, 19.0, -85.0], [8.0, 42.0, -76.0], 0.2), M.bone, 'septsph', { noMirror: true });

  // 3) Abultamiento carotídeo en el receso opticocarotídeo: hueso grueso sobre la carótida (key 'carcan':
  //    se fresa de a capas, igual que la cobertura normal).
  add(ellipsoid([18.3, 30.5, -86.0], [2.0, 4.2, 3.2], 30), M.bone, 'carcan');
}

/* Alertas propias del fantoma 11. Se agregan a DANGERS después de su definición en index.html. */
export function dangers11(ctx) {
  const { distPoly, OPTIC, state } = ctx;
  return [
    {
      id: 'optdehisc',
      // Fresa dentro del tramo dehiscente: el hueso que protegía el nervio ya no está.
      test: (p, r) => state.tool === 'drill' && p.x > 12 && p.z > -82 && p.z < -69 && distPoly(p, OPTIC) < 2.6 + r * 0.35,
      msg: 'Fresado en la dehiscencia del canal óptico: sin hueso encima, el drill llega al nervio. Detené el fresado y trabajá con pinza sobre la mucosa.',
      bad: 3
    }
  ];
}

/* Anclajes para la etiqueta de paso (anillo naranja). Coordenadas de la maqueta (WZ aplicado). */
export function anchors11(ctx) {
  const { V, WZ } = ctx;
  return [{ key: 'mucocele', p: V(8.0, 31.0, WZ(-78.0)), el: null }];
}

/* -------------------------------------------------------------------------------------------
   Procedimientos. Cada paso: { t, d, hl, view, tool, quiz, wrong, check }.
   quiz: true → en el modo prueba no se muestra el anillo de pista; hay que encontrar la estructura.
   wrong: { clave: 'mensaje' } → si la cruz queda sobre esa clave mientras el paso está activo,
          se cuenta un error y se explica por qué no es el objetivo.
   ------------------------------------------------------------------------------------------- */
function finisher(steps, ctx) {
  return () => {
    const s = ctx.runStats();
    const passedN = steps.filter(st => s.passed.includes(st.t)).length;
    const serious = s.comps.filter(c => /óptic|carótid|carotid|Carótid/i.test(c)).length;
    const other = s.comps.length - serious;
    let score = 100 - 25 * serious - 8 * other - Math.min(15, 3 * s.errs) - Math.min(20, 4 * s.skip) - Math.min(25, 5 * (steps.length - passedN));
    score = Math.max(0, score);
    const verdict = score >= 85 ? 'Buen control de los márgenes de seguridad.' : score >= 60 ? 'Completado con puntos a corregir.' : 'Repasá la anatomía de riesgo antes de repetir.';
    const list = steps.map(st => `${s.passed.includes(st.t) ? '✔' : '✖'} ${st.t}`).join('<br>');
    return `<b>Puntaje de seguridad: ${score}/100.</b> ${verdict}<br>Errores de identificación: ${s.errs} · Pasos salteados: ${s.skip}<br>${list}`;
  };
}

export function procs11(ctx) {
  const { LOOK, CUT, box } = ctx;

  // Esfenoidotomía (todos los modelos): cornete superior → ostium → pared anterior → reparos → ampliación.
  const sphenSteps = [
    { t: 'Identificá el cornete superior', d: 'En el receso esfenoetmoidal, entre septum y cornete medio. Centrá la cruz sobre el cornete superior.', hl: 'st', view: 8, tool: 'none', quiz: true, check: LOOK('st'),
      wrong: { basal: 'Esa es la lamela basal del cornete medio, no el cornete superior.', postcell: 'Son celdas del etmoides posterior: el cornete superior está medial a ellas.' } },
    { t: 'Ubicá el ostium esfenoidal', d: 'Medial al cornete superior, en el receso. Es la entrada al seno: el ostium queda por detrás del etmoides posterior, no dentro de sus celdas.', hl: 'sphost', view: 8, tool: 'none', quiz: true, check: LOOK(['sphost', 'sphface']),
      wrong: { st: 'El cornete superior no es el ostium: buscalo medial a él.', postcell: 'Esas son celdas del etmoides posterior. El seno esfenoidal se llega por el receso, sin abrirlas.' } },
    { t: 'Relacioná el seno con el etmoides posterior', d: 'La lamela basal y las celdas posteriores quedan por delante y lateral al seno. No las atravieses para llegar al esfenoides.', hl: 'postcell', view: 8, tool: 'none', quiz: true, check: LOOK(['postcell', 'basal']) },
    { t: 'Abrí la pared anterior del esfenoides', d: 'Con pinza, ampliá el ostium en la pared anterior, en su parte medial, sin pasar hacia el tabique.', hl: 'sphost', view: 9, tool: 'pinza', check: CUT(['sphface', 'sphost'], box(0.5, 6, 24, 40, -67, -65), 0.4, 1) },
    { t: 'Identificá el tabique intersinusal', d: 'Es el reparo medial del seno. En este fantoma se desvía hacia la carótida: no lo torsiones.', hl: 'septsph', view: 9, quiz: true, check: LOOK('septsph'),
      wrong: { optic: 'El óptico está superolateral. El tabique intersinusal va hacia la carótida, medial a ambos.', carotid: 'La carótida está lateral e inferior. El tabique es el reparo medial del receso.' } },
    { t: 'Identificá el nervio óptico', d: 'Prominencia superolateral del seno, bajo el hueso fino. Es el reparo de mayor riesgo.', hl: 'optic', view: 9, tool: 'none', quiz: true, check: LOOK('optic'),
      wrong: { carotid: 'Esa es la carótida: está por debajo y lateral al óptico.', sphface: 'Esa es la pared anterior. El nervio está dentro del seno, en la pared superolateral.' } },
    { t: 'Identificá la carótida', d: 'Prominencia lateral, por debajo del óptico, en el receso opticocarotídeo.', hl: 'ica_ps', view: 9, tool: 'none', quiz: true, check: LOOK('carotid'),
      wrong: { optic: 'Ese es el nervio óptico: la carótida queda por debajo y más lateral.' } },
    { t: 'Identificá la silla turca', d: 'Protuberancia selar en la pared posterior, en la línea media.', hl: 'sella', view: 9, tool: 'none', quiz: true, check: LOOK('sella') },
    { t: 'Ampliá hacia medial', d: 'Hasta el tabique, sin pasar la línea media.', hl: 'sphost', tool: 'pinza', check: CUT(['sphface', 'sphost'], box(-0.5, 3, 22, 40, -67, -65), 0.35, 0) },
    { t: 'Ampliá hacia lateral, hasta el reparo', d: 'Hasta el borde del óptico y la carótida. Si el fresado se acerca, suena la alerta: la pared lateral es la de riesgo.', hl: 'optic', tool: 'pinza', check: CUT(['sphface'], box(6, 16, 24, 38, -67, -65), 0.35, 1) }
  ];

  // Mucocele con dehiscencia del canal óptico (fantoma 11).
  const mucoSteps = [
    { t: 'Ubicá el ostium esfenoidal', d: 'Medial al cornete superior, en el receso esfenoetmoidal. El seno del fantoma está expandido: buscá la entrada.', hl: 'sphost', view: 8, tool: 'none', quiz: true, check: LOOK(['sphost', 'sphface']),
      wrong: { st: 'El cornete superior no es el ostium: buscalo medial a él.' } },
    { t: 'Usá el tabique como referencia', d: 'El tabique intersinusal está desviado hacia la carótida. Ubicá el ostium respecto de él.', hl: 'septsph', view: 9, quiz: true, check: LOOK('septsph'),
      wrong: { optic: 'El óptico está superolateral: el tabique es la referencia medial.' } },
    { t: 'Identificá el mucocele', d: 'Contenido pálido que ocupa el seno y empuja las paredes. No es mucosa sana: es la lesión a drenar.', hl: 'mucocele', view: 9, tool: 'none', quiz: true, check: LOOK('mucocele'),
      wrong: { sphface: 'Esa es la pared anterior. El contenido pálido está dentro del seno.' } },
    { t: 'Drená el mucocele', d: 'Con pinza, abrí la pared del mucocele y retirá el contenido por el ostium. No fresés el hueso.', hl: 'mucocele', tool: 'pinza', check: CUT('mucocele', box(2, 16, 22, 40, -88, -68), 0.35, 1) },
    { t: 'Identificá el nervio óptico', d: 'Pared superolateral. Con el mucocele drenado, el nervio se ve en el borde del seno.', hl: 'optic', view: 9, tool: 'none', quiz: true, check: LOOK('optic'),
      wrong: { mucocele: 'El contenido del mucocele no es el nervio: el óptico está en la pared superolateral.' } },
    { t: 'Identificá la carótida', d: 'Lateral, por debajo del óptico, en el receso opticocarotídeo.', hl: 'ica_ps', view: 9, tool: 'none', quiz: true, check: LOOK('carotid'),
      wrong: { optic: 'Ese es el nervio óptico: la carótida está por debajo y más lateral.' } },
    { t: 'Detectá la dehiscencia del canal óptico', d: 'En un tramo de la pared superolateral no hay hueso sobre el nervio: sólo queda la mucosa. Ubicá ese tramo y no fresés sobre él.', hl: 'optic', view: 9, tool: 'none', check: LOOK('optic') },
    { t: 'Ampliá sin fresar sobre el nervio', d: 'Con pinza, ampliá el ostium hacia medial. En el tramo dehiscente no se fresa: si el drill toca el nervio, suena la alerta.', hl: 'sphost', tool: 'pinza', check: CUT(['sphface', 'sphost'], box(-0.5, 4, 22, 40, -67, -65), 0.35, 0) },
    { t: 'Mantené la mucosa como referencia', d: 'Centrá la cruz sobre la mucosa de la pared anterior del seno: es el plano de referencia para todo el procedimiento.', hl: 'sphface', view: 9, tool: 'none', quiz: true, check: LOOK('sphface') }
  ];

  return {
    sphen: { name: 'Esfenoidotomía', steps: sphenSteps, finish: finisher(sphenSteps, ctx) },
    esfen11: { name: 'Mucocele esfenoidal: drenaje y dehiscencia del óptico (fantoma 11)', only: 'ph11', steps: mucoSteps, finish: finisher(mucoSteps, ctx) }
  };
}
