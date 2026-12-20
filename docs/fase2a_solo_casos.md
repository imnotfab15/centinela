# Fase 2a: modelos que usan solo los casos

**Resultado: el ML mejora a la regla simple, pero todavía no lo suficiente.** El mejor candidato gana +1.0 punto en promedio; la meta es +3. El criterio se juzga al cerrar la fase 2, después de probar vecinos, clima y El Niño.

Los años 2024 y 2025 siguen sin evaluarse.

## Captura@20 (retraso de 2 semanas)

| Año | R1 (regla) | M1 regresión | M2a LightGBM sobre R1 | M2b LightGBM directo | Lista ideal |
|---|---:|---:|---:|---:|---:|
| 2016 | 52.9 | 54.2 | 52.5 | 53.7 | 71.6 |
| 2017 | 72.6 | 71.7 | 74.2 | 74.1 | 79.6 |
| 2018 | 72.6 | 71.5 | 71.5 | 70.8 | 85.4 |
| 2019 | 75.4 | 77.4 | 76.9 | 76.8 | 86.6 |
| 2022 | 45.0 | 47.2 | 46.9 | 48.3 | 53.8 |
| **Media** | **63.7** | **64.4** | **64.4** | **64.7** | **75.4** |
| Gana a R1 | – | 3 de 5 | 3 de 5 | **4 de 5** | – |

**Años de estrés** (no se usan para elegir):

| Año | R1 | M1 | M2a | M2b | Lista ideal |
|---|---:|---:|---:|---:|---:|
| 2020 | 62.2 | 64.1 | 64.7 | 64.6 | 74.2 |
| 2021 | 44.4 | 46.7 | 45.8 | 45.6 | 57.1 |
| 2023 | 42.4 | 44.7 | 44.1 | 43.6 | 51.5 |

## ¿Es una mejora real?

| Modelo | Desarrollo | Intervalo del 90 % | Estrés | Intervalo del 90 % |
|---|---:|---|---:|---|
| M1 | +0.65 | +0.04 a +1.43 | +2.18 | +1.31 a +3.11 |
| M2a | +0.71 | −0.01 a +1.44 | +1.87 | +0.96 a +2.92 |
| M2b | +1.02 | +0.14 a +1.82 | +1.60 | +0.64 a +2.72 |

Probablemente sí, aunque es pequeña. Dos cautelas: el intervalo refleja la variación entre periodos, no entre años, y elegir el mejor de tres candidatos infla un poco su resultado.

La regresión rinde casi igual que LightGBM: con solo casos, la complejidad adicional apenas aporta.

## Dónde ayuda (M2b, desarrollo)

| Semanas | Mejora sobre R1 |
|---|---:|
| 1–12 | −0.06 |
| 13–24 | +0.37 |
| 25–52 | +1.60 |

El modelo **no ayuda al inicio de la temporada**, que es donde la fase 1 encontró el mayor margen. Los casos pasados no bastan para anticipar ese arranque. Ahí se verá si el clima aporta.

## Datos más rápidos valen tanto como un mejor modelo

La misma regla simple, con distinto retraso de los datos:

| Retraso | R1 |
|---|---:|
| 4 semanas | 59.2 |
| 2 semanas (supuesto) | 63.7 |
| 1 semana | 65.1 |
| Sin retraso | 67.7 |

Recibir los datos una semana antes suma +1.4 puntos, más que el mejor modelo actual (+1.0).

## Método

- 22 variables calculadas solo con casos: semanas recientes, crecimiento, historia estacional, provincia, departamento y país.
- Para cada año se entrena solo con resultados ya conocidos en su primera decisión.
- Variables y parámetros se guardaron en Git antes de la primera evaluación. No se ajustó ninguno después.
- Pruebas automáticas alteran los datos futuros y comprueban que ni las variables ni el entrenamiento cambian.

## Fase 2b: plan fijado

Se agregan de uno en uno, con los mismos modelos y parámetros, y se informa cada paso aunque no ayude:

1. **Distritos vecinos**, por distancia.
2. **Lluvia y temperatura** con rezago.
3. **El Niño costero** (ICEN), con 2 meses de retraso.

| Dato | Fuente propuesta | Motivo |
|---|---|---|
| Coordenadas | [Límites administrativos de Perú, HDX](https://data.humdata.org/dataset/cod-ab-per), datos del IGN, licencia CC BY-IGO | Fuente y licencia claras; hay un Excel de 330 KB. Falta confirmar que incluya coordenadas |
| Clima | [NASA POWER](https://power.larc.nasa.gov/) | Devolvió 24 años diarios de Piura en una sola consulta |

**Cambio respecto del diseño:** se descarta Open-Meteo. Su plan gratuito cuenta los periodos largos como muchas consultas; con 662 distritos y 26 años, el límite diario obligaría a esperar semanas. A cambio, NASA POWER es más gruesa: cada celda mide unos 50 a 70 km, así que distritos cercanos compartirán clima y se perderá detalle en zonas de montaña.

Para reproducir los resultados: `python -m centinela.modelos` y `python -m centinela.analisis`
