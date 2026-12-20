from datetime import date

import polars as pl
import pytest

from centinela.calendario import inicio_semana, normalizar_semana, semanas_del_ano
from centinela.panel import agregar_casos, cargar_panel, verificar_archivo


def casos(*filas):
    return pl.DataFrame(
        [("D", "P", f"N{u}", u, str(a), str(s)) for u, a, s in filas],
        schema=["departamento", "provincia", "distrito", "ubigeo", "ano", "semana"],
        orient="row",
    )


def valor(panel, ubigeo, ano, semana):
    return panel.filter(ubigeo=ubigeo, ano=ano, semana=semana)["casos"].item()


def test_anos_con_semana_53():
    assert [a for a in range(2000, 2026) if semanas_del_ano(a) == 53] == [2003, 2008, 2014, 2020, 2025]


def test_inicio_semana():
    assert inicio_semana(2023, 1) == date(2023, 1, 1)
    assert inicio_semana(2025, 1) == date(2024, 12, 29)
    with pytest.raises(ValueError):
        inicio_semana(2023, 53)


def test_solo_se_corrige_la_semana_53_de_2009():
    assert normalizar_semana(2009, 53) == 52
    assert normalizar_semana(2020, 53) == 53


def test_completa_ceros_y_conserva_filas_identicas():
    panel = agregar_casos(casos(("1", 2022, 5), ("1", 2022, 5), ("2", 2023, 1)))
    assert panel.height == 2 * (52 + 52)
    assert valor(panel, "1", 2022, 5) == 2
    assert valor(panel, "1", 2022, 6) == 0
    assert panel["casos"].sum() == 3


def test_semana_53_de_2009_se_suma_a_la_52():
    panel = agregar_casos(casos(("1", 2009, 52), ("1", 2009, 53)))
    assert valor(panel, "1", 2009, 52) == 2


def test_semana_inexistente_falla():
    with pytest.raises(ValueError):
        agregar_casos(casos(("1", 2022, 53), ("1", 2022, 1)))


def test_prueba_final_oculta_por_defecto(tmp_path):
    ruta = tmp_path / "panel.parquet"
    agregar_casos(casos(("1", 2023, 1), ("1", 2024, 1))).write_parquet(ruta)
    assert cargar_panel(ruta)["ano"].max() == 2023
    assert cargar_panel(ruta, incluir_prueba=True)["ano"].max() == 2024


def test_archivo_distinto_se_rechaza(tmp_path):
    ruta = tmp_path / "x.csv"
    ruta.write_text("otro")
    with pytest.raises(ValueError):
        verificar_archivo(ruta)
