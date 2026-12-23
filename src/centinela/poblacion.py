"""Población proyectada por distrito y año (INEI, 2018-2026).

Uso: python -m centinela.poblacion
"""

import re
import unicodedata
import zipfile
from pathlib import Path
from xml.etree import ElementTree

import polars as pl

from centinela.panel import cargar_panel, verificar_archivo

CRUDO = Path("data/raw/inei/poblacion_distrital_2018_2026.xlsx")
SHA256 = "9436df29b883fd4a9db3705040a6668ff4efe7047c2643249b6b6bedd90d5c8b"
POBLACION = Path("data/processed/poblacion.parquet")
ANOS = range(2018, 2027)
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def leer_filas(ruta: Path) -> list[dict[str, str]]:
    """Filas de la primera hoja como {columna: valor}."""
    with zipfile.ZipFile(ruta) as z:
        textos = [
            "".join(t.text or "" for t in si.iter(NS + "t"))
            for si in ElementTree.fromstring(z.read("xl/sharedStrings.xml")).iter(NS + "si")
        ]
        hoja = ElementTree.fromstring(z.read("xl/worksheets/sheet1.xml"))
    filas = []
    for fila in hoja.iter(NS + "row"):
        valores = {}
        for c in fila.iter(NS + "c"):
            v = c.find(NS + "v")
            if v is not None and v.text is not None:
                columna = re.match(r"[A-Z]+", c.get("r")).group()
                valores[columna] = textos[int(v.text)] if c.get("t") == "s" else v.text
        filas.append(valores)
    return filas


def distritos(filas: list[dict[str, str]]) -> pl.DataFrame:
    """Una fila por distrito y año. Un distrito sin dato (aún no creado) se omite."""
    cabecera = next(f for f in filas if "2018" in f.values())
    columnas = {int(v): k for k, v in cabecera.items() if v.isdigit() and int(v) in ANOS}
    salida = []
    for f in filas:
        ubigeo = f.get("A", "")
        if not re.fullmatch(r"\d{6}", ubigeo) or ubigeo.endswith("00"):
            continue
        for ano, columna in columnas.items():
            valor = f.get(columna, "")
            if re.fullmatch(r"\d+(\.\d+)?", valor) and float(valor) > 0:
                salida.append((ubigeo, f["B"], ano, round(float(valor))))
    return pl.DataFrame(salida, schema=["ubigeo", "nombre_inei", "ano", "poblacion"], orient="row")


def simplificar(nombre: str) -> str:
    sin_nota = re.sub(r"\d+/", "", nombre)
    plano = unicodedata.normalize("NFD", sin_nota.upper())
    return re.sub(r"[^A-Z]", "", plano)


def main() -> None:
    verificar_archivo(CRUDO, SHA256)
    tabla = distritos(leer_filas(CRUDO))
    tabla.select("ubigeo", "ano", "poblacion").write_parquet(POBLACION)
    panel = cargar_panel().select("ubigeo", "distrito").unique()
    cruce = panel.join(tabla.select("ubigeo", "nombre_inei").unique(), on="ubigeo", how="left")
    faltan = cruce.filter(pl.col("nombre_inei").is_null())
    print(f"{tabla['ubigeo'].n_unique()} distritos en el INEI; {faltan.height} del panel sin población")
    for u, a, b in cruce.drop_nulls().sort("ubigeo").rows():
        if simplificar(a) != simplificar(b):
            print("  nombre distinto:", u, a, "|", b)


if __name__ == "__main__":
    main()
