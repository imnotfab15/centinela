import numpy as np
import pytest

from centinela.analisis import intervalo, mejora


def ano(modelo, regla, total):
    return {"M": np.array(modelo), "R1 inercia": np.array(regla), "Total": np.array(total)}


def test_mejora_da_el_mismo_peso_a_cada_ano():
    grande, chico = ano([600], [500], [1000]), ano([5], [5], [10])
    assert mejora([grande, chico], "M") == pytest.approx(5.0)


def test_sin_diferencia_el_intervalo_es_cero():
    r = ano([5, 6], [5, 6], [10, 10])
    assert intervalo([r], "M", 50) == (0, 0)
