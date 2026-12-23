// Ejecuta las pruebas de docs/simulacion.md. Cada una corre por separado:
//   node calibracion/calibrar.js real            pruebas A, B y C
//   node calibracion/calibrar.js clima           prueba D
//   node calibracion/calibrar.js registro=0.13   A y B con ese registro fijo
import { writeFileSync } from "node:fs";
import { COMUNES } from "../web/js/motor/distritos.js";
import { ajustarLocales, ajustarTodo, cargar, correr, cumple, explorar, medir } from "./ajuste.js";

const modo = process.argv[2] || "real";
const segundos = Number(process.argv[3] || 25);
const climaConstante = modo === "clima";
const fijo = modo.startsWith("registro=") ? { registro: Number(modo.split("=")[1]) } : {};

const pct = (x) => `${x >= 0 ? "+" : ""}${(100 * x).toFixed(1)} %`;
const linea = (n, m) => console.log(
  `${n}: total ${m.total.join(" → ")} (${pct(m.errorTotal)}) | pico ${m.pico.join(" → ")} | altura ${pct(m.errorAltura)} | eficiencia ${m.nse.toFixed(3)}`,
  cumple(m) ? "| CUMPLE" : "| no cumple",
);
const local = (e) => e.distritos.map((d) => ({
  ubigeo: d.ubigeo, criaderos: d.criaderos, correccion: d.correccion, con_estacion: d.con_estacion,
}));

function trasladar(region, ano, comunes) {
  const e = cargar(region, ano, { climaConstante });
  explorar(e, comunes);
  ajustarLocales(e, comunes, 5, 0.8);
  return e;
}

const a = cargar("piura", 2023, { climaConstante });
const { comunes } = ajustarTodo(a, COMUNES, segundos, fijo);
const b = trasladar("ica", 2024, comunes);
const res = { comunes, A: medir(a, correr(a, comunes)), B: medir(b, correr(b, comunes)), piura: local(a), ica: local(b) };
console.log(`[${modo}]`, JSON.stringify(comunes, (_, v) => (typeof v === "number" ? +v.toFixed(3) : v)));
linea("  Piura 2023", res.A);
linea("  Ica 2024", res.B);

if (modo === "real") {
  const c = trasladar("ica", 2023, comunes);
  const larga = correr(c, comunes, c.semanas + 52);
  const siguiente = { ...c, ano: 2024, inicio: c.inicio + c.semanas, semanas: 52 };
  res.C = medir(siguiente, larga.slice(c.semanas));
  res.repetir = medir(siguiente, Array.from({ length: 52 }, (_, k) => c.distritos.map((d) => d.casos[c.inicio + k])));
  linea("  C ajuste 2023", medir(c, larga));
  linea("  C 2024 sin tocar", res.C);
  linea("  C repetir 2023", res.repetir);
}
writeFileSync(new URL(`../data/processed/calibracion-${modo.replace("=", "-")}.json`, import.meta.url), JSON.stringify(res));
