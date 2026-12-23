import assert from "node:assert/strict";
import test from "node:test";
import { rasgo, tasas, transmision } from "../web/js/motor/biologia.js";
import { adultos, avanzar, crear, fumigar, red, simular } from "../web/js/motor/distritos.js";

const SEMANAS = 160;
const lugar = (extra = {}) => ({
  habitantes: 100_000, lat: -13.4, lon: -76.1, criaderos: 3, correccion: 0,
  temperatura: Array(SEMANAS).fill(27), lluvia: Array(SEMANAS).fill(0),
  casos: Array(SEMANAS).fill(0).map((_, k) => (k >= 104 && k < 108 ? 5 : 0)), ...extra,
});
const correr = (d, semanas = 40, comunes) => simular(crear(d, 108, comunes), semanas);
const total = (r, i = 0) => r.reduce((a, x) => a + x[i], 0);

test("la transmisión tiene su máximo cerca de 29 °C y se apaga con frío y calor extremos", () => {
  let mejor = 0;
  for (let t = 10; t < 42; t += 0.1) if (transmision(t) > transmision(mejor)) mejor = t;
  assert.ok(Math.abs(mejor - 29.1) < 1, `máximo en ${mejor}`);
  assert.equal(transmision(16), 0);
  assert.equal(transmision(35), 0);
});

test("los rasgos son cero fuera de sus límites y las probabilidades no pasan de 1", () => {
  for (let t = -5; t < 60; t += 0.5) {
    for (const r of ["llegaAdulto", "contagiaA", "seContagia"]) {
      const v = rasgo(r, t);
      assert.ok(v >= 0 && v <= 1);
    }
  }
  assert.equal(rasgo("huevos", 10), 0);
});

test("a 28 °C un mosquito sobrevive cada día con probabilidad 0.93", () => {
  assert.ok(Math.abs(Math.exp(-tasas(28).muerteAdulto) - 0.93) < 1e-3);
});

test("nadie aparece ni desaparece: la población se conserva", () => {
  const s = crear([lugar(), lugar({ lat: -13.6, habitantes: 40_000 })], 108);
  for (let d = 0; d < 400; d++) avanzar(s);
  for (let i = 0; i < 2; i++) {
    const n = s.S[i] + s.E[i] + s.I[i] + s.R[i];
    assert.ok(Math.abs(n - s.distritos[i].habitantes) < 1e-6 * n);
    for (const x of [s.S, s.E, s.I, s.R, s.cria, s.sanas, s.infecciosas]) assert.ok(x[i] >= 0);
  }
});

test("sin mosquitos o con frío no hay brote; con calor sí", () => {
  const calor = total(correr([lugar()]));
  assert.ok(calor > 1000, `calor ${calor}`);
  assert.ok(total(correr([lugar({ criaderos: 0 })])) < 60);
  assert.ok(total(correr([lugar({ temperatura: Array(SEMANAS).fill(17) })])) < 60);
});

test("sin casos iniciales ni llegadas el distrito aislado queda en cero", () => {
  assert.equal(total(correr([lugar({ casos: Array(SEMANAS).fill(0) })], 40, { llegadas: 0 })), 0);
});

test("el brote llega a un vecino sin casos solo si hay movilidad", () => {
  const dos = () => [lugar(), lugar({ lat: -13.5, casos: Array(SEMANAS).fill(0) })];
  assert.ok(total(correr(dos(), 40, { llegadas: 0 }), 1) > 100);
  assert.equal(total(correr(dos(), 40, { movilidad: 0, llegadas: 0 }), 1), 0);
});

test("la lluvia aumenta los mosquitos", () => {
  const seco = crear([lugar()], 108);
  const lluvioso = crear([lugar({ lluvia: Array(SEMANAS).fill(60) })], 108);
  assert.ok(adultos(lluvioso, 0) > 1.5 * adultos(seco, 0));
});

test("los casos posteriores al inicio no influyen (sin fuga de información)", () => {
  const casos = lugar().casos.map((c, k) => (k >= 108 ? 9999 : c));
  assert.deepEqual(correr([lugar()]), correr([lugar({ casos })]));
});

test("E: fumigar baja los adultos 60 % y en 5 semanas vuelven al 90 % o más", () => {
  const s = crear([lugar({ casos: Array(SEMANAS).fill(0) })], 108);
  const antes = adultos(s, 0);
  fumigar(s, 0, 1);
  assert.ok(Math.abs(adultos(s, 0) / antes - 0.4) < 1e-9);
  for (let d = 0; d < 35; d++) avanzar(s);
  assert.ok(adultos(s, 0) / antes >= 0.9, `${adultos(s, 0) / antes}`);
});

test("fumigar cada dos semanas o eliminar criaderos reduce el brote", () => {
  const libre = total(correr([lugar()]));
  const fumigado = total(simular(crear([lugar()], 108), 40, (s, k) => { if (k % 2 === 0) fumigar(s, 0, 1); }));
  const limpio = total(simular(crear([lugar()], 108), 40, (s) => { s.limpio[0] = 0.7; }));
  assert.ok(fumigado < libre && limpio < libre, `${libre} ${fumigado} ${limpio}`);
});

test("solo se contagia la parte expuesta del distrito", () => {
  const s = crear([lugar({ expuestos: 0.3 })], 108);
  for (let d = 0; d < 300; d++) avanzar(s);
  assert.ok(Math.abs(s.S[0] + s.E[0] + s.I[0] + s.R[0] - 30_000) < 1e-3);
});

test("los pesos de viaje suman 1 y favorecen lo cercano", () => {
  const w = red([lugar(), lugar({ lat: -13.5 }), lugar({ lat: -15 })]);
  assert.ok(Math.abs(w[1] + w[2] - 1) < 1e-12);
  assert.ok(w[1] > w[2]);
});
