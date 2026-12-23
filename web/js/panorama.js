import { $, Mapa, barra, cargar, el, enReposo, globo, leyenda, numero, sinGlobo, suma, svg } from "./comun.js";

const CORTES = [1, 10, 100, 1000];
// Años para comparar: lo que dice cada subtítulo sale de los datos o es un hecho conocido.
const COMPARAR = [
  { ano: 2017, sub: "El Niño costero" },
  { ano: 2023, sub: (d) => `${(d.nacional[d.i] / d.nacional[d.i - 1]).toFixed(1)} veces los casos de 2022` },
  { ano: 2024, sub: "El año con más casos" },
  { ano: 2025, sub: "El año más reciente" },
];
const ICONOS = "img/iconos.svg";
const icono = (id) => {
  const s = svg("svg", { class: "icono", "aria-hidden": "true" });
  s.append(svg("use", { href: `${ICONOS}#${id}` }));
  return s;
};
const porcentaje = (v) => `${Math.round(100 * v)} %`;

export async function iniciar() {
  const datos = await cargar("panorama");
  const { anos, nacional, departamentos, distritos } = datos;
  const total = suma(nacional);
  const promedio = total / anos.length;
  const nombreDep = new Map(departamentos.map((d) => [d.id, d.nombre]));
  const orden = [...nacional].map((v, i) => i).sort((a, b) => nacional[b] - nacional[a]);
  let k = anos.indexOf(2023);

  $("k-casos").textContent = numero(total);
  $("k-distritos").textContent = numero(datos.distritos_con_casos);
  $("k-parte").textContent = `${((100 * (nacional[anos.indexOf(2023)] + nacional[anos.indexOf(2024)])) / total).toFixed(1)} %`;
  $("k-pico").textContent = anos[orden[0]];
  $("p-nota").textContent =
    `${datos.sin_limite.distritos} distritos nuevos no figuran en el mapa (${numero(datos.sin_limite.casos)} casos), pero sí en las cifras. El mapa cuenta casos, no casos por habitante.`;

  const casos = (i) => distritos[i].casos?.[k] ?? 0;
  const mapa = new Mapa("p-mapa", {
    detalle: (i) => [`${numero(casos(i))} casos`, `${distritos[i].nombre}, ${nombreDep.get(distritos[i].dep) ?? ""} (${anos[k]})`],
  });
  mapa.dibujar(datos);
  leyenda("p-leyenda", CORTES);
  const centros = centrosDeDepartamento(distritos);

  // Barras por año.
  const maximo = Math.max(...nacional);
  const barras = anos.map((ano, i) => {
    const relleno = el("i");
    relleno.style.height = `calc(${nacional[i] / maximo} * (100% - 18px))`;
    const b = el("button", "", relleno, ...(ano % 5 === 0 ? [el("span", "", `${ano}`)] : []));
    b.type = "button";
    b.setAttribute("aria-label", `${ano}: ${numero(nacional[i])} casos`);
    b.addEventListener("click", () => ir(i));
    b.addEventListener("pointermove", (e) => globo(e, `${numero(nacional[i])} casos`, `${ano}`));
    b.addEventListener("pointerleave", sinGlobo);
    return b;
  });
  $("anos").replaceChildren(...barras);
  $("segmentos").replaceChildren(...anos.map(() => el("i")));

  // Años para comparar, con su mapa en miniatura.
  const trazos = distritos.map((d) => new Path2D(d.trazo));
  const tarjetas = COMPARAR.filter((c) => anos.includes(c.ano)).map((c, n) => {
    const i = anos.indexOf(c.ano);
    const lienzo = el("canvas");
    const b = el("button", "vidrio tarjeta-ano",
      el("span", "texto",
        el("span", "orden", `0${n + 1}`, el("span", "viendo", "Viendo")),
        el("h3", "", `${c.ano}`),
        el("span", "sub", typeof c.sub === "function" ? c.sub({ nacional, i }) : c.sub),
        el("span", "valor", numero(nacional[i]), " ", el("small", "", "casos")),
        el("span", "parte", `${porcentaje(nacional[i] / total)} de los 26 años`)),
      el("span", "miniatura", lienzo));
    b.type = "button";
    b.setAttribute("aria-label", `Ver ${c.ano}: ${numero(nacional[i])} casos`);
    b.addEventListener("click", () => ir(i));
    b.dataset.i = i;
    return { b, lienzo, i };
  });
  $("tarjetas-ano").replaceChildren(...tarjetas.map((t) => t.b));
  const colores = [0, 1, 2, 3, 4].map((n) => getComputedStyle(document.documentElement).getPropertyValue(`--c${n}`).trim());
  // Las miniaturas no apuran: se dibujan una por una cuando la página queda libre.
  for (const t of tarjetas) enReposo(() => miniatura(t.lienzo, trazos, distritos, t.i, colores, datos));

  function ir(i) {
    k = i;
    const anterior = k > 0 ? nacional[k - 1] : null;
    $("ano").textContent = anos[k];
    $("ano-etiqueta").textContent = anos[k];
    $("ano-total").textContent = numero(nacional[k]);
    const delta = $("ano-delta");
    if (anterior) {
      const cambio = (100 * (nacional[k] - anterior)) / anterior;
      delta.textContent = `${cambio >= 0 ? "+" : "−"}${numero(Math.abs(Math.round(cambio)))} % frente a ${anos[k - 1]}`;
      delta.className = `delta ${cambio >= 0 ? "sube" : "baja"}`;
    } else delta.textContent = "";
    const puesto = orden.indexOf(k) + 1;
    $("ano-promedio").textContent = puesto === 1 ? "El año con más casos de los 26." : `El ${puesto}.º año con más casos de los 26.`;
    $("ano-menos").disabled = k === 0;
    $("ano-mas").disabled = k === anos.length - 1;
    [...$("segmentos").children].forEach((s, j) => { s.className = j < k ? "antes" : j === k ? "ahora" : ""; });
    barras.forEach((b, j) => b.setAttribute("aria-pressed", j === k));
    tarjetas.forEach((t) => t.b.setAttribute("aria-pressed", t.i === k));
    mapa.pintar(distritos.map((_, j) => casos(j)), CORTES);
    escala(nacional[k], maximo, promedio);

    const primeros = [...departamentos].sort((a, b) => b.casos[k] - a.casos[k]);
    $("dep-titulo").textContent = `Departamentos con más casos en ${anos[k]}`;
    $("ranking").replaceChildren(...primeros.slice(0, 5).map((d) =>
      barra("li", d.nombre, numero(d.casos[k]), (100 * d.casos[k]) / primeros[0].casos[k])));

    const conCasos = distritos.filter((_, j) => casos(j) > 0).length / distritos.length;
    $("anillos-titulo").textContent = `Así fue ${anos[k]}`;
    $("anillos").replaceChildren(
      anillo(nacional[k] / total, "de los casos desde 2000"),
      anillo(conCasos, "de los distritos tuvo casos"),
      anillo(primeros[0].casos[k] / nacional[k], `de los casos, en ${primeros[0].nombre}`),
    );
    etiquetas = primeros.slice(0, 3).filter((d) => d.casos[k] > 0)
      .map((d) => ({ d, b: d.nombre, i: `${numero(d.casos[k])} casos · ${porcentaje(d.casos[k] / nacional[k])}` }));
    colocarEtiquetas();
  }

  // Etiquetas sobre el mapa, unidas por una guía al centro de su departamento.
  // Cada una busca, alrededor de su departamento, el sitio con menos tierra debajo: casi siempre, el mar.
  let etiquetas = [], tierra = null, claveTierra = "";
  const ESCALA_TIERRA = 0.25;
  function mascaraDeTierra(caja, m) {
    const lienzo = document.createElement("canvas");
    const w = (lienzo.width = Math.ceil(caja.width * ESCALA_TIERRA)), h = (lienzo.height = Math.ceil(caja.height * ESCALA_TIERRA));
    const c = lienzo.getContext("2d", { willReadFrequently: true });
    c.setTransform(m.a * ESCALA_TIERRA, 0, 0, m.d * ESCALA_TIERRA, (m.e - caja.left) * ESCALA_TIERRA, (m.f - caja.top) * ESCALA_TIERRA);
    for (const t of trazos) c.fill(t);
    const px = c.getImageData(0, 0, w, h).data;
    return (x, y, an, al) => {   // parte del rectángulo que cae sobre tierra, de 0 a 1
      const x0 = Math.max(0, Math.floor(x * ESCALA_TIERRA)), y0 = Math.max(0, Math.floor(y * ESCALA_TIERRA));
      const x1 = Math.min(w, Math.ceil((x + an) * ESCALA_TIERRA)), y1 = Math.min(h, Math.ceil((y + al) * ESCALA_TIERRA));
      let si = 0, total = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { total++; if (px[(j * w + i) * 4 + 3] > 40) si++; }
      return total ? si / total : 1;
    };
  }
  function colocarEtiquetas() {
    const caja = $("lienzo-mapa").getBoundingClientRect();
    if (!caja.width) return;
    const raiz = mapa.raiz, matriz = raiz.getScreenCTM();
    const guias = $("mapa-guias"), chips = $("mapa-chips");
    guias.setAttribute("viewBox", `0 0 ${caja.width} ${caja.height}`);
    guias.replaceChildren(); chips.replaceChildren();
    const clave = [caja.width, caja.height, matriz.a, matriz.e - caja.left, matriz.f - caja.top].map(Math.round).join();
    if (clave !== claveTierra) { tierra = mascaraDeTierra(caja, matriz); claveTierra = clave; }

    const angosto = innerWidth <= 760;
    const items = [];
    for (const e of etiquetas) {
      const c = centros.get(e.d.id);
      if (!c) continue;
      const p = raiz.createSVGPoint(); p.x = c[0]; p.y = c[1];
      const q = p.matrixTransform(matriz);
      const chip = el("div", "chip", el("span", "sello-icono", icono("i-pin")), el("span", "", el("b", "", e.b), el("i", "", e.i)));
      chips.append(chip);
      items.push({ chip, x: q.x - caja.left, y: q.y - caja.top, w: chip.offsetWidth, h: chip.offsetHeight });
    }
    const puestos = [], minimo = angosto ? 18 : 34;
    for (const g of items) {   // en orden: el departamento con más casos elige primero
      let mejor = null;
      for (const r of angosto ? [24, 44, 70] : [40, 70, 105, 145]) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * 2 * Math.PI;
          const x = g.x + Math.cos(ang) * (r + g.w / 2) - g.w / 2, y = g.y + Math.sin(ang) * (r + g.h / 2) - g.h / 2;
          if (x < 4 || y < 4 || x + g.w > caja.width - 4 || y + g.h > caja.height - 4) continue;
          if (puestos.some((o) => x < o.x + o.w + 8 && x + g.w + 8 > o.x && y < o.y + o.h + 8 && y + g.h + 8 > o.y)) continue;
          if (items.some((o) => o.x > x - 8 && o.x < x + g.w + 8 && o.y > y - 8 && o.y < y + g.h + 8)) continue;   // no tapar ningún punto
          const bx = Math.min(Math.max(g.x, x), x + g.w), by = Math.min(Math.max(g.y, y), y + g.h);
          const largo = Math.hypot(bx - g.x, by - g.y);
          if (largo < minimo) continue;
          const costo = tierra(x, y, g.w, g.h) * 400 + largo * 0.5;
          if (!mejor || costo < mejor.costo) mejor = { x, y, w: g.w, h: g.h, bx, by, costo };
        }
      }
      if (!mejor) { g.chip.remove(); continue; }
      puestos.push(mejor);
      g.chip.style.left = `${mejor.x}px`; g.chip.style.top = `${mejor.y}px`;
      guias.append(svg("line", { x1: mejor.bx, y1: mejor.by, x2: g.x, y2: g.y }), svg("circle", { cx: g.x, cy: g.y, r: 4 }));
    }
  }
  new ResizeObserver(() => colocarEtiquetas()).observe($("lienzo-mapa"));

  $("ano-menos").addEventListener("click", () => ir(k - 1));
  $("ano-mas").addEventListener("click", () => ir(k + 1));
  ir(k);
}

// Centro de cada departamento: promedio de los centros de sus distritos, pesado por tamaño.
// Se calcula con los números del trazo (M x,y L x,y …), sin pedirle medidas al navegador.
function cajaDelTrazo(d) {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < n.length; i += 2) {
    if (n[i] < x0) x0 = n[i]; if (n[i] > x1) x1 = n[i];
    if (n[i + 1] < y0) y0 = n[i + 1]; if (n[i + 1] > y1) y1 = n[i + 1];
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
function centrosDeDepartamento(distritos) {
  const suma = new Map();
  distritos.forEach((d, i) => {
    const b = cajaDelTrazo(d.trazo), a = Math.max(1, b.width * b.height), id = distritos[i].dep;
    const s = suma.get(id) ?? [0, 0, 0];
    s[0] += (b.x + b.width / 2) * a; s[1] += (b.y + b.height / 2) * a; s[2] += a;
    suma.set(id, s);
  });
  return new Map([...suma].map(([id, s]) => [id, [s[0] / s[2], s[1] / s[2]]]));
}

// Escala vertical: de 0 al máximo, con el año elegido y el promedio de los 26 años.
function escala(valor, maximo, promedio) {
  const raiz = $("escala");
  const tope = Math.ceil(maximo / 50000) * 50000;
  const [arriba, abajo, x] = [8, 188, 40];
  const y = (v) => abajo - (v / tope) * (abajo - arriba);
  raiz.setAttribute("viewBox", "0 0 52 196");
  raiz.replaceChildren(svg("line", { class: "eje", x1: x, x2: x, y1: arriba, y2: abajo }));
  for (let v = 0; v <= tope; v += 50000) {
    raiz.append(svg("line", { class: "marca", x1: x - 4, x2: x, y1: y(v), y2: y(v) }),
      svg("text", { x: x - 8, y: y(v) + 3, "text-anchor": "end" }, v ? `${v / 1000}` : "0"));
  }
  raiz.append(
    svg("text", { x: x - 8, y: abajo + 14, "text-anchor": "end" }, "miles"),
    svg("line", { class: "media", x1: x, x2: x + 250, y1: y(promedio), y2: y(promedio) }),
    svg("text", { x: x + 250, y: y(promedio) - 5, "text-anchor": "end" }, `Promedio anual · ${numero(Math.round(promedio))}`),
    svg("line", { class: "lleno", x1: x, x2: x, y1: abajo, y2: y(valor) }),
    svg("circle", { class: "punto", cx: x, cy: y(valor), r: 6 }),
  );
}

function anillo(parte, texto) {
  const largo = 2 * Math.PI * 36;
  const arco = svg("circle", { class: "arco", cx: 42, cy: 42, r: 36, "stroke-dasharray": largo, "stroke-dashoffset": largo * (1 - Math.min(1, parte)) });
  const dibujo = svg("svg", { viewBox: "0 0 84 84", "aria-hidden": "true" });
  dibujo.append(svg("circle", { class: "pista", cx: 42, cy: 42, r: 36 }), arco,
    svg("text", { x: 42, y: 48, "text-anchor": "middle" }, porcentaje(parte)));
  const caja = el("div", "anillo", dibujo, el("p", "", texto));
  caja.setAttribute("role", "img");
  caja.setAttribute("aria-label", `${porcentaje(parte)} ${texto}`);
  return caja;
}

function miniatura(lienzo, trazos, distritos, i, colores, datos) {
  const [an, al] = [78, 114], r = Math.min(devicePixelRatio || 1, 2);
  lienzo.width = an * r; lienzo.height = al * r;
  const c = lienzo.getContext("2d");
  const k = Math.min(an / datos.ancho, al / datos.alto);
  c.setTransform(r * k, 0, 0, r * k, (r * (an - datos.ancho * k)) / 2, (r * (al - datos.alto * k)) / 2);
  distritos.forEach((d, j) => {
    const v = d.casos?.[i] ?? 0;
    c.fillStyle = colores[CORTES.filter((x) => v >= x).length];
    c.fill(trazos[j]);
  });
}
