"""Variables calculadas solo con casos conocidos en la semana de decisión.

`w0` es la columna donde empieza el periodo a predecir. Con retraso `d`, la
primera columna desconocida es `w0 - d`.
"""

import numpy as np

from centinela.evaluacion import Matriz

ANOS_HISTORIA = 5
MINIMO_W0 = 53 * ANOS_HISTORIA + 8

NOMBRES = (
    "semana_1", "semana_2", "semana_3", "semana_4",
    "ultimas_4", "previas_4", "ultimas_12", "ultimas_52", "maximo_52",
    "crecimiento", "semanas_con_casos_12",
    "estacional", "estacional_crec_dep",
    "provincia_4", "provincia_crec", "departamento_4", "departamento_crec",
    "pais_4", "pais_crec", "parte_departamento",
    "seno", "coseno",
)


def _sumar_por_grupo(valores: np.ndarray, grupo: np.ndarray) -> np.ndarray:
    return np.bincount(grupo, weights=valores)[grupo]


def _grupo(m: Matriz, digitos: int) -> np.ndarray:
    return np.unique([u[:digitos] for u in m.distritos], return_inverse=True)[1]


def calcular(m: Matriz, w0: int, retraso: int, bloques: tuple = ()) -> tuple[np.ndarray, np.ndarray]:
    """Devuelve (variables, activo). `activo`: ya tuvo algún caso conocido."""
    if w0 < MINIMO_W0:
        raise ValueError("No hay historia suficiente")
    c = m.casos[:, : w0 - retraso].astype(float)  # nada posterior entra
    provincia, departamento = _grupo(m, 4), _grupo(m, 2)

    u4, p4 = c[:, -4:].sum(1), c[:, -8:-4].sum(1)
    u52 = c[:, -52:]

    # Mismas semanas en años previos: lo que siguió y lo que había al decidir.
    despues = np.zeros(len(c))
    antes = np.zeros(len(c))
    for k in range(1, ANOS_HISTORIA + 1):
        ini = w0 - 52 * k
        despues += c[:, ini : ini + 4].sum(1) / ANOS_HISTORIA
        antes += c[:, ini - retraso - 4 : ini - retraso].sum(1) / ANOS_HISTORIA

    def crec(a, b):
        return np.log((a + 1) / (b + 1))

    prov4, prov_p4 = _sumar_por_grupo(u4, provincia), _sumar_por_grupo(p4, provincia)
    dep4, dep_p4 = _sumar_por_grupo(u4, departamento), _sumar_por_grupo(p4, departamento)
    angulo = 2 * np.pi * (w0 % 52.18) / 52.18
    n = np.ones(len(c))

    columnas = (
        *(np.log1p(c[:, -i]) for i in (1, 2, 3, 4)),
        np.log1p(u4), np.log1p(p4), np.log1p(c[:, -12:].sum(1)),
        np.log1p(u52.sum(1)), np.log1p(u52.max(1)),
        crec(u4, p4), (c[:, -12:] > 0).sum(1),
        np.log1p(despues),
        crec(_sumar_por_grupo(despues, departamento), _sumar_por_grupo(antes, departamento)),
        np.log1p(prov4 - u4), crec(prov4, prov_p4),
        np.log1p(dep4 - u4), crec(dep4, dep_p4),
        n * np.log1p(u4.sum()), n * crec(u4.sum(), p4.sum()),
        u4 / (dep4 + 1),
        n * np.sin(angulo), n * np.cos(angulo),
    )
    extra = [b.calcular(m, w0, retraso) for b in bloques]
    return np.column_stack([*columnas, *extra]), c.sum(1) > 0


def exposicion(m: Matriz, w0: int, retraso: int) -> np.ndarray:
    """Lo que esperaría la regla R1: se repiten las últimas 4 semanas conocidas."""
    return m.casos[:, w0 - retraso - 4 : w0 - retraso].sum(1) + 0.5


def entrenamiento(
    m: Matriz, ano: int, retraso: int, bloques: tuple = ()
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Filas cuyo resultado ya se conocía en la primera decisión del año."""
    ultima_conocida = m.columna[ano, 1] - 1 - retraso
    xs, ys, es = [], [], []
    for w0 in range(MINIMO_W0, ultima_conocida - 3 + 1):
        x, activo = calcular(m, w0, retraso, bloques)
        xs.append(x[activo].astype(np.float32))
        ys.append(m.casos[activo, w0 : w0 + 4].sum(1))
        es.append(exposicion(m, w0, retraso)[activo])
    return np.vstack(xs), np.concatenate(ys).astype(float), np.concatenate(es)
