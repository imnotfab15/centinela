from datetime import date, timedelta

import numpy as np
import pytest
from test_evaluacion import aleatoria
from test_variables import con_futuro_alterado

from centinela.clima import celda, semanal
from centinela.externos import Clima, Vecinos
from centinela.geografia import asignar, distancias_km
from centinela.variables import calcular, entrenamiento


def test_distancia_lima_piura():
    d = distancias_km(np.array([-12.05, -5.19]), np.array([-77.04, -80.63]))
    assert d[0, 0] == 0
    assert d[0, 1] == pytest.approx(859, abs=10)


def test_distrito_sin_limite_toma_su_provincia():
    t = asignar(["010101", "010103"], {"010101": (0.0, 0.0), "010102": (2.0, 4.0)})
    assert t.row(1) == ("010103", 1.0, 2.0, True)


def test_vecino_no_se_cuenta_a_si_mismo_y_pesa_por_cercania():
    m = aleatoria(3)
    m.casos[:] = 0
    w0 = m.columna[2016, 21]
    m.casos[0, w0 - 3] = 100
    x = Vecinos(np.array([0.0, 0.1, 3.0]), np.zeros(3)).calcular(m, w0, 2)
    assert x[0, 0] == 0
    assert x[1, 0] > x[2, 0] > 0


@pytest.mark.parametrize("retraso", [1, 2, 4])
def test_vecinos_no_miran_el_futuro(retraso):
    m = aleatoria()
    b = (Vecinos(np.linspace(-10, -5, 30), np.full(30, -78.0)),)
    otra = con_futuro_alterado(m, m.columna[2016, 1] - retraso)
    for a, c in zip(entrenamiento(m, 2016, retraso, b), entrenamiento(otra, 2016, retraso, b)):
        np.testing.assert_array_equal(a, c)
    w0 = m.columna[2016, 1]
    np.testing.assert_array_equal(calcular(m, w0, retraso, b)[0], calcular(otra, w0, retraso, b)[0])


def test_clima_termina_en_la_semana_previa_a_la_decision():
    m = aleatoria()
    w0 = m.columna[2016, 21]
    rng = np.random.default_rng(0)
    lluvia, temp = rng.random(m.casos.shape), rng.random(m.casos.shape)
    base = Clima(lluvia, temp).calcular(m, w0, 2)
    futuro = [x.copy() for x in (lluvia, temp)]
    for x in futuro:
        x[:, w0 - 1 :] = 999  # t en adelante
    np.testing.assert_array_equal(base, Clima(*futuro).calcular(m, w0, 2))
    futuro[0][:, w0 - 2] = 999  # t-1 sí se conoce
    assert (base != Clima(*futuro).calcular(m, w0, 2)).any()


def test_clima_semanal():
    ini = date(2020, 1, 5)
    dias = {f"{ini + timedelta(days=d):%Y%m%d}": float(d) for d in range(7)}
    assert semanal({"T2M": dias, "PRECTOTCORR": dias}, [ini]) == {"temperatura": [3.0], "lluvia": [21.0]}
    with pytest.raises(ValueError):
        semanal({"T2M": dias, "PRECTOTCORR": dict.fromkeys(dias, -999.0)}, [ini])


def test_celda():
    assert celda(-5.19, -80.63) == (-5.0, -80.625)
