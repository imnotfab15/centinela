// Maqueta del simulador: el barrio en 3D, dibujado sobre el plano real de Pueblo Nuevo (OpenStreetMap).
// La cámara gira, se inclina y se acerca: el barrio se vuelve a dibujar desde cada punto de vista.
// Las cifras son de ejemplo; el motor aún no está conectado.

const VENTANA = { cx: 425, cy: 245, ancho: 530, alto: 360 };  // metros
const MARGEN = 22;            // la isla sobresale del barrio, para que nada quede cortado
const ALTURA = 1.9;           // exageración vertical, para que las casas se lean
const GROSOR = 10;            // espesor de la isla, en metros
const TECHO = 9;              // la casa más alta, en metros: sirve para encuadrar
const SOL = [0.925, 0.381];   // de dónde viene la luz, sobre el plano: del este y algo del sur

// Puntos de vista: giro alrededor del barrio e inclinación de la cámara, en grados.
const VISTAS = {
  frente: { giro: 0, incl: 56 },
  diagonal: { giro: 45, incl: 35.3 },
  arriba: { giro: 0, incl: 78 }
};
const ZOOM_MIN = 1, ZOOM_MAX = 7;
// x, y: el punto del barrio que queda al centro de la pantalla.
const vista = { ...VISTAS.frente, zoom: 1, x: VENTANA.cx, y: VENTANA.cy };

const COLOR = {
  pasto: "#a6d47c", pastoLuz: "#c6e8a0", borde: "#86bf5f",
  tierraLado: "#c9a878", tierraCanto: "#a3825a",
  verde: "#7dbd59", agua: "#8fcbeb",
  asfalto: "#ebe8df", trocha: "#efe6d0", vereda: "#f8f5ee",
  muro: "#f6f2e9",
  techos: ["#efe5d3", "#e2d1b4", "#d69a6a", "#cdd9c3", "#e8e2d8", "#c98a5c", "#dccfbb", "#bcd0b0"],
  casaLimpia: "#b4e0a2", enfermo: "#c4552a", criadero: "#3d84c6", control: "#2f8a45",
  arbol: "#7cc05c", arbolOscuro: "#4f9a45", auto: ["#5b6b7a", "#d9dde0", "#8a6b52"],
  sombra: "rgba(46, 82, 40, .17)"
};

const lienzo = document.getElementById("lienzo");
const ctx = lienzo.getContext("2d");
const guias = document.getElementById("guias");
const cajaChips = document.getElementById("chips");
const controles = document.getElementById("controles");
const cajaEscena = document.getElementById("escena");
const quieto = matchMedia("(prefers-reduced-motion: reduce)");

let barrio = null, escena = null, pro = null, mosquitos = [], animando = 0, capa = "todo";
let tam = { an: 0, al: 0, r: 1, reserva: 0, margen: 20, controles: null };
const CAPAS = { todo: null, casos: "enfermo", criaderos: "criadero", brigadas: "limpia" };

const azar = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const oscurecer = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};
const centro = (p) => {
  let x = 0, y = 0;
  for (const q of p) { x += q[0]; y += q[1]; }
  return [x / p.length, y / p.length];
};
const dentro = (x, y) => Math.abs(x - VENTANA.cx) <= VENTANA.ancho / 2 && Math.abs(y - VENTANA.cy) <= VENTANA.alto / 2;
const enPoligono = (x, y, p) => {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  }
  return d;
};

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

// --- Preparar los datos una sola vez ---
function preparar(d) {
  const r = azar(20240408);
  const casas = d.casas
    .map((c) => ({ p: c.p, a: c.a, c: centro(c.p) }))
    .filter((c) => dentro(c.c[0], c.c[1]))
    .sort((a, b) => a.c[0] + a.c[1] - (b.c[0] + b.c[1]));

  casas.forEach((c, i) => {
    c.alto = 2.8 + Math.min(4.2, c.a / 70) + r() * 0.9;
    c.techo = COLOR.techos[Math.floor(r() * COLOR.techos.length)];
    const sur = c.c[1] > VENTANA.cy + 20, u = r();
    c.estado = u < (sur ? 0.1 : 0.04) ? "enfermo" : u < (sur ? 0.26 : 0.12) ? "criadero" : u > 0.93 ? "limpia" : "sana";
    c.i = i;
  });

  const verdes = d.verdes.concat(d.agua.map((a) => ({ ...a, agua: true })));
  const arboles = [];
  for (const g of d.verdes) {
    for (let k = 0; k < 90; k++) {
      const x = VENTANA.cx + (r() - 0.5) * VENTANA.ancho, y = VENTANA.cy + (r() - 0.5) * VENTANA.alto;
      if (enPoligono(x, y, g.p)) arboles.push([x, y, 2.6 + r() * 2.2]);
    }
  }
  // Árboles en las veredas de las calles del barrio, a un lado de la calzada.
  for (const v of d.vias.filter((v) => v.c >= 3)) {
    for (let i = 1; i < v.p.length; i++) {
      const a = v.p[i - 1], b = v.p[i], largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / largo, ny = (b[0] - a[0]) / largo;
      for (let t = 9; t < largo - 6; t += 24) {
        if (r() > 0.55) continue;
        const lado = r() > 0.5 ? 1 : -1;
        const x = a[0] + ((b[0] - a[0]) * t) / largo + nx * 5.6 * lado, yy = a[1] + ((b[1] - a[1]) * t) / largo + ny * 5.6 * lado;
        if (dentro(x, yy)) arboles.push([x, yy, 2.8 + r() * 1.8]);
      }
    }
  }

  const autos = [];
  for (const v of d.vias.filter((v) => v.c <= 2)) {
    for (let i = 1; i < v.p.length; i++) {
      const a = v.p[i - 1], b = v.p[i];
      if (!dentro(a[0], a[1]) || r() > 0.22) continue;
      autos.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), c: COLOR.auto[Math.floor(r() * 3)] });
    }
  }

  mosquitos = casas.filter((c) => c.estado === "criadero").slice(0, 9).flatMap((c) =>
    [0, 1].map((k) => ({ x: c.c[0], y: c.c[1], z: c.alto + 1.4 + k * 0.8, r: 3 + r() * 4, f: 0.5 + r(), d: r() * 7 }))
  );

  return { casas, verdes, vias: d.vias, arboles, autos, sitios: d.sitios.filter((s) => dentro(s.x, s.y)) };
}


// --- Cámara ---
// Proyección paralela: gira el barrio, lo inclina y lo acerca alrededor del punto (vista.x, vista.y).
const rad = (g) => (g * Math.PI) / 180;
const ISLA = {
  x: VENTANA.cx - VENTANA.ancho / 2 - MARGEN, y: VENTANA.cy - VENTANA.alto / 2 - MARGEN,
  an: VENTANA.ancho + 2 * MARGEN, al: VENTANA.alto + 2 * MARGEN, radio: 16
};

function camara() {
  const { an, al, reserva, margen } = tam;
  const th = rad(vista.giro), ph = rad(vista.incl);
  const co = Math.cos(th), si = Math.sin(th), sf = Math.sin(ph), cf = Math.cos(ph);
  // Escala con la que la isla entera cabe en el lienzo, con este giro e inclinación.
  const mx = Math.abs((ISLA.an / 2) * co) + Math.abs((ISLA.al / 2) * si);
  const my = Math.abs((ISLA.an / 2) * si) + Math.abs((ISLA.al / 2) * co);
  const vertical = 2 * my * sf + (TECHO + GROSOR) * ALTURA * cf;
  const base = Math.max(0.05, Math.min((an - 2 * margen) / (2 * mx), (al - 36 - reserva) / vertical));
  const S = base * vista.zoom;
  // La isla va centrada en el lienzo; solo sube si sus controles la taparían.
  const medio = Math.min(al / 2, al - reserva - 12 - (vertical * base) / 2);
  const ox = an / 2, oy = medio + ((TECHO - GROSOR) * ALTURA * cf * base) / 2;
  const px = vista.x, py = vista.y;
  const p = (x, y, z = 0) => {
    const dx = x - px, dy = y - py;
    return [ox + (dx * co - dy * si) * S, oy + ((dx * si + dy * co) * sf - z * ALTURA * cf) * S];
  };
  return Object.assign(p, {
    S, co, si, sf, cf,
    k: S * 0.82,                                     // escala de árboles: la de la vista diagonal de antes
    alto: ALTURA * cf * S,                           // píxeles por metro de altura
    prof: (x, y) => (x - px) * si + (y - py) * co,   // profundidad: más grande, más cerca de la cámara
    // El suelo es una transformación afín: se puede dibujar en metros con setTransform.
    suelo: [S * co, S * sf * si, -S * si, S * sf * co, ox - S * (px * co - py * si), oy - S * sf * (px * si + py * co)],
    alSuelo: (X, Y) => {                             // de un píxel de la pantalla al punto del suelo que se ve ahí
      const u = (X - ox) / S, v = (Y - oy) / (S * sf);
      return [px + u * co + v * si, py - u * si + v * co];
    }
  });
}

// Dibujar en metros sobre el suelo: la transformación se encarga del giro, la inclinación y el zoom.
function enSuelo(c, baja = 0) {
  const [a, b, cc, d, e, f] = pro.suelo, r = tam.r;
  c.setTransform(r * a, r * b, r * cc, r * d, r * e, r * (f + baja));
}
const enPantalla = (c) => c.setTransform(tam.r, 0, 0, tam.r, 0, 0);
const trazar = (c, pts) => {
  c.beginPath();
  pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
};
const camino = (c, pts, z = 0) => {
  c.beginPath();
  pts.forEach((p, i) => { const q = pro(p[0], p[1], z); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
};
const rectIsla = (c) => { c.beginPath(); c.roundRect(ISLA.x, ISLA.y, ISLA.an, ISLA.al, ISLA.radio); };

function dibujarIsla(c) {
  const grosor = GROSOR * pro.alto;          // se aplana al mirar desde arriba
  const esq = [[ISLA.x, ISLA.y], [ISLA.x + ISLA.an, ISLA.y], [ISLA.x + ISLA.an, ISLA.y + ISLA.al], [ISLA.x, ISLA.y + ISLA.al]]
    .map((q) => pro(q[0], q[1]));
  const xs = esq.map((q) => q[0]), ys = esq.map((q) => q[1]);
  const ancho = Math.max(...xs) - Math.min(...xs), medio = (Math.max(...xs) + Math.min(...xs)) / 2;
  // La isla flota: una sombra ancha y difusa bajo su borde delantero.
  enPantalla(c);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(44, 66, 46, .24)"); g.addColorStop(0.6, "rgba(44, 66, 46, .08)"); g.addColorStop(1, "rgba(44, 66, 46, 0)");
  c.save();
  c.translate(medio, Math.max(...ys) + grosor * 0.6 + 4);
  c.scale(ancho * 0.62, Math.max(16, ancho * 0.1));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill();
  c.restore();
  // Espesor: el mismo contorno, bajado, en capas de tierra y un borde de pasto.
  const capaIsla = (baja, color) => { enSuelo(c, baja); rectIsla(c); enPantalla(c); c.fillStyle = color; c.fill(); };
  if (grosor > 1) {
    capaIsla(grosor, COLOR.tierraCanto);
    capaIsla(grosor * 0.68, COLOR.tierraLado);
    capaIsla(Math.min(6, grosor * 0.27), COLOR.borde);
  }
  // Cara de arriba: pasto, con la luz entrando por el fondo.
  enSuelo(c); rectIsla(c); enPantalla(c);
  const luz = c.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  luz.addColorStop(0, COLOR.pastoLuz); luz.addColorStop(1, COLOR.pasto);
  c.fillStyle = luz; c.fill();
}

function dibujarSuelo(c, d) {
  c.save();
  enSuelo(c); rectIsla(c); c.clip();
  for (const g of d.verdes) {
    trazar(c, g.p); c.closePath();
    c.fillStyle = g.agua ? COLOR.agua : COLOR.verde; c.fill();
  }
  // Calles, en metros: primero el borde claro (vereda), luego la calzada.
  const ancho = (v) => (v.c === 1 ? 9 : v.c === 2 ? 7 : v.c === 3 ? 5.5 : 4);
  c.lineCap = "round"; c.lineJoin = "round";
  for (const v of d.vias) { trazar(c, v.p); c.strokeStyle = COLOR.vereda; c.lineWidth = ancho(v) + 2.6; c.stroke(); }
  for (const v of d.vias) { trazar(c, v.p); c.strokeStyle = v.t ? COLOR.asfalto : COLOR.trocha; c.lineWidth = ancho(v); c.stroke(); }
  c.restore();
  enPantalla(c);
}

function dibujarCasa(c, casa) {
  const p = casa.p, n = p.length;
  // Sombra pegada al suelo, corrida hacia el frente derecho de la pantalla.
  const largo = casa.alto * Math.max(pro.alto, 0.7 * pro.k);
  c.save(); c.translate(largo * 0.3, largo * 0.42); camino(c, p); c.closePath(); c.fillStyle = COLOR.sombra; c.fill(); c.restore();
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  const s = area > 0 ? 1 : -1;
  const base = casa.estado === "limpia" ? COLOR.casaLimpia : casa.techo;
  const muro = casa.estado === "limpia" ? COLOR.casaLimpia : COLOR.muro;

  if (pro.alto > 0.05) {
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = p[j], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1];
      const nx = s * dy, ny = -s * dx;                    // normal hacia afuera
      if (nx * pro.si + ny * pro.co <= 0) continue;       // cara que mira lejos de la cámara
      const luz = 0.76 + 0.2 * Math.max(0, (nx * SOL[0] + ny * SOL[1]) / (Math.hypot(nx, ny) || 1));
      const q1 = pro(a[0], a[1]), q2 = pro(b[0], b[1]);
      const q3 = pro(b[0], b[1], casa.alto), q4 = pro(a[0], a[1], casa.alto);
      c.beginPath(); c.moveTo(q1[0], q1[1]); c.lineTo(q2[0], q2[1]); c.lineTo(q3[0], q3[1]); c.lineTo(q4[0], q4[1]); c.closePath();
      c.fillStyle = oscurecer(muro, luz); c.fill();
    }
  }
  camino(c, p, casa.alto); c.closePath();
  c.fillStyle = base; c.fill();
  c.strokeStyle = oscurecer(base, 0.82); c.lineWidth = 0.6; c.stroke();
}

function dibujarArbol(c, [x, y, h]) {
  const pie = pro(x, y), r = (3 + h * 0.8) * pro.k;   // copa exagerada, para que se lea junto a las casas
  const tronco = 2.4 * pro.alto;
  const cx = pie[0], cy = pie[1] - tronco - r * 0.8 * Math.min(1, pro.cf / 0.82);
  c.fillStyle = COLOR.sombra;
  c.beginPath(); c.ellipse(pie[0] + r * 0.35, pie[1] + r * 0.15, r * 1.05, Math.min(r, (r * 0.55 * pro.sf) / 0.58), 0, 0, 7); c.fill();
  if (tronco > 1.5) {
    c.strokeStyle = "#8d6f4e"; c.lineWidth = Math.max(1.4, r * 0.28); c.lineCap = "round";
    c.beginPath(); c.moveTo(cx, pie[1]); c.lineTo(cx, cy + r * 0.4); c.stroke();
  }
  // Copa en dos tonos: sombra abajo a la derecha, luz arriba a la izquierda.
  c.fillStyle = COLOR.arbolOscuro;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
  c.fillStyle = COLOR.arbol;
  c.beginPath(); c.arc(cx - r * 0.22, cy - r * 0.24, r * 0.7, 0, 7); c.fill();
}

function dibujarAuto(c, a) {
  const ux = Math.cos(a.ang), uy = Math.sin(a.ang);
  const esquinas = [[2.2, 1], [2.2, -1], [-2.2, -1], [-2.2, 1]].map(([l, w]) => pro(a.x + ux * l - uy * w, a.y + uy * l + ux * w, 0.6));
  c.fillStyle = a.c; trazar(c, esquinas); c.closePath(); c.fill();
}

function dibujarMarca(c, casa) {
  if (casa.estado === "sana" || (CAPAS[capa] && CAPAS[capa] !== casa.estado)) return;
  const q = pro(casa.c[0], casa.c[1], casa.alto + 2.4), pie = pro(casa.c[0], casa.c[1], casa.alto);
  if (q[0] < -20 || q[0] > tam.an + 20 || q[1] < -20 || q[1] > tam.al + 20) return;
  const e = limitar(pro.S / 1.35, 1, 1.8);            // al acercarse, las marcas crecen un poco
  const col = casa.estado === "enfermo" ? COLOR.enfermo : casa.estado === "criadero" ? COLOR.criadero : COLOR.control;
  c.strokeStyle = col; c.lineWidth = 1.2; c.globalAlpha = 0.55;
  c.beginPath(); c.moveTo(pie[0], pie[1]); c.lineTo(q[0], q[1]); c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = col;
  if (casa.estado === "criadero") {                      // gota
    c.beginPath(); c.moveTo(q[0], q[1] - 5.4 * e); c.quadraticCurveTo(q[0] + 3.6 * e, q[1] - 0.6 * e, q[0], q[1] + 2.4 * e);
    c.quadraticCurveTo(q[0] - 3.6 * e, q[1] - 0.6 * e, q[0], q[1] - 5.4 * e); c.fill();
  } else {
    c.beginPath(); c.arc(q[0], q[1], (casa.estado === "enfermo" ? 3.4 : 2.6) * e, 0, 7); c.fill();
    if (casa.estado === "enfermo") {
      c.strokeStyle = "rgba(234, 88, 12, .35)"; c.lineWidth = 2.4;
      c.beginPath(); c.arc(q[0], q[1], 6.2 * e, 0, 7); c.stroke();
    }
  }
}

function dibujarEscena() {
  const { an, al, r } = tam;
  escena ??= document.createElement("canvas");
  const w = Math.round(an * r), h = Math.round(al * r);
  if (escena.width !== w || escena.height !== h) { escena.width = w; escena.height = h; }
  const c = escena.getContext("2d");
  enPantalla(c);
  c.clearRect(0, 0, an, al);
  dibujarIsla(c);
  dibujarSuelo(c, barrio);

  // Todo lo que está de pie, del fondo hacia adelante. Lo que cae fuera del lienzo no se dibuja.
  const m = 30 + 16 * pro.S;
  const ve = (x, y) => { const q = pro(x, y); return q[0] > -m && q[0] < an + m && q[1] > -m && q[1] < al + m; };
  const piezas = [];
  for (const x of barrio.casas) if (ve(x.c[0], x.c[1])) piezas.push({ y: pro.prof(x.c[0], x.c[1]), f: dibujarCasa, x });
  for (const x of barrio.arboles) if (ve(x[0], x[1])) piezas.push({ y: pro.prof(x[0], x[1]), f: dibujarArbol, x });
  for (const x of barrio.autos) if (ve(x.x, x.y)) piezas.push({ y: pro.prof(x.x, x.y), f: dibujarAuto, x });
  piezas.sort((a, b) => a.y - b.y);
  for (const p of piezas) p.f(c, p.x);
  for (const casa of barrio.casas) dibujarMarca(c, casa);
}

function pintar(t) {
  if (!escena || !pro) return;
  const { an, al } = tam;
  enPantalla(ctx);
  ctx.clearRect(0, 0, an, al);
  ctx.drawImage(escena, 0, 0, an, al);

  if (casaActiva) {
    camino(ctx, casaActiva.p, casaActiva.alto); ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, .42)"; ctx.fill();
    ctx.strokeStyle = "#12261a"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (senalado) {
    const pie = pro(senalado.x, senalado.y, 0), punta = pro(senalado.x, senalado.y, 7);
    const pulso = quieto.matches ? 1 : 1 + Math.sin(t * 0.004) * 0.11;
    const radio = 17 * pulso * limitar(pro.S / 1.35, 1, 2.2);
    ctx.strokeStyle = "#14301d"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(pie[0], pie[1]); ctx.lineTo(punta[0], punta[1]); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(pie[0], pie[1], radio, radio * pro.sf, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = "#14301d";
    ctx.beginPath(); ctx.arc(punta[0], punta[1], 3.6, 0, 7); ctx.fill();
  }

  ctx.fillStyle = "rgba(26, 46, 30, .58)";
  for (const m of capa === "todo" || capa === "criaderos" ? mosquitos : []) {
    const a = t * 0.0011 * m.f + m.d;
    const q = pro(m.x + Math.cos(a) * m.r, m.y + Math.sin(a * 1.3) * m.r * 0.7, m.z + Math.sin(a * 2) * 0.5);
    ctx.beginPath(); ctx.arc(q[0], q[1], 1.5, 0, 7); ctx.fill();
  }
}

// --- Volver a dibujar cuando la cámara cambia: una vez por cuadro, como mucho ---
let pendiente = 0;
function dibujarAhora() {
  cancelAnimationFrame(pendiente); pendiente = 0;
  pro = camara();
  for (const c of barrio.casas) c.q = pro(c.c[0], c.c[1], c.alto);   // para saber qué casa hay bajo el puntero
  dibujarEscena();
  colocarChips();
  refrescarPuntero();
  pintar(performance.now());
  marcarVista();
}
const redibujar = () => { pendiente ||= requestAnimationFrame(dibujarAhora); };

// --- Etiquetas flotantes ---
const CHIPS = [
  { b: "Colegio San Miguel Arcángel", i: "3 tanques de agua sin tapa", s: "agua", capa: "criaderos", x: 379, y: 143, z: 8 },
  { b: "Brigada 2 trabajando", i: "38 casas revisadas hoy", s: "lima", capa: "brigadas", x: 422, y: 120, z: 6 },
  { b: "Manzana B · 7 casos", i: "El foco más grande del barrio", s: "fuego", capa: "casos", x: 300, y: 300, z: 6 },
  { b: "Fumigado hace 6 días", i: "Los mosquitos ya volvieron al 80 %", s: "lima", capa: "brigadas", x: 520, y: 290, z: 6 }
];
const seTocan = (a, b) => a.x < b.x + b.an + 8 && a.x + a.an + 8 > b.x && a.y < b.y + b.al + 8 && a.y + a.al + 8 > b.y;
let chips = [];

// Crea las etiquetas de la capa visible y mide su tamaño una sola vez.
function crearChips() {
  cajaChips.innerHTML = "";
  chips = CHIPS.filter((c) => capa === "todo" || c.capa === capa).map((ch) => {
    const el = document.createElement("div");
    el.className = "chip";
    el.innerHTML = `<span class="sello ${ch.s}"></span><span><b></b><i></i></span>`;
    el.querySelector("b").textContent = ch.b;
    el.querySelector("i").textContent = ch.i;
    cajaChips.append(el);
    return { ch, el, w: el.offsetWidth, h: el.offsetHeight };
  });
}

// Cada etiqueta sale hacia el lado de la isla en que cae su punto; si choca, prueba los otros lados.
function colocarChips() {
  const { an, al } = tam;
  guias.setAttribute("viewBox", `0 0 ${an} ${al}`);
  if (innerWidth <= 760) { guias.innerHTML = ""; return; }   // en el teléfono se leen como lista, debajo del barrio
  const ocupado = tam.controles ? [tam.controles] : [];
  const [mx, my] = pro(VENTANA.cx, VENTANA.cy);
  // Las etiquetas de un mismo lado (arriba o abajo) se reparten de izquierda a derecha: sus líneas no se cruzan.
  const lista = chips.map((c) => ({ ...c, a: pro(c.ch.x, c.ch.y, c.ch.z) }));
  for (const p of lista) p.arriba = p.a[1] < my;
  for (const arriba of [true, false]) {
    const grupo = lista.filter((p) => p.arriba === arriba).sort((p, q) => p.a[0] - q.a[0]);
    grupo.forEach((p, i) => { p.izq = grupo.length === 1 ? p.a[0] < mx : i < grupo.length / 2; });
  }
  lista.sort((p, q) => (p.arriba === q.arriba ? p.a[0] - q.a[0] : p.arriba ? -1 : 1));
  let lineas = "";
  for (const { el, w, h, a: [ax, ay], izq, arriba } of lista) {
    el.hidden = ax < tam.izq || ax > an - tam.der || ay < 0 || ay > al - tam.reserva;   // su punto quedó fuera de la vista
    if (el.hidden) continue;
    let puesto = null;
    for (const [l, u] of [[izq, arriba], [!izq, arriba], [izq, !arriba], [!izq, !arriba]]) {
      const x = limitar(ax + (l ? -1 : 1) * (w / 2 + 36), tam.izq + w / 2 + 4, an - tam.der - w / 2 - 4);
      const y = limitar(ay + (u ? -64 : 64), u ? h + 8 : 8, u ? al - 8 : al - h - 8);
      const caja = { x: x - w / 2, y: u ? y - h : y, an: w, al: h };
      if (!ocupado.some((o) => seTocan(caja, o))) { puesto = { x, y, u, caja }; break; }
    }
    if (!puesto) { el.hidden = true; continue; }   // no hay sitio limpio
    ocupado.push(puesto.caja);
    el.classList.toggle("abajo", !puesto.u);       // la de abajo cuelga de su borde superior
    el.style.left = `${puesto.x}px`; el.style.top = `${puesto.y}px`;
    lineas += `<line x1="${puesto.x}" y1="${puesto.y}" x2="${ax}" y2="${ay}"></line><circle cx="${ax}" cy="${ay}" r="3.5"></circle>`;
  }
  guias.innerHTML = lineas;
}

// --- Señalar sitios del barrio ---
const ESTADOS = {
  enfermo: ["Casa con caso", "fuego"], criadero: ["Criadero activo", "agua"],
  limpia: ["Casa ya controlada", "lima"], sana: ["Casa sin incidencias", "lima"]
};
const puntero = document.getElementById("puntero");
let casaActiva = null, senalado = null;

// La casa bajo el puntero: la que lo tiene dentro de su techo (la más cercana a la cámara) o, si no, la más próxima.
function casaEn(px, py) {
  let mejor = null, frente = -Infinity;
  for (const c of barrio.casas) {
    const radio = Math.sqrt(c.a) * pro.S + 6;
    if (Math.abs(c.q[0] - px) > radio || Math.abs(c.q[1] - py) > radio) continue;
    const f = pro.prof(c.c[0], c.c[1]);
    if (f > frente && enPoligono(px, py, c.p.map((q) => pro(q[0], q[1], c.alto)))) { mejor = c; frente = f; }
  }
  if (mejor) return mejor;
  let cerca = Math.max(20, Math.min(60, 10 * pro.S)) ** 2;
  for (const c of barrio.casas) {
    const d = (c.q[0] - px) ** 2 + (c.q[1] - py) ** 2;
    if (d < cerca) { cerca = d; mejor = c; }
  }
  return mejor;
}
const deCasa = (c) => ({ x: c.c[0], y: c.c[1], b: ESTADOS[c.estado][0], i: `Casa de ${Math.round(c.a)} m²`, s: ESTADOS[c.estado][1] });

function refrescarPuntero() {
  const e = casaActiva ? deCasa(casaActiva) : senalado;
  if (!e || innerWidth <= 760) { puntero.hidden = true; return; }
  const q = pro(e.x, e.y, casaActiva ? casaActiva.alto + 1 : 7);
  if (q[0] < tam.izq || q[0] > tam.an - tam.der || q[1] < 0 || q[1] > tam.al) { puntero.hidden = true; return; }
  puntero.hidden = false;
  puntero.querySelector("b").textContent = e.b;
  puntero.querySelector("i").textContent = e.i;
  puntero.querySelector(".sello").className = `sello ${e.s}`;
  puntero.style.left = `${q[0]}px`;
  puntero.style.top = `${q[1] - 8}px`;
}

// Deja una chincheta en un punto del barrio y marca el botón que lo pidió.
// Si el sitio quedó fuera de la vista, la cámara va hacia él.
function senalar(dato) {
  senalado = dato;
  for (const b of document.querySelectorAll("[data-x]")) {
    const activo = !!dato && +b.dataset.x === dato.x && +b.dataset.y === dato.y;
    if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", String(activo));
    b.classList.toggle("marcado", activo);
  }
  if (dato) {
    const q = pro(dato.x, dato.y);
    if (q[0] < tam.izq + 40 || q[0] > tam.an - tam.der - 40 || q[1] < 40 || q[1] > tam.al - tam.reserva - 40) viajar({ x: dato.x, y: dato.y });
  }
  refrescarPuntero();
  pintar(performance.now());
}

function elegirCasa([x, y]) {
  const c = casaEn(x, y), d = c && deCasa(c);
  senalar(d && senalado && senalado.x === d.x && senalado.y === d.y ? null : d);
}

// --- La cámara: mover, acercar y girar ---
// Deja el punto del suelo (x, y) bajo el píxel (sx, sy); el centro de la vista no sale de la isla.
function fijar([x, y], sx, sy) {
  vista.x = x; vista.y = y;
  const q = camara().alSuelo(sx, sy);
  vista.x = limitar(2 * x - q[0], ISLA.x, ISLA.x + ISLA.an);
  vista.y = limitar(2 * y - q[1], ISLA.y, ISLA.y + ISLA.al);
  pro = camara();
}
const centroVista = () => [tam.an / 2, (tam.al - tam.reserva) / 2];

// Acerca o aleja sin mover el punto que está bajo el cursor. Devuelve si cambió algo.
function acercar(z, sx = centroVista()[0], sy = centroVista()[1]) {
  z = limitar(z, ZOOM_MIN, ZOOM_MAX);
  if (Math.abs(z - vista.zoom) < 1e-4) return false;
  detenerViaje();
  const punto = pro.alSuelo(sx, sy);
  vista.zoom = z;
  fijar(punto, sx, sy);
  redibujar();
  return true;
}
// Lo mismo, con una transición corta: para los botones y el teclado.
function acercarSuave(z, sx = centroVista()[0], sy = centroVista()[1]) {
  const antes = { ...vista }, punto = pro.alSuelo(sx, sy);
  vista.zoom = limitar(z, ZOOM_MIN, ZOOM_MAX);
  fijar(punto, sx, sy);
  const destino = { zoom: vista.zoom, x: vista.x, y: vista.y };
  Object.assign(vista, antes);
  pro = camara();
  viajar(destino);
}
const centrar = () => viajar({ zoom: 1, x: VENTANA.cx, y: VENTANA.cy });
const girar = (sentido) => viajar({ giro: Math.round((meta ? meta.giro : vista.giro) / 45) * 45 + 45 * sentido });

// Lleva la cámara a otro punto de vista en 280 ms; el giro va por el camino más corto.
let viaje = 0, meta = null;
const detenerViaje = () => { cancelAnimationFrame(viaje); viaje = 0; meta = null; };
function viajar(destino, ms = 280) {
  detenerViaje();
  const desde = { ...vista };
  const dg = (((((destino.giro ?? desde.giro) - desde.giro) % 360) + 540) % 360) - 180;
  const hasta = { ...desde, ...destino, giro: desde.giro + dg };
  meta = hasta;
  const fin = () => {
    Object.assign(vista, hasta);
    vista.giro = ((vista.giro % 360) + 360) % 360;
    viaje = 0; meta = null;
    dibujarAhora();
  };
  if (quieto.matches) { fin(); return; }
  const t0 = performance.now();
  const paso = (t) => {
    const u = Math.min(1, (t - t0) / ms);
    if (u >= 1) { fin(); return; }
    const e = 1 - (1 - u) ** 3;
    for (const k of ["giro", "incl", "zoom", "x", "y"]) vista[k] = desde[k] + (hasta[k] - desde[k]) * e;
    dibujarAhora();
    viaje = requestAnimationFrame(paso);
  };
  viaje = requestAnimationFrame(paso);
}

// Qué vista está puesta y hasta dónde se puede acercar o alejar.
function marcarVista() {
  const g = ((vista.giro % 360) + 360) % 360;
  for (const b of document.querySelectorAll("[data-vista]")) {
    const v = VISTAS[b.dataset.vista];
    b.setAttribute("aria-pressed", String(Math.abs(g - v.giro) < 0.5 && Math.abs(vista.incl - v.incl) < 0.5));
  }
  const tope = (sel, si) => document.querySelector(sel)?.setAttribute("aria-disabled", String(si));
  tope('[data-zoom="1"]', vista.zoom >= ZOOM_MAX - 0.01);
  tope('[data-zoom="-1"]', vista.zoom <= ZOOM_MIN + 0.01);
  tope("#centrar", vista.zoom <= ZOOM_MIN + 0.01 && Math.hypot(vista.x - VENTANA.cx, vista.y - VENTANA.cy) < 0.5);
}

function escuchaEscena() {
  const punteros = new Map();     // el ratón o los dedos apoyados sobre el barrio
  let gesto = null;
  const local = (e) => { const b = lienzo.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  // Al pasar el ratón: resalta la casa y dice qué es.
  const mirar = (e) => {
    if (e.pointerType === "touch" || innerWidth <= 760) return;
    const [x, y] = local(e);
    const c = casaEn(x, y);
    if (c === casaActiva) return;
    casaActiva = c;
    lienzo.style.cursor = c ? "pointer" : "";
    refrescarPuntero(); pintar(performance.now());
  };
  const olvidarCasa = () => {
    if (!casaActiva) return;
    casaActiva = null; lienzo.style.cursor = "";
    refrescarPuntero(); pintar(performance.now());
  };

  // Arrastrar mueve el barrio; con dos dedos, además, se acerca o aleja. Un clic sin arrastrar elige una casa.
  lienzo.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const [x, y] = local(e);
    punteros.set(e.pointerId, [x, y]);
    try { lienzo.setPointerCapture(e.pointerId); } catch { /* el puntero ya se fue */ }
    detenerViaje();
    if (punteros.size === 1) {
      gesto = { tipo: e.pointerType === "touch" ? "toque" : "arrastre", x0: x, y0: y, suelo: pro.alSuelo(x, y), movido: false };
    } else if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      gesto = { tipo: "pellizco", d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z0: vista.zoom,
        suelo: pro.alSuelo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), movido: true };
    }
  });
  lienzo.addEventListener("pointermove", (e) => {
    if (!punteros.has(e.pointerId)) { if (!gesto) mirar(e); return; }
    const [x, y] = local(e);
    punteros.set(e.pointerId, [x, y]);
    if (!gesto) return;
    if (gesto.tipo === "pellizco") {
      if (punteros.size < 2) return;
      const [a, b] = [...punteros.values()];
      vista.zoom = limitar(gesto.z0 * ((Math.hypot(a[0] - b[0], a[1] - b[1]) || 1) / gesto.d0), ZOOM_MIN, ZOOM_MAX);
      fijar(gesto.suelo, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      redibujar();
      return;
    }
    if (!gesto.movido && Math.hypot(x - gesto.x0, y - gesto.y0) < (gesto.tipo === "toque" ? 10 : 4)) return;
    if (!gesto.movido) {
      gesto.movido = true;
      if (gesto.tipo === "arrastre") { lienzo.classList.add("arrastrando"); olvidarCasa(); }
    }
    if (gesto.tipo === "arrastre") { fijar(gesto.suelo, x, y); redibujar(); }   // un solo dedo deja desplazar la página
  });
  const terminar = (e) => {
    if (!punteros.has(e.pointerId)) return;
    punteros.delete(e.pointerId);
    const g = gesto;
    if (punteros.size === 0) {
      gesto = null;
      lienzo.classList.remove("arrastrando");
      if (e.type === "pointerup" && g && !g.movido) elegirCasa(local(e));
    } else if (g?.tipo === "pellizco") {
      gesto = { tipo: "toque", x0: 0, y0: 0, movido: true };   // queda un dedo: ya no cuenta como toque
    }
  };
  lienzo.addEventListener("pointerup", terminar);
  lienzo.addEventListener("pointercancel", terminar);
  lienzo.addEventListener("pointerleave", () => { if (!punteros.size) olvidarCasa(); });

  // La rueda (o el pellizco del panel táctil) acerca hacia el cursor. En el tope del zoom, la página vuelve a desplazarse.
  lienzo.addEventListener("wheel", (e) => {
    const paso = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    const [x, y] = local(e);
    if (acercar(vista.zoom * Math.exp(-paso * (e.ctrlKey ? 0.01 : 0.0016)), x, y)) e.preventDefault();
  }, { passive: false });

  // Con el teclado: flechas para moverse, + y − para acercar, 0 para ver el barrio entero.
  lienzo.addEventListener("keydown", (e) => {
    const [cx, cy] = centroVista(), paso = 70;
    const mover = { ArrowLeft: [paso, 0], ArrowRight: [-paso, 0], ArrowUp: [0, paso], ArrowDown: [0, -paso] }[e.key];
    if (mover) { detenerViaje(); fijar(pro.alSuelo(cx, cy), cx + mover[0], cy + mover[1]); redibujar(); }
    else if (e.key === "+" || e.key === "=") acercarSuave(vista.zoom * 1.6);
    else if (e.key === "-") acercarSuave(vista.zoom / 1.6);
    else if (e.key === "0") centrar();
    else return;
    e.preventDefault();
  });

  for (const b of document.querySelectorAll("[data-x]")) {
    b.addEventListener("click", () => {
      const x = +b.dataset.x, y = +b.dataset.y;
      const mismo = senalado && senalado.x === x && senalado.y === y;
      senalar(mismo ? null : {
        x, y,
        b: b.dataset.rotulo || b.querySelector("b").textContent,
        i: b.dataset.nota || b.querySelector("i").textContent,
        s: b.dataset.sello || "lima"
      });
    });
  }
}

// --- Controles de la cámara, sobre el barrio ---
function escuchaCamara() {
  for (const b of document.querySelectorAll("[data-vista]")) {
    b.addEventListener("click", () => viajar({ giro: VISTAS[b.dataset.vista].giro, incl: VISTAS[b.dataset.vista].incl }));
  }
  for (const b of document.querySelectorAll("[data-girar]")) b.addEventListener("click", () => girar(+b.dataset.girar));
  for (const b of document.querySelectorAll("[data-zoom]")) {
    b.addEventListener("click", () => acercarSuave((meta ? meta.zoom : vista.zoom) * (+b.dataset.zoom > 0 ? 1.6 : 1 / 1.6)));
  }
  document.getElementById("centrar").addEventListener("click", centrar);

  // Pantalla completa, donde el navegador la permite.
  const ampliar = document.getElementById("ampliar");
  const activa = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) { ampliar.hidden = true; return; }
  ampliar.addEventListener("click", () => {
    if (activa()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else Promise.resolve((cajaEscena.requestFullscreen || cajaEscena.webkitRequestFullscreen).call(cajaEscena)).catch(() => {});
  });
  const cambio = () => {
    const dentro = !!activa();
    ampliar.setAttribute("aria-label", dentro ? "Salir de la pantalla completa" : "Ver el barrio en pantalla completa");
    ampliar.title = dentro ? "Salir de la pantalla completa" : "Pantalla completa";
    ampliar.querySelector("use").setAttribute("href", `../img/iconos.svg#${dentro ? "i-reducir" : "i-ampliar"}`);
  };
  document.addEventListener("fullscreenchange", cambio);
  document.addEventListener("webkitfullscreenchange", cambio);
}

// --- Turnos: cada decisión gasta parte de la semana ---
const TURNOS = 8;
let usados = 3;

function pintarTurnos() {
  const libres = TURNOS - usados;
  document.getElementById("kpi-turnos").textContent = usados;
  document.getElementById("turnos-libres").textContent = `${libres} ${libres === 1 ? "turno libre" : "turnos libres"}`;
  const puntos = document.getElementById("turnos-puntos");
  [...puntos.children].forEach((p, k) => p.classList.toggle("usado", k < usados));
  puntos.setAttribute("aria-label", `${usados} de ${TURNOS} turnos usados esta semana.`);
  const anillo = document.getElementById("anillo-turnos");
  if (anillo) {
    anillo.querySelector(".arco").setAttribute("stroke-dashoffset", LARGO * (1 - usados / TURNOS));
    anillo.querySelector("text").textContent = `${Math.round((100 * usados) / TURNOS)} %`;
    anillo.setAttribute("aria-label", `${Math.round((100 * usados) / TURNOS)} % de los turnos de brigada, usados`);
  }
  for (const dec of document.querySelectorAll(".decision")) {
    const costo = +dec.dataset.costo, enviar = dec.querySelector(".enviar");
    enviar.disabled = !dec.classList.contains("hecha") && costo > libres;
    enviar.title = enviar.disabled ? `Cuesta ${costo} turnos y te quedan ${libres}.` : "";
  }
}

function escuchaDecisiones() {
  for (const dec of document.querySelectorAll(".decision")) {
    const costo = +dec.dataset.costo;
    const enviar = dec.querySelector(".enviar"), fila = dec.querySelector(".enviada");
    const botones = dec.querySelector(".decision-botones");
    enviar.addEventListener("click", () => {
      dec.classList.add("hecha");
      botones.hidden = true; fila.hidden = false;
      fila.querySelector(".enviada-texto").textContent =
        `${enviar.dataset.hecho} · ${costo} ${costo === 1 ? "turno" : "turnos"}`;
      usados += costo; pintarTurnos();
      fila.querySelector(".deshacer").focus();   // el botón pulsado desaparece: el foco no se pierde
    });
    fila.querySelector(".deshacer").addEventListener("click", () => {
      dec.classList.remove("hecha");
      botones.hidden = false; fila.hidden = true;
      usados -= costo; pintarTurnos();
      enviar.focus();
    });
  }
}

// --- Gráficos pequeños ---
const SVG = "http://www.w3.org/2000/svg";
const LARGO = 2 * Math.PI * 36;
const nodo = (tag, at = {}, texto) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(at)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
};

function anillo(parte, texto, id) {
  const caja = document.createElement("div");
  caja.className = "anillo";
  if (id) caja.id = id;
  caja.setAttribute("role", "img");
  caja.setAttribute("aria-label", `${Math.round(100 * parte)} % ${texto}`);
  const dibujo = nodo("svg", { viewBox: "0 0 84 84", "aria-hidden": "true" });
  dibujo.append(nodo("circle", { class: "pista", cx: 42, cy: 42, r: 36 }),
    nodo("circle", { class: "arco", cx: 42, cy: 42, r: 36, "stroke-dasharray": LARGO, "stroke-dashoffset": LARGO * (1 - parte) }),
    nodo("text", { x: 42, y: 48, "text-anchor": "middle" }, `${Math.round(100 * parte)} %`));
  const pie = document.createElement("p");
  pie.textContent = texto;
  caja.append(dibujo, pie);
  return caja;
}

function graficos() {
  const casos = [4, 7, 11, 19, 28, 44, 61, 88, 121, 140, 132, 118, 142, 153];
  const max = Math.max(...casos);
  document.getElementById("semanas").innerHTML = casos.map((v) => `<i style="height:${(v / max) * 100}%"></i>`).join("");
  document.getElementById("segmentos").innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="${i < 13 ? "antes" : i === 13 ? "ahora" : ""}"></i>`).join("");

  // Escala: personas con dengue, de 0 al peor momento del brote.
  const raiz = document.getElementById("escala"), tope = 300, [arriba, abajo, x] = [8, 188, 40];
  const ey = (v) => abajo - (v / tope) * (abajo - arriba);
  raiz.setAttribute("viewBox", "0 0 52 196");
  raiz.append(nodo("line", { class: "eje", x1: x, x2: x, y1: arriba, y2: abajo }));
  for (let v = 0; v <= tope; v += 50)
    raiz.append(nodo("line", { class: "marca", x1: x - 4, x2: x, y1: ey(v), y2: ey(v) }), nodo("text", { x: x - 8, y: ey(v) + 3, "text-anchor": "end" }, `${v}`));
  const media = casos.reduce((a, b) => a + b, 0) / casos.length;
  raiz.append(nodo("line", { class: "media", x1: x, x2: x + 250, y1: ey(media), y2: ey(media) }),
    nodo("text", { x: x + 250, y: ey(media) - 5, "text-anchor": "end" }, `Promedio semanal · ${Math.round(media)}`),
    nodo("line", { class: "lleno", x1: x, x2: x, y1: abajo, y2: ey(153) }),
    nodo("circle", { class: "punto", cx: x, cy: ey(153), r: 6 }));

  document.getElementById("anillos").replaceChildren(
    anillo(153 / 260, "del pico de 2023 en el barrio"),
    anillo(84 / 1061, "de las casas revisadas tiene criaderos"),
    anillo(usados / TURNOS, "de los turnos de brigada, usados", "anillo-turnos"));
}

// --- Pestañas: cambian la capa del barrio ---
function escuchaCapas() {
  for (const b of document.querySelectorAll("[data-capa]")) {
    b.addEventListener("click", () => {
      capa = b.dataset.capa;
      for (const o of document.querySelectorAll("[data-capa]")) o.setAttribute("aria-pressed", String(o === b));
      crearChips();
      dibujarAhora();
    });
  }
  // La maqueta todavía no simula: el botón lo dice en vez de no hacer nada.
  const aviso = document.querySelector("#aviso span"), original = aviso.textContent;
  let espera;
  document.getElementById("avanzar").addEventListener("click", () => {
    aviso.textContent = "En la maqueta la semana aún no avanza";
    clearTimeout(espera);
    espera = setTimeout(() => { aviso.textContent = original; }, 3500);
  });
}

// --- Arranque ---
function medir() {
  const caja = lienzo.getBoundingClientRect();
  const r = Math.min(devicePixelRatio || 1, 2);
  const an = Math.max(240, Math.round(caja.width)), al = Math.max(180, Math.round(caja.height));
  // Los controles flotan sobre el barrio (salvo en el teléfono): la isla se encuadra por encima de ellos.
  const flotan = getComputedStyle(controles).position === "absolute";
  const b = controles.getBoundingClientRect();
  // Si la escena se asoma a las columnas vecinas, la isla no llega hasta ese borde.
  const asoma = Math.max(0, -parseFloat(getComputedStyle(cajaEscena).marginLeft) || 0);
  // Lo que el lienzo tiene debajo de las columnas vecinas: ahí el barrio se desvanece y no lleva etiquetas.
  const completa = (document.fullscreenElement || document.webkitFullscreenElement) === cajaEscena;
  const lados = completa ? [] : [...document.querySelectorAll(".heroe > .heroe-lado")]
    .map((n) => n.getBoundingClientRect()).filter((q) => q.bottom > caja.top && q.top < caja.bottom);
  const izq = Math.max(0, ...lados.filter((q) => q.right <= caja.left + an / 2).map((q) => Math.round(q.right - caja.left)));
  const der = Math.max(0, ...lados.filter((q) => q.left >= caja.left + an / 2).map((q) => Math.round(caja.right - q.left)));
  lienzo.style.setProperty("--libre-izq", `${izq}px`);
  lienzo.style.setProperty("--libre-der", `${der}px`);
  tam = {
    an, al, r, izq, der,
    reserva: flotan ? b.height + 20 : 0,
    margen: 20 + Math.max(0, asoma - 24),
    controles: flotan ? { x: b.left - caja.left, y: b.top - caja.top, an: b.width, al: b.height } : null
  };
  lienzo.width = Math.round(an * r); lienzo.height = Math.round(al * r);
  crearChips();
  dibujarAhora();
}

let ultimo = 0;
function animar(t) {
  if (t - ultimo >= 45) { pintar(t); ultimo = t; }   // ~22 cuadros por segundo: basta para los mosquitos
  animando = requestAnimationFrame(animar);
}

fetch("barrio.json")
  .then((r) => { if (!r.ok) throw new Error(`barrio.json: HTTP ${r.status}`); return r.json(); })
  .then((d) => {
    barrio = preparar(d);
    graficos();
    medir();
    pintarTurnos();
    escuchaEscena();
    escuchaCamara();
    escuchaDecisiones();
    escuchaCapas();
    // Los mosquitos solo vuelan mientras la escena está a la vista: al bajar por la página, el lienzo descansa.
    let enVista = true;
    const reanudar = () => {
      cancelAnimationFrame(animando); animando = 0;
      if (enVista && !document.hidden && !quieto.matches) animando = requestAnimationFrame(animar);
    };
    reanudar();
    new IntersectionObserver(([e]) => { enVista = e.isIntersecting; reanudar(); }).observe(cajaEscena);
    let espera, ultimoTam = "";
    new ResizeObserver(([e]) => {
      const t = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`;
      if (t === ultimoTam) return;
      ultimoTam = t;
      clearTimeout(espera); espera = setTimeout(medir, 100);
    }).observe(cajaEscena);
    quieto.addEventListener("change", () => { reanudar(); if (quieto.matches) pintar(performance.now()); });
    document.addEventListener("visibilitychange", reanudar);
  })
  .catch((error) => {
    console.error(error);
    cajaEscena.insertAdjacentHTML("beforeend",
      "<p class='vidrio error-escena' role='alert'>No se pudo cargar el plano del barrio. Recarga la página para intentarlo de nuevo.</p>");
  });
