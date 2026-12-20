"""Lectura del CSV de dengue del MINSA.

El archivo trae comillas sin escapar dentro de `localidad` (por ejemplo
"PSJE. VICTORIA N"51"), por lo que un lector CSV estricto se detiene y uno
permisivo puede descolocar columnas. Aquí se ancla cada línea por ambos
extremos y se deja que `localidad` absorba lo que quede en medio.
"""

import re
from collections.abc import Iterable, Iterator
from pathlib import Path

COLUMNAS = (
    "departamento", "provincia", "distrito", "localidad", "enfermedad",
    "ano", "semana", "diagnostic", "tipo_dx", "diresa", "ubigeo",
    "localcod", "edad", "tipo_edad", "sexo",
)

_CAMPO = r'("[^"]*"|[^,"]*)'
_LINEA = re.compile(
    "^" + ",".join([_CAMPO] * 3) + ",(.*)," + ",".join([_CAMPO] * 11) + "$"
)


class FormatoInesperado(ValueError):
    """El archivo no tiene la estructura conocida."""


def _limpiar(valor: str) -> str | None:
    valor = valor.strip()
    if len(valor) >= 2 and valor[0] == valor[-1] == '"':
        valor = valor[1:-1].strip()
    return None if valor in ("", "NULL") else valor


def leer_lineas(lineas: Iterable[str]) -> Iterator[tuple[str | None, ...]]:
    """Devuelve una tupla por caso. Falla si alguna línea no se reconoce."""
    iterador = iter(lineas)
    encabezado = next(iterador).lstrip("\ufeff").rstrip("\r\n").split(",")
    if tuple(encabezado) != COLUMNAS:
        raise FormatoInesperado(f"Encabezado distinto: {encabezado}")
    for numero, linea in enumerate(iterador, start=2):
        coincidencia = _LINEA.match(linea.rstrip("\r\n"))
        if coincidencia is None:
            raise FormatoInesperado(f"Línea {numero}: {linea[:200]!r}")
        yield tuple(_limpiar(v) for v in coincidencia.groups())


def leer_archivo(ruta: Path) -> Iterator[tuple[str | None, ...]]:
    with open(ruta, encoding="utf-8", newline="\n") as archivo:
        yield from leer_lineas(archivo)
