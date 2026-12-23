export const $ = (id) => document.getElementById(id);
export const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const formato = new Intl.NumberFormat("en-US"); // miles con coma, como se usa en el Perú
export const numero = (n) => formato.format(n);
export const signo = (n, d = 1) => `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(d)}`;
export const enumerar = (nombres) => new Intl.ListFormat("es", { type: "conjunction" }).format(nombres);
export const fecha = (iso, conAno = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-PE", {
    day: "numeric", month: "long", ...(conAno && { year: "numeric" }),
  });

// Cada archivo se pide una sola vez: así se puede adelantar la descarga de la sección siguiente.
const descargas = new Map();
export function cargar(nombre) {
  if (!descargas.has(nombre)) {
    descargas.set(nombre, fetch(`datos/${nombre}.json`)
      .then((r) => { if (!r.ok) throw new Error(`${nombre}: HTTP ${r.status}`); return r.json(); })
      .catch((error) => { descargas.delete(nombre); throw error; }));
  }
  return descargas.get(nombre);
}

// Trabajo que puede esperar a que la página esté quieta.
export const enReposo = (tarea) =>
  ("requestIdleCallback" in window ? requestIdleCallback(tarea, { timeout: 1500 }) : setTimeout(tarea, 300));

export function el(etiqueta, clase, ...contenido) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  e.append(...contenido.map((c) => (typeof c === "number" ? String(c) : c)));
  return e;
}

export function svg(etiqueta, atributos = {}, texto) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function barra(etiqueta, nombre, valor, ancho, foco = false) {
  const relleno = el("i");
  relleno.style.width = `${ancho}%`;
  return el(etiqueta, `dato${foco ? " foco" : ""}`, el("span", "", nombre), el("b", "", valor), el("div", "carril", relleno));
}

/* Globo de detalle, compartido por mapas y gráficos. */
export function globo(evento, valor, detalle) {
  const g = $("globo");
  g.replaceChildren(el("b", "", valor), detalle);
  g.hidden = false;
  g.style.left = `${Math.max(8, Math.min(evento.clientX + 14, innerWidth - g.offsetWidth - 8))}px`;
  g.style.top = `${Math.max(8, evento.clientY - g.offsetHeight - 12)}px`;
}
export const sinGlobo = () => { $("globo").hidden = true; };

/** Mapa de distritos. Los trazos se identifican por su posición en `distritos`. */
export class Mapa {
  constructor(id, { detalle, alElegir, alSenalar = () => {} }) {
    this.raiz = $(id);
    this.trazos = [];
    const indice = (e) => (e.target.dataset.i === undefined ? null : Number(e.target.dataset.i));
    this.raiz.addEventListener("pointermove", (e) => {
      const i = e.pointerType === "touch" && alElegir ? null : indice(e);
      alSenalar(i);
      this.senalar(i);
      if (i === null) sinGlobo(); else globo(e, ...detalle(i));
    });
    this.raiz.addEventListener("pointerleave", () => { sinGlobo(); this.senalar(null); alSenalar(null); });
    if (alElegir) this.raiz.addEventListener("click", (e) => indice(e) !== null && alElegir(indice(e)));
  }

  dibujar({ ancho, alto, distritos, bordes }) {
    this.raiz.setAttribute("viewBox", `-4 -4 ${ancho + 8} ${alto + 8}`);
    this.trazos = distritos.map((d, i) => svg("path", { d: d.trazo, "data-i": i }));
    this.raiz.replaceChildren(...this.trazos);
    if (bordes) this.raiz.append(svg("path", { d: bordes, class: "borde" }));
  }

  pintar(valores, cortes, elegidos = new Set()) {
    this.trazos.forEach((t, i) => {
      t.style.fill = `var(--c${cortes.filter((c) => valores[i] >= c).length})`;
      t.classList.toggle("elegido", elegidos.has(i));
    });
    // Al final, para que el borde de los elegidos no quede tapado.
    if (elegidos.size) this.raiz.append(...[...elegidos].map((i) => this.trazos[i]));
  }

  senalar(i) {
    this.senalado?.classList.remove("senalado");
    this.senalado = i === null ? null : this.trazos[i];
    this.senalado?.classList.add("senalado");
  }
}

export function leyenda(id, cortes, extra) {
  const rangos = ["0 casos", ...cortes.map((c, i) =>
    (i + 1 < cortes.length ? `${numero(c)}–${numero(cortes[i + 1] - 1)}` : `${numero(c)} o más`))];
  $(id).replaceChildren(...rangos.map((r, i) => {
    const cuadro = el("i");
    cuadro.style.background = `var(--c${i})`;
    return el("span", "", cuadro, r);
  }), ...(extra ? [el("span", "", el("i", "contorno"), extra)] : []));
}
