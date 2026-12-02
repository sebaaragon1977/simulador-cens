// Receso frontal v2 · EndoNasal 3DSim (agente receso-frontal)
// - Procedimiento guiado "Receso frontal": agger nasi → bulla → receso → ostium, con objetivo en cada paso.
// - Alertas de orden (ostium frontal abierto sin liberar agger o bulla; lamela bullar resecada).
// - Guarda de profundidad del drill: no se fresa por encima de la fóvea ni hacia la pared posterior del frontal.
// - Recordatorio de Keros al acercarse a la fóvea y checklist final (ostium, fóvea, órbita).
// - Mejoras visuales del receso (agger, barra de Stamm, mucosa, sangre, zonas de hueso fino).
// Este módulo no depende de variables globales de index.html: recibe lo que necesita por contexto (RF.init).

const KERO_GENERIC = 'Keros: medí la profundidad de la fosa olfatoria en la TC antes de fresar (tipo I 1–3 mm · II 4–7 mm · III 8–16 mm). Fresá en capas y sin pasar la línea de la fóvea.';
const OSTIUM_BOX = [7, 17, 43, 49.5, -24.5, -13.5];   // caja de diseño del ostium frontal (pico y piso)
// Cámara que mira hacia arriba por el receso, para ver el ostium y el pico frontal (mismo formato que TOUR)
export const CAM_OST = { pos: [9.6, 34, -22.5], target: [10.2, 52, -19], angle: 45 };
const OPEN_ALERT = 0.1;   // fracción abierta que dispara las alertas de orden (la guía del paso exige 0,3)

const look = k => ({ look: [].concat(k) });
const cut = (k, b, thr) => ({ cut: { keys: [].concat(k), box: b, thr, side: 0 } });

export const RF = {
  c: null,            // contexto inyectado por index.html (yr, WZi, toast, fracCut, box, TOUR, getLook)
  run: null,          // corrida guiada del módulo (null si el procedimiento activo es otro)
  keroText: KERO_GENERIC,

  init(ctx) { this.c = ctx; },

  // Visual: sólo cambia materiales por clave y agrega piezas pequeñas (pocos triángulos).
  buildVisual(v) {
    const { add, mat, ellipsoid, tube, sheet, meshes, yr } = v;
    const byKey = k => meshes.filter(m => m.userData.key === k);
    // 1) Agger nasi: celda con sombra más profunda, para que se lea bajo la luz del endoscopio.
    const aggerM = mat('#b5605a', { cut: true, rough: 0.5 });
    byKey('agger').forEach(m => { m.material = aggerM; });
    // 2) Barra vertical (Stamm): más oscura, con cresta clara en el borde superior.
    const vbarM = mat('#9a4742', { cut: true, rough: 0.42 });
    byKey('vbar').forEach(m => { m.material = vbarM; });
    const ridgeM = mat('#f2b7a8', { cut: true, rough: 0.3 });
    const arc = [];
    for (let t = 0.08; t <= Math.PI - 0.08; t += 0.2) arc.push([10.65, 33.4 + 3.5 * Math.cos(t), -18.5 + 3.7 * Math.sin(t)]);
    add(tube(arc, 0.28, 24), ridgeM, 'vbar');   // sin 'tag': rebuildRecess reemplaza la geometría por etiqueta
    // 3) Receso frontal: mucosa húmeda, más roja que el resto.
    const recM = mat('#c4504a', { cut: true, rough: 0.2 });
    byKey('frontost').forEach(m => { m.material = recM; });
    // 4) Sangre en el receso: coágulos finos (sin corte, sin textura).
    const bloodM = mat('#7a0d12', { rough: 0.25, map: false });
    for (const [p, r] of [[[8.4, 44.6, -21.6], [0.5, 0.35, 0.5]], [[10.2, 43.2, -16.0], [0.7, 0.45, 0.6]], [[7.4, 40.5, -15.2], [0.4, 0.3, 0.4]], [[12.6, 40.2, -22.4], [0.45, 0.3, 0.45]], [[9.9, 46.8, -23.1], [0.35, 0.3, 0.35]]])
      add(ellipsoid(p, r, 10), bloodM, 'blood');
    // 5) Hueso fino: placas más claras (cortical adelgazada) sobre el piso del frontal y sobre la fóvea.
    //    Van con la misma clave que el hueso que cubren, así se fresan junto con él.
    const thinM = mat('#eccab8', { cut: true, rough: 0.5 });
    add(sheet((u, w) => [2.5 + 3.5 * u, 47.65, -23 + 11 * w], 4, 4), thinM, 'frontfloor');
    add(sheet((u, w) => [12.5 + 4 * u, 47.65, -24 + 10 * w], 4, 4), thinM, 'frontfloor');
    add(sheet((u, w) => { const z = -30 - 12 * w; return [8 + 6 * u, yr(z) - 0.35, z]; }, 6, 6), thinM, 'roof');
  },

  // Procedimientos guiados (se registran en PROCS desde index.html).
  procs(c) {
    const finish = () => RF.checklist();
    return {
      frontal: { name: 'Receso frontal guiado: agger → bulla → receso → ostium', rf: true, limit: true,
        after: () => { RF.keroText = KERO_GENERIC; },
        steps: [
          { t: 'Identificá el agger nasi', d: 'Objetivo: ver la celda agger nasi por encima de la axila del cornete medio, con 70° mirando hacia arriba.', hl: 'agger', view: 6, tool: 'none', check: look(['agger', 'axila']) },
          { t: 'Abrí el agger y la barra vertical', d: 'Objetivo: liberar la pared medial (barra de Stamm) y el techo del agger. Sin esto el receso no se ve.', hl: 'vbar', tool: 'pinza', check: cut(['vbar', 'agger'], null, 0.4) },
          { t: 'Identificá la bulla etmoidal', d: 'Objetivo: ubicar la bulla por detrás del receso. Su lamela bullar (pared anterior) es el límite posterior del receso frontal.', hl: 'bulla', view: 4, tool: 'none', check: look(['bulla', 'bullam']) },
          { t: 'Abrí la bulla sin resecar la lamela bullar', d: 'Objetivo: abrir la bulla por medial e inferior. La lamela bullar queda en pie: si la resecás, la arteria etmoidal anterior queda expuesta.', hl: 'bulla', tool: 'pinza', check: cut('bulla', null, 0.4) },
          { t: 'Identificá el receso frontal', d: 'Objetivo: reconocer el espacio entre el agger (adelante), la lamela bullar (atrás) y la inserción superior de la unciforme (medial). Por ahí drena el frontal.', hl: 'uncsup', view: 14, tool: 'none', check: look(['uncsup', 'frontost', 'bullam']) },
          { t: 'Resecá la inserción superior de la unciforme', d: 'Objetivo: abrir la vía de drenaje del frontal hacia el meato medio, sin tocar la lamela bullar.', hl: 'uncsup', tool: 'pinza', check: cut('uncsup', null, 0.3) },
          { t: 'Identificá el ostium frontal', d: 'Objetivo: ver el ostium libre, con el pico frontal por delante y la lamela bullar por detrás.', hl: 'frontost', tool: 'none', check: look(['frontost', 'frontsin', 'beak']) },
          { t: 'Fresá el pico frontal por capas', d: 'Objetivo: ampliar el ostium con drill en pasadas finas. Medí el Keros antes de fresar cerca de la fóvea. Límite: no fresar por encima de la fóvea ni hacia la pared posterior del frontal.', hl: 'beak', view: CAM_OST, tool: 'drill', check: cut(['beak', 'frontfloor'], c.box(...OSTIUM_BOX), 0.3) },
          { t: 'Revisá la vía de drenaje', d: 'Objetivo: mirar hacia el seno frontal y confirmar que el drenaje está libre. Revisá el checklist al final.', hl: 'frontsin', tool: 'none', check: look(['frontsin', 'frontost']) }
        ], finish },
    };
  },

  // Checklist final: ostium permeable, fóvea intacta y órbita intacta (según lo que pasó durante la corrida).
  checklist(extra = []) {
    const c = RF.c, run = RF.run, hits = run ? run.hits : [];
    const aggerOK = c.fracCut(['agger', 'vbar']) >= 0.4;
    const bullaOK = c.fracCut(['bulla']) >= 0.35;
    const uncOK = c.fracCut(['uncsup']) >= 0.3;
    const ostOK = c.fracCut(['beak', 'frontfloor'], c.box(...OSTIUM_BOX)) >= 0.25;
    const faltan = [!aggerOK && 'agger', !bullaOK && 'bulla', !uncOK && 'inserción de la unciforme', !ostOK && 'pico frontal'].filter(Boolean);
    const base = hits.some(id => ['roof', 'cribr', 'frontpost'].includes(id));
    const orb = hits.some(id => ['lamina', 'mrect', 'irect', 'srect', 'opticorb', 'globe'].includes(id));
    const lines = [
      faltan.length ? `⚠ Ostium no permeable: falta abrir ${faltan.join(', ')}.` : '✔ Ostium frontal permeable (agger, bulla, unciforme y pico abiertos).',
      base ? '⚠ Fóvea, lámina cribosa o pared posterior del frontal tocadas: riesgo de fístula de LCR.' : '✔ Fóvea y base de cráneo sin lesión.',
      orb ? '⚠ Órbita lesionada (lámina papirácea, recto o nervio óptico).' : '✔ Órbita sin lesión.'
    ];
    return [...extra, ...lines].join('<br>');
  },

  onStart(proc) {
    RF.run = proc && proc.rf ? { hits: [], warned: {}, tLast: -1e9, keroShown: false, lookedKero: false, blockT: 0, lastWarn: -1e9, limit: !!proc.limit } : null;
  },

  onDanger(d) {
    if (RF.run && !RF.run.hits.includes(d.id)) RF.run.hits.push(d.id);
  },

  // Devuelve true si el fresado queda bloqueado por el límite (no se carva nada).
  onDrill(lp) {
    const run = RF.run, c = RF.c;
    if (!run || !run.limit || !c) return false;
    const pm = { x: Math.abs(lp.x), y: lp.y, z: c.WZi(lp.z) };
    if (!run.keroShown && pm.z < -17 && pm.z > -66 && pm.x > 3.5 && pm.y + 4 > c.yr(pm.z)) {
      run.keroShown = true; c.toast(RF.keroText, 8000);
    }
    const fovea = pm.z < -24 && pm.z > -66 && pm.y + 1.0 > c.yr(pm.z);
    const post = pm.z < -24.5 && pm.z > -28 && pm.y > 47.5 && pm.y < 70 && pm.x < 24;
    const lateral = pm.x + 0.5 > 18.5 && pm.y > 25 && pm.y < 47 && pm.z < -18 && pm.z > -66;   // lámina papirácea: detrás, la órbita
    if (!fovea && !post && !lateral) return false;
    const now = performance.now();
    if (now - run.blockT > 1500) {
      run.blockT = now;
      const motivo = fovea ? 'la fresa llega a la altura de la fóvea etmoidal (base de cráneo): fístula de LCR.'
        : lateral ? 'la fresa llega a la lámina papirácea: detrás está la órbita (grasa y recto medial). Fresá hacia medial.'
        : 'pared posterior del seno frontal (duramadre).';
      c.toast('⛔ Límite de fresado: ' + motivo + ' Fresá por capas, por debajo de la línea.', 6000, true);
    }
    return true;
  },

  // Alertas de orden: se revisan cada 0.5 s mientras corre un procedimiento del módulo.
  monitor(_dt, G) {
    const run = RF.run, c = RF.c;
    if (!run || !c || !G.on || G.done || !G.proc || !G.proc.rf) return;
    const tn = performance.now(); if (tn - run.tLast < 500) return; run.tLast = tn;   // cada 0,5 s reales
    const lk = c.getLook();
    if (['roof', 'cribr', 'lamlat', 'fovea'].includes(lk)) run.lookedKero = true;
    const agger = c.fracCut(['agger', 'vbar']), bulla = c.fracCut(['bulla']);
    const ost = c.fracCut(['beak', 'frontfloor'], c.box(...OSTIUM_BOX)), lam = c.fracCut(['bullam']);
    // Una alerta por vez (la de mayor prioridad), con 4 s entre alertas: si no, un toast pisa al otro.
    const pend = [];
    const ost_ = ost >= OPEN_ALERT;
    if (ost_ && agger < 0.3) pend.push(['ost-agger', 'Fresaste el ostium frontal sin haber liberado el agger nasi. Sin esa referencia el drill puede ir lateral (lámina papirácea y órbita) o posterior (arteria etmoidal anterior). Volvé a la barra vertical.']);
    if (lam >= 0.3) pend.push(['lamela', 'Resecaste la lamela bullar: la arteria etmoidal anterior queda expuesta unos 2–4 mm por detrás. Coagulá con bipolar antes de seguir.']);
    if (ost_ && bulla < 0.3) pend.push(['ost-bulla', 'Ostium frontal sin abrir la bulla: la lamela bullar, límite posterior del receso, sigue cubriendo la arteria etmoidal anterior. Abrí la bulla antes.']);
    if (ost_ && !run.lookedKero) pend.push(['kero', 'Fresás sin haber medido la profundidad de la fosa olfatoria (Keros). Mirá la fóvea y la lámina cribosa antes de avanzar.']);
    const now = performance.now();
    const next = pend.find(([id]) => !run.warned[id]);
    if (next && now - run.lastWarn > 4000) { run.warned[next[0]] = true; run.lastWarn = now; c.toast('⚠ ' + next[1], 7000, true); }
  },
};
