// Ajusta el motor a brotes reales y mide qué tan bien los reproduce.
import { readFileSync } from "node:fs";
import { crear, red, simular } from "../web/js/motor/distritos.js";

const LIMITES = {
  registro: [0.05, 0.3], efectoLluvia: [0, 20], diasLluvia: [5, 60], movilidad: [0.001, 0.2],
};
const CRIADEROS = [0.02, 200];
const CORRECCION = [0, 6];
const entre = (x, [a, b]) => Math.min(b, Math.max(a, x));

export function cargar(region, ano, { climaConstante = false } = {}) {
  const datos = JSON.parse(readFileSync(new URL(`../data/processed/escenarios/${region}.json`, import.meta.url)));
  const inicio = datos.semanas.findIndex((s) => s.ano === ano && s.semana === 1);
  const semanas = datos.semanas.filter((s) => s.ano === ano).length;
  const plano = (x) => {
    const m = x.slice(inicio, inicio + semanas).reduce((a, b) => a + b, 0) / semanas;
    return x.map(() => m);
  };
  const distritos = datos.distritos.map((d) => ({
    ...d,
    habitantes: d.poblacion[ano],
    criaderos: 1,
    correccion: 0,
    temperatura: climaConstante ? plano(d.temperatura) : d.temperatura,
    lluvia: climaConstante ? plano(d.lluvia) : d.lluvia,
  }));
  return { region, ano, inicio, semanas, distritos, w: red(distritos), celdas: datos.celdas };
}

export function correr(e, comunes, semanas = e.semanas) {
  return simular(crear(e.distritos, e.inicio, comunes, {}, e.w), semanas);
}

// La raíz cuadrada evita que la semana del pico pese más que todo el resto.
function errores(e, salida) {
  return e.distritos.map((d, i) => {
    let t = 0;
    for (let k = 0; k < e.semanas; k++) {
      t += (Math.sqrt(d.casos[e.inicio + k]) - Math.sqrt(salida[k][i])) ** 2;
    }
    return t;
  });
}
const suma = (v) => v.reduce((a, b) => a + b, 0);

/** Primera búsqueda: recorre todo el rango de criaderos para no quedarse corto. */
export function explorar(e, comunes) {
  const mejor = e.distritos.map(() => [Infinity, 1, 0]);
  for (const correccion of [0, 2, 4, 6]) {
    const porCelda = [];
    for (let x = Math.log(CRIADEROS[0]); x <= Math.log(CRIADEROS[1]) + 0.01; x += 0.66) {
      e.distritos.forEach((d) => { d.criaderos = Math.exp(x); if (!d.con_estacion) d.correccion = correccion; });
      porCelda.push([Math.exp(x), errores(e, correr(e, comunes))]);
    }
    // La corrección se elige por celda: se compara la suma de sus distritos.
    const propio = e.distritos.map((_, i) => porCelda.reduce((m, [k, c]) => (c[i] < m[0] ? [c[i], k] : m), [Infinity, 1]));
    const costo = Array(e.celdas).fill(0);
    e.distritos.forEach((d, i) => { costo[d.celda] += propio[i][0]; });
    e.distritos.forEach((d, i) => { if (costo[d.celda] < mejor[i][0]) mejor[i] = [costo[d.celda], propio[i][1], correccion]; });
  }
  e.distritos.forEach((d, i) => { d.criaderos = mejor[i][1]; if (!d.con_estacion) d.correccion = mejor[i][2]; });
}

/** Ajusta criaderos (por distrito) y corrección de temperatura (por celda). */
export function ajustarLocales(e, comunes, rondas, ancho = 1) {
  let base = errores(e, correr(e, comunes));
  for (let r = 0; r < rondas; r++) {
    const paso = ancho * 0.6 ** r;
    const k0 = e.distritos.map((d) => d.criaderos);
    const mejorK = [...k0];
    const costoK = [...base];
    for (const f of [-1, -0.5, -0.2, 0.2, 0.5, 1]) {
      e.distritos.forEach((d, i) => { d.criaderos = entre(k0[i] * Math.exp(f * paso), CRIADEROS); });
      errores(e, correr(e, comunes)).forEach((c, i) => {
        if (c < costoK[i]) { costoK[i] = c; mejorK[i] = e.distritos[i].criaderos; }
      });
    }
    e.distritos.forEach((d, i) => { d.criaderos = mejorK[i]; });
    base = errores(e, correr(e, comunes));

    // Al cambiar la temperatura también cambia la cantidad de criaderos que mejor encaja.
    const t0 = e.distritos.map((d) => d.correccion);
    const kBase = e.distritos.map((d) => d.criaderos);
    const porCelda = (v) => {
      const s = Array(e.celdas).fill(0);
      e.distritos.forEach((d, i) => { s[d.celda] += v[i]; });
      return s;
    };
    const costoT = porCelda(base);
    const mejorT = e.distritos.map((_, i) => [t0[i], kBase[i]]);
    for (const dt of [-2, -0.7, 0.7, 2]) {
      for (const f of [-0.5, 0, 0.5]) {
        e.distritos.forEach((d, i) => {
          if (d.con_estacion) return;
          d.correccion = entre(t0[i] + dt * paso, CORRECCION);
          d.criaderos = entre(kBase[i] * Math.exp(f * paso), CRIADEROS);
        });
        const c = porCelda(errores(e, correr(e, comunes)));
        e.distritos.forEach((d, i) => {
          if (!d.con_estacion && c[d.celda] < costoT[d.celda]) mejorT[i] = [d.correccion, d.criaderos];
        });
        c.forEach((x, j) => { if (x < costoT[j]) costoT[j] = x; });
      }
    }
    e.distritos.forEach((d, i) => { [d.correccion, d.criaderos] = mejorT[i]; });
    base = errores(e, correr(e, comunes));
  }
  return suma(base);
}

const guardar = (e) => e.distritos.map((d) => [d.criaderos, d.correccion]);
const reponer = (e, g) => e.distritos.forEach((d, i) => { [d.criaderos, d.correccion] = g[i]; });

/** Busca los valores comunes probando pasos cada vez más cortos. */
export function ajustarTodo(e, inicial, segundos, fijo = {}) {
  const fin = Date.now() + segundos * 1000;
  let comunes = { ...inicial, ...fijo };
  explorar(e, comunes);
  let costo = ajustarLocales(e, comunes, 5, 0.8);
  let locales = guardar(e);
  let paso = 0.5;
  while (paso > 0.04 && Date.now() < fin) {
    let mejoro = false;
    for (const nombre of Object.keys(LIMITES)) {
      if (nombre in fijo) continue;
      for (const signo of [1, -1]) {
        if (Date.now() > fin) break;
        const prueba = { ...comunes };
        prueba[nombre] = entre((prueba[nombre] || 0.05) * Math.exp(signo * paso), LIMITES[nombre]);
        if (prueba[nombre] === comunes[nombre]) continue;
        reponer(e, locales);
        const c = ajustarLocales(e, prueba, 2, 0.5);
        if (c < costo) { costo = c; comunes = prueba; locales = guardar(e); mejoro = true; break; }
      }
    }
    if (!mejoro) paso /= 2;
  }
  reponer(e, locales);
  costo = ajustarLocales(e, comunes, 4, 0.4);
  return { comunes, costo };
}

const pico = (v) => v.indexOf(Math.max(...v));

export function medir(e, salida) {
  const real = Array.from({ length: e.semanas }, (_, k) => suma(e.distritos.map((d) => d.casos[e.inicio + k])));
  const sim = salida.slice(0, e.semanas).map((x) => suma([...x]));
  const media = suma(real) / real.length;
  const nse = 1 - suma(real.map((r, k) => (r - sim[k]) ** 2)) / suma(real.map((r) => (r - media) ** 2));
  const principales = e.distritos
    .map((d, i) => {
      const r = d.casos.slice(e.inicio, e.inicio + e.semanas);
      const m = salida.slice(0, e.semanas).map((x) => x[i]);
      return { nombre: d.nombre, real: suma(r), sim: Math.round(suma(m)), picoReal: pico(r) + 1, picoSim: pico(m) + 1 };
    })
    .sort((a, b) => b.real - a.real)
    .slice(0, 10);
  return {
    total: [suma(real), Math.round(suma(sim))], errorTotal: suma(sim) / suma(real) - 1,
    pico: [pico(real) + 1, pico(sim) + 1], errorAltura: Math.max(...sim) / Math.max(...real) - 1,
    nse, principales, real, sim: sim.map(Math.round),
  };
}

export const cumple = (m) => Math.abs(m.errorTotal) <= 0.15 && Math.abs(m.pico[1] - m.pico[0]) <= 2
  && Math.abs(m.errorAltura) <= 0.25 && m.nse >= 0.8;
