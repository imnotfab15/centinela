// Cómo cambia Aedes aegypti (y el dengue dentro de él) con la temperatura.
// Curvas y valores medios: Mordecai et al. 2017, anexo S2, tabla B.
// https://doi.org/10.1371/journal.pntd.0005568

export const RASGOS = {
  picaduras:     { forma: "briere",     c: 2.02e-4, min: 13.35, max: 40.08 }, // por día
  huevos:        { forma: "briere",     c: 8.56e-3, min: 14.58, max: 34.61 }, // por hembra y día
  llegaAdulto:   { forma: "cuadratica", c: 5.99e-3, min: 13.56, max: 38.29 }, // probabilidad
  desarrollo:    { forma: "briere",     c: 7.86e-5, min: 11.36, max: 39.17 }, // 1/días
  vida:          { forma: "cuadratica", c: 0.148,   min: 9.16,  max: 37.73 }, // días, en laboratorio
  contagiaA:     { forma: "briere",     c: 8.49e-4, min: 17.05, max: 35.83 }, // mosquito -> persona
  seContagia:    { forma: "briere",     c: 4.91e-4, min: 12.22, max: 37.46 }, // persona -> mosquito
  virus:         { forma: "briere",     c: 6.65e-5, min: 10.68, max: 45.90 }, // 1/días hasta ser infeccioso
};

const PROBABILIDADES = new Set(["llegaAdulto", "contagiaA", "seContagia"]);

export function rasgo(nombre, t) {
  const { forma, c, min, max } = RASGOS[nombre];
  if (t <= min || t >= max) return 0;
  const y = forma === "briere"
    ? c * t * (t - min) * Math.sqrt(max - t)
    : c * (t - min) * (max - t);
  return PROBABILIDADES.has(nombre) ? Math.min(1, y) : y;
}

// Muertes que no ocurren en el laboratorio (depredadores, manotazos, sequedad).
// Lleva la supervivencia diaria a 28 °C hasta 0.93, el valor medido en la calle.
const SUPERVIVENCIA_CALLE = 0.93;
export const MUERTE_CALLE = -Math.log(SUPERVIVENCIA_CALLE) - 1 / rasgo("vida", 28);

const PASO = 0.1;
const T_MIN = 5;
const T_MAX = 45;

function calcular(t) {
  const desarrollo = rasgo("desarrollo", t);
  const llega = rasgo("llegaAdulto", t);
  return {
    picaduras: rasgo("picaduras", t),
    huevos: rasgo("huevos", t),
    desarrollo,
    // Tasa de muerte de las crías que da la supervivencia medida.
    muerteCria: llega > 0.01 ? desarrollo * (1 / llega - 1) : 0.5,
    muerteAdulto: 1 / Math.max(1, rasgo("vida", t)) + MUERTE_CALLE,
    contagiaA: rasgo("contagiaA", t),
    seContagia: rasgo("seContagia", t),
    virus: rasgo("virus", t),
  };
}

const TABLA = Array.from({ length: Math.round((T_MAX - T_MIN) / PASO) + 1 }, (_, i) =>
  calcular(T_MIN + i * PASO));

/** Tasas diarias a una temperatura, redondeada a 0.1 °C. */
export function tasas(t) {
  const i = Math.round((Math.min(T_MAX, Math.max(T_MIN, t)) - T_MIN) / PASO);
  return TABLA[i];
}

/** Capacidad relativa de transmisión de una población estable de mosquitos. */
export function transmision(t) {
  const x = calcular(t);
  if (!x.virus || !x.desarrollo) return 0;
  const adultos = x.huevos * rasgo("llegaAdulto", t) * x.desarrollo / x.muerteAdulto ** 2;
  return Math.sqrt(
    (x.picaduras ** 2 * x.contagiaA * x.seContagia * Math.exp(-x.muerteAdulto / x.virus) * adultos)
      / x.muerteAdulto,
  );
}
