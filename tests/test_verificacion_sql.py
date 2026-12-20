"""Recalcula R1 y la lista ideal en SQL, sin usar el código de evaluacion.py."""

import pytest

from centinela.evaluacion import DESARROLLO, Matriz, captura_anual
from centinela.panel import PANEL, cargar_panel

duckdb = pytest.importorskip("duckdb")

# El periodo empieza en w0, así que t = w0-1 y con d=2 lo último conocido es w0-3.
CONSULTA = f"""
with p as (
  select ubigeo, ano, semana, casos, dense_rank() over (order by inicio) w
  from '{PANEL.as_posix()}' where ano < 2024
), per as (
  select distinct ano, semana, w w0 from p where semana % 4 = 1 and semana <= 49
), x as (
  select per.ano, per.semana, ubigeo,
    coalesce(sum(casos) filter (p.w between w0 and w0+3), 0) y,
    coalesce(sum(casos) filter (p.w between w0-6 and w0-3), 0) r1,
    coalesce(sum(casos) filter (p.w between w0-54 and w0-3), 0) anual
  from per join p on p.w between w0-54 and w0+3 where per.ano >= 2016 group by all
), k as (
  select *, row_number() over (partition by ano, semana order by r1 desc, anual desc, ubigeo) a,
    row_number() over (partition by ano, semana order by y desc) b from x
)
select ano, sum(y) filter (a <= 20) / sum(y), sum(y) filter (b <= 20) / sum(y)
from k group by ano
"""


@pytest.mark.skipif(not PANEL.exists(), reason="requiere los datos del MINSA")
def test_coincide_con_sql():
    en_sql = {ano: (r1, ideal) for ano, r1, ideal in duckdb.sql(CONSULTA).fetchall()}
    m = Matriz.desde_panel(cargar_panel())
    for ano in DESARROLLO:
        c = captura_anual(m, ano)
        assert en_sql[ano] == pytest.approx((c["R1 inercia"], c["Ideal"]))
