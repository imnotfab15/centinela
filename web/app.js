"use strict";

const $ = (id) => document.getElementById(id);
const numero = new Intl.NumberFormat("es-PE", { useGrouping: "always" });
const pct = (parte, total) => `${((100 * parte) / total).toFixed(1)} %`;
const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const fecha = (iso, conAno = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-PE", {
    day: "numeric", month: "long", ...(conAno && { year: "numeric" }),
  });

// Cortes del mapa: antes de decidir y después de avanzar.
const CORTES = { elegir: [1, 10, 50, 150], resultado: [1, 50, 200, 500] };

let datos, porId, total;
const elegidos = new Set();
let fase = "elegir";

const visibles = (d) => d.casos.slice(0, 8); // lo conocido con dos semanas de retraso
const recientes = (d) => suma(visibles(d).slice(-4));
const previas = (d) => suma(visibles(d).slice(0, 4));
const captados = (ids) => suma([...ids].map((id) => porId.get(id).despues));
const valor = (d) => (fase === "elegir" ? recientes(d) : d.despues);

function el(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function enumerar(nombres) {
  return new Intl.ListFormat("es", { type: "conjunction" }).format(nombres);
}

function etiqueta(d) {
  const repetido = datos.distritos.filter((x) => x.nombre === d.nombre).length > 1;
  return repetido ? `${d.nombre} (${d.provincia})` : d.nombre;
}

/* ---------- mapa ---------- */

function crearMapa() {
  const svg = $("mapa");
  svg.setAttribute("viewBox", `-4 -4 ${datos.ancho + 8} ${datos.alto + 8}`);
  for (const d of datos.distritos) {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d.trazo);
    p.dataset.id = d.id;
    svg.append(p);
  }
  svg.addEventListener("click", (e) => e.target.dataset.id && alternar(e.target.dataset.id));
  svg.addEventListener("pointermove", (e) => {
    const id = e.pointerType !== "touch" && e.target.dataset.id;
    id ? mostrarGlobo(porId.get(id), e) : ocultarGlobo();
  });
  svg.addEventListener("pointerleave", ocultarGlobo);
}

function senalar(id) {
  document.querySelectorAll(".senalado").forEach((n) => n.classList.remove("senalado"));
  if (id) document.querySelectorAll(`[data-id="${id}"]`).forEach((n) => n.classList.add("senalado"));
}

function mostrarGlobo(d, e) {
  const g = $("globo");
  const detalle = fase === "elegir"
    ? `${numero.format(recientes(d))} casos en las últimas 4 semanas conocidas`
    : `${numero.format(d.despues)} casos en las 4 semanas siguientes`;
  g.replaceChildren(el("strong", "", etiqueta(d)), el("br"), detalle);
  g.hidden = false;
  g.style.left = `${Math.min(e.clientX + 14, innerWidth - g.offsetWidth - 8)}px`;
  g.style.top = `${Math.max(8, e.clientY - g.offsetHeight - 12)}px`;
  senalar(d.id);
}

function ocultarGlobo() {
  $("globo").hidden = true;
  senalar(null);
}

function pintarMapa() {
  const cortes = CORTES[fase];
  for (const p of $("mapa").children) {
    const v = valor(porId.get(p.dataset.id));
    p.style.fill = `var(--c${cortes.filter((c) => v >= c).length})`;
    p.setAttribute("class", `distrito${elegidos.has(p.dataset.id) ? " elegido" : ""}`);
  }
  // Los elegidos van al final para que su borde no quede tapado.
  $("mapa").append(...$("mapa").querySelectorAll(".elegido"));

  const rangos = ["0", ...cortes.map((c, i) => (cortes[i + 1] ? `${c}–${cortes[i + 1] - 1}` : `${c} o más`))];
  $("leyenda").replaceChildren(
    ...rangos.map((r, i) => {
      const s = el("span");
      const cuadro = el("i");
      cuadro.style.background = `var(--c${i})`;
      s.append(cuadro, i === 0 ? "0 casos" : r);
      return s;
    }),
    (() => { const s = el("span"); s.append(el("i", "borde"), "Tu elección"); return s; })(),
  );
}

/* ---------- elegir ---------- */

function pintarLista() {
  const orden = {
    nombre: (a, b) => a.nombre.localeCompare(b.nombre, "es"),
    casos: (a, b) => recientes(b) - recientes(a),
    alza: (a, b) => (recientes(b) - previas(b)) - (recientes(a) - previas(a)),
  }[$("orden").value];
  const maximo = Math.max(...datos.distritos.flatMap(visibles));
  $("lista").replaceChildren(...[...datos.distritos].sort(orden).map((d) => {
    const boton = el("button", "fila");
    boton.type = "button";
    boton.dataset.id = d.id;
    const nombre = el("span", "nombre", d.nombre);
    nombre.append(el("small", "", `Provincia de ${d.provincia}`));
    const mini = el("span", "mini");
    visibles(d).forEach((v, i) => {
      const barra = el("i", i >= 4 ? "nuevo" : "");
      barra.style.height = v ? `${Math.max(7, 100 * Math.sqrt(v / maximo))}%` : "0";
      mini.append(barra);
    });
    boton.append(el("span", "caja"), nombre, mini, el("span", "total", numero.format(recientes(d))));
    boton.setAttribute("aria-label", `${etiqueta(d)}: ${recientes(d)} casos en las últimas 4 semanas, ${previas(d)} en las 4 anteriores`);
    boton.addEventListener("click", () => alternar(d.id));
    boton.addEventListener("pointerenter", () => senalar(d.id));
    boton.addEventListener("pointerleave", () => senalar(null));
    const li = el("li");
    li.append(boton);
    return li;
  }));
  marcarFilas();
}

function marcarFilas() {
  document.querySelectorAll(".fila").forEach((f) => f.setAttribute("aria-pressed", elegidos.has(f.dataset.id)));
}

function alternar(id) {
  if (fase !== "elegir") return;
  if (elegidos.has(id)) elegidos.delete(id);
  else if (elegidos.size < datos.k) elegidos.add(id);
  else {
    $("contador").textContent = `Ya tienes ${datos.k}. Quita uno para cambiarlo.`;
    return;
  }
  marcarFilas();
  pintarMapa();
  pintarAccion();
}

function pintarAccion() {
  const listo = elegidos.size === datos.k;
  $("contador").textContent = fase === "elegir" ? `${elegidos.size} de ${datos.k} elegidos` : "";
  $("borrar").hidden = fase !== "elegir";
  $("borrar").disabled = elegidos.size === 0;
  $("avanzar").disabled = fase === "elegir" && !listo;
  $("avanzar").textContent = fase === "elegir" ? "Avanzar 4 semanas" : "Volver a intentar";
}

/* ---------- resultado ---------- */

function barras(destino, filas) {
  $(destino).replaceChildren(...filas.map(({ nombre, parte, foco }) => {
    const fila = el("div", `dato${foco ? " foco" : ""}`);
    const carril = el("div", "carril");
    const relleno = el("i");
    relleno.style.width = `${parte}%`;
    carril.append(relleno);
    fila.append(el("span", "", nombre), el("b", "", `${parte.toFixed(1)} %`), carril);
    return fila;
  }));
}

function pintarResultado() {
  const mio = captados(elegidos);
  const regla = captados(datos.regla[2]);
  const rapida = captados(datos.regla[1]);
  const parte = (v) => (100 * v) / total;
  $("cifra").textContent = pct(mio, total);
  $("cifra-texto").textContent =
    `Tus ${datos.k} distritos reunieron ${numero.format(mio)} de los ${numero.format(total)} casos de las 4 semanas siguientes.`;

  const dif = mio - regla;
  const igual = datos.regla[2].every((id) => elegidos.has(id));
  $("veredicto").textContent = igual
    ? "Elegiste exactamente lo mismo que la regla simple: los distritos con más casos recientes."
    : dif === 0 ? "Empataste con la regla simple: elegir los distritos con más casos recientes."
    : dif > 0 ? `Superaste por ${numero.format(dif)} casos a la regla simple: elegir los distritos con más casos recientes.`
    : `La regla simple captó ${numero.format(-dif)} casos más que tú. Solo elige los distritos con más casos recientes.`;

  const rapido = $("rapido").checked;
  barras("barras", [
    { nombre: "Tú", parte: parte(mio), foco: true },
    { nombre: "Regla simple", parte: parte(regla) },
    ...(rapido ? [{ nombre: "Regla simple, con datos una semana antes", parte: parte(rapida) }] : []),
    { nombre: "Elección perfecta, conociendo el futuro", parte: parte(captados(datos.ideal)) },
  ]);

  const entra = datos.regla[1].filter((id) => !datos.regla[2].includes(id)).map((id) => etiqueta(porId.get(id)));
  const sale = datos.regla[2].filter((id) => !datos.regla[1].includes(id)).map((id) => etiqueta(porId.get(id)));
  $("rapido-texto").textContent = rapido
    ? `Con datos hasta el ${fecha(datos.conocido[1])}, la regla cambia ${enumerar(sale)} por ${enumerar(entra)} y capta ${numero.format(rapida - regla)} casos más. Sin ningún modelo.`
    : `La regla vio datos hasta el ${fecha(datos.conocido[2])}, igual que tú.`;

  const interes = new Set([...datos.ideal, ...elegidos, ...datos.regla[2]]);
  $("filas").replaceChildren(...[...interes].map((id) => porId.get(id)).sort((a, b) => b.despues - a.despues).map((d) => {
    const tr = el("tr");
    tr.append(el("td", "", etiqueta(d)), el("td", "", numero.format(d.despues)),
      el("td", "", elegidos.has(d.id) ? "Sí" : "–"), el("td", "", datos.regla[2].includes(d.id) ? "Sí" : "–"));
    return tr;
  }));
}

/* ---------- flujo ---------- */

function pintar() {
  const eligiendo = fase === "elegir";
  document.body.classList.toggle("resultado", !eligiendo);
  $("fecha").textContent = eligiendo
    ? `${datos.region}, ${fecha(datos.decision, true)}`
    : `${datos.region}, ${fecha(datos.fin, true)}. Pasaron 4 semanas`;
  $("titulo").textContent = eligiendo
    ? `Hay dengue y solo tienes ${datos.k} brigadas. ¿A qué distritos las envías?`
    : "Esto fue lo que ocurrió";
  $("bajada").textContent = eligiendo
    ? `Elige los ${datos.k} distritos donde crees que habrá más casos en las próximas 4 semanas. Los reportes tardan: hoy solo conoces los casos hasta el ${fecha(datos.conocido[2])}.`
    : "El mapa ahora muestra los casos que se registraron después de tu decisión.";
  $("mapa-titulo").textContent = eligiendo
    ? `Casos en las últimas 4 semanas conocidas`
    : `Casos del ${fecha(datos.inicio)} al ${fecha(datos.fin)}`;
  $("panel-elegir").hidden = !eligiendo;
  $("panel-resultado").hidden = $("estudio").hidden = eligiendo;
  pintarMapa();
  pintarAccion();
  if (eligiendo) marcarFilas(); else pintarResultado();
}

function cambiarFase(nueva) {
  fase = nueva;
  if (nueva === "elegir") { elegidos.clear(); $("rapido").checked = false; }
  ocultarGlobo();
  pintar();
  scrollTo({ top: 0 });
  $("titulo").focus({ preventScroll: true });
}

async function iniciar() {
  const r = await fetch("datos/piura-2023-03.json");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  datos = await r.json();
  porId = new Map(datos.distritos.map((d) => [d.id, d]));
  total = suma(datos.distritos.map((d) => d.despues));
  $("ayuda-lista").textContent =
    "Barras: casos por semana en las últimas 8 conocidas; en azul, las 4 más recientes, que suman el número de la derecha. La altura está suavizada para que se vean los distritos pequeños.";
  const e = datos.estudio;
  barras("barras-estudio", [
    { nombre: "Regla simple", parte: e.regla },
    { nombre: "Mejor modelo, con clima y vecinos", parte: e.modelo },
    { nombre: "Regla simple, con datos una semana antes", parte: e.regla_rapida, foco: true },
    { nombre: "Elección perfecta, conociendo el futuro", parte: e.ideal },
  ]);
  crearMapa();
  pintarLista();
  $("orden").addEventListener("change", pintarLista);
  $("rapido").addEventListener("change", pintarResultado);
  $("borrar").addEventListener("click", () => { elegidos.clear(); pintar(); });
  $("avanzar").addEventListener("click", () => cambiarFase(fase === "elegir" ? "resultado" : "elegir"));
  pintar();
}

iniciar().catch((error) => {
  console.error(error);
  $("titulo").textContent = "No se pudieron cargar los datos";
  $("bajada").textContent = "Recarga la página. Si la abriste como archivo, necesita un servidor local.";
  $("accion").hidden = true;
});
