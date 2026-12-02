// Poliposis (fantoma 6): aviso al entrar en una zona de riesgo con la punta del instrumento
// y selector de dificultad (básico / intermedio). Módulo aparte: se carga desde index.html sólo con ?fantoma=6.
// Recibe CENS_CTX (ganchos del simulador) en init(); no toca variables internas directamente.

// Zonas de riesgo: id de DANGERS (misma prueba geométrica que usa el simulador al cortar), nombre y aviso corto.
const ZONAS = [
  { id: 'lamina', nombre: 'lámina papirácea', aviso: 'detrás hay grasa orbitaria y el recto medial: sin presión hacia lateral' },
  { id: 'roof', nombre: 'techo etmoidal (fóvea)', aviso: 'detrás está la base de cráneo: si se abre, hay fístula de LCR' },
  { id: 'cribr', nombre: 'lámina cribosa', aviso: 'detrás está la duramadre y el bulbo olfatorio' },
  { id: 'frontpost', nombre: 'pared posterior del seno frontal', aviso: 'detrás está la duramadre' },
  { id: 'aea', nombre: 'arteria etmoidal anterior', aviso: 'sangrado y riesgo de hematoma orbitario' },
  { id: 'pea', nombre: 'arteria etmoidal posterior', aviso: 'sangrado: coagular antes de seguir' },
  { id: 'globe', nombre: 'globo ocular', aviso: 'contacto con el globo: riesgo de lesión ocular' },
  { id: 'mrect', nombre: 'recto medial', aviso: 'lesión: diplopía y estrabismo' },
  { id: 'optic', nombre: 'nervio óptico', aviso: 'lesión: riesgo de amaurosis' },
  { id: 'carotid', nombre: 'carótida interna', aviso: 'lesión: hemorragia masiva' },
  { id: 'basilar', nombre: 'arteria basilar', aviso: 'lesión: hemorragia catastrófica' }
];

export function init(C) {
  const { DANGERS, V, WZi, toast } = C;
  const dentro = new Set(), ultimo = {};
  let acum = 0;

  // Cada 0,1 s: si la punta (en contacto con tejido) entra en una zona de riesgo, avisa una vez por zona (no se repite por 6 s).
  C.frame.push(dt => {
    acum += dt; if (acum < 0.1) return; acum = 0;
    if (C.tool === 'none' || C.model !== 'generic') { dentro.clear(); return; }
    const lp = C.toolContactLocal();
    if (!lp) { dentro.clear(); return; }
    const p = V(Math.abs(lp.x), lp.y, WZi(lp.z)), ahora = performance.now();
    for (const z of ZONAS) {
      const d = DANGERS.find(x => x.id === z.id); if (!d) continue;
      const esta = d.test(p, 0.4);
      if (esta && !dentro.has(z.id)) {
        dentro.add(z.id);
        if (!ultimo[z.id] || ahora - ultimo[z.id] > 6000) { ultimo[z.id] = ahora; toast(`Zona de riesgo: ${z.nombre}. ${z.aviso}.`, 4500, true); }
      }
      if (!esta) dentro.delete(z.id);
    }
  });

  // Selector de dificultad junto al de modelo. Cambiarlo recarga con ?dif=basico (los pólipos se generan al cargar).
  const ref = document.querySelector('#model');
  if (ref && !document.getElementById('difWrap')) {
    const lab = document.createElement('label');
    lab.id = 'difWrap';
    lab.style.cssText = 'display:block;font-size:12px;margin:8px 0 4px;opacity:.85';
    lab.innerHTML = 'Dificultad de la poliposis<select id="difSel" style="width:100%;margin-top:3px;padding:6px;border-radius:8px;background:#0b1117;color:#e8eef3;border:1px solid #33475a">' +
      '<option value="intermedio">Intermedio: pólipos en todas las regiones, sangrado normal</option>' +
      '<option value="basico">Básico: la mitad de los pólipos y menos sangrado</option></select>';
    ref.insertAdjacentElement('afterend', lab);
    const sel = lab.querySelector('select');
    sel.value = C.DIF.name === 'básico' ? 'basico' : 'intermedio';
    sel.onchange = () => {
      const u = new URL(location.href);
      if (sel.value === 'basico') u.searchParams.set('dif', 'basico'); else u.searchParams.delete('dif');
      location.href = u.toString();
    };
  }
}
