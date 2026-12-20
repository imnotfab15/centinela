import numpy as np
from test_evaluacion import matriz

from centinela.exportar import momento, trazos
from shapely.geometry import box, mapping


def elemento(codigo, x):
    return {
        "properties": {"adm3_srcid": f"PE{codigo}", "adm3_name": codigo, "adm2_name": "P"},
        "geometry": mapping(box(x, 0, x + 1, 1)),
    }


def test_momento_muestra_solo_hasta_una_semana_antes_de_decidir():
    """Periodo desde la semana 25: t=24; con d=1 lo último visible es la 23."""
    m = matriz({"a": lambda a, s: s, "b": lambda a, s: 0})
    r = momento(m, [elemento("a", 0), elemento("b", 1), elemento("nuevo", 2)], 2016, 25, k=1)
    a, b, nuevo = r["distritos"]
    assert a["casos"] == list(range(15, 24))
    assert a["despues"] == 25 + 26 + 27 + 28
    assert nuevo["casos"] == [0] * 9
    assert r["regla"] == {"1": ["a"], "2": ["a"]} and r["ideal"] == ["a"]
    assert r["decision"] == "2016-06-18"
    assert r["conocido"] == {"1": "2016-06-11", "2": "2016-06-04"}
    assert r["fin"] == "2016-07-16"


def test_trazos_empiezan_en_cero():
    caminos, centros, alto = trazos([box(0, 0, 1, 1), box(1, 0, 2, 1)])
    assert all(c.startswith("M") and c.endswith("Z") for c in caminos)
    assert np.array(centros).min() >= 0 and alto == 500
