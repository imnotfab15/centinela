import polars as pl
from shapely.geometry import box, mapping
from test_evaluacion import matriz

from centinela.exportar import momento, panorama, trazar
from centinela.nombres import con_tildes


def elemento(codigo, x):
    return {
        "properties": {"adm3_srcid": f"PE{codigo}", "adm3_name": codigo, "adm2_name": "P", "adm1_name": "Junin"},
        "geometry": mapping(box(x, 0, x + 1, 1)),
    }


def test_momento_muestra_solo_hasta_una_semana_antes_de_decidir():
    """Periodo desde la semana 25: t=24; con d=1 lo último visible es la 23."""
    m = matriz({"a": lambda a, s: s, "b": lambda a, s: 0})
    r = momento(m, ["b", "a", "nuevo"], 2016, 25, k=1)
    assert r["casos"] == [[0] * 9, list(range(15, 24)), [0] * 9]
    assert r["despues"] == [0, 25 + 26 + 27 + 28, 0]
    assert r["regla"] == {"1": [1], "2": [1]} and r["ideal"] == [1]
    assert (r["decision"], r["inicio"], r["fin"]) == ("2016-06-18", "2016-06-19", "2016-07-16")
    assert r["conocido"] == {"1": "2016-06-11", "2": "2016-06-04"}


def test_panorama_no_pierde_casos():
    """120604 se dibuja dentro de 120699; 129999 no tiene límite, pero suma al total."""
    panel = pl.DataFrame(
        {"ubigeo": ["120601", "120604", "129999"], "ano": [2023] * 3, "casos": [5, 7, 2]}
    )
    p = panorama(panel, [elemento("120601", 0), elemento("120699", 1), elemento("120602", 2)])
    assert p["nacional"] == [14]
    assert [d.get("casos") for d in p["distritos"]] == [[5], [7], None]
    assert p["sin_limite"] == {"distritos": 1, "casos": 2}
    assert p["departamentos"] == [{"id": "12", "nombre": "Junín", "casos": [14]}]


def test_trazos():
    d = trazar([box(0, 0, 1, 1), box(1, 0, 2, 1)], 0.003, ["x", "x"])
    assert d["alto"] == 500 and len(d["trazos"]) == 2
    assert d["bordes"].count("M") == 1  # un solo contorno para el grupo


def test_tildes():
    assert con_tildes("San Martin de Porres") == "San Martín de Porres"
    assert con_tildes("San Miguel de el Faique") == "San Miguel de El Faique"
    assert con_tildes("Martinez") == "Martinez"
