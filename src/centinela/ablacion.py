"""Agrega datos de uno en uno y mide cuánto suma cada paso.

Uso: python -m centinela.ablacion [casos] [vecinos] [vecinos+clima] [vecinos+clima+nino]
"""

import sys

from centinela.analisis import intervalo, mejora
from centinela.evaluacion import DESARROLLO, ESTRES, Matriz
from centinela.externos import Clima, Nino, Vecinos
from centinela.modelos import CANDIDATOS, evaluar
from centinela.panel import cargar_panel

TRAMOS = (("sem 1-12", slice(0, 3)), ("sem 13-24", slice(3, 6)), ("sem 25-52", slice(6, 13)))


def main() -> None:
    m = Matriz.desde_panel(cargar_panel())
    pasos = {
        "casos": (),
        "vecinos": (Vecinos,),
        "vecinos+clima": (Vecinos, Clima),
        "vecinos+clima+nino": (Vecinos, Clima, Nino),
    }
    for paso in sys.argv[1:] or pasos:
        bloques = tuple(b.desde_archivo(m) for b in pasos[paso])
        print(f"\n== {paso}", flush=True)
        for titulo, anos in (("desarrollo", DESARROLLO), ("estrés", ESTRES)):
            r = [evaluar(m, a, bloques=bloques) for a in anos]
            for modelo in CANDIDATOS:
                bajo, alto = intervalo(r, modelo, 2000)
                por_ano = [100 * (x[modelo].sum() - x["R1 inercia"].sum()) / x["Total"].sum() for x in r]
                tramos = " ".join(
                    f"{n}={mejora([{k: v[t] for k, v in x.items()} for x in r], modelo):+.2f}" for n, t in TRAMOS
                )
                print(
                    f"{titulo:<10} {modelo:<22} {mejora(r, modelo):+.2f} [{bajo:+.2f}, {alto:+.2f}] "
                    f"gana {sum(v > 0 for v in por_ano)}/{len(anos)} | "
                    + " ".join(f"{a}:{v:+.1f}" for a, v in zip(anos, por_ano)) + f" | {tramos}",
                    flush=True,
                )


if __name__ == "__main__":
    main()
