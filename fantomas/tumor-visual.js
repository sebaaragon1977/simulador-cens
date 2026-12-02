// Textura procedural para tumores vasculares (angiofibroma, papiloma): base rojo-violácea o rosada, cápsula más clara,
// vasos finos ramificados y estrías fibrosas. Se genera una sola vez en un canvas 512 px y se reutiliza en todos los
// materiales (sin geometría extra). Licencia: código propio del proyecto.
import * as THREE from 'three';

const PALETTES = {
  jna: { top: '#5e1a3a', bottom: '#33091f', cap: 'rgba(176,86,118,', arts: 'rgba(214,34,78,', veins: 'rgba(54,0,22,', fib: 'rgba(232,170,190,' },
  pap: { top: '#b98383', bottom: '#8f5a5c', cap: 'rgba(236,190,184,', arts: 'rgba(170,38,48,', veins: 'rgba(92,30,34,', fib: 'rgba(250,226,220,' }
};
const cache = {};

function rng(seed) {   // generador determinista (mismo resultado en cada carga)
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function drawVessels(g, S, R, col, nTrees, width) {
  const branch = (x, y, a, len, w, depth) => {
    let steps = Math.max(4, Math.floor(len / 8));
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      a += (R() - 0.5) * 0.22;
      x += Math.cos(a) * 8; y += Math.sin(a) * 8;
      g.lineTo(x, y);
      if (depth < 2 && R() < 0.05) branch(x, y, a + (R() < 0.5 ? -0.7 : 0.7), len * 0.5, w * 0.7, depth + 1);
    }
    g.lineWidth = w; g.strokeStyle = col + (0.45 + R() * 0.3) + ')'; g.stroke();
  };
  for (let i = 0; i < nTrees; i++) branch(R() * S, R() * S, R() * Math.PI * 2, 90 + R() * 160, width * (0.6 + R() * 0.8), 0);
}

function build(name) {
  const P = PALETTES[name] || PALETTES.jna, S = 512, R = rng(name === 'pap' ? 7 : 3);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, P.top); gr.addColorStop(1, P.bottom);
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // cápsula: manchas más claras y blandas
  for (let i = 0; i < 16; i++) {
    const x = R() * S, y = R() * S, r = 40 + R() * 90;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, P.cap + '0.30)'); rg.addColorStop(1, P.cap + '0)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // estrías fibrosas finas
  g.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const x = R() * S, y = R() * S, a = R() * Math.PI, L = 20 + R() * 50;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.4) * L * 0.5, y + Math.sin(a + 0.4) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L);
    g.lineWidth = 0.6 + R() * 0.6; g.strokeStyle = P.fib + (0.08 + R() * 0.10) + ')'; g.stroke();
  }
  // venas oscuras y arterias rojas con ramificación
  drawVessels(g, S, R, P.veins, 44, 1.1);
  drawVessels(g, S, R, P.arts, 70, 0.8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Textura del tumor ('jna' rojo-violáceo o 'pap' rosado-grisáceo). Se crea una vez por paleta. */
export function tumorTexture(name = 'jna') {
  if (!cache[name]) cache[name] = build(name);
  return cache[name];
}

/** Aplica la superficie húmeda y vascularizada a un material existente (reutiliza el material, no crea geometría). */
export function applyTumorLook(m, name = 'jna') {
  m.map = tumorTexture(name);
  m.color.set('#ffffff');
  m.roughness = 0.3;
  m.clearcoat = 1.0; m.clearcoatRoughness = 0.05;
  m.sheen = 0.5; m.sheenColor.set(name === 'pap' ? '#ffd6cf' : '#ff5a8c');
  m.needsUpdate = true;
  return m;
}
