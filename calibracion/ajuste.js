// Ajusta el motor a varios años reales y mide qué tan bien los reproduce.
import { readFileSync } from "node:fs";
import { crear, red, simular } from "../web/js/motor/distritos.js";

const LIMITES = {
  registro: [0.05, 0.3], efectoLluvia: [0.05, 20], diasLluvia: [5, 60], movilidad: [0.001, 0.2], llegadas: [0.01, 5],
};
const CRIADEROS = [0.02, 200];
const CORRECCION = [0, 6];
const EXPUESTOS = [0.02, 1];
const MINIMO_CASOS = 20; // distritos con menos casos en los años de ajuste no se modelan
const entre = (x, [a, b]) => Math.min(b, Math.max(a, x));
const suma = (v) => v.reduce((a, b) => a + b, 0);

/** Deja listos los años de ajuste. Los distritos se eligen solo con esos años. */
export function cargar(region, anos, { climaConstante = false } = {}) {
  const datos = JSON.parse(readFileSync(new URL(`../data/processed/escenarios/${region}.json`, import.meta.url)));
  const inicio = datos.semanas.findIndex((s) => s.ano === anos[0] && s.semana === 1);
  const semanas = datos.semanas.filter((s) => anos.includes(s.ano)).length;
  const tramo = (x) => x.slice(inicio, inicio + semanas);
  const plano = (x) => { const m = suma(tramo(x)) / semanas; return x.map(() => m); };
  const distritos = datos.distritos
    .filter((d) => suma(tramo(d.casos)) >= MINIMO_CASOS)
    .map((d) => ({
      ...d,
      habitantes: d.poblacion[anos.at(-1)],
      criaderos: 1, correccion: 0, expuestos: 1,
      temperatura: climaConstante ? plano(d.temperatura) : d.temperatura,
      lluvia: climaConstante ? plano(d.lluvia) : d.lluvia,
    }));
  const real = datos.semanas.map((_, k) => suma(datos.distritos.map((d) => d.casos[k])));
  return { region, calendario: datos.semanas, inicio, semanas, distritos, w: red(distritos), celdas: datos.celdas, real };
}

export const correr = (e, comunes, semanas = e.semanas) =>
  simular(crear(e.distritos, e.inicio, comunes, {}, e.w), semanas);

// La raíz cuadrada evita que la semana del pico pese más que todo el resto.
function errores(e, comunes) {
  const salida = correr(e, comunes);
  return e.distritos.map((d, i) => {
    let t = 0;
    for (let k = 0; k < e.semanas; k++) t += (Math.sqrt(d.casos[e.inicio + k]) - Math.sqrt(salida[k][i])) ** 2;
    return t;
  });
}

const LOCALES = ["criaderos", "correccion", "expuestos"];
export const guardar = (e) => e.distritos.map((d) => LOCALES.map((x) => d[x]));
export const reponer = (e, g) => e.distritos.forEach((d, i) => LOCALES.forEach((x, j) => { d[x] = g[i][j]; }));

function porCelda(e, v) {
  const s = Array(e.celdas).fill(0);
  e.distritos.forEach((d, i) => { s[d.celda] += v[i]; });
  return s;
}

/** Recorre todo el rango de los valores locales para no quedarse corto. */
function explorar(e, comunes, zonas) {
  const mejor = e.distritos.map(() => [Infinity]);
  for (const correccion of [0, 2, 4, 6]) {
    const propio = e.distritos.map(() => [Infinity]);
    for (const expuestos of zonas ? [0.1, 0.25, 0.5, 1] : [1]) {
      for (let x = Math.log(CRIADEROS[0]); x <= Math.log(CRIADEROS[1]) + 0.01; x += 0.77) {
        e.distritos.forEach((d) => { d.criaderos = Math.exp(x); d.expuestos = expuestos; if (!d.con_estacion) d.correccion = correccion; });
        const g = guardar(e);
        errores(e, comunes).forEach((c, i) => { if (c < propio[i][0]) propio[i] = [c, g[i]]; });
      }
    }
    const costo = porCelda(e, propio.map((x) => x[0]));
    e.distritos.forEach((d, i) => { if (costo[d.celda] < mejor[i][0]) mejor[i] = [costo[d.celda], propio[i][1]]; });
  }
  reponer(e, mejor.map((x) => x[1]));
}

function afinar(e, comunes, zonas, rondas, ancho) {
  let base = errores(e, comunes);
  const probar = (cambio, celda) => {
    // Todos los distritos prueban su cambio a la vez; cada uno conserva el mejor.
    const g0 = guardar(e);
    const mejor = g0.map((g) => g);
    const costo = celda ? porCelda(e, base) : [...base];
    for (const f of cambio) {
      reponer(e, g0);
      e.distritos.forEach(f);
      const g = guardar(e);
      const c = errores(e, comunes);
      const v = celda ? porCelda(e, c) : c;
      e.distritos.forEach((d, i) => { if (v[celda ? d.celda : i] < costo[celda ? d.celda : i]) mejor[i] = g[i]; });
      v.forEach((x, j) => { if (x < costo[j]) costo[j] = x; });
    }
    reponer(e, mejor);
    base = errores(e, comunes);
  };
  for (let r = 0; r < rondas; r++) {
    const p = ancho * 0.6 ** r;
    const k = (d, f) => { d.criaderos = entre(d.criaderos * Math.exp(f * p), CRIADEROS); };
    probar([-1, -0.4, 0.4, 1].map((f) => (d) => k(d, f)));
    if (zonas) {
      probar([[-1, 0], [-0.4, 0], [0.4, 0], [1, 0], [-0.6, 0.3], [0.6, -0.3]].map(([z, f]) => (d) => {
        d.expuestos = entre(d.expuestos * Math.exp(z * p), EXPUESTOS); k(d, f);
      }));
    }
    probar([-1.5, 1.5].flatMap((t) => [-0.6, 0, 0.6].map((f) => (d) => {
      if (!d.con_estacion) { d.correccion = entre(d.correccion + t * p, CORRECCION); k(d, f); }
    })), true);
  }
  return suma(base);
}

/** Ajusta solo los valores de cada lugar. */
export function ajustarLocales(e, comunes, zonas) {
  explorar(e, comunes, zonas);
  return afinar(e, comunes, zonas, 5, 0.6);
}

/** Ajusta también los valores comunes. Siempre hace los mismos pasos: el resultado se puede repetir. */
export function ajustarTodo(e, inicial, zonas) {
  let comunes = { ...inicial };
  let costo = ajustarLocales(e, comunes, zonas);
  let mejor = guardar(e);
  for (const paso of [1, 0.5, 0.5, 0.25]) {
    for (const nombre of Object.keys(LIMITES)) {
      if (zonas && nombre === "registro") continue;
      for (const signo of [1, -1]) {
        const prueba = { ...comunes, [nombre]: entre(comunes[nombre] * Math.exp(signo * paso), LIMITES[nombre]) };
        if (prueba[nombre] === comunes[nombre]) continue;
        reponer(e, mejor);
        const c = afinar(e, prueba, zonas, 1, 0.35);
        if (c < costo) { costo = c; comunes = prueba; mejor = guardar(e); break; }
      }
    }
  }
  reponer(e, mejor);
  afinar(e, comunes, zonas, 3, 0.25);
  return comunes;
}

const pico = (v) => v.indexOf(Math.max(...v)) + 1;
export function nse(real, sim) {
  const m = suma(real) / real.length;
  return 1 - suma(real.map((r, k) => (r - sim[k]) ** 2)) / suma(real.map((r) => (r - m) ** 2));
}

/** Compara un año: totales de toda la región, incluidos los distritos no modelados. */
export function medirAno(e, salida, ano) {
  const idx = e.calendario.flatMap((s, k) => (s.ano === ano ? [k] : []));
  const real = idx.map((k) => e.real[k]);
  const sim = idx.map((k) => suma([...salida[k - e.inicio]]));
  return {
    ano, total: [suma(real), Math.round(suma(sim))], error: suma(sim) / suma(real) - 1,
    pico: [pico(real), pico(sim)], altura: Math.max(...sim) / Math.max(...real) - 1, nse: nse(real, sim), real, sim,
  };
}
