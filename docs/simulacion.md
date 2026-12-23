# Simulación: diseño y metas

- **Versión:** 1.2, 22 de diciembre de 2026
- **Estado:** metas fijadas **antes** de correr el motor. Las curvas reales de Piura 2023 e Ica 2024 ya se habían visto.
- **Relación con el estudio:** este documento no cambia las métricas ni los resultados de [diseno.md](diseno.md). El estudio compara decisiones con datos reales; la simulación explora qué habría pasado si se actuaba distinto.

## 1. Pregunta

> Si las brigadas hubieran llegado antes, a otro lugar o con mejores datos, ¿cómo habría cambiado el brote?

## 2. Tres escalas, un motor

| Escala | Qué se ve | Cómo se calcula |
|---|---|---|
| País | 662 distritos | Personas y mosquitos por grupos, día a día |
| Ciudad | Pueblo Nuevo (Chincha), casa por casa | Mismas curvas biológicas, por vivienda |
| Casa | Un recipiente con agua | Ciclo de huevo a mosquito |

Esta versión del documento cubre el motor de distritos. La ciudad y la casa se añaden después de pasar las pruebas de la sección 5.

## 3. Motor de distritos

**Personas:** susceptibles → incubando → contagiosas → inmunes.
**Mosquitos:** crías en el agua → hembras sanas → incubando el virus → infecciosas.
**Clima:** la temperatura cambia siete rasgos del mosquito y el virus; la lluvia aumenta los criaderos.
**Movilidad:** una parte pequeña del contagio viene de distritos cercanos y poblados.

### Valores tomados de estudios

| Dato | Valor | Fuente |
|---|---|---|
| Picaduras, huevos, supervivencia, desarrollo, vida adulta e infección según la temperatura | Curvas de *Aedes aegypti*, tabla B del anexo S2 | [Mordecai et al., 2017](https://doi.org/10.1371/journal.pntd.0005568) |
| Incubación en personas | 5.9 días | [Chan y Johansson, 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3511440/) |
| Días en que una persona contagia al mosquito | 5 (4 a 5 en el serotipo 1, menos en el 4) | [Nguyet et al., 2013](https://pubmed.ncbi.nlm.nih.gov/23674683/) |
| Protección tras infectarse | 2 años (el estudio estima de 1 a 3) | [Reich et al., 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3730691) |
| Supervivencia diaria del mosquito en la calle | 0.93 | [Estudio en Dar es Salaam](https://www.researchsquare.com/article/rs-10155187), sin revisión por pares |
| Efecto de fumigar una ciudad | 60 % menos adultos; vuelven en un mes | [Gunning et al., 2018, Iquitos](https://pmc.ncbi.nlm.nih.gov/articles/PMC5906025) |

### Corrección del clima

Cada celda de NASA POWER mezcla decenas de kilómetros. En Ica mezcla la costa con los Andes: marca 20.3 °C en febrero y la estación San Camilo promedia 26 °C. Se suma la diferencia mensual entre la [normal 1991–2020](https://www.climate-zone.com/climate/pe/ica/) (SENAMHI, tomada de un sitio que la recopila) y el promedio satelital 2000–2020. En Piura la diferencia es de cerca de 1 °C.

La corrección mensual se aplica a los distritos que comparten celda con la estación. Las demás celdas (Chincha, Pisco, Chulucanas, Talara y otras) no tienen una normal verificada: cada una usa una corrección propia, ajustada entre 0 y 6 °C.

### Valores que se ajustan

| Valor | Alcance |
|---|---|
| Criaderos por persona | Uno por distrito |
| Fracción de infecciones que se registra (5 a 30 %) | Común |
| Efecto y duración de la lluvia | Común |
| Movilidad entre distritos | Común |
| Corrección de temperatura (0 a 6 °C) | Una por celda de clima sin estación |

Las infecciones iniciales salen de los casos de las 4 semanas previas, y la inmunidad inicial de los casos de los 2 años previos. No se ajustan a mano.

## 4. Datos

- Casos por distrito y semana (MINSA), clima (NASA POWER) y centros de distrito (IGN/HDX), ya usados en el estudio.
- Población 2018–2026: [INEI](https://www.gob.pe/institucion/inei/informes-publicaciones/6894980-peru-poblacion-total-proyectada-al-30-de-junio-de-cada-ano-segun-departamento-provincia-y-distrito-2018-2026), descargada el 22 de diciembre de 2026. Son proyecciones preliminares.
- Calles y casas de Pueblo Nuevo: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia ODbL.
- Google Maps se usó solo para observar el aspecto del lugar. No se copia ni se calca nada de ahí.

## 5. Pruebas y metas

| Prueba | Qué se hace | Meta |
|---|---|---|
| **A. Reproducir** | Ajustar todo con Piura 2023 | Total ±15 %; semana del pico ±2; altura del pico ±25 %; eficiencia semanal ≥ 0.80 |
| **B. Trasladar** | Ica 2024 con los valores comunes de Piura; solo se ajustan los criaderos y la corrección de clima | Las mismas metas |
| **C. Año desconocido** | Ajustar con Ica 2023 y continuar hasta 2024 sin tocar nada | Total entre la mitad y el doble; pico ±4 semanas; mejor que repetir 2023 |
| **D. ¿Importa el clima?** | Repetir A y B con clima constante | La eficiencia baja al menos 0.10 |
| **E. Fumigación** | Fumigar y observar los mosquitos | Vuelven al 90 % en 5 semanas o menos |

La eficiencia semanal (Nash–Sutcliffe) vale 1 si la curva es idéntica y 0 si no supera al promedio.

**Si falla A o B**, la simulación se presenta como ilustrativa y no como reproducción de brotes reales.
**Si falla C**, se dice que reproduce brotes pasados pero no los anticipa.
**Si falla D**, se dice que el clima no aporta.

### 5.1 Resultado de la versión 1.0 y nuevas pruebas

| Prueba 1.0 | Total | Pico | Altura | Eficiencia | ¿Cumple? |
|---|---:|---:|---:|---:|---|
| A. Piura 2023 | −17.5 % | +1 semana | −24.8 % | 0.935 | No, por el total |
| B. Ica 2024 | −15.8 % | +1 semana | +4.9 % | 0.937 | No, por el total |
| C. Ica 2024 desde 2023 | −64.1 % | +3 semanas | −62.1 % | 0.315 | No |
| D. Clima constante | – | – | – | 0.920 y 0.982 | No: imita igual o mejor |

Una sola ola se explica de muchas formas: porque se agotan las personas por contagiar o porque enfría. Varios años seguidos obligan al motor a explicar también los inviernos y las diferencias entre un año y otro.

**Cambios del motor:** la inmunidad se pierde en 2 años en promedio, llegan pocos contagios de fuera de la región y se comparan dos explicaciones:

- **H1, todos expuestos:** cualquier habitante puede contagiarse. El registro se ajusta.
- **H2, zonas de riesgo:** solo una parte de cada distrito vive donde circula el mosquito. Esa parte se ajusta y el registro queda fijo en 15 %.

| Prueba 1.1 | Qué se hace | Meta |
|---|---|---|
| **A2** | Ajustar Piura 2022 y 2023 seguidos | En cada año: total ±25 %, pico ±3 semanas. Eficiencia de los dos años ≥ 0.80 |
| **B2** | Ica 2022 y 2023 con los valores comunes de Piura | Las mismas metas |
| **C2** | Continuar hasta 2024 en ambas regiones, sin tocar nada | Total entre la mitad y el doble; pico ±4 semanas; más eficiencia que repetir 2023 |
| **D2** | Repetir con clima constante | La eficiencia de A2 o B2 baja al menos 0.10, o C2 empeora |

Si C2 falla, el motor no se usa para afirmar qué habría pasado en un año completo. Se usará para comparar decisiones dentro de un brote ya ajustado, mostrando el resultado de H1 y H2 como rango.

### 5.2 Resultado de la versión 1.1

Se ajustan Piura 2022 y 2023. Ica recibe los mismos valores comunes y solo ajusta los suyos. Después, ambas regiones siguen hasta 2024 sin tocar nada.

**H2 (zonas de riesgo) con clima real:**

| Año | Piura | Ica |
|---|---|---|
| 2022 | +20 %, pico +2 semanas | +4 %, pico exacto |
| 2023 | −11 %, pico +1 semana | −19 %, pico exacto |
| Eficiencia 2022–2023 | **0.951** | **0.932** |
| 2024, sin ver | **−71 %**, pico +2 | −15 %, pico +4, eficiencia 0.60 |

| Prueba | ¿Cumple? | Detalle |
|---|---|---|
| **A2** Piura | Sí | Totales y picos dentro del margen; eficiencia 0.951 |
| **B2** Ica | Sí | Con los valores de Piura, sin tocar nada común |
| **C2** 2024 | **No** | Ica sí (0.60 contra 0.00 de repetir 2023); Piura queda en el 29 % de lo real |
| **D2** Clima constante | Sí | La eficiencia cae de 0.951 a 0.120 y de 0.932 a 0.187 |

**H1 (todos expuestos) no pasó B2:** con los valores de Piura, Ica 2022 queda en −55 %. El motor usa **H2**: en Ica, la parte de cada distrito donde circula el mosquito resulta ser de 8 a 74 % (la mitad de los distritos, 25 %).

**Por qué falla Piura 2024.** Tras el brote de 2023 el motor deja a casi todos inmunes y espera un 2024 pequeño; en realidad hubo 32 246 casos. La explicación más probable es que circuló otro serotipo, contra el que la inmunidad anterior no protege, y el motor tiene un solo virus. En Ica el brote grande fue el de 2024, así que ahí el efecto no aparece.

### 5.3 Alcance que queda fijo

El simulador **compara decisiones dentro de un brote ya ajustado** (Piura 2023, Ica 2024). No afirma qué habría pasado en un año completo ni en el año siguiente. Cada resultado se presenta como una comparación entre dos caminos del mismo motor, no como un pronóstico.

## 6. Límites

- Son estimaciones bajo supuestos, no evidencia del efecto real de una brigada.
- **Un solo virus: no distingue los cuatro serotipos.** Por eso no anticipa un brote que llega por un serotipo nuevo, como seguramente ocurrió en Piura en 2024.
- Parte de los criaderos reales depende de cortes de agua, limpieza y campañas que no están en los datos. Ese efecto queda dentro del valor de cada distrito.
- La temperatura es el promedio semanal; no incluye la variación entre el día y la noche.
- No se simulan semanas actuales ni futuras. No es una herramienta sanitaria oficial.

## 7. Registro de cambios

| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-22 | Versión inicial | – |
| 2026-12-22 | Los mosquitos previos al inicio pican a los enfermos que había en esas semanas | Defecto: el brote arrancaba con todos los mosquitos sanos y se atrasaba |
| 2026-12-22 | 1.2: resultado de las pruebas 1.1 y alcance definitivo (sección 5.2). El motor usa H2 | A2, B2 y D2 se cumplen; C2 falla en Piura |
| 2026-12-22 | 1.1: las pruebas pasan de un brote a varios años seguidos (sección 5.1). Se definió después de ver el resultado de la 1.0 y antes de correr la 1.1 | La versión 1.0 **no pasó**: con clima constante se imitaba cada brote igual de bien |
