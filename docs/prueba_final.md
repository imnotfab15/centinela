# Prueba final: 2024 y 2025

## Protocolo, escrito antes de abrir los datos

- **Fase 2 cerrada** por decisión de la autora: no se cumplió la meta de +3 puntos y el simulador usará la regla simple.
- **Regla:** R1, los 20 distritos con más casos en las últimas 4 semanas conocidas.
- **Modelo congelado:** M1, regresión con casos, vecinos y clima. Mismas variables y parámetros; se entrena para cada año solo con información anterior.
- **Configuración:** Captura@20, retraso de 2 semanas, 13 periodos por año.

**Preguntas**

1. ¿El modelo supera a R1 en 2024 **y** en 2025? (criterio del diseño)
2. ¿La ventaja sigue siendo menor que 3 puntos en promedio?
3. ¿Recibir los datos una semana antes mejora a R1 más que usar el modelo?

**Lo que se espera:** 1, sí, por poco; 2, sí; 3, sí.

Se ejecuta una vez. El resultado no cambia la decisión de usar R1 ni permite ajustar nada. También se informan R2, R3 y la lista ideal, como referencia.

---

## Resultado (19 de diciembre de 2026, una sola ejecución)

**El modelo no supera la prueba final: gana en 2024 y pierde en 2025.** Se mantiene la decisión de usar la regla simple.

| Año | Casos | R1 (regla) | Modelo | Ventaja | R1 con datos una semana antes | Lista ideal |
|---|---:|---:|---:|---:|---:|---:|
| 2024 | 271 531 | 37.6 | 40.6 | **+3.0** | 40.9 | 48.6 |
| 2025 | 35 516 | 55.6 | 54.9 | **−0.7** | 56.8 | 61.4 |
| **Media** | | 46.6 | 47.7 | **+1.1** | 48.9 | 55.0 |

Otras reglas: R2 obtuvo 20.0 y 20.1; R3, 38.2 y 54.5.

| Pregunta | Esperado | Resultado |
|---|---|---|
| ¿Gana en los dos años? | Sí, por poco | **No**: pierde en 2025 |
| ¿La ventaja media es menor que 3 puntos? | Sí | Sí: +1.11 (intervalo del 90 %: −1.26 a +2.96) |
| ¿Una semana menos de retraso ayuda más que el modelo? | Sí | Sí: +2.27 frente a +1.11 |

## Lectura

- La ventaja media, +1.1, es casi igual a la de desarrollo (+1.2), pero **no es estable** de un año a otro.
- En 2024 la ventaja se concentra en cuatro periodos, entre las semanas 13 y 32. En los demás, el modelo empata o pierde.
- En el gran brote de 2024, ni la lista ideal pasa del 48.6 %: los casos se repartieron en muchos distritos y 20 no alcanzan.
- Son solo dos años. No alcanzan para afirmar que el modelo sirva más en brotes grandes, aunque es una hipótesis razonable para el futuro.

## Conclusión del estudio

> Para elegir 20 distritos, mirar los casos de las últimas 4 semanas rinde casi igual que un modelo con clima y vecinos. Recibir los datos una semana antes ayuda más que el modelo.

El retraso de 2 semanas es un supuesto, y los datos históricos ya están corregidos; ver `diseno.md`, sección 10.
