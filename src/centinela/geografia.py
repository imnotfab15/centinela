"""Centroides de distritos desde los límites del IGN publicados en HDX.

Uso: python -m centinela.geografia
"""

import json
import zipfile
from pathlib import Path

import numpy as np
import polars as pl
from shapely.geometry import shape

from centinela.panel import cargar_panel, verificar_archivo

LIMITES = Path("data/raw/hdx/per_admin_boundaries.geojson.zip")
SHA256 = "6afa22abb4aa6a59bade919bdb63993695ace6ca6f0e6c6b6e0320c3fbb0e6c1"
CENTROIDES = Path("data/processed/centroides.parquet")
RADIO_TIERRA_KM = 6371.0

# El IGN publica Mazamari y Pangoa como un solo polígono, con código 120699.
EQUIVALENCIAS = {"120604": "120699", "120606": "120699"}


def asignar(ubigeos: list[str], conocidos: dict[str, tuple[float, float]]) -> pl.DataFrame:
    """Los distritos sin límite propio toman el promedio de su provincia."""
    filas = []
    for u in ubigeos:
        propio = conocidos.get(EQUIVALENCIAS.get(u, u))
        lat, lon = propio or np.mean([c for k, c in conocidos.items() if k[:4] == u[:4]], axis=0)
        filas.append((u, float(lat), float(lon), propio is None))
    return pl.DataFrame(filas, schema=["ubigeo", "lat", "lon", "aproximado"], orient="row")


def distancias_km(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    lat, lon = np.radians(lat), np.radians(lon)
    a = (
        np.sin((lat[:, None] - lat) / 2) ** 2
        + np.cos(lat[:, None]) * np.cos(lat) * np.sin((lon[:, None] - lon) / 2) ** 2
    )
    return 2 * RADIO_TIERRA_KM * np.arcsin(np.sqrt(np.clip(a, 0, 1)))


def main() -> None:
    verificar_archivo(LIMITES, SHA256)
    with zipfile.ZipFile(LIMITES) as z, z.open("per_admin3.geojson") as f:
        elementos = json.load(f)["features"]
    conocidos = {}
    for e in elementos:
        centro = shape(e["geometry"]).centroid
        conocidos[e["properties"]["adm3_srcid"].removeprefix("PE")] = (centro.y, centro.x)
    ubigeos = cargar_panel()["ubigeo"].unique().sort().to_list()
    tabla = asignar(ubigeos, conocidos)
    tabla.write_parquet(CENTROIDES)
    print(f"{tabla.height} distritos, {tabla['aproximado'].sum()} aproximados")


if __name__ == "__main__":
    main()
