# Prueba con 5 personas

**Qué queremos saber:** si alguien que no conoce Centinela puede usarlo sin ayuda y entiende el hallazgo principal.

Dura unos 15 minutos por persona. Los criterios de éxito se fijan aquí, antes de la primera prueba.

## A quién invitar

Personas que no hayan visto el proyecto ni te hayan oído hablar de él:

- 2 que no estudien nada técnico
- 2 de sistemas o carreras afines
- 1 que trabaje en salud, recursos humanos o selección, si la consigues

Con 5 personas se encuentran los problemas más visibles. No alcanza para dar porcentajes.

## Antes de empezar

1. Abre PowerShell en la carpeta del proyecto y ejecuta:

   ```powershell
   python -m http.server 8123 --directory web
   ```

   Si avisa que el puerto está en uso, la página ya está funcionando.
2. Abre http://localhost:8123 en una ventana de incógnito, en la sección Panorama. Repite esto con cada persona.
3. Haz un ensayo por tu cuenta, con cronómetro.
4. Ten a mano la hoja del final, una copia por persona.

No grabes audio ni pantalla sin pedir permiso. En la hoja usa P1 a P5, sin nombres.

## Qué decir al comenzar

> "Voy a mostrarte una página que estoy haciendo. Quiero probar la página, no a ti: si algo no se entiende, el problema es mío. Piensa en voz alta mientras la usas. No voy a responder preguntas hasta el final, pero dime todas las que tengas."

## La prueba

Lee cada tarea tal como está. No señales la pantalla ni expliques. Si te piden ayuda, responde: *"¿Qué harías si yo no estuviera?"*. Si pasan 2 minutos sin avance, anótalo como no lograda y sigue.

| | Di esto | Se logra si |
|---|---|---|
| **T1** | "Mira esta pantalla 10 segundos, sin tocar nada." Tapa la pantalla. "¿De qué trata?" | Menciona el dengue y el Perú |
| **T2** | "¿Qué año tuvo más casos, y qué departamento tuvo más ese año?" | Responde 2024 y Lima |
| **T3** | "Ahora juega una partida completa." | Elige 10 distritos y llega al resultado |
| **T4** | "Explícame tu resultado." | Compara su resultado con la regla simple |
| **T5** | "¿Qué habría pasado si los datos hubieran llegado antes?" | Encuentra y activa el interruptor |
| **T6** | "¿Valió la pena usar un modelo? Busca la respuesta en la página." | Dice que mejoró poco o que no se adoptó |

En T2, la persona debe pasar del año 2023, que aparece al abrir, al 2024.

## Preguntas finales

Cierra la página antes de preguntar:

1. **"¿Qué aprendiste?"** Anota la frase exacta. Es la pregunta más importante.
2. "¿Usarías esta página para saber dónde hay dengue hoy?" *Respuesta correcta: no, los datos son históricos.*
3. "Si mandas una brigada a un distrito, ¿la página dice cuántos casos evitas?" *Respuesta correcta: no, eso no se midió.*
4. "¿Qué fue lo más confuso?"
5. "¿Qué quitarías?"

Evita preguntar "¿te gustó?": casi todos dirán que sí.

## Cuándo está lista

| Criterio | Meta |
|---|---|
| Terminan una partida sin ayuda (T3) | 5 de 5 |
| En "¿Qué aprendiste?" mencionan la regla simple o la rapidez de los datos | 4 de 5 |
| Entienden que no es una alerta actual (pregunta 2) | 5 de 5 |
| Entienden que no mide casos evitados (pregunta 3) | 4 de 5 |

**Qué corregir:**

- Si 2 o más personas tropiezan en lo mismo, se corrige.
- Si alguien cree que es una alerta actual, se corrige aunque sea una sola persona.
- Si algo le molesta a una sola persona, se anota y se espera.
- No cambies la página entre personas, salvo que algo esté roto. Si la cambias, anota desde qué persona.

## Resumen

Completa con 1 (sí) o 0 (no). "Aprendió" y las preguntas 2 y 3 se marcan con 1 si la respuesta cumple el criterio.

| | T1 | T2 | T3 | T4 | T5 | T6 | Aprendió | Preg. 2 | Preg. 3 |
|---|---|---|---|---|---|---|---|---|---|
| P1 | | | | | | | | | |
| P2 | | | | | | | | | |
| P3 | | | | | | | | | |
| P4 | | | | | | | | | |
| P5 | | | | | | | | | |
| **Total** | | | | | | | | | |

## Hoja por persona

Copia este bloque para cada una:

```
Persona: P__     Perfil: no técnico / sistemas / salud o selección
Fecha:           Equipo: laptop / celular

T1 ¿De qué trata?      sí / no    Dijo:
T2 2024 y Lima         sí / no    Dudó en:
T3 Partida completa    sí / no    Minutos:       Dudó en:
T4 Explica resultado   sí / no    Dijo:
T5 Datos antes         sí / no    Dudó en:
T6 ¿Valió el modelo?   sí / no    Dijo:

1. ¿Qué aprendiste? (frase exacta)

2. ¿Sirve para saber dónde hay dengue hoy?    Dijo:
3. ¿Dice cuántos casos evitas?                Dijo:
4. Lo más confuso:
5. Qué quitaría:

Preguntas que hizo en voz alta:
```
