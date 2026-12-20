"""Clima semanal por distrito desde NASA POWER (MERRA-2, celdas de 0.5° x 0.625°).

Lee el archivo masivo oficial (Zarr en AWS). Son los mismos datos que los de la
API, que corta la conexión al pedir muchas zonas.

Uso: python -m centinela.clima
"""

import urllib.request
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import polars as pl
from numcodecs import Blosc

from centinela.geografia import CENTROIDES
from centinela.panel import cargar_panel

CRUDO = Path("data/raw/nasa_power_zarr")
CLIMA = Path("data/processed/clima.parquet")
URL = (
    "https://nasa-power.s3.us-west-2.amazonaws.com/"
    "merra2/temporal/power_merra2_daily_temporal_lst.zarr"
)
VARIABLES = {"T2M": "temperatura", "PRECTOTCORR": "lluvia"}
PRIMER_DIA = date(1980, 12, 31)  # eje `time` del archivo, comprobado contra la API
BLOQUE = (5844, 15, 15)  # días, latitudes, longitudes por archivo


def celda(lat: float, lon: float) -> tuple[float, float]:
    return round(lat / 0.5) * 0.5, round(lon / 0.625) * 0.625


def indices(lat: float, lon: float) -> tuple[int, int]:
    return round((lat + 90) / 0.5), round((lon + 180) / 0.625)


def _bloque(variable: str, t: int, i: int, j: int) -> np.ndarray:
    nombre = f"{t}.{i}.{j}"
    destino = CRUDO / variable / nombre
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(f"{URL}/{variable}/{nombre}", timeout=120) as r:
            destino.write_bytes(r.read())
    datos = np.frombuffer(Blosc().decode(destino.read_bytes()), "<f4").reshape(BLOQUE)
    return datos.astype(float) / 100 + 1000  # escala declarada en el archivo


def series(celdas: list[tuple[float, float]], tiempos: tuple[int, ...] = (1, 2)) -> dict:
    """Serie diaria por celda y variable. Los bloques 1 y 2 cubren 1997-2028."""
    salida: dict = {c: {} for c in celdas}
    for variable in VARIABLES:
        cache = {}
        for c in celdas:
            i, j = indices(*c)
            clave = (i // 15, j // 15)
            if clave not in cache:
                cache[clave] = np.concatenate([_bloque(variable, t, *clave) for t in tiempos])
            salida[c][variable] = cache[clave][:, i % 15, j % 15]
    return salida


def por_fecha(valores: np.ndarray, primer_bloque: int = 1) -> dict[str, float]:
    inicio = PRIMER_DIA + timedelta(days=primer_bloque * BLOQUE[0])
    return {f"{inicio + timedelta(days=d):%Y%m%d}": v for d, v in enumerate(np.round(valores, 2))}


def semanal(parametros: dict[str, dict[str, float]], semanas: list[date]) -> dict[str, list[float]]:
    """Lluvia acumulada (mm) y temperatura media (°C) de cada semana."""
    salida = {}
    for origen, nombre in VARIABLES.items():
        serie = parametros[origen]
        valores = np.array([
            [serie[f"{ini + timedelta(days=d):%Y%m%d}"] for d in range(7)] for ini in semanas
        ])
        if not np.isfinite(valores).all() or (valores <= -900).any():
            raise ValueError(f"Faltan datos de {origen}")
        salida[nombre] = (valores.sum(1) if nombre == "lluvia" else valores.mean(1)).tolist()
    return salida


def main() -> None:
    centros = pl.read_parquet(CENTROIDES)
    por_distrito = {u: celda(lat, lon) for u, lat, lon, _ in centros.rows()}
    celdas = sorted(set(por_distrito.values()))
    # El calendario sale del panel completo; aquí no se usan casos.
    semanas = cargar_panel(incluir_prueba=True)["inicio"].unique().sort().to_list()
    datos = {
        c: semanal({v: por_fecha(x) for v, x in variables.items()}, semanas)
        for c, variables in series(celdas).items()
    }
    tabla = pl.concat([
        pl.DataFrame({"inicio": semanas, **datos[c]}).with_columns(ubigeo=pl.lit(u))
        for u, c in por_distrito.items()
    ])
    tabla.write_parquet(CLIMA)
    print(f"{len(celdas)} celdas, {len(semanas)} semanas, {tabla.height} filas")


if __name__ == "__main__":
    main()
