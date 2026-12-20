import { $, cargar, el, globo, signo, sinGlobo, suma, svg } from "./comun.js";

const media = (lista) => suma(lista) / lista.length;

export async function iniciar() {
  const { anos } = await cargar("hallazgos");
  const desarrollo = anos.filter((a) => a.grupo === "desarrollo");
  $("h-rapida").textContent = signo(media(desarrollo.map((a) => a.rapida - a.regla)));
  $("h-modelo").textContent = signo(media(desarrollo.map((a) => a.modelo - a.regla)));
  $("h-regla").textContent = `${media(desarrollo.map((a) => a.regla)).toFixed(1)} %`;
  $("h-ideal").textContent = `${media(desarrollo.map((a) => a.ideal)).toFixed(1)} %`;

  const gana = anos.filter((a) => a.rapida > a.modelo).length;
  $("h-resumen").textContent =
    `Los datos más rápidos superaron al modelo en ${gana} de ${anos.length} años, casi siempre por poco. En 2018 casi no hubo diferencia.`;
  $("h-filas").replaceChildren(...anos.map((a) => el("tr", "", el("td", "", `${a.ano}${a.grupo === "prueba" ? " (prueba final)" : ""}`),
    ...["regla", "modelo", "rapida", "ideal"].map((c) => el("td", "", `${a[c].toFixed(1)} %`)))));
  grafico(anos);
}

function grafico(anos) {
  const [ancho, alto, arriba, abajo] = [900, 300, 34, 48];
  const [maximo, minimo] = [3.6, -1.1];
  const y = (v) => arriba + ((maximo - v) / (maximo - minimo)) * (alto - arriba - abajo);
  const paso = ancho / anos.length;
  const grueso = 24;
  const raiz = $("h-grafico");
  raiz.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);

  const primera = anos.findIndex((a) => a.grupo === "prueba");
  raiz.append(
    svg("rect", { class: "zona", x: primera * paso, y: 0, width: ancho - primera * paso, height: alto, rx: 14 }),
    svg("text", { x: (primera + (anos.length - primera) / 2) * paso, y: 18, "text-anchor": "middle" }, "Prueba final"),
  );
  anos.forEach((a, i) => {
    const centro = (i + 0.5) * paso;
    [["rapida", "lima", "Datos una semana antes", -grueso - 1], ["modelo", "lila", "Mejor modelo", 1]].forEach(([clave, color, nombre, dx]) => {
      const v = a[clave] - a.regla;
      const x = centro + dx;
      const largo = Math.max(1.5, Math.abs(y(v) - y(0)));
      const r = Math.min(4, largo);
      // Solo se redondea el extremo del dato, no la base.
      const [base, punta, s] = v >= 0 ? [y(0), y(0) - largo, 1] : [y(0), y(0) + largo, -1];
      raiz.append(
        svg("path", {
          d: `M${x},${base}V${punta + s * r}Q${x},${punta} ${x + r},${punta}H${x + grueso - r}Q${x + grueso},${punta} ${x + grueso},${punta + s * r}V${base}Z`,
          style: `fill: var(--${color}-fuerte)`,
        }),
        svg("text", { class: "valor", x: x + grueso / 2, y: v >= 0 ? punta - 5 : punta + 14, "text-anchor": "middle" }, signo(v)),
      );
      const zona = svg("rect", { x, y: arriba - 12, width: grueso, height: alto - arriba - abajo + 24, fill: "transparent" });
      zona.addEventListener("pointermove", (e) => globo(e, `${signo(v, 2)} puntos`, `${nombre}, ${a.ano}`));
      zona.addEventListener("pointerleave", sinGlobo);
      raiz.append(zona);
    });
    raiz.append(svg("text", { x: centro, y: alto - 12, "text-anchor": "middle" }, a.ano));
  });
  raiz.append(svg("line", { class: "cero", x1: 0, x2: ancho, y1: y(0), y2: y(0) }));
}
