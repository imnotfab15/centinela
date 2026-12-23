"""Prepara los brotes reales que usa el motor de la simulación.

Solo exporta totales por distrito y semana, sin datos de personas.

Uso: python -m centinela.escenarios
"""

import json
from datetime import date
from pathlib import Path

import polars as pl

from centinela.clima import CLIMA, celda
from centinela.geografia import CENTROIDES
from centinela.panel import cargar_panel
from centinela.poblacion import POBLACION

SALIDA = Path("data/processed/escenarios")
DESDE, HASTA = date(2019, 12, 29), date(2025, 1, 4)
REGIONES = {"piura": "PIURA", "ica": "ICA"}

# Temperatura media mensual 1991-2020 de la estación (SENAMHI, vía climate-zone.com).
ESTACIONES = {
    "110101": [25, 26, 26, 24, 21, 18, 18, 18, 19, 21, 22, 23],  # San Camilo, Ica
    "200101": [28, 29, 29, 27, 25, 24, 23, 23, 23, 24, 24, 26],  # Miraflores, Piura
}


def correcciones(clima: pl.DataFrame, celdas: dict[str, tuple]) -> dict[tuple, list[float]]:
    """Diferencia mensual entre la estación y el promedio satelital de su celda."""
    salida = {}
    for ubigeo, normal in ESTACIONES.items():
        satelital = (
            clima.filter(
                (pl.col("ubigeo") == ubigeo) & pl.col("inicio").dt.year().is_between(2000, 2020)
            )
            .group_by(pl.col("inicio").dt.month().alias("mes"))
            .agg(pl.col("temperatura").mean())
            .sort("mes")["temperatura"]
            .to_list()
        )
        salida[celdas[ubigeo]] = [round(n - s, 2) for n, s in zip(normal, satelital, strict=True)]
    return salida


def exportar(region: str) -> dict:
    panel = cargar_panel(incluir_prueba=True).filter(
        (pl.col("departamento") == REGIONES[region]) & pl.col("inicio").is_between(DESDE, HASTA)
    )
    clima = pl.read_parquet(CLIMA)
    centros = {u: (lat, lon) for u, lat, lon, _ in pl.read_parquet(CENTROIDES).rows()}
    celdas = {u: celda(*c) for u, c in centros.items()}
    ajuste = correcciones(clima, celdas)
    poblacion = {(u, a): p for u, a, p in pl.read_parquet(POBLACION).rows()}
    semanas = panel.select("inicio", "ano", "semana").unique().sort("inicio")
    clima = clima.filter(pl.col("inicio").is_in(semanas["inicio"].implode()))

    nombres_celda, distritos = [], []
    for (ubigeo,), datos in panel.sort("ubigeo", "inicio").group_by("ubigeo", maintain_order=True):
        c = celdas[ubigeo]
        if c not in nombres_celda:
            nombres_celda.append(c)
        w = clima.filter(pl.col("ubigeo") == ubigeo).sort("inicio")
        mensual = ajuste.get(c)
        meses = w["inicio"].dt.month().to_list()
        temperatura = [
            round(t + (mensual[m - 1] if mensual else 0), 2)
            for t, m in zip(w["temperatura"].to_list(), meses, strict=True)
        ]
        distritos.append({
            "ubigeo": ubigeo,
            "nombre": datos["distrito"][0],
            "poblacion": {a: poblacion[ubigeo, a] for a in range(2020, 2025)},
            "lat": round(centros[ubigeo][0], 4),
            "lon": round(centros[ubigeo][1], 4),
            "celda": nombres_celda.index(c),
            "con_estacion": mensual is not None,
            "casos": datos["casos"].to_list(),
            "temperatura": temperatura,
            "lluvia": [round(x, 1) for x in w["lluvia"].to_list()],
        })
    return {
        "region": region,
        "semanas": [
            {"inicio": i.isoformat(), "ano": a, "semana": s} for i, a, s in semanas.rows()
        ],
        "celdas": len(nombres_celda),
        "distritos": distritos,
    }


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    for region in REGIONES:
        datos = exportar(region)
        ruta = SALIDA / f"{region}.json"
        ruta.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        libres = len({d["celda"] for d in datos["distritos"] if not d["con_estacion"]})
        print(
            f"{region}: {len(datos['distritos'])} distritos, {len(datos['semanas'])} semanas, "
            f"{datos['celdas']} celdas ({libres} sin estación), {ruta.stat().st_size // 1024} KB"
        )


if __name__ == "__main__":
    main()
