"""¿La mejora es real? Remuestreo de periodos y comparación con datos más rápidos.

Uso: python -m centinela.analisis
"""

import numpy as np

from centinela.evaluacion import DESARROLLO, ESTRES, Matriz, captura_anual
from centinela.modelos import CANDIDATOS, evaluar
from centinela.panel import cargar_panel


def mejora(resultados: list[dict[str, np.ndarray]], modelo: str) -> float:
    """Puntos sobre R1, en promedio simple de los años."""
    return float(np.mean([
        100 * (r[modelo].sum() - r["R1 inercia"].sum()) / r["Total"].sum() for r in resultados
    ]))


def intervalo(resultados, modelo: str, repeticiones: int = 5000) -> tuple[float, float]:
    """Intervalo del 90 % remuestreando los 13 periodos dentro de cada año."""
    rng = np.random.default_rng(0)
    valores = []
    for _ in range(repeticiones):
        muestra = []
        for r in resultados:
            i = rng.integers(0, len(r["Total"]), len(r["Total"]))
            muestra.append({n: v[i] for n, v in r.items()})
        valores.append(mejora(muestra, modelo))
    return tuple(np.percentile(valores, [5, 95]))


def main() -> None:
    m = Matriz.desde_panel(cargar_panel())
    for titulo, anos in (("Desarrollo", DESARROLLO), ("Estrés", ESTRES)):
        resultados = [evaluar(m, a) for a in anos]
        print(titulo)
        for modelo in CANDIDATOS:
            bajo, alto = intervalo(resultados, modelo)
            ganados = sum(r[modelo].sum() > r["R1 inercia"].sum() for r in resultados)
            print(f"  {modelo}: {mejora(resultados, modelo):+.2f} [{bajo:+.2f}, {alto:+.2f}], gana {ganados}/{len(anos)}")
            for nombre, tramo in (("sem 1-12", slice(0, 3)), ("sem 13-24", slice(3, 6)), ("sem 25-52", slice(6, 13))):
                parte = [{n: v[tramo] for n, v in r.items()} for r in resultados]
                print(f"     {nombre}: {mejora(parte, modelo):+.2f}")
    print("R1 según el retraso de los datos (media de desarrollo)")
    for d in (0, 1, 2, 4):
        print(f"  d={d}: {100 * np.mean([captura_anual(m, a, retraso=d)['R1 inercia'] for a in DESARROLLO]):.1f}")


if __name__ == "__main__":
    main()
