# Centinela: documento de diseño

- **Versión:** 1.4, 19 de diciembre de 2026
- **Estado:** métricas y reglas fijadas antes de descargar y analizar los datos. De ellos solo se vieron las columnas y unas pocas filas del inicio y del final del archivo.
- **Cambios:** toda modificación posterior se anota en la sección 12, con fecha y motivo.

## 1. Pregunta

> Si solo hay brigadas para 20 distritos, ¿un modelo elige mejor que una regla simple dónde se concentrarán los casos de dengue de las próximas 4 semanas?

Centinela es un **simulador histórico de decisiones**. La persona viaja a una fecha pasada, ve solo lo que se habría sabido entonces, elige distritos y compara su elección con una regla simple y con el modelo.

**No es** un sistema de alerta en tiempo real ni una herramienta sanitaria oficial.

## 2. Público y alcance

| Tema | Decisión |
|---|---|
| Público | Reclutadores y público general; sección técnica aparte |
| Modelo | Todo el país |
| Historia principal | Piura, 2023 |
| Fuera de la versión 1 | Tiempo real, satélite, deep learning, chatbot, login |

## 3. Trabajos previos

| Trabajo | Aporte | Diferencia con Centinela |
|---|---|---|
| [Dostal et al., 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9278784) | Relación entre clima y brotes por distrito, 2000–2018 | Explica asociaciones; no evalúa decisiones |
| [Mills y Donnelly, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11649132/) | Pronóstico a un mes en tres departamentos | Trabaja por departamento |
| [Tesis, U. de Lima](https://github.com/nicole131303/dengue-alerta-temprana) | Alerta explicable por distrito a 2 y 4 semanas | Predice brotes; no compara asignaciones con recursos limitados |
| [NEXAONE Epi, PUCP](https://puntoedu.pucp.edu.pe/investigaciones/investigacion/nexaone-epi-la-plataforma-que-busca-anticiparse-a-los-brotes-de-dengue-durante-el-fenomeno-el-nino/) | Plataforma con piloto en Tumbes | Busca uso operativo; Centinela es histórico y educativo |

Las diferencias se basan en la información pública revisada, no en una revisión sistemática.

## 4. Definición del problema

- **Semana de decisión `t`:** la elección se hace al terminar la semana `t`.
- **Retraso supuesto `d` = 2:** solo se conocen los casos de las semanas hasta `t − 2`.
- **Objetivo `Y(i,t)`:** casos del distrito `i` en las semanas `t+1` a `t+4`.
- **Caso:** registro probable o confirmado (`tipo_dx` P o C).
- **Presupuesto `K` = 20 distritos.**
- **Frecuencia:** 13 decisiones por año. Los periodos evaluados son las semanas 1–4, 5–8, …, 49–52, y no se superponen. `t` es la semana anterior a cada periodo. La semana 53 no se evalúa.
- **Distritos elegibles:** todos los del país, sin filtro de altitud.

## 5. Datos

| Fuente | Uso | Por comprobar en la fase 0 |
|---|---|---|
| [MINSA, vigilancia de dengue](https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue) (2000–2025) | Casos | Si `semana` es de inicio de síntomas o de notificación; duplicados; semana 53; ubigeos inválidos |
| [NASA POWER](https://power.larc.nasa.gov/) | Lluvia y temperatura | Comprobado en la fase 2b |
| [INEI, población 2018–2026](https://cdna.www.gob.pe/en/institucion/inei/informes-publicaciones/6894980-peru-poblacion-total-proyectada-al-30-de-junio-de-cada-ano-segun-departamento-provincia-y-distrito-2018-2026) | Tasas por habitante | Presencia de ubigeo; fuente para antes de 2018 |
| Índice ICEN | El Niño costero | Fecha real de publicación |
| Límites distritales | Mapa y vecinos | Fuente y licencia |

**Privacidad:** el archivo del MINSA tiene una fila por caso, con edad, sexo y localidad. Solo se publicarán totales por distrito y semana.

**Semanas sin filas:** se tratarán como cero casos, aunque pueden ser falta de reporte. Se declarará como limitación.

## 6. Reglas contra la fuga de información

1. Los casos usados como variable terminan en `t − d`.
2. Para entrenar en `t` solo se usan decisiones pasadas cuyo resultado ya se conocía: hasta `t − 4 − d`.
3. El clima usado termina en `t − 1`. No se usa clima futuro observado.
4. El ICEN entra con 2 meses de retraso.
5. Promedios, escalas y selección de variables se calculan solo con datos de entrenamiento.
6. Una prueba automática altera los datos futuros y comprueba que las variables no cambian.

## 7. Competidores

**Reglas simples**
- **R1, inercia:** más casos en las últimas 4 semanas conocidas.
- **R2, estacional:** más casos, en promedio, en las mismas semanas de los 5 años anteriores.
- **R3, crecimiento:** R1 × (casos de las últimas 4 semanas conocidas + 1) ÷ (casos de las 4 previas + 1), con el factor limitado entre 0.5 y 2.
- **Empates:** gana el distrito con más casos en las últimas 52 semanas conocidas y, si persiste, el de menor ubigeo.

**Modelos**
- **M1:** regresión de conteos regularizada.
- **M2:** LightGBM, con predicción por cuantiles para el rango de incertidumbre.

**Referencias:** lista ideal (los 20 distritos que realmente tuvieron más casos) y elección al azar.

La "mejor regla simple" se elige solo con los años de desarrollo y luego queda fija.

## 8. Evaluación

### Años

| Grupo | Años | Uso |
|---|---|---|
| Desarrollo | 2016, 2017, 2018, 2019, 2022 | Elegir variables, modelos y parámetros |
| Estrés | 2020, 2021 (pandemia) y 2023 (gran brote) | Se informa aparte; no se usa para ajustar |
| Prueba final | 2024, 2025 | Se abre **una sola vez**, con todo congelado |

Cada año se evalúa con un modelo entrenado solo con información anterior.

### Métrica principal: Captura@20

> Casos ocurridos en los 20 distritos elegidos ÷ casos ocurridos en todo el país

Se suman las decisiones de cada año para obtener un valor anual. El resultado de desarrollo es el promedio simple de los años.

### Métricas secundarias

- Captura con K = 10 y K = 50.
- Resultado con retrasos `d` = 1 y `d` = 4.
- Captura si se prioriza por casos por cada 1000 habitantes, y en qué cambia la lista.
- Cobertura real del intervalo del 80 %.
- Cuántos distritos cambian entre una decisión y la siguiente.

Las métricas secundarias no reemplazan a la principal, aunque salgan mejor.

## 9. Criterios de decisión

Los umbrales son un juicio práctico, no un estándar sanitario.

| Momento | Condición | Si no se cumple |
|---|---|---|
| Fin de fase 1 | La lista ideal supera a la mejor regla por **10 puntos** o más | No hay margen para ML: el proyecto muestra por qué basta la regla |
| Fin de fase 2 | El modelo supera a la mejor regla por **3 puntos** o más en promedio, y gana en al menos **4 de 5** años de desarrollo | El simulador usa la regla simple y documenta el resultado |
| Prueba final | El modelo gana en 2024 **y** en 2025 | Se publica que la ventaja no se sostuvo |

Un resultado negativo se publica igual.

## 10. Límites que se mostrarán al usuario

- Los datos históricos ya están corregidos; no son exactamente lo que se veía en su momento. El retraso `d` es una aproximación.
- Puede haber subregistro, sobre todo durante desastres.
- Captar casos no significa evitarlos: no se mide el efecto de una brigada.
- Captura@20 favorece a los distritos grandes. Por eso se muestra también la tasa por habitante.
- No se publican predicciones de semanas actuales ni futuras.

## 11. Arquitectura y fases

```mermaid
flowchart LR
    A[Fuentes públicas] --> B[Panel distrito-semana<br/>DuckDB / Polars]
    B --> C[Controles de calidad<br/>y prueba de fuga]
    C --> D[Reglas simples]
    C --> E[Modelos]
    D --> F[Evaluación histórica]
    E --> F
    F --> G[Resultados precalculados JSON]
    G --> H[Simulador web estático]
```

| Fase | Entregable |
|---|---|
| 0. Datos | Panel distrito-semana e informe de calidad |
| 1. Reglas | Captura@20 de R1, R2 y R3 frente a la lista ideal |
| 2. ML | Comparación con M1 y M2, e incertidumbre |
| 3. Simulador | Web con 3 o 4 momentos históricos, probada con 5 personas |
| 4. Cierre | README, caso de estudio y video de 2 minutos |

**Stack:** Python, DuckDB, Polars, scikit-learn, LightGBM, pytest, GitHub Actions y React.

## 12. Registro de cambios

| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-19 | Versión inicial | – |
| 2026-12-19 | 1.1: se quita el filtro de altitud; se precisan periodos, fórmula de R3 y empates | No excluir casos ni depender de una fuente de altitud. Decidido tras la fase 0 y **antes** de calcular cualquier Captura@20 |
| 2026-12-19 | 1.2: el clima pasa de Open-Meteo a NASA POWER. Los criterios no cambian | El plan gratuito de Open-Meteo obligaría a esperar semanas |
| 2026-12-19 | 1.3: el simulador usa HTML, CSS y JavaScript sin React. La primera partida es solo Piura, con 10 distritos en vez de 20 | No necesita compilación ni servidor. Elegir 20 entre todo el país es lento para quien entra por primera vez. El estudio nacional no cambia |
| 2026-12-19 | 1.4: la web pasa a ser un panel con cuatro secciones y datos de todo el país. El simulador tiene 26 partidas en 6 departamentos, elegidas con una regla fija: los de más casos entre los que tienen más de 40 distritos, en la semana 13 de 2016 a 2025, si hubo al menos 500 casos en las 4 semanas siguientes | Mostrar solo Piura escondía la escala del estudio. La regla fija evita elegir las partidas que más convienen. Las métricas del estudio no cambian |
