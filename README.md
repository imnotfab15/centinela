# Centinela

**Si solo puedes enviar brigadas a 20 distritos, ¿un modelo elige mejor que una regla simple?** Simulador histórico de decisiones frente al dengue en el Perú, con datos abiertos del MINSA.

> Estado: prototipo. No es una alerta sanitaria ni una herramienta oficial.

## Qué encontramos

Porcentaje de los casos de las 4 semanas siguientes que ocurrió en los 20 distritos elegidos:

| Estrategia | Desarrollo (5 años) | 2024 | 2025 |
|---|---:|---:|---:|
| Regla simple: más casos en las últimas 4 semanas conocidas | 63.7 % | 37.6 % | 55.6 % |
| Mejor modelo, con clima y vecinos | 64.9 % | 40.6 % | 54.9 % |
| Regla simple, con datos una semana antes | 65.1 % | 40.9 % | 56.8 % |
| Elección perfecta, conociendo el futuro | 75.4 % | 48.6 % | 61.4 % |

El modelo no alcanzó la meta de +3 puntos fijada antes de ver los datos, y perdió en 2025. **Recibir los datos una semana antes ayudó tanto o más que el modelo.**

## Cómo se hizo

1. [Diseño](docs/diseno.md): métricas y criterios, fijados antes de descargar los datos
2. [Calidad de los datos](docs/calidad_datos.md)
3. [Reglas simples](docs/fase1_reglas.md)
4. [Modelos con solo casos](docs/fase2a_solo_casos.md)
5. [Vecinos, clima y El Niño](docs/fase2b_datos_externos.md)
6. [Prueba final](docs/prueba_final.md), ejecutada una sola vez

## Ver la web

Cuatro secciones: panorama nacional, simulador (26 partidas en 6 departamentos), hallazgos y método.

```
python -m http.server 8123 --directory web
```

Abre http://localhost:8123. No requiere instalar nada más que Python.

## Reproducir el análisis

```
pip install -e ".[dev]"
pytest
```

Los datos no se incluyen. Las fuentes y los pasos están en [calidad de los datos](docs/calidad_datos.md) y [fase 2b](docs/fase2b_datos_externos.md). Para regenerar los datos de la web: `python -m centinela.exportar`.

## Fuentes

Casos: MINSA, Perú. Límites: IGN vía HDX (CC BY-IGO). Clima: NASA POWER. El Niño: Instituto Geofísico del Perú.
