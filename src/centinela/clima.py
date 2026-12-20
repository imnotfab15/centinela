"""Clima semanal por distrito desde NASA POWER (MERRA-2, celdas de 0.5° x 0.625°).

Uso: python -m centinela.clima
"""

import json
import time
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import polars as pl

from centinela.geografia import CENTROIDES
from centinela.panel import cargar_panel

CRUDO = Path("data/raw/nasa_power")
CLIMA = Path("data/processed/clima.parquet")
URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
INICIO, FIN = date(1999, 12, 26), date(2026, 1, 3)
PAUSA_S = 6  # el servidor corta la conexión si se consulta más rápido
VARIABLES = {"T2M": "temperatura", "PRECTOTCORR": "lluvia"}


def celda(lat: float, lon: float) -> tuple[float, float]:
    return round(lat / 0.5) * 0.5, round(lon / 0.625) * 0.625


def _descargar(punto: tuple[float, float]) -> None:
    lat, lon = punto
    destino = CRUDO / f"{lat}_{lon}.json"
    if destino.exists():
        return
    consulta = urllib.parse.urlencode({
        "parameters": ",".join(VARIABLES), "community": "AG", "latitude": lat, "longitude": lon,
        "start": f"{INICIO:%Y%m%d}", "end": f"{FIN:%Y%m%d}", "format": "JSON",
    })
    for intento in range(5):
        try:
            with urllib.request.urlopen(f"{URL}?{consulta}", timeout=120) as r:
                cuerpo = r.read()
            json.loads(cuerpo)["properties"]["parameter"]
            destino.write_bytes(cuerpo)
            time.sleep(PAUSA_S)
            return
        except (OSError, ValueError, KeyError):
            if intento == 4:
                raise
            time.sleep(60 * (intento + 1))


def semanal(parametros: dict[str, dict[str, float]], semanas: list[date]) -> dict[str, list[float]]:
    """Lluvia acumulada (mm) y temperatura media (°C) de cada semana."""
    salida = {}
    for origen, nombre in VARIABLES.items():
        serie = parametros[origen]
        valores = np.array([
            [serie[f"{ini + timedelta(days=d):%Y%m%d}"] for d in range(7)] for ini in semanas
        ])
        if (valores <= -900).any():
            raise ValueError(f"Faltan datos de {origen}")
        salida[nombre] = (valores.sum(1) if nombre == "lluvia" else valores.mean(1)).tolist()
    return salida


def main() -> None:
    CRUDO.mkdir(parents=True, exist_ok=True)
    centros = pl.read_parquet(CENTROIDES)
    por_distrito = {u: celda(lat, lon) for u, lat, lon, _ in centros.rows()}
    celdas = sorted(set(por_distrito.values()))
    for c in celdas:  # de una en una: en paralelo el servidor corta la conexión
        _descargar(c)
    # El calendario sale del panel completo; aquí no se usan casos.
    semanas = cargar_panel(incluir_prueba=True)["inicio"].unique().sort().to_list()
    datos = {
        c: semanal(json.loads((CRUDO / f"{c[0]}_{c[1]}.json").read_text())["properties"]["parameter"], semanas)
        for c in celdas
    }
    tabla = pl.concat([
        pl.DataFrame({"inicio": semanas, **datos[c]}).with_columns(ubigeo=pl.lit(u))
        for u, c in por_distrito.items()
    ])
    tabla.write_parquet(CLIMA)
    print(f"{len(celdas)} celdas, {len(semanas)} semanas, {tabla.height} filas")


if __name__ == "__main__":
    main()
