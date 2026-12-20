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
