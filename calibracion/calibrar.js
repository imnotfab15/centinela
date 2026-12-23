// Pruebas A2, B2, C2 y D2 de docs/simulacion.md.
//   node calibracion/calibrar.js H1|H2 real|constante
import { writeFileSync } from "node:fs";
import { COMUNES } from "../web/js/motor/distritos.js";
import { ajustarLocales, ajustarTodo, cargar, correr, guardar, medirAno, nse } from "./ajuste.js";

const [, , hipotesis = "H1", clima = "real"] = process.argv;
const zonas = hipotesis === "H2";
const opciones = { climaConstante: clima === "constante" };
const pct = (x) => `${x >= 0 ? "+" : ""}${(100 * x).toFixed(0)} %`;
const texto = [];
const res = { hipotesis, clima };

const piura = cargar("piura", [2022, 2023], opciones);
const comunes = ajustarTodo(piura, COMUNES, zonas);
const ica = cargar("ica", [2022, 2023], opciones);
ajustarLocales(ica, comunes, zonas);
res.comunes = comunes;

for (const e of [piura, ica]) {
  const salida = correr(e, comunes, e.semanas + 52);
  const anos = [2022, 2023, 2024].map((a) => medirAno(e, salida, a));
  const unir = (c) => [...anos[0][c], ...anos[1][c]];
  const dos = nse(unir("real"), unir("sim"));
  const repetir = nse(anos[2].real, anos[1].real.slice(0, 52));
  res[e.region] = { anos, eficiencia: dos, repetir, ubigeos: e.distritos.map((d) => d.ubigeo), locales: guardar(e) };
  texto.push(`  ${e.region}: eficiencia 2022-2023 ${dos.toFixed(3)} (${e.distritos.length} distritos)`);
  for (const m of anos) {
    texto.push(`    ${m.ano}${m.ano === 2024 ? " SIN VER" : ""}: total ${m.total.join(" → ")} (${pct(m.error)}) | pico ${m.pico.join(" → ")} | altura ${pct(m.altura)} | eficiencia ${m.nse.toFixed(2)}${m.ano === 2024 ? ` (repetir 2023: ${repetir.toFixed(2)})` : ""}`);
  }
}
console.log(`[${hipotesis}, clima ${clima}] ${JSON.stringify(comunes, (_, v) => (typeof v === "number" ? +v.toFixed(3) : v))}\n${texto.join("\n")}`);
writeFileSync(new URL(`../data/processed/calibracion-${hipotesis}-${clima}.json`, import.meta.url), JSON.stringify(res));
