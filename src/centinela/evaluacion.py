"""Reglas simples y Captura@K (diseño, secciones 4, 7 y 8).

Uso: python -m centinela.evaluacion
"""

from dataclasses import dataclass

import numpy as np
import polars as pl

from centinela.panel import cargar_panel

DESARROLLO = (2016, 2017, 2018, 2019, 2022)
ESTRES = (2020, 2021, 2023)
REGLAS = ("R1 inercia", "R2 estacional", "R3 crecimiento")


@dataclass(frozen=True)
class Matriz:
    """Casos como matriz distrito x semana, en orden temporal."""

    casos: np.ndarray
    distritos: tuple[str, ...]
    columna: dict[tuple[int, int], int]  # (año, semana) -> columna

    @classmethod
    def desde_panel(cls, panel: pl.DataFrame) -> "Matriz":
        panel = panel.sort("ubigeo", "inicio")
        distritos = tuple(panel["ubigeo"].unique(maintain_order=True))
        semanas = panel.select("inicio", "ano", "semana").unique().sort("inicio")
        casos = panel["casos"].to_numpy().reshape(len(distritos), semanas.height)
        columna = {(a, s): i for i, (_, a, s) in enumerate(semanas.rows())}
        return cls(casos.astype(np.int64), distritos, columna)


def periodos(ano: int) -> list[tuple[int, int]]:
    """Primera semana de cada periodo evaluado."""
    return [(ano, semana) for semana in range(1, 50, 4)]


def resultado(m: Matriz, ano: int, semana: int) -> np.ndarray:
    """Casos por distrito en las 4 semanas del periodo."""
    ini = m.columna[ano, semana]
    return m.casos[:, ini : ini + 4].sum(axis=1)


def puntajes(m: Matriz, ano: int, semana: int, retraso: int) -> dict[str, np.ndarray]:
    """Puntaje de cada regla usando solo lo conocido en la semana de decisión."""
    decision = m.columna[ano, semana] - 1
    fin = decision - retraso + 1  # primera columna todavía desconocida
    conocidos = m.casos[:, :fin]
    ultimas = conocidos[:, -4:].sum(axis=1)
    previas = conocidos[:, -8:-4].sum(axis=1)

    estacional = np.zeros(len(m.distritos))
    for atras in range(1, 6):
        ini = m.columna[ano - atras, semana]
        estacional += conocidos[:, ini : ini + 4].sum(axis=1) / 5

    factor = np.clip((ultimas + 1) / (previas + 1), 0.5, 2)
    return {
        "R1 inercia": ultimas.astype(float),
        "R2 estacional": estacional,
        "R3 crecimiento": ultimas * factor,
    }


def elegir(m: Matriz, puntaje: np.ndarray, ano: int, semana: int, retraso: int, k: int) -> np.ndarray:
    """Los k mejores; desempata por casos del último año conocido y luego ubigeo."""
    fin = m.columna[ano, semana] - retraso
    ultimo_ano = m.casos[:, max(0, fin - 52) : fin].sum(axis=1)
    return np.lexsort((np.arange(len(puntaje)), -ultimo_ano, -puntaje))[:k]


def captura_anual(m: Matriz, ano: int, k: int = 20, retraso: int = 2) -> dict[str, float]:
    """Casos captados en el año ÷ casos del país en los mismos periodos."""
    captados = dict.fromkeys((*REGLAS, "Ideal"), 0)
    total = 0
    for a, s in periodos(ano):
        real = resultado(m, a, s)
        total += real.sum()
        captados["Ideal"] += np.sort(real)[-k:].sum()
        for regla, puntaje in puntajes(m, a, s, retraso).items():
            captados[regla] += real[elegir(m, puntaje, a, s, retraso, k)].sum()
    return {nombre: float(valor / total) for nombre, valor in captados.items()}


def tabla(m: Matriz, anos: tuple[int, ...], k: int = 20, retraso: int = 2) -> pl.DataFrame:
    return pl.DataFrame([{"ano": a, **captura_anual(m, a, k, retraso)} for a in anos])


def main() -> None:
    m = Matriz.desde_panel(cargar_panel())

    def mostrar(titulo: str, anos: tuple[int, ...], **opciones) -> None:
        t = tabla(m, anos, **opciones)
        print(f"\n{titulo}")
        for fila in t.iter_rows(named=True):
            print(" ", fila["ano"], *(f"{n}={100 * fila[n]:.1f}" for n in (*REGLAS, "Ideal")))
        print("  media", *(f"{n}={100 * t[n].mean():.1f}" for n in (*REGLAS, "Ideal")))

    mostrar("Desarrollo, K=20, d=2 (principal)", DESARROLLO)
    mostrar("Estrés, K=20, d=2", ESTRES)
    for k in (10, 50):
        mostrar(f"Desarrollo, K={k}, d=2", DESARROLLO, k=k)
    for d in (1, 4):
        mostrar(f"Desarrollo, K=20, d={d}", DESARROLLO, retraso=d)


if __name__ == "__main__":
    main()
