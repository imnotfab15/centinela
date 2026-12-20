# Fase 1: ¿qué tan buenas son las reglas simples?

**Resultado: hay margen para probar ML, pero es estrecho.** La mejor regla simple capta el 63.7 % de los casos y la lista ideal, el 75.4 %. La diferencia es de **11.7 puntos** y el mínimo fijado era 10.

Los años 2024 y 2025 siguen sin evaluarse.

## Captura@20 (retraso de 2 semanas)

| Año | R1 inercia | R2 estacional | R3 crecimiento | Lista ideal | Margen sobre R1 |
|---|---:|---:|---:|---:|---:|
| 2016 | 52.9 | 29.3 | 52.4 | 71.6 | 18.7 |
| 2017 | 72.6 | 52.5 | 72.8 | 79.6 | 7.0 |
| 2018 | 72.6 | 51.1 | 71.4 | 85.4 | 12.8 |
| 2019 | 75.4 | 37.9 | 75.0 | 86.6 | 11.2 |
| 2022 | 45.0 | 30.7 | 45.2 | 53.8 | 8.7 |
| **Media** | **63.7** | **40.3** | **63.3** | **75.4** | **11.7** |

**Años de estrés** (no se usan para ajustar):

| Año | R1 | R2 | R3 | Lista ideal |
|---|---:|---:|---:|---:|
| 2020 | 62.2 | 24.5 | 62.4 | 74.2 |
| 2021 | 44.4 | 26.7 | 43.2 | 57.1 |
| 2023 | 42.4 | 23.7 | 43.1 | 51.5 |

**La regla que el modelo debe vencer queda fija: R1**, los 20 distritos con más casos en las últimas 4 semanas conocidas.

## Sensibilidad (media de desarrollo)

| Configuración | R1 | R3 | Lista ideal |
|---|---:|---:|---:|
| K = 10 | 46.9 | 46.7 | 59.8 |
| K = 50 | 81.8 | 80.7 | 91.3 |
| Retraso de 1 semana | 65.1 | 65.2 | 75.4 |
| Retraso de 4 semanas | 59.2 | 59.0 | 75.4 |

## Qué aprendimos

1. **La inercia es un rival fuerte.** La historia de años anteriores (R2) sirve mucho menos que lo ocurrido hace pocas semanas.
2. **Ajustar por crecimiento no mejora** el promedio.
3. **La regla falla al inicio de la temporada.** El margen es de 14 a 19 puntos en las semanas 1 a 12, y de 5 puntos en las semanas 17 a 20.
4. **Los distritos que se escapan suelen estar cerca.** De los casos que la lista ideal capta y R1 omite, el 70 % está en distritos que R1 ubicó entre los puestos 21 y 50. Solo el 8 % viene de distritos sin casos recientes.

Los puntos 3 y 4 se calcularon solo con los años de desarrollo.

## Qué implica para la fase 2

- El modelo debe **reordenar distritos activos**, más que adivinar lugares nuevos.
- Clima y distritos vecinos tienen más oportunidad de ayudar entre enero y marzo.
- La meta de **+3 puntos** exige recuperar cerca de una cuarta parte del margen. La lista ideal conoce el futuro, así que ningún modelo puede alcanzarla.
- En 2017 y 2022 el margen es menor que 10 puntos: ganar en 4 de 5 años será difícil.

## Verificación

- R1 y la lista ideal se recalcularon en SQL, de forma independiente, y coinciden en los cinco años.
- Una prueba altera todos los datos posteriores al corte y comprueba que ninguna elección cambia.

Para reproducirlo: `python -m centinela.evaluacion`
