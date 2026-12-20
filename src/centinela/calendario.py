"""Semanas epidemiológicas (domingo a sábado).

La semana 1 es la que contiene el 4 de enero. El archivo del MINSA tiene
semana 53 en 2003, 2008, 2014, 2020 y 2025, justo los años en que este
calendario la tiene. La excepción es 2009 (ver `normalizar_semana`).
"""

from datetime import date, timedelta


def inicio_ano(ano: int) -> date:
    """Domingo en que empieza la semana 1."""
    cuatro_enero = date(ano, 1, 4)
    return cuatro_enero - timedelta(days=(cuatro_enero.weekday() + 1) % 7)


def semanas_del_ano(ano: int) -> int:
    return (inicio_ano(ano + 1) - inicio_ano(ano)).days // 7


def inicio_semana(ano: int, semana: int) -> date:
    if not 1 <= semana <= semanas_del_ano(ano):
        raise ValueError(f"La semana {semana} no existe en {ano}")
    return inicio_ano(ano) + timedelta(weeks=semana - 1)


def normalizar_semana(ano: int, semana: int) -> int:
    """Lleva la semana 53 de 2009, que no existe, a la 52. El resto no cambia."""
    return 52 if (ano, semana) == (2009, 53) else semana
