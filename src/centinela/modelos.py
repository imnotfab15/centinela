"""Modelos candidatos con solo casos (fase 2a).

M1  regresión de Poisson regularizada, relativa a R1
M2a LightGBM Poisson que corrige a R1 (parte de su valor)
M2b LightGBM Tweedie directo, sin partir de R1

Los parámetros se fijaron antes de ver resultados. Uso: python -m centinela.modelos
"""

from collections.abc import Callable

import lightgbm as lgb
import numpy as np
from sklearn.linear_model import PoissonRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from centinela.evaluacion import DESARROLLO, ESTRES, Matriz, elegir, periodos, puntajes, resultado
from centinela.panel import cargar_panel
from centinela.variables import calcular, entrenamiento, exposicion

SEMILLAS = (0, 1, 2)
ARBOLES = 300
PARAMETROS = {
    "learning_rate": 0.03, "num_leaves": 15, "min_data_in_leaf": 200,
    "feature_fraction": 0.7, "bagging_fraction": 0.7, "bagging_freq": 1,
    "lambda_l2": 10.0, "verbosity": -1, "deterministic": True, "force_row_wise": True,
}

Predictor = Callable[[np.ndarray, np.ndarray], np.ndarray]


def m1(x: np.ndarray, y: np.ndarray, e: np.ndarray) -> Predictor:
    modelo = make_pipeline(StandardScaler(), PoissonRegressor(alpha=1.0, max_iter=500))
    modelo.fit(x, y / e, poissonregressor__sample_weight=e)
    return lambda x, e: modelo.predict(x) * e


def _lightgbm(objetivo: dict, relativo: bool):
    def ajustar(x, y, e) -> Predictor:
        datos = lgb.Dataset(
            x, y, init_score=np.log(e) if relativo else None,
            free_raw_data=False,
        )
        modelos = [
            lgb.train({**PARAMETROS, **objetivo, "seed": s}, datos, ARBOLES) for s in SEMILLAS
        ]

        def predecir(x, e):
            crudo = np.mean([b.predict(x, raw_score=True) for b in modelos], axis=0)
            return np.exp(crudo + (np.log(e) if relativo else 0))

        return predecir

    return ajustar


CANDIDATOS = {
    "M1 regresión": m1,
    "M2a LightGBM sobre R1": _lightgbm({"objective": "poisson"}, relativo=True),
    "M2b LightGBM directo": _lightgbm(
        {"objective": "tweedie", "tweedie_variance_power": 1.5}, relativo=False
    ),
}


def evaluar(
    m: Matriz, ano: int, k: int = 20, retraso: int = 2, bloques: tuple = (),
    candidatos: tuple[str, ...] = tuple(CANDIDATOS),
) -> dict[str, np.ndarray]:
    """Casos captados por periodo. Incluye R1, la lista ideal y el total."""
    x, y, e = entrenamiento(m, ano, retraso, bloques)
    predictores = {n: CANDIDATOS[n](x, y, e) for n in candidatos}
    filas: dict[str, list[int]] = {n: [] for n in ("R1 inercia", *candidatos, "Ideal", "Total")}
    for a, s in periodos(ano):
        real = resultado(m, a, s)
        w0 = m.columna[a, s]
        variables, activo = calcular(m, w0, retraso, bloques)
        listas = {"R1 inercia": puntajes(m, a, s, retraso)["R1 inercia"]}
        for nombre, predecir in predictores.items():
            p = np.zeros(len(real))
            p[activo] = predecir(variables[activo].astype(np.float32), exposicion(m, w0, retraso)[activo])
            listas[nombre] = p
        for nombre, puntaje in listas.items():
            filas[nombre].append(int(real[elegir(m, puntaje, a, s, retraso, k)].sum()))
        filas["Ideal"].append(int(np.sort(real)[-k:].sum()))
        filas["Total"].append(int(real.sum()))
    return {n: np.array(v) for n, v in filas.items()}


def main() -> None:
    m = Matriz.desde_panel(cargar_panel())
    for titulo, anos in (("Desarrollo", DESARROLLO), ("Estrés", ESTRES)):
        print(titulo)
        capturas = []
        for ano in anos:
            r = evaluar(m, ano)
            capturas.append({n: 100 * v.sum() / r["Total"].sum() for n, v in r.items() if n != "Total"})
            print(" ", ano, *(f"{n}={v:.1f}" for n, v in capturas[-1].items()), flush=True)
        print("  media", *(f"{n}={np.mean([c[n] for c in capturas]):.1f}" for n in capturas[0]))


if __name__ == "__main__":
    main()
