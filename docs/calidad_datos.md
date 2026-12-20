# Fase 0: calidad de los datos del MINSA

**Veredicto: los datos sirven para pasar a la fase 1**, con las limitaciones de este informe.

- **Archivo:** `datos_abiertos_vigilancia_dengue_2000_2025_0.csv`, de [datosabiertos.gob.pe](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue), descargado el 19 de diciembre de 2026
- **SHA-256:** `7865e8b2f5a7aef1e8dce159444891f2c2e59b311d574f28c55aaca5a9abb8ba`
- **Contenido:** 1 065 274 casos, 662 distritos con al menos un caso, 2000–2025
- **Prueba final (2024–2025):** se revisó su estructura y sus totales por año. No se miró qué distritos concentraron los casos ni se evaluó ninguna regla.

## Resultados

| Control | Resultado | Decisión |
|---|---|---|
| Lectura | Hay comillas sin escapar en `localidad`; un lector CSV estricto se detiene | Lector propio; las 1 065 274 filas se reconocen |
| Año, semana, ubigeo, tipo | Sin vacíos | Se usan tal cual |
| Ubigeo | Siempre 6 dígitos, un solo nombre por código, departamento coherente | Se usa como identificador |
| Semanas | Todas tienen al menos un caso en el país | No hay huecos nacionales |
| Semana 53 | Coincide con el calendario epidemiológico en 2003, 2008, 2014, 2020 y 2025 | Se conserva |
| Semana 53 de 2009 | 81 casos en una semana que ese calendario no tiene | Se suman a la 52 |
| Localidad | Vacía en 123 635 filas (11.6 %) | No se usa |
| Edad | 14 valores imposibles (mayores de 110 años) | No se usa |

## ¿Hay casos duplicados?

Muchas filas son idénticas. En 2011, 11 004 repiten a otra, el 39 % del año. Parece un error, pero el archivo no trae un identificador de persona: dos niñas de la misma edad, localidad y semana producen filas iguales.

Para comprobarlo se comparó el número de pares idénticos con el que se esperaría por azar, si edad y sexo fueran independientes del lugar y la semana:

| Año | Pares observados | Esperados por azar | Razón |
|---|---:|---:|---:|
| 2011 | 35 672 | 31 424 | 1.14 |
| 2017 | 17 363 | 16 482 | 1.05 |
| 2023 | 57 624 | 54 614 | 1.06 |

En todos los años la razón está entre 0.96 y 1.22. Una duplicación masiva daría valores mucho mayores. **No se elimina ninguna fila.** Puede haber algunos duplicados reales, pero no se pueden distinguir.

## Panel construido

- 662 distritos × 1357 semanas = 898 334 filas, y conserva los 1 065 274 casos.
- El 91.6 % de las filas de 2000–2023 son ceros.
- `cargar_panel()` oculta 2024 y 2025, salvo que se pidan de forma explícita.

## Limitaciones

1. **No está confirmado qué fecha define `semana`.** No se encontró un diccionario en la página del dataset. Dostal et al. (2022) describen los datos del CDC Perú por inicio de síntomas. Si es así, el retraso real sería mayor que el de notificación, y la prueba con `d` = 4 gana importancia.
2. **El registro cambió con los años.** Los casos confirmados eran el 6 % en 2001 y el 100 % entre 2010 y 2013. Los totales antiguos no son del todo comparables con los recientes.
3. **Un cero puede ser falta de reporte.** El archivo no permite distinguirlo.
4. **Hay distritos nuevos.** Veintiséis de Octubre (Piura) aparece recién en 2016. Las reglas que miran años anteriores lo subestimarán al inicio.
5. **El brote se expandió.** 93 distritos registraron su primer caso en 2023 o 2024; una regla basada en el pasado no puede anticiparlos.

## Pendiente

- **Altitud por distrito.** El diseño limita la evaluación a distritos bajo 2500 m, pero falta una fuente de límites y altitud.
- **Propuesta:** en la métrica, contar todos los casos del país sin filtro de altitud. Es más exigente, porque no excluye ningún caso, y quita una dependencia. Debe decidirse **antes** de calcular la primera Captura@20.
- **Regla para la fase 1:** descartar las decisiones de fines de 2023 cuya ventana de 4 semanas entra en 2024.

## Cómo reproducirlo

1. Descarga el archivo en `data/raw/dengue_minsa_2000_2025.csv`.
2. Instala: `pip install -e ".[dev]"`
3. Construye el panel: `python -m centinela.panel`
4. Ejecuta las pruebas: `pytest`

Si el MINSA actualizó el archivo, el paso 3 se detiene y lo avisa.
