# Fase 2b: vecinos, clima y El Niño

**Resultado: no se alcanza la meta.** El mejor modelo supera a la regla simple por **+1.2 puntos**; el criterio fijado antes de ver los datos era **+3**. Según el diseño, el simulador debe usar la regla simple y documentar este resultado.

Los años 2024 y 2025 siguen sin evaluarse.

## Mejora sobre R1 en Captura@20 (puntos, media de desarrollo)

| Datos usados | M1 regresión | M2a LightGBM sobre R1 | M2b LightGBM directo |
|---|---:|---:|---:|
| Solo casos | +0.65 | +0.71 | +1.02 |
| + vecinos | +0.80 | +0.84 | +0.97 |
| + vecinos + clima | **+1.20** | +0.79 | +0.71 |
| + vecinos + clima + El Niño | +0.96 | +0.53 | +0.73 |

Años de estrés (2020, 2021 y 2023; no se usan para elegir):

| Datos usados | M1 | M2a | M2b |
|---|---:|---:|---:|
| Solo casos | +2.18 | +1.87 | +1.60 |
| + vecinos | +2.01 | +2.33 | +1.89 |
| + vecinos + clima | +1.63 | +2.37 | +1.55 |
| + vecinos + clima + El Niño | +1.40 | +1.94 | +1.37 |

## Contra el criterio

Mejor candidato: regresión con casos, vecinos y clima.

| Condición | Meta | Obtenido | ¿Cumple? |
|---|---|---|---|
| Mejora media | ≥ +3 puntos | +1.20 (intervalo del 90 %: +0.41 a +2.05) | **No** |
| Años ganados | ≥ 4 de 5 | 4 de 5, uno de ellos casi empate (2018) | Sí |

Se probaron 12 combinaciones. Elegir la mejor infla un poco su resultado, así que +1.2 es una estimación optimista. Ni el extremo superior del intervalo llega a +3.

## Qué aprendimos

1. **Los modelos mejoran poco, pero de forma bastante constante.** Las 12 combinaciones tienen media positiva en desarrollo y en estrés.
2. **Más datos no ayudaron con claridad.** Las diferencias entre pasos son menores que la incertidumbre, y el orden de los modelos cambia entre desarrollo y estrés.
3. **El clima no resolvió el inicio de la temporada.** En las semanas 1 a 12, el mejor candidato gana +1.21 puntos, de un margen de 14 a 19.
4. **Una regresión bastó.** LightGBM no la supera de forma consistente.
5. **La rapidez del dato sigue pesando más.** Con una semana menos de retraso, la regla simple gana +1.4 puntos (fase 2a).

Esto **no** significa que el clima no influya en el dengue. Significa que, con estos datos y para elegir 20 distritos, aporta poco más de lo que ya dicen los casos recientes.

## Posibles explicaciones, sin comprobar

- Las celdas de clima miden unos 50 a 70 km: hasta 47 distritos comparten la misma.
- El efecto del clima ya podría estar reflejado en los casos recientes cuando el dato llega.
- Hay pocos episodios fuertes de El Niño para aprender (desde 2005, sobre todo 2017 y 2023).

## Datos y verificación

| Dato | Fuente | Verificación |
|---|---|---|
| Límites | [HDX / IGN](https://data.humdata.org/dataset/cod-ab-per), CC BY-IGO | 650 de 662 distritos coinciden por código; 2 comparten un polígono; 10 nuevos usan el promedio de su provincia |
| Clima | [NASA POWER](https://power.larc.nasa.gov/), archivo masivo | 1.8 millones de valores idénticos a los de la API en 94 celdas. Esa comparación detectó un desfase de un día, ya corregido |
| ICEN | [IGP](http://met.igp.gob.pe/datos/ICEN.txt) | Se usa con 2 meses de retraso |

**Limitación del ICEN:** la serie aplica hacia atrás la definición de 2024, así que puede diferir de los valores publicados en su momento.

El código de cada bloque se guardó en Git antes de evaluarlo. Después solo cambió la forma de descargar el clima, no sus variables.

**No se hizo:** el rango de incertidumbre por cuantiles previsto para LightGBM.

Para reproducirlo: `python -m centinela.geografia`, `python -m centinela.clima` y `python -m centinela.ablacion`
