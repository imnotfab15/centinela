"""Construye el panel distrito-semana a partir del archivo del MINSA.

Uso: python -m centinela.panel
"""

import hashlib
from pathlib import Path

import polars as pl

from centinela.calendario import inicio_semana, normalizar_semana, semanas_del_ano
from centinela.lectura import COLUMNAS, leer_archivo

CRUDO = Path("data/raw/dengue_minsa_2000_2025.csv")
PANEL = Path("data/processed/panel.parquet")
SHA256 = "7865e8b2f5a7aef1e8dce159444891f2c2e59b311d574f28c55aaca5a9abb8ba"

# Diseño, sección 8: estos años se abren una sola vez, con el modelo congelado.
PRIMER_ANO_PRUEBA = 2024


def verificar_archivo(ruta: Path, esperado: str = SHA256) -> None:
    with open(ruta, "rb") as archivo:
        obtenido = hashlib.file_digest(archivo, "sha256").hexdigest()
    if obtenido != esperado:
        raise ValueError(
            f"{ruta} no es la versión analizada (sha256 {obtenido}). "
            "El MINSA actualiza el archivo: revisa la calidad antes de usarlo."
        )


def agregar_casos(casos: pl.DataFrame) -> pl.DataFrame:
    """Suma casos y completa con cero las semanas sin registros.

    No elimina filas idénticas: son personas distintas con los mismos datos
    (ver docs/calidad_datos.md).
    """
    conteo = (
        casos.select(
            "ubigeo",
            pl.col("ano").cast(pl.Int32),
            pl.col("semana").cast(pl.Int32),
        )
        .group_by("ubigeo", "ano", "semana")
        .len("casos")
    )
    pares = conteo.select("ano", "semana").unique().rows()
    semanas = pl.DataFrame(
        [(a, s, normalizar_semana(a, s)) for a, s in pares],
        schema={"ano": pl.Int32, "semana": pl.Int32, "normal": pl.Int32},
        orient="row",
    )
    conteo = (
        conteo.join(semanas, on=["ano", "semana"])
        .group_by("ubigeo", "ano", pl.col("normal").alias("semana"))
        .agg(pl.col("casos").sum())
    )

    anos = range(conteo["ano"].min(), conteo["ano"].max() + 1)
    calendario = pl.DataFrame(
        [(a, s, inicio_semana(a, s)) for a in anos for s in range(1, semanas_del_ano(a) + 1)],
        schema={"ano": pl.Int32, "semana": pl.Int32, "inicio": pl.Date},
        orient="row",
    )
    distritos = casos.select("ubigeo", "departamento", "provincia", "distrito").unique()
    if distritos["ubigeo"].n_unique() != distritos.height:
        raise ValueError("Hay ubigeos con más de un nombre")

    panel = (
        distritos.join(calendario, how="cross")
        .join(conteo, on=["ubigeo", "ano", "semana"], how="left")
        .with_columns(pl.col("casos").fill_null(0).cast(pl.Int32))
        .sort("ubigeo", "inicio")
    )
    if panel["casos"].sum() != casos.height:
        raise ValueError("El panel perdió o duplicó casos")
    return panel


def cargar_panel(ruta: Path = PANEL, *, incluir_prueba: bool = False) -> pl.DataFrame:
    """Lee el panel sin los años de prueba final, salvo que se pidan a propósito."""
    panel = pl.read_parquet(ruta)
    if incluir_prueba:
        return panel
    return panel.filter(pl.col("ano") < PRIMER_ANO_PRUEBA)


def main() -> None:
    verificar_archivo(CRUDO)
    casos = pl.DataFrame(
        list(leer_archivo(CRUDO)),
        schema={c: pl.String for c in COLUMNAS},
        orient="row",
    )
    panel = agregar_casos(casos)
    PANEL.parent.mkdir(parents=True, exist_ok=True)
    panel.write_parquet(PANEL)
    print(f"{casos.height} casos -> {panel.height} filas, {panel['ubigeo'].n_unique()} distritos")


if __name__ == "__main__":
    main()
