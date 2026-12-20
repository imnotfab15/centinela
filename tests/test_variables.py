import numpy as np
import pytest
from test_evaluacion import aleatoria

from centinela.evaluacion import Matriz
from centinela.variables import NOMBRES, calcular, entrenamiento, exposicion


def con_futuro_alterado(m, corte):
    casos = m.casos.copy()
    casos[:, corte:] = np.random.default_rng(1).integers(0, 10_000, casos[:, corte:].shape)
    return Matriz(casos, m.distritos, m.columna)


@pytest.mark.parametrize("retraso", [1, 2, 4])
def test_variables_no_miran_el_futuro(retraso):
    m = aleatoria()
    w0 = m.columna[2016, 21]
    otra = con_futuro_alterado(m, w0 - retraso)
    for a, b in zip(calcular(m, w0, retraso), calcular(otra, w0, retraso)):
        np.testing.assert_array_equal(a, b)
    np.testing.assert_array_equal(exposicion(m, w0, retraso), exposicion(otra, w0, retraso))


@pytest.mark.parametrize("retraso", [1, 2])
def test_entrenamiento_no_mira_el_futuro(retraso):
    m = aleatoria()
    corte = m.columna[2016, 1] - retraso  # primera semana desconocida al decidir
    otra = con_futuro_alterado(m, corte)
    for a, b in zip(entrenamiento(m, 2016, retraso), entrenamiento(otra, 2016, retraso)):
        np.testing.assert_array_equal(a, b)


def test_forma_y_valores_finitos():
    m = aleatoria()
    x, activo = calcular(m, m.columna[2016, 21], 2)
    assert x.shape == (len(m.distritos), len(NOMBRES))
    assert np.isfinite(x).all()
    assert not activo[0]  # el distrito 00 nunca tiene casos
