"""Prueba final con todo congelado (docs/prueba_final.md). Se ejecuta una vez.

Uso: python -m centinela.prueba_final
"""

import numpy as np

from centinela.analisis import intervalo, mejora
from centinela.evaluacion import Matriz, captura_anual
from centinela.externos import Clima, Vecinos
from centinela.modelos import evaluar
from centinela.panel import cargar_panel

PRUEBA = (2024, 2025)
MODELO = "M1 regresión"


def main() -> None:
    m = Matriz.desde_panel(cargar_panel(incluir_prueba=True))
    bloques = (Vecinos.desde_archivo(m), Clima.desde_archivo(m))
    resultados = []
    antes = []
    for ano in PRUEBA:
        r = evaluar(m, ano, bloques=bloques)
        resultados.append(r)
        base = captura_anual(m, ano)
        rapido = captura_anual(m, ano, retraso=1)["R1 inercia"]
        antes.append(100 * (rapido - base["R1 inercia"]))
        modelo = 100 * r[MODELO].sum() / r["Total"].sum()
        print(ano, f"casos={r['Total'].sum()} modelo={modelo:.1f}",
              *(f"{n}={100 * v:.1f}" for n, v in base.items()), f"R1(d=1)={100 * rapido:.1f}")
        print("   ventaja por periodo:", (100 * (r[MODELO] - r["R1 inercia"]) / r["Total"]).round(1).tolist())
    bajo, alto = intervalo(resultados, MODELO)
    print(f"modelo - R1: {mejora(resultados, MODELO):+.2f} [{bajo:+.2f}, {alto:+.2f}]")
    print(f"R1 con una semana menos de retraso: {np.mean(antes):+.2f}")


if __name__ == "__main__":
    main()
