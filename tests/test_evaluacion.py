import numpy as np
import polars as pl
import pytest

from centinela.calendario import inicio_semana, semanas_del_ano
from centinela.evaluacion import (
    Matriz, captura_anual, elegir, periodos, puntajes, resultado,
)


def matriz(casos_por_distrito):
    """Cada función recibe (año, semana) y devuelve casos."""
    filas = [
        (u, a, s, inicio_semana(a, s), f(a, s))
        for u, f in casos_por_distrito.items()
        for a in range(2010, 2018)
        for s in range(1, semanas_del_ano(a) + 1)
    ]
    return Matriz.desde_panel(
        pl.DataFrame(filas, schema=["ubigeo", "ano", "semana", "inicio", "casos"], orient="row")
    )


def aleatoria(n=30):
    rng = np.random.default_rng(0)
    return matriz({f"{i:02d}": (lambda a, s, t=i: int(rng.poisson(t / 5))) for i in range(n)})


def test_13_periodos_sin_superposicion():
    semanas = [s + i for _, s in periodos(2016) for i in range(4)]
    assert semanas == list(range(1, 53))


@pytest.mark.parametrize("retraso", [1, 2, 4])
@pytest.mark.parametrize("semana", [1, 25])
def test_cambiar_el_futuro_no_cambia_la_eleccion(retraso, semana):
    m = aleatoria()
    corte = m.columna[2016, semana] - retraso
    alterada = m.casos.copy()
    alterada[:, corte:] = np.random.default_rng(1).integers(0, 10_000, alterada[:, corte:].shape)
    otra = Matriz(alterada, m.distritos, m.columna)
    antes, despues = (puntajes(x, 2016, semana, retraso) for x in (m, otra))
    for regla in antes:
        np.testing.assert_array_equal(antes[regla], despues[regla])
        np.testing.assert_array_equal(
            elegir(m, antes[regla], 2016, semana, retraso, 5),
            elegir(otra, despues[regla], 2016, semana, retraso, 5),
        )


def test_usa_la_ultima_semana_conocida():
    """Con d=2 y periodo desde la semana 25, t=24 y lo último conocido es la 22."""
    m = matriz({"a": lambda a, s: int((a, s) == (2016, 22)), "b": lambda a, s: int((a, s) == (2016, 23))})
    assert puntajes(m, 2016, 25, 2)["R1 inercia"].tolist() == [1, 0]
    assert puntajes(m, 2016, 25, 1)["R1 inercia"].tolist() == [1, 1]


def test_estacional_promedia_5_anos_y_crecimiento_se_limita():
    m = matriz({"a": lambda a, s: 10 if s == 26 else 0, "b": lambda a, s: 9 if (a, s) == (2016, 22) else 0})
    p = puntajes(m, 2016, 25, 2)
    assert p["R2 estacional"].tolist() == [10, 0]
    assert p["R3 crecimiento"].tolist() == [0, 18]


def test_captura_conocida_a_mano():
    m = matriz({"a": lambda a, s: 3, "b": lambda a, s: 1})
    c = captura_anual(m, 2016, k=1)
    assert c["R1 inercia"] == c["Ideal"] == 0.75


def test_ninguna_regla_supera_a_la_ideal():
    c = captura_anual(aleatoria(), 2016, k=5)
    assert all(v <= c["Ideal"] for v in c.values())


def test_resultado_suma_4_semanas():
    m = matriz({"a": lambda a, s: s})
    assert resultado(m, 2016, 5).tolist() == [5 + 6 + 7 + 8]
