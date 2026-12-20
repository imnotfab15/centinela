import { $, Mapa, barra, cargar, el, globo, leyenda, numero, sinGlobo, suma } from "./comun.js";

const CORTES = [1, 10, 100, 1000];

export async function iniciar() {
  const datos = await cargar("panorama");
  const { anos, nacional, departamentos, distritos } = datos;
  const total = suma(nacional);
  const nombreDep = new Map(departamentos.map((d) => [d.id, d.nombre]));
  let k = anos.indexOf(2023);

  $("k-casos").textContent = numero(total);
  $("k-distritos").textContent = numero(datos.distritos_con_casos);
  $("k-parte").textContent =
    `${((100 * (nacional[anos.indexOf(2023)] + nacional[anos.indexOf(2024)])) / total).toFixed(1)} %`;
  $("p-nota").textContent =
    `${datos.sin_limite.distritos} distritos nuevos no figuran en el mapa (${numero(datos.sin_limite.casos)} casos en total), pero sí en las cifras.`;

  const casos = (i) => distritos[i].casos?.[k] ?? 0;
  const mapa = new Mapa("p-mapa", {
    detalle: (i) => [`${numero(casos(i))} casos`, `${distritos[i].nombre}, ${nombreDep.get(distritos[i].dep) ?? ""} (${anos[k]})`],
  });
  mapa.dibujar(datos);
  leyenda("p-leyenda", CORTES);

  const maximo = Math.max(...nacional);
  const botones = anos.map((ano, i) => {
    const relleno = el("i");
    relleno.style.height = `calc(${nacional[i] / maximo} * (100% - 20px))`;
    const b = el("button", "", relleno, ...(ano % 5 === 0 ? [el("span", "", `${ano}`)] : []));
    b.type = "button";
    b.setAttribute("aria-label", `${ano}: ${numero(nacional[i])} casos`);
    b.addEventListener("click", () => ir(i));
    b.addEventListener("pointermove", (e) => globo(e, `${numero(nacional[i])} casos`, `${ano}`));
    b.addEventListener("pointerleave", sinGlobo);
    return b;
  });
  $("anos").replaceChildren(...botones);

  function ir(i) {
    k = i;
    $("ano").textContent = anos[k];
    $("ano-total").textContent = `${anos[k]}: ${numero(nacional[k])}`;
    $("ano-menos").disabled = k === 0;
    $("ano-mas").disabled = k === anos.length - 1;
    botones.forEach((b, j) => b.setAttribute("aria-pressed", j === k));
    mapa.pintar(distritos.map((_, j) => casos(j)), CORTES);
    $("dep-titulo").textContent = `Departamentos con más casos en ${anos[k]}`;
    const orden = [...departamentos].sort((a, b) => b.casos[k] - a.casos[k]).slice(0, 5);
    $("ranking").replaceChildren(...orden.map((d) =>
      barra("li", d.nombre, numero(d.casos[k]), (100 * d.casos[k]) / orden[0].casos[k])));
  }
  $("ano-menos").addEventListener("click", () => ir(k - 1));
  $("ano-mas").addEventListener("click", () => ir(k + 1));
  ir(k);
}
