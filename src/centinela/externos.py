"""Bloques de variables que se suman a los casos (fase 2b).

Cada bloque recibe la matriz de casos, `w0` (inicio del periodo a predecir) y
el retraso, y devuelve una fila por distrito.
"""

from typing import Protocol

import numpy as np
import polars as pl

from centinela.clima import CLIMA
from centinela.evaluacion import Matriz
from centinela.geografia import CENTROIDES, distancias_km


class Bloque(Protocol):
    def calcular(self, m: Matriz, w0: int, retraso: int) -> np.ndarray: ...


class Vecinos:
    """Casos recientes de otros distritos; pesan menos cuanto más lejos están."""

    def __init__(self, lat: np.ndarray, lon: np.ndarray, escalas_km: tuple[float, ...] = (50, 150)):
        d = distancias_km(lat, lon)
        self.pesos = []
        for escala in escalas_km:
            p = np.exp(-d / escala)
            np.fill_diagonal(p, 0)
            self.pesos.append(p)

    @classmethod
    def desde_archivo(cls, m: Matriz) -> "Vecinos":
        t = pl.read_parquet(CENTROIDES).sort("ubigeo")
        if tuple(t["ubigeo"]) != m.distritos:
            raise ValueError("Los distritos no coinciden con el panel")
        return cls(t["lat"].to_numpy(), t["lon"].to_numpy())

    def calcular(self, m: Matriz, w0: int, retraso: int) -> np.ndarray:
        fin = w0 - retraso
        ultimas = m.casos[:, fin - 4 : fin].sum(1)
        previas = m.casos[:, fin - 8 : fin - 4].sum(1)
        columnas = []
        for p in self.pesos:
            u, v = p @ ultimas, p @ previas
            columnas += [np.log1p(u), np.log((u + 1) / (v + 1))]
        return np.column_stack(columnas)


class Clima:
    """Lluvia y temperatura hasta la semana anterior a la decisión (t-1)."""

    ANOS = 5

    def __init__(self, lluvia: np.ndarray, temperatura: np.ndarray):
        self.lluvia, self.temperatura = lluvia, temperatura

    @classmethod
    def desde_archivo(cls, m: Matriz) -> "Clima":
        t = pl.read_parquet(CLIMA).sort("ubigeo", "inicio")
        if tuple(t["ubigeo"].unique(maintain_order=True)) != m.distritos:
            raise ValueError("Los distritos no coinciden con el panel")
        forma = (len(m.distritos), -1)
        n = m.casos.shape[1]  # mismas semanas que el panel
        return cls(*(t[c].to_numpy().reshape(forma)[:, :n] for c in ("lluvia", "temperatura")))

    def calcular(self, m: Matriz, w0: int, retraso: int) -> np.ndarray:
        fin = w0 - 2 + 1  # t = w0-1; se conoce hasta t-1 = w0-2, inclusive
        columnas = []
        for datos, es_lluvia in ((self.lluvia, True), (self.temperatura, False)):
            def ventana(hasta: int, largo: int) -> np.ndarray:
                v = datos[:, hasta - largo : hasta]
                return np.log1p(v.sum(1)) if es_lluvia else v.mean(1)

            columnas += [ventana(fin, 4), ventana(fin - 4, 4), ventana(fin - 8, 4)]
            # Diferencia con lo normal en las mismas semanas de años previos.
            for largo in (4, 12):
                normal = np.mean([ventana(fin - 52 * k, largo) for k in range(1, self.ANOS + 1)], axis=0)
                columnas.append(ventana(fin, largo) - normal)
        return np.column_stack(columnas)
