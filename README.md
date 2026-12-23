# Centinela 🦟

**Si solo puedes enviar brigadas a 20 distritos, ¿un modelo elige mejor que una regla simple?** Centinela lo responde con 26 años de casos de dengue en el Perú, publicados como datos abiertos por el MINSA, y te deja tomar esa decisión en un simulador.

### 👉 [Ver la web](https://imnotfab15.github.io/centinela/)

> **Es un prototipo con datos históricos.** No es una alerta sanitaria ni una herramienta oficial.

![Panorama: mapa del Perú con los casos de dengue de 2023 por distrito, el total del año y los departamentos con más casos](docs/capturas/panorama.webp)

## 📊 Qué encontramos

Porcentaje de los casos de las 4 semanas siguientes que ocurrió en los 20 distritos elegidos:

| Estrategia | Desarrollo (5 años) | 2024 | 2025 |
|---|---:|---:|---:|
| Regla simple: más casos en las últimas 4 semanas conocidas | 63.7 % | 37.6 % | 55.6 % |
| Mejor modelo, con clima y vecinos | 64.9 % | 40.6 % | 54.9 % |
| Regla simple, con datos una semana antes | 65.1 % | 40.9 % | 56.8 % |
| Elección perfecta, conociendo el futuro | 75.4 % | 48.6 % | 61.4 % |

El modelo no alcanzó la meta de +3 puntos fijada antes de ver los datos, y perdió en 2025. **Recibir los datos una semana antes ayudó tanto o más que el modelo.**

![Hallazgos: puntos ganados sobre la regla simple, año por año, con datos una semana antes y con el mejor modelo](docs/capturas/hallazgos.webp)

## 👀 Qué vas a encontrar

### Panorama: 26 años en un mapa

Elige un año y mira en qué distritos hubo casos, cómo se compara con los otros años y qué departamentos sumaron más.

### Simulador: tienes 10 brigadas, ¿a dónde las envías?

26 partidas en 6 departamentos. Como en la realidad, los reportes llegan tarde: solo conoces los casos de hace dos semanas. Eliges 10 distritos, avanzas 4 semanas y comparas tu elección con la regla simple y con la elección perfecta.

![Simulador: mapa de Piura en marzo de 2023, la lista de distritos con sus casos recientes y el contador de brigadas](docs/capturas/simulador.webp)

### Hallazgos y método

Los resultados del estudio año por año, y cómo se hizo: 1,065,274 registros revisados, metas fijadas antes de ver los datos y 4 fuentes abiertas.

### Barrio en 3D: la misma decisión, calle por calle

Pueblo Nuevo (Chincha, Ica) con sus calles y casas reales. Puedes girarlo, acercarte y ver casos, criaderos y brigadas casa por casa. **Los casos, criaderos y focos del barrio son inventados:** la maqueta muestra cómo se usaría Centinela a esa escala, no datos reales.

![Barrio en 3D: maqueta de Pueblo Nuevo con casas con caso, criaderos y brigadas, junto a la lista de focos del barrio](docs/capturas/barrio-3d.webp)

## ⚙️ Cómo se hizo

Cada fase quedó documentada:

1. [Diseño](docs/diseno.md): métricas y criterios, fijados antes de descargar los datos
2. [Calidad de los datos](docs/calidad_datos.md)
3. [Reglas simples](docs/fase1_reglas.md)
4. [Modelos con solo casos](docs/fase2a_solo_casos.md)
5. [Vecinos, clima y El Niño](docs/fase2b_datos_externos.md)
6. [Prueba final](docs/prueba_final.md), ejecutada una sola vez
7. [Simulación](docs/simulacion.md): diseño y metas de la web

- **Análisis:** Python 3.13 con Polars, LightGBM, scikit-learn y Shapely. 51 pruebas con pytest.
- **Web:** HTML, CSS y JavaScript, sin frameworks ni compilación. Los mapas y el barrio se dibujan en canvas. El motor de la simulación tiene 13 pruebas con `node --test`.
- **Publicación:** con cada cambio en `main`, GitHub Actions corre las pruebas y publica la carpeta `web/` en GitHub Pages.

## 💻 Ejecutarlo en tu equipo

**La web** solo necesita Python:

```
python -m http.server 8123 --directory web
```

Abre http://localhost:8123.

**El análisis y las pruebas:**

```
pip install -e ".[dev]"
pytest
npm test
```

Los datos crudos no se incluyen. Las fuentes y los pasos están en [calidad de los datos](docs/calidad_datos.md) y [fase 2b](docs/fase2b_datos_externos.md). Para regenerar los datos de la web: `python -m centinela.exportar`.

## 📚 Fuentes y licencias

- **Casos:** [MINSA, vigilancia epidemiológica del dengue](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue), Plataforma Nacional de Datos Abiertos.
- **Límites distritales:** [Instituto Geográfico Nacional, vía HDX](https://data.humdata.org/dataset/cod-ab-per) (CC BY-IGO), simplificados.
- **Clima:** [NASA POWER](https://power.larc.nasa.gov/).
- **El Niño:** [Instituto Geofísico del Perú](http://met.igp.gob.pe/datos/ICEN.txt), índice ICEN.
- **Calles y casas del barrio:** © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright). El archivo `web/maqueta/barrio.json` deriva de OpenStreetMap y se comparte con su misma licencia, la [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

El código usa la licencia [MIT](LICENSE). Terceros: Inter Tight (SIL OFL 1.1) y los iconos de Lucide (ISC). Sus licencias están en `web/tipografia/OFL.txt` y `web/img/LICENCIA-ICONOS.txt`.

## 💛 Créditos y uso de IA

Dirigí el proyecto: elegí el enfoque, tomé las decisiones de producto y definí el estilo visual de la web, que revisé versión por versión.

- El análisis, el código y la documentación los hice con ayuda de Claude Code.
- Las cifras del barrio en 3D son inventadas; sus calles y casas son reales.

**Fabiana Pineda** · [@imnotfab15](https://github.com/imnotfab15)
