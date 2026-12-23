import { $, Mapa, barra, cargar, el, enReposo, enumerar, fecha, leyenda, numero, suma } from "./comun.js";

// Cortes del mapa: antes de decidir y después de avanzar.
const CORTES = { elegir: [1, 10, 50, 150], resultado: [1, 50, 200, 500] };

let indice, region, partida, mapa;
let fase = "elegir", pedido = null;
const elegidos = new Set();
const descargas = new Map();
const LADO = 112;   // silueta de cada departamento: se dibuja grande y la hoja de estilos la ajusta

// Silueta del departamento, con sus distritos rellenos del mismo verde.
function silueta(lienzo, region) {
  const r = Math.min(devicePixelRatio || 1, 2), k = (LADO - 4) / Math.max(region.ancho, region.alto);
  lienzo.width = lienzo.height = LADO * r;
  const c = lienzo.getContext("2d");
  c.setTransform(r * k, 0, 0, r * k, (r * (LADO - region.ancho * k)) / 2, (r * (LADO - region.alto * k)) / 2);
  c.fillStyle = "#57b25a";
  c.strokeStyle = "rgba(255, 255, 255, .6)";
  c.lineWidth = 1 / (r * k);
  c.lineJoin = "round";
  for (const d of region.distritos) {
    const p = new Path2D(d.trazo);
    c.fill(p);
    c.stroke(p);
  }
}
const bajar = (id) => {
  if (!descargas.has(id)) descargas.set(id, cargar(`partida-${id}`).catch((e) => { descargas.delete(id); throw e; }));
  return descargas.get(id);
};

const visibles = (i) => partida.casos[i].slice(0, 8); // lo conocido con dos semanas de retraso
const recientes = (i) => suma(visibles(i).slice(4));
const previas = (i) => suma(visibles(i).slice(0, 4));
const captados = (lista) => suma([...lista].map((i) => partida.despues[i]));
const filas = () => $("lista").querySelectorAll(".fila");

function etiqueta(i) {
  const d = region.distritos[i];
  return region.distritos.some((x, j) => j !== i && x.nombre === d.nombre) ? `${d.nombre} (${d.provincia})` : d.nombre;
}

export async function iniciar() {
  indice = (await cargar("partidas")).departamentos;
  // Los 6 departamentos a la vista, cada uno con su silueta y sus partidas.
  $("deps").replaceChildren(...indice.map((d) => {
    const b = el("button", "departamento", el("canvas", "silueta"),
      el("span", "", el("b", "", d.nombre),
        el("small", "", el("span", "", `${d.anos.length} partidas`), el("span", "sep", " · "), el("span", "", `${d.anos[0]}–${d.anos.at(-1)}`))));
    b.type = "button";
    b.dataset.id = d.id;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", `${d.nombre}: ${d.anos.length} partidas, de ${d.anos[0]} a ${d.anos.at(-1)}`);
    b.addEventListener("click", () => abrir(d.id).catch(() => {}));
    return el("div", "dep-celda", b);
  }));
  mapa = new Mapa("s-mapa", {
    alElegir: alternar,
    alSenalar: (i) => filas().forEach((f) => f.classList.toggle("senalado", Number(f.dataset.i) === i)),
    detalle: (i) => (fase === "elegir"
      ? [`${numero(recientes(i))} casos`, `${etiqueta(i)}, últimas 4 semanas conocidas`]
      : [`${numero(partida.despues[i])} casos`, `${etiqueta(i)}, 4 semanas siguientes`]),
  });
  $("orden").addEventListener("change", pintarLista);
  $("rapido").addEventListener("change", pintarResultado);
  $("borrar").addEventListener("click", () => { elegidos.clear(); pintarEleccion(); });
  $("avanzar").addEventListener("click", () => {
    if (fase === "elegir") fase = "resultado"; else reiniciar();
    pintar();
    scrollTo({ top: 0 });
    $("titulo").focus({ preventScroll: true });
  });
  await abrir(indice[0].id, 2023);
  // Con la primera partida en pantalla, se bajan las demás: dan su silueta y cambiar será inmediato.
  enReposo(() => {
    for (const d of indice) {
      const lienzo = $("deps").querySelector(`[data-id="${d.id}"] canvas`);
      bajar(d.id).then((r) => silueta(lienzo, r)).catch(() => {});
    }
  });
}

async function abrir(id, ano) {
  pedido = id;
  let datos;
  try {
    datos = await bajar(id);
  } catch (error) {
    if (pedido === id) $("contador").textContent = "No se pudo cargar ese departamento. Vuelve a intentarlo.";
    throw error;
  }
  if (pedido !== id) return; // mientras bajaba, eligieron otro
  region = datos;
  for (const b of $("deps").querySelectorAll(".departamento")) b.setAttribute("aria-pressed", String(b.dataset.id === id));
  partida = region.momentos.find((m) => m.ano === ano) ?? region.momentos.at(-1);
  mapa.dibujar(region);
  $("partida-anos").replaceChildren(...region.momentos.map((m) => {
    const b = el("button", "", `${m.ano}`);
    b.type = "button";
    b.addEventListener("click", () => { partida = m; reiniciar(); pintar(); });
    return b;
  }));
  reiniciar();
  pintar();
}

function reiniciar() {
  fase = "elegir";
  elegidos.clear();
  $("rapido").checked = false;
}

function alternar(i) {
  if (fase !== "elegir") return;
  if (elegidos.has(i)) elegidos.delete(i);
  else if (elegidos.size < partida.k) elegidos.add(i);
  else {
    $("contador").textContent = `Ya tienes ${partida.k}. Quita uno.`;
    return;
  }
  pintarEleccion();
}

function pintar() {
  const eligiendo = fase === "elegir";
  $("fecha").textContent = eligiendo
    ? `${region.nombre}, ${fecha(partida.decision, true)}`
    : `${region.nombre}, ${fecha(partida.fin, true)}. Pasaron 4 semanas`;
  $("titulo").textContent = eligiendo
    ? `Tienes ${partida.k} brigadas. ¿A qué distritos las envías?`
    : "Esto fue lo que ocurrió";
  $("bajada").textContent = eligiendo
    ? `Elige los ${partida.k} distritos donde crees que habrá más casos en las próximas 4 semanas. Los reportes tardan: hoy solo conoces los casos hasta el ${fecha(partida.conocido[2])}.`
    : "El mapa muestra los casos que se registraron después de tu decisión.";
  $("mapa-titulo").textContent = eligiendo
    ? "Casos en las últimas 4 semanas conocidas"
    : `Casos del ${fecha(partida.inicio)} al ${fecha(partida.fin)}`;
  $("panel-elegir").hidden = !eligiendo;
  $("panel-resultado").hidden = eligiendo;
  $("s-mapa").classList.toggle("fin", !eligiendo);
  [...$("partida-anos").children].forEach((b, j) => b.setAttribute("aria-pressed", region.momentos[j] === partida));
  leyenda("s-leyenda", CORTES[fase], "Tu elección");
  if (eligiendo) pintarLista(); else pintarResultado();
  pintarEleccion();
}

function pintarEleccion() {
  const eligiendo = fase === "elegir";
  const valores = region.distritos.map((_, i) => (eligiendo ? recientes(i) : partida.despues[i]));
  mapa.pintar(valores, CORTES[fase], elegidos);
  filas().forEach((f) => f.setAttribute("aria-pressed", elegidos.has(Number(f.dataset.i))));
  $("contador").textContent = eligiendo ? `${elegidos.size} de ${partida.k}` : "";
  $("borrar").hidden = !eligiendo;
  $("avanzar").parentElement.classList.toggle("quieta", !eligiendo); // no tapa el resultado
  $("borrar").disabled = elegidos.size === 0;
  $("avanzar").disabled = eligiendo && elegidos.size < partida.k;
  $("avanzar").textContent = eligiendo ? "Avanzar 4 semanas" : "Volver a intentar";
}

function pintarLista() {
  const nombre = (i) => region.distritos[i].nombre;
  const orden = {
    nombre: (a, b) => nombre(a).localeCompare(nombre(b), "es"),
    casos: (a, b) => recientes(b) - recientes(a),
    alza: (a, b) => recientes(b) - previas(b) - (recientes(a) - previas(a)),
  }[$("orden").value];
  const maximo = Math.max(1, ...region.distritos.flatMap((_, i) => visibles(i)));
  $("lista").replaceChildren(...region.distritos.map((_, i) => i).sort(orden).map((i) => {
    const d = region.distritos[i];
    const mini = el("span", "mini", ...visibles(i).map((v, s) => {
      const b = el("i", s >= 4 ? "nuevo" : "");
      b.style.height = v ? `${Math.max(8, 100 * Math.sqrt(v / maximo))}%` : "0";
      return b;
    }));
    const fila = el("button", "fila", el("span", "caja"),
      el("span", "nombre", d.nombre, el("small", "", d.provincia)), mini, el("span", "total", numero(recientes(i))));
    fila.type = "button";
    fila.dataset.i = i;
    fila.setAttribute("aria-pressed", elegidos.has(i));
    fila.setAttribute("aria-label", `${etiqueta(i)}: ${recientes(i)} casos en las últimas 4 semanas, ${previas(i)} en las 4 anteriores`);
    fila.addEventListener("click", () => alternar(i));
    fila.addEventListener("pointerenter", () => mapa.senalar(i));
    fila.addEventListener("pointerleave", () => mapa.senalar(null));
    return el("li", "", fila);
  }));
}

function textoRapido(regla, rapida) {
  if (!$("rapido").checked) return `La regla vio datos hasta el ${fecha(partida.conocido[2])}, igual que tú.`;
  const [antes, despues] = [partida.regla[2], partida.regla[1]];
  const entra = despues.filter((i) => !antes.includes(i)).map(etiqueta);
  const sale = antes.filter((i) => !despues.includes(i)).map(etiqueta);
  const hasta = `Con datos hasta el ${fecha(partida.conocido[1])}, la regla`;
  if (!entra.length) return `${hasta} elige los mismos distritos. Aquí una semana más no cambia nada.`;
  const dif = rapida - regla;
  const efecto = dif > 0 ? `capta ${numero(dif)} casos más, sin ningún modelo`
    : dif < 0 ? `esta vez capta ${numero(-dif)} casos menos. Más datos ayudan en promedio, no siempre`
    : "capta los mismos casos";
  return `${hasta} cambia ${enumerar(sale)} por ${enumerar(entra)} y ${efecto}.`;
}

function pintarResultado() {
  const total = suma(partida.despues);
  const mio = captados(elegidos);
  const regla = captados(partida.regla[2]);
  const rapida = captados(partida.regla[1]);
  const fila = (nombre, v, foco) => barra("div", nombre, `${((100 * v) / total).toFixed(1)} %`, (100 * v) / total, foco);

  $("cifra").textContent = `${((100 * mio) / total).toFixed(1)} %`;
  $("cifra-texto").textContent =
    `Tus ${partida.k} distritos reunieron ${numero(mio)} de los ${numero(total)} casos de las 4 semanas siguientes.`;
  const dif = mio - regla;
  $("veredicto").textContent = partida.regla[2].every((i) => elegidos.has(i))
    ? "Elegiste lo mismo que la regla simple: los distritos con más casos recientes."
    : suma([...elegidos].map(recientes)) === suma(partida.regla[2].map(recientes))
      ? "Elegiste como la regla simple, salvo en los empates: ella los resuelve con los casos del último año."
    : dif === 0 ? "Empataste con la regla simple: elegir los distritos con más casos recientes."
    : dif > 0 ? `Superaste por ${numero(dif)} casos a la regla simple: elegir los distritos con más casos recientes.`
    : `La regla simple captó ${numero(-dif)} casos más que tú. Solo elige los distritos con más casos recientes.`;

  $("barras").replaceChildren(
    fila("Tú", mio, true),
    fila("Regla simple", regla),
    ...($("rapido").checked ? [fila("Regla simple, con datos una semana antes", rapida)] : []),
    fila("Elección perfecta, conociendo el futuro", captados(partida.ideal)),
  );
  $("rapido-texto").textContent = textoRapido(regla, rapida)
    + (partida.sin_limite ? ` Esta partida no incluye ${numero(partida.sin_limite)} casos de un distrito nuevo, sin límite en el mapa.` : "");

  const interes = [...new Set([...partida.ideal, ...elegidos, ...partida.regla[2]])].sort((a, b) => partida.despues[b] - partida.despues[a]);
  $("filas").replaceChildren(...interes.map((i) => el("tr", "", el("td", "", etiqueta(i)), el("td", "", numero(partida.despues[i])),
    el("td", "", elegidos.has(i) ? "Sí" : "–"), el("td", "", partida.regla[2].includes(i) ? "Sí" : "–"))));
}
