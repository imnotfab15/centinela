// Motor de distritos: personas y mosquitos, día a día.
// No sabe nada de pantallas ni de archivos: recibe datos y devuelve números.
// El mismo código corre en el navegador, en las pruebas y en la calibración.

import { tasas } from "./biologia.js";

export const FIJOS = {
  diasIncubacion: 5.9, // Chan y Johansson 2012
  diasContagio: 5, // Nguyet et al. 2013
  etapasVirus: 3, // reparte la incubación del mosquito alrededor de su media
  semanasInmunidad: 104, // Reich et al. 2013: de 1 a 3 años. Después se pierde poco a poco
  lluviaMedia: 20, // mm por semana con la mitad del efecto máximo de la lluvia
  fumigacion: 0.6, // Gunning et al. 2018, Iquitos: 60 % menos adultos
  calentamiento: 120, // días previos para que los mosquitos lleguen a su nivel
};

export const COMUNES = {
  registro: 0.15, // fracción de infecciones que termina en el registro
  efectoLluvia: 2, // criaderos extra con lluvia muy alta
  diasLluvia: 14, // cuánto dura el agua acumulada
  movilidad: 0.02, // parte del contagio que ocurre en otros distritos
  llegadas: 0.5, // personas contagiosas de otra región, por cada 100 000 habitantes
};

const RADIO_TIERRA_KM = 6371;
const rad = (g) => (g * Math.PI) / 180;

function kilometros(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(h));
}

/** Pesos de viaje: más hacia distritos poblados y cercanos. Cada fila suma 1. */
export function red(distritos) {
  const n = distritos.length;
  const w = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    let suma = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const p = distritos[j].habitantes / (kilometros(distritos[i], distritos[j]) + 5) ** 2;
      w[i * n + j] = p;
      suma += p;
    }
    if (suma) for (let j = 0; j < n; j++) w[i * n + j] /= suma;
  }
  return w;
}

/**
 * Prepara un escenario.
 * distritos: [{ habitantes, lat, lon, temperatura[], lluvia[], casos[], criaderos, correccion, expuestos }]
 *   Las series son semanales. `criaderos` es la cantidad de crías que caben por persona.
 *   `expuestos` es la parte de los habitantes que vive donde circula el mosquito (1 si falta).
 * inicio: índice de la primera semana simulada. Solo se leen casos anteriores a ella.
 */
export function crear(distritos, inicio, comunes = {}, fijos = {}, w = red(distritos)) {
  const p = { ...FIJOS, ...COMUNES, ...fijos, ...comunes };
  const n = distritos.length;
  const nuevo = () => new Float64Array(n);
  const s = {
    n, p, w, distritos, inicio, dia: 0,
    N: Float64Array.from(distritos, (d) => Math.max(1, d.habitantes * (d.expuestos ?? 1))),
    S: nuevo(), E: nuevo(), I: nuevo(), R: nuevo(),
    cria: nuevo(), sanas: nuevo(), infecciosas: nuevo(),
    incubando: Array.from({ length: p.etapasVirus }, nuevo),
    agua: nuevo(), infectados: nuevo(),
    // Control: parte del distrito sin criaderos y muerte extra por fumigar.
    limpio: nuevo(),
    presionP: nuevo(), presionM: nuevo(), localP: nuevo(), localM: nuevo(),
  };

  for (let i = 0; i < n; i++) {
    const d = distritos[i];
    const previos = (semanas) => {
      let t = 0;
      for (let k = Math.max(0, inicio - semanas); k < inicio; k++) t += d.casos[k];
      return t;
    };
    const mes = previos(4) / p.registro / 28; // infecciones nuevas por día
    s.E[i] = mes * p.diasIncubacion;
    s.R[i] = Math.min(0.9 * s.N[i], previos(p.semanasInmunidad) / p.registro);
    s.cria[i] = s.N[i] * d.criaderos * 0.5;
    s.sanas[i] = s.N[i] * d.criaderos * 0.5;
  }

  // Antes de empezar, los mosquitos viven unos meses con el clima real y pican a
  // los enfermos que había en esas semanas: el brote no arranca con mosquitos sanos.
  s.dia = -Math.min(p.calentamiento, inicio * 7);
  while (s.dia < 0) {
    const semana = inicio + Math.floor(s.dia / 7);
    for (let i = 0; i < n; i++) s.I[i] = (distritos[i].casos[semana] / p.registro / 7) * p.diasContagio;
    riesgos(s);
    mosquitos(s);
  }
  for (let i = 0; i < n; i++) s.S[i] = Math.max(0, s.N[i] - s.E[i] - s.I[i] - s.R[i]);
  return s;
}

function clima(s, i) {
  const d = s.distritos[i];
  const x = s.inicio + (s.dia + 0.5) / 7 - 0.5; // el promedio semanal cae a mitad de semana
  const a = Math.min(d.temperatura.length - 1, Math.max(0, Math.floor(x)));
  const b = Math.min(d.temperatura.length - 1, a + 1);
  const f = Math.min(1, Math.max(0, x - a));
  const semana = Math.min(d.lluvia.length - 1, Math.max(0, s.inicio + Math.floor(s.dia / 7)));
  return {
    t: d.temperatura[a] * (1 - f) + d.temperatura[b] * f + (d.correccion || 0),
    lluvia: d.lluvia[semana],
  };
}

const parte = (tasa) => 1 - Math.exp(-tasa);

function mosquitos(s) {
  const { p, n } = s;
  for (let i = 0; i < n; i++) {
    const d = s.distritos[i];
    const { t, lluvia } = clima(s, i);
    const x = tasas(t);
    s.agua[i] += (lluvia - s.agua[i]) / p.diasLluvia;
    const lluviaRel = s.agua[i] / (s.agua[i] + p.lluviaMedia);
    const cupo = s.N[i] * d.criaderos * (1 + p.efectoLluvia * lluviaRel) * (1 - s.limpio[i]) + 1e-9;

    let infectadas = s.infecciosas[i];
    for (const etapa of s.incubando) infectadas += etapa[i];
    const puesta = x.huevos * (s.sanas[i] + infectadas);
    const nacen = s.cria[i] * parte(x.desarrollo);
    // Con las crías cerca del cupo sobreviven menos: el paso implícito evita oscilaciones.
    s.cria[i] = (s.cria[i] - nacen + puesta) / (1 + x.muerteCria + puesta / cupo);

    const viven = Math.exp(-x.muerteAdulto);
    const enferman = s.sanas[i] * parte(s.presionM[i]);
    s.sanas[i] = (s.sanas[i] - enferman) * viven + nacen / 2; // la mitad son hembras
    let entran = enferman;
    for (const etapa of s.incubando) {
      const salen = etapa[i] * parte(x.virus * p.etapasVirus);
      etapa[i] = (etapa[i] - salen) * viven + entran * viven;
      entran = salen;
    }
    s.infecciosas[i] = (s.infecciosas[i] + entran) * viven;
  }
  s.dia++;
}

/** Riesgo diario de contagio en cada distrito, para personas y para mosquitos. */
function riesgos(s) {
  const { p, n, w, presionP: enPersonas, presionM: enMosquitos, localP, localM } = s;
  for (let i = 0; i < n; i++) {
    const x = tasas(clima(s, i).t);
    const N = s.N[i];
    localP[i] = (x.picaduras * x.contagiaA * s.infecciosas[i]) / N;
    localM[i] = Math.min(1, s.I[i] / N + p.llegadas / 1e5);
    enMosquitos[i] = x.picaduras * x.seContagia;
  }
  for (let i = 0; i < n; i++) {
    let viajeP = 0;
    let viajeM = 0;
    for (let j = 0; j < n; j++) {
      const peso = w[i * n + j];
      if (peso) { viajeP += peso * localP[j]; viajeM += peso * localM[j]; }
    }
    enPersonas[i] = (1 - p.movilidad) * localP[i] + p.movilidad * viajeP;
    enMosquitos[i] *= (1 - p.movilidad) * localM[i] + p.movilidad * viajeM;
  }
}

/** Avanza un día. */
export function avanzar(s) {
  const { p, n } = s;
  riesgos(s);
  mosquitos(s);
  for (let i = 0; i < n; i++) {
    const contagio = s.S[i] * parte(s.presionP[i]);
    const enferman = s.E[i] * parte(1 / p.diasIncubacion);
    const sanan = s.I[i] * parte(1 / p.diasContagio);
    const olvidan = s.R[i] * parte(1 / (7 * p.semanasInmunidad));
    s.S[i] += olvidan - contagio;
    s.E[i] += contagio - enferman;
    s.I[i] += enferman - sanan;
    s.R[i] += sanan - olvidan;
    s.infectados[i] = enferman; // empiezan los síntomas o el contagio
  }
}

/** Fumiga una parte (0 a 1) de un distrito: baja los adultos, no las crías. */
export function fumigar(s, i, cobertura) {
  const quedan = 1 - s.p.fumigacion * cobertura;
  s.sanas[i] *= quedan;
  s.infecciosas[i] *= quedan;
  for (const etapa of s.incubando) etapa[i] *= quedan;
}

export function adultos(s, i) {
  let t = s.sanas[i] + s.infecciosas[i];
  for (const etapa of s.incubando) t += etapa[i];
  return t;
}

/** Simula varias semanas. Devuelve casos registrados por semana: [semana][distrito]. */
export function simular(s, semanas, cadaSemana) {
  const salida = [];
  for (let k = 0; k < semanas; k++) {
    if (cadaSemana) cadaSemana(s, k);
    const total = new Float64Array(s.n);
    for (let d = 0; d < 7; d++) {
      avanzar(s);
      for (let i = 0; i < s.n; i++) total[i] += s.infectados[i];
    }
    for (let i = 0; i < s.n; i++) total[i] *= s.p.registro;
    salida.push(total);
  }
  return salida;
}
