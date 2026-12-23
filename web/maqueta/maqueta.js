// Maqueta: dibuja el barrio real de Pueblo Nuevo para revisar el aspecto del simulador.
// Las cifras son de ejemplo; el motor todavía no está conectado.

const lienzo = document.getElementById("lienzo");
const ctx = lienzo.getContext("2d");
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Colores tomados de cómo se ve el barrio: ladrillo, arena y unas pocas casas pintadas.
const TECHOS = [
  ["#c98a5e", "#9c6239"], ["#d8b98c", "#a98a5f"], ["#c07a51", "#90522f"], ["#e0cba6", "#b29a74"],
  ["#b9754d", "#8a4f2c"], ["#d3ac7d", "#a37f52"], ["#cfc0a4", "#a09177"], ["#caa275", "#9a7549"],
  ["#dec7a2", "#ad9871"], ["#bd8257", "#8e5733"], ["#d6bb95", "#a68c66"], ["#c49270", "#946647"],
  ["#9db3a6", "#6d8479"], ["#a3b2c0", "#728193"],  // las pocas casas pintadas
];
const SUELO = "#ded0b2";
const TINTA = "#1a232c";

let escena = null;
let vista = { escala: 1, x: 0, y: 0, r: 1 };
let casas = [];
const mosquitos = [];
let arboles = [];
let autos = [];

const azar = (s) => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
const px = (p) => [vista.x + p[0] * vista.escala, vista.y + p[1] * vista.escala];

function medir() {
  const r = Math.min(2, devicePixelRatio || 1);
  lienzo.width = Math.round(lienzo.clientWidth * r);
  lienzo.height = Math.round(lienzo.clientHeight * r);
  const escala = Math.max(lienzo.width / escena.ancho, lienzo.height / escena.alto) * 1.22;
  vista = { escala, x: lienzo.width / 2, y: lienzo.height / 2, r };
}

function camino(puntos, dy = 0) {
  ctx.beginPath();
  puntos.forEach((p, i) => {
    const [x, y] = px(p);
    if (i === 0) ctx.moveTo(x, y - dy); else ctx.lineTo(x, y - dy);
  });
  ctx.closePath();
}

const centro = (pts) => [
  pts.reduce((a, p) => a + p[0], 0) / pts.length,
  pts.reduce((a, p) => a + p[1], 0) / pts.length,
];

function vias(factor, color) {
  for (const v of escena.vias) {
    ctx.strokeStyle = color(v);
    ctx.lineWidth = [7, 11, 15, 20][v.c] * factor * vista.escala;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    v.p.forEach((p, i) => { const [x, y] = px(p); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
  }
}

function arbol(x, y, radio) {
  const [cx, cy] = px([x, y]);
  const r = radio * vista.escala;
  ctx.fillStyle = "rgba(26, 35, 44, 0.18)";
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.5, cy + r * 0.7, r, r * 0.6, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#6f8f4e";
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.6, r, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#86a85f";
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.9, r * 0.62, 0, 7);
  ctx.fill();
}

function dibujar(t) {
  ctx.fillStyle = SUELO;
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);

  for (const z of escena.verdes) {
    ctx.fillStyle = z.c ? "#c6cf98" : "#a9c47c";
    camino(z.p);
    ctx.fill();
  }
  for (const a of escena.agua) {
    ctx.strokeStyle = "#9ec6d8";
    ctx.lineWidth = 5 * vista.escala;
    ctx.lineCap = "round";
    ctx.beginPath();
    a.p.forEach((p, i) => { const [x, y] = px(p); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
  }

  vias(1.25, () => "#efe6d1");                               // vereda
  vias(1, (v) => (v.t ? "#b5ada0" : "#d2c3a4"));             // calzada

  // Mototaxis y autos en las avenidas.
  for (const a of autos) {
    const [x, y] = px(a);
    ctx.fillStyle = a[2];
    ctx.beginPath();
    ctx.roundRect(x - 2.2 * vista.escala, y - 1.4 * vista.escala, 4.4 * vista.escala, 2.8 * vista.escala, 1 * vista.escala);
    ctx.fill();
  }

  // Las casas, con pared y techo: desde arriba se ve el volumen.
  const luz = 0.62;
  for (const c of casas) {
    const h = c.alto * vista.escala;
    ctx.fillStyle = "rgba(26, 35, 44, 0.2)";
    camino(c.p, -h * 0.45);
    ctx.fill();

    ctx.fillStyle = c.pared;
    ctx.beginPath();
    c.p.forEach((p, i) => { const [x, y] = px(p); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.closePath();
    for (let i = 0; i < c.p.length; i++) {
      const a = px(c.p[i]);
      const b = px(c.p[(i + 1) % c.p.length]);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(b[0], b[1] - h);
      ctx.lineTo(a[0], a[1] - h);
      ctx.closePath();
    }
    ctx.fill();

    camino(c.p, h);
    ctx.fillStyle = c.techo;
    ctx.fill();
    ctx.strokeStyle = `rgba(26, 35, 44, ${luz * 0.5})`;
    ctx.lineWidth = Math.max(0.5, 0.5 * vista.escala);
    ctx.stroke();
  }

  for (const a of arboles) arbol(a[0], a[1], a[2]);

  // Criaderos, personas enfermas y mosquitos.
  const pulso = quieto ? 0.5 : Math.sin(t / 620) * 0.5 + 0.5;
  for (const c of casas) {
    if (!c.enfermo) continue;
    const [x, y] = px(c.c);
    ctx.fillStyle = `rgba(232, 80, 42, ${0.13 + pulso * 0.09})`;
    ctx.beginPath();
    ctx.arc(x, y - c.alto * vista.escala, 17 * vista.escala, 0, 7);
    ctx.fill();
  }
  for (const c of casas) {
    if (!c.agua && !c.enfermo) continue;
    const [x, y] = px(c.c);
    const cy = y - (c.alto + 1) * vista.escala;
    ctx.fillStyle = c.enfermo ? "#e8502a" : "#2f8fd0";
    ctx.strokeStyle = "#fffdf7";
    ctx.lineWidth = 1.3 * vista.escala;
    ctx.beginPath();
    ctx.arc(x, cy, (c.enfermo ? 3.6 : 3) * vista.escala, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(26, 35, 44, 0.66)";
  for (const m of mosquitos) {
    const giro = quieto ? 0 : t / 1000;
    const x = m.x + Math.cos(giro * m.v + m.f) * m.r;
    const y = m.y + Math.sin(giro * m.v * 1.3 + m.f) * m.r * 0.7;
    const [cx, cy] = px([x, y]);
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4 * vista.escala, 1.6 * vista.escala, 1.05 * vista.escala, giro * m.v, 0, 7);
    ctx.fill();
  }

  // La casa que muestra la ficha.
  const elegida = casas.find((c) => c.elegida);
  if (elegida) {
    const [x, y] = px(elegida.c);
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 2.4 * vista.escala;
    ctx.setLineDash([5 * vista.escala, 4 * vista.escala]);
    ctx.lineDashOffset = quieto ? 0 : -t / 90;
    ctx.beginPath();
    ctx.arc(x, y - elegida.alto * vista.escala, 19 * vista.escala, 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Pocos nombres: solo los sitios que orientan.
  for (const s of escena.sitios.filter((x) => x.rotulo)) {
    const [x, y] = px([s.x, s.y]);
    const color = { mercado: "#ff6b2c", salud: "#c45cb8", hospital: "#c45cb8", colegio: "#bfca54" }[s.t] || "#d8b98c";
    ctx.font = `650 ${11.5 * vista.r}px "Segoe UI", system-ui, sans-serif`;
    const ancho = ctx.measureText(s.rotulo).width + 32 * vista.r;
    ctx.fillStyle = "rgba(255, 253, 247, 0.93)";
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1.6 * vista.r;
    ctx.beginPath();
    ctx.roundRect(x - 11 * vista.r, y - 12 * vista.r, ancho, 24 * vista.r, 12 * vista.r);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 7 * vista.r, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = TINTA;
    ctx.fillText(s.rotulo, x + 13 * vista.r, y + 4.2 * vista.r);
  }
}

function sembrar() {
  casas = escena.casas.map((c, i) => {
    const [techo, pared] = TECHOS[Math.floor(azar(i + 7) * TECHOS.length)];
    return {
      p: c.p, c: centro(c.p), techo, pared,
      alto: c.a > 400 ? 5.5 : 3 + azar(i * 1.7) * 2.6,
      agua: azar(i * 3.7) > 0.945, enfermo: azar(i * 9.1) > 0.975, elegida: false,
    };
  });
  casas.sort((a, b) => a.c[1] - b.c[1]);
  const vistosas = casas.filter((c) => c.enfermo);
  if (vistosas.length) vistosas[Math.floor(vistosas.length / 2)].elegida = true;

  mosquitos.length = 0;
  for (const c of casas) {
    if (!c.agua && !c.enfermo) continue;
    for (let k = 0; k < 4; k++) {
      mosquitos.push({ x: c.c[0], y: c.c[1], r: 5 + azar(k + c.c[0]) * 9, v: 0.6 + azar(k) * 1.5, f: azar(k * 2 + c.c[1]) * 7 });
    }
  }

  arboles = [];
  for (const z of escena.verdes.filter((v) => !v.c)) {
    const c = centro(z.p);
    for (let k = 0; k < 6; k++) arboles.push([c[0] + (azar(k + c[0]) - 0.5) * 60, c[1] + (azar(k + c[1]) - 0.5) * 40, 3 + azar(k) * 2]);
  }
  for (const v of escena.vias.filter((x) => x.c >= 2)) {
    v.p.forEach((p, i) => { if (i % 3 === 1 && azar(p[0]) > 0.5) arboles.push([p[0] + 9, p[1] + 9, 2.6 + azar(p[1]) * 1.6]); });
  }

  autos = [];
  for (const v of escena.vias.filter((x) => x.c >= 2)) {
    v.p.forEach((p, i) => {
      if (i % 2 || azar(p[0] + p[1]) < 0.45) return;
      autos.push([p[0], p[1], azar(p[0]) > 0.45 ? "#2d3540" : "#e0dcd2"]);
    });
  }

  // Un nombre por tipo de sitio, el más cercano al centro de la escena.
  const puesto = {};
  for (const s of escena.sitios) {
    s.rotulo = null;
    const d = Math.hypot(s.x, s.y);
    const nombre = { mercado: "Mercado de abastos", salud: "Centro de salud", hospital: "Hospital", colegio: "Colegio" }[s.t];
    if (nombre && (!puesto[s.t] || d < puesto[s.t].d)) puesto[s.t] = { s, d, nombre };
  }
  for (const k of Object.keys(puesto)) puesto[k].s.rotulo = puesto[k].nombre;
}

function curva() {
  const real = [4, 8, 43, 52, 74, 84, 106, 142, 153, 145, 124, 135, 100, 82, 65, 33];
  const tuya = real.map((v, i) => Math.round(v * (i < 5 ? 1 : Math.max(0.35, 1 - (i - 4) * 0.1))));
  const alto = Math.max(...real);
  const puntos = (s) => s.map((v, i) => `${(i / (s.length - 1)) * 260},${70 - (v / alto) * 64}`).join(" ");
  document.getElementById("curvas").innerHTML =
    `<polyline points="${puntos(real)}" fill="none" stroke="#1a232c" stroke-width="2.5" stroke-linejoin="round"/>
     <polyline points="${puntos(tuya)}" fill="none" stroke="#ff6b2c" stroke-width="2.5" stroke-linejoin="round"/>`;
}

function bucle(t) {
  dibujar(t);
  requestAnimationFrame(bucle);
}

escena = await fetch("barrio.json?v=1").then((r) => r.json());
medir();
sembrar();
curva();
addEventListener("resize", () => { medir(); });
requestAnimationFrame(bucle);
