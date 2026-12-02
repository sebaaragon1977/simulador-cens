/* Fantoma 8 · Septum en L con luxación caudal (módulo docente de septoplastia).
   Módulo ES sin DOM ni THREE: index.html lo importa y le pasa, por "api", las funciones del simulador
   (colgajos, incisiones, cortes, etiquetas de mirada y el objeto SEPT). Así la lógica de pasos y del
   checklist queda separada del código compartido y se puede fusionar sin conflictos.

   Anatomía (coordenadas de diseño de index.html: x lateral derecha, y cefálico, z anterior +):
   - Desviación en C hacia la fosa derecha en la mitad anterior del cartílago cuadrangular.
   - L de soporte luxada hacia la izquierda: el pilar caudal sale de la espina nasal anterior y de la cresta maxilar.
   - Espolón caudal bilateral en la unión condrovomeriana (un espolón a cada lado del tabique).
   Medidas aproximadas para docencia; no son datos de un paciente. */

// Parámetros del septum que index.html copia en SEPT cuando se abre el fantoma 8.
export const F8_SEPT = {
  A: 2.8,                       // desviación máxima hacia la derecha (mm)
  a: [-18, 5.5], b: [-46, 14],  // eje de la cresta del espolón (z, y)
  rx: 2.3, ry: 1.9, h: 4.8,     // radios del espolón y altura sobre el tabique
  cy: 19, cz: -24, wy: 10, wz: 15,   // centro y ancho de la desviación (y, z)
  zL: [-36, -22], zR: [-8, 2],       // rampas de la desviación en z (posterior, anterior)
  strut: { dX: -2.4, zL: [-16, -8], zR: [0, 6], yMax: 6 },  // L luxada: desplazamiento a la izquierda (mm)
  spurL: 1                       // espolón izquierdo activo
};

function smooth(x, a, b) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// Desplazamiento (mm, negativo = hacia la fosa izquierda) del borde caudal de la L luxada.
// Afecta sólo al pilar caudal (y bajo) y a la zona anterior del cartílago.
export function strutShift(strut, y, z) {
  if (!strut) return 0;
  const zf = smooth(z, strut.zL[0], strut.zL[1]) * (1 - smooth(z, strut.zR[0], strut.zR[1]));
  return strut.dX * zf * Math.exp(-(((y - 1.5) / strut.yMax) ** 2));
}

// Checklist de septoplastia con puntaje. Sirve para el fantoma 5 (opt.bilateral=false) y el fantoma 8.
export function septChecklist(api, opt = {}) {
  const S = api.SEPT, items = [];
  const flapOK = side => api.flaps().some(f => f.sx === side && api.detFrac(f) >= 0.5);
  const strutOK = api.fracCut(['septcart'], api.box(-6, 6, 0, 48, -3, 6)) <= 0.1 && api.fracCut(['septcart'], api.box(-6, 6, 36, 48, -30, 6)) <= 0.1;
  items.push({ ok: strutOK, t: 'L de soporte: ≥ 1 cm dorsal y caudal conservados',
    why: 'un corte a menos de 1 cm de sus bordes quita el soporte de la punta: nariz en silla de montar.' });
  items.push({ ok: flapOK(1) && flapOK(-1), t: 'Colgajos mucopericondriales de ambos lados elevados',
    why: 'con un solo colgajo no se ven ambas caras del tabique ni el espolón contralateral.' });
  items.push({ ok: !!S.done && (!opt.bilateral || !!S.doneL), t: opt.bilateral ? 'Espolones de ambos lados resecados' : 'Espolón resecado',
    why: 'el espolón es la cresta que contacta el cornete inferior y obstruye la fosa a ese nivel.' });
  if (opt.cart) items.push({ ok: !!S.cartDone, t: 'Cartílago desviado resecado',
    why: 'la desviación central se corrige resecando, no torsionando el cartílago.' });
  items.push({ ok: !S.perf, t: 'Sin perforación septal',
    why: 'el bisturí atravesó el tabique hasta la mucosa contralateral, o el colgajo se desgarró en el borde caudal.' });
  const n = items.filter(i => i.ok).length;
  return `Puntaje: ${n}/${items.length}<br>` + items.map(i => (i.ok ? '✔ ' + i.t : '✗ ' + i.t + ': ' + i.why)).join('<br>');
}

// Pasos guiados del fantoma 8. Devuelve la entrada de PROCS (septo8).
export function makeF8Proc(api) {
  const { SEPT, LOOK, CUT, box } = api;
  const flapsWith = (side, minFrac) => () => api.flaps().some(f => f.sx === side && api.detFrac(f) >= minFrac);
  const killianOK = () => api.incisions().filter(q => q.x > api.skelX(q.y, api.WZi(q.z)) && Math.abs(q.z + 4) < 3).length > 25;
  return {
    name: 'Septum en L con luxación caudal (fantoma 8)', only: 'ph8', guide: 'killian',
    steps: [
      { t: 'Identificá la L y la cresta maxilar',
        d: 'Centrá la cruz sobre el borde caudal del tabique. Por debajo de la L se apoya la cresta maxilar. La L está luxada hacia la izquierda: desde esta fosa se ve el pilar caudal retraído hacia medial.',
        goal: 'Reconocer el pilar caudal de la L y la cresta maxilar: son los puntos de apoyo que hay que respetar y luego reubicar.',
        margin: 'Pilar caudal: al menos 1 cm de cartílago que quede sobre la cresta.',
        why: 'La L sostiene la punta. Si se separó de la espina nasal anterior y de la cresta, el tabique se mueve con cualquier maniobra; la corrección es reubicarla, no sólo resecar.',
        hl: 'crest', view: 0, tool: 'none', check: LOOK(['septcart', 'septbone']) },
      { t: 'Evaluá los espolones bilaterales',
        d: 'Centrá la cruz sobre el espolón caudal derecho, en la unión condrovomeriana, que toca el cornete inferior. El izquierdo está del otro lado del tabique.',
        goal: 'Distinguir el espolón óseo del cartílago desviado y registrar que hay un espolón en cada lado.',
        margin: 'El espolón se trabaja sólo después de levantar la mucosa que lo cubre.',
        why: 'Sin el colgajo levantado, la mucosa del espolón se desgarra y queda un defecto que puede perforar el tabique.',
        hl: 'spur', view: 0, tool: 'none', check: LOOK(['spur']) },
      { t: 'Incisión de Killian / hemitransfixión',
        d: 'Con bisturí (o monopolar en corte), incisión vertical en la mucosa del lado derecho, ~1 cm por detrás del borde caudal, siguiendo la guía.',
        goal: 'Incidir sólo la mucosa, por detrás del pilar caudal.',
        margin: 'Dejá al menos 1 cm de L entre la incisión y el borde caudal.',
        why: 'La incisión es el acceso. Si cae sobre la L, el cartílago pierde el apoyo caudal que luego hay que conservar.',
        hl: 'septum', view: 26, tool: 'scalpel', mono: 'cut', check: { fn: killianOK } },
      { t: 'Colgajo mucopericóndrico derecho',
        d: 'Con la Freer, por detrás de la incisión, despegá el mucopericondrio del cartílago y del hueso, también sobre el espolón (≥ 70 %).',
        goal: 'Elevar el colgajo por el plano subpericóndrico hasta ver el cartílago y el espolón.',
        margin: 'Plano subpericóndrico: la Freer apoyada dentro del área incidida.',
        why: 'Por el plano correcto el pericondrio sale entero, como una lámina de ~0,8 mm. Si tirás del borde caudal sin incidirlo, el colgajo se desgarra.',
        hl: 'septum', tool: 'freer', check: { fn: flapsWith(1, 0.7) } },
      { t: 'Condrotomía y colgajo izquierdo',
        d: 'Con el bisturí cortá el cartílago sobre la incisión, sin pasar la mucosa contralateral, y por esa condrotomía despegá el colgajo izquierdo (≥ 50 %).',
        goal: 'Cruzar el cartílago y elevar la mucosa de la fosa izquierda.',
        margin: 'Condrotomía a ≥ 1 cm del borde dorsal y del caudal.',
        why: 'La condrotomía es el único pasaje a la fosa contraria. Si el filo sigue de largo hacia la mucosa izquierda, hay perforación.',
        hl: 'septcart', tool: 'scalpel', check: { fn: flapsWith(-1, 0.5) } },
      { t: 'Separá los colgajos (espéculo)',
        d: 'Botón "Separar colgajos (espéculo)": queda expuesto el esqueleto septal entre ambos colgajos.',
        goal: 'Exponer el espolón y el cartílago desviado entre los dos colgajos.',
        margin: 'Colgajos separados sin tracción sobre el borde caudal.',
        why: 'Con los colgajos separados se ve el esqueleto que hay que resecar; sin eso se trabaja a ciegas.',
        tool: 'freer', check: { fn: () => api.flaps().some(f => f.rotated === 'retract') } },
      { t: 'Resecá el espolón derecho',
        d: 'Con pinza cortante (o bisturí y pinza), resecá la cresta condrovomeriana derecha hasta dejarla al ras del piso.',
        goal: 'Resecar el espolón derecho al ras, sin tocar el cornete inferior.',
        margin: 'Piso nasal y cornete inferior: el espolón llega hasta ahí, no más allá.',
        why: 'El espolón contacta el cornete inferior. Su resección libera la fosa a ese nivel.',
        hl: 'spur', tool: 'pinza', check: { fn: () => !!SEPT.done } },
      { t: 'Resecá el espolón izquierdo',
        d: 'Con la misma técnica, resecá el espolón izquierdo hasta el nivel del piso. Quedan dos espolones resecados.',
        goal: 'Resecar el espolón contralateral con el mismo criterio.',
        margin: 'Al ras del piso, sin dejar cresta que roce el cornete.',
        why: 'Un espolón izquierdo residual sigue obstruyendo la fosa izquierda aunque el derecho esté libre.',
        hl: 'spurL', tool: 'pinza', check: { fn: () => !!SEPT.doneL } },
      { t: 'Resecá el cartílago desviado',
        d: 'Con bisturí o pinza, resecá la zona central desviada, conservando la L de soporte (~1 cm dorsal y caudal).',
        goal: 'Enderezar el tabique resecando sólo la parte desviada.',
        margin: '≥ 1 cm dorsal y caudal intactos.',
        why: 'La desviación es central y se corrige resecando. La L es la que sostiene la punta: no la toques.',
        hl: 'septcart', tool: 'pinza', check: { fn: () => !!SEPT.cartDone } },
      { t: 'Reposicioná los colgajos',
        d: 'Botón "Reposicionar colgajo": la mucosa vuelve sobre el tabique, ahora recto, sin tensión.',
        goal: 'Devolver la mucosa sobre el cartílago reducido.',
        margin: 'Sin tensión sobre el borde caudal.',
        why: 'La mucosa cubre el cartílago y el defecto de resección; si queda tirante, se separa en el posoperatorio.',
        tool: 'freer', check: { fn: () => api.flaps().length > 0 && api.flaps().every(f => !f.rotated && !f.anim) } },
      { t: 'Reubicá la L sobre la cresta (fijación)',
        d: 'Con el porta-agujas dá al menos 2 puntos transeptales en el borde caudal de la L. Al fijarla, la maqueta la devuelve a la línea media sobre la cresta maxilar y la espina nasal anterior. La técnica real (puntos, o injerto si el cartílago quedó fino) se decide en el quirófano.',
        goal: 'Fijar la L luxada a sus puntos de apoyo naturales.',
        margin: 'Puntos sobre el borde caudal, no sobre la mucosa libre.',
        why: 'Sin fijación la L vuelve a desplazarse y la deformidad reaparece.',
        tool: 'suture', check: { fn: () => api.stitches() >= 2 } }
    ],
    finish: () => septChecklist(api, { bilateral: true, cart: true })
  };
}
