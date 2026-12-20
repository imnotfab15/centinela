"""Exporta un momento histórico para el simulador web (solo totales por distrito).

Uso: python -m centinela.exportar
"""

import json
import zipfile
from datetime import timedelta
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import shape

from centinela.calendario import inicio_semana
from centinela.evaluacion import (
    DESARROLLO, Matriz, captura_anual, elegir, puntajes, resultado,
)
from centinela.geografia import LIMITES
from centinela.panel import cargar_panel

SALIDA = Path("web/datos")
SEMANAS_VISIBLES = 8
ANCHO = 1000
MODELO_DESARROLLO = 64.9  # docs/fase2b_datos_externos.md: R1 63.7 + 1.2

TILDES = {
    "Bellavista de la Union": "Bellavista de la Unión", "Colan": "Colán",
    "El Tallan": "El Tallán", "Frias": "Frías", "Jilili": "Jililí", "La Union": "La Unión",
    "Los Organos": "Los Órganos", "Mancora": "Máncora", "Morropon": "Morropón",
    "San Miguel de el Faique": "San Miguel de El Faique",
    "Veintiseis de Octubre": "Veintiséis de Octubre",
}


def trazos(geometrias: list) -> tuple[list[str], list[list[int]], int]:
    """Trazos SVG, centros y alto, sin huecos entre distritos vecinos."""
    simples = shapely.coverage_simplify(geometrias, 0.003)
    oeste, sur, este, norte = shapely.total_bounds(simples)
    estirar = np.cos(np.radians((sur + norte) / 2))
    escala = ANCHO / ((este - oeste) * estirar)

    def xy(x: float, y: float) -> tuple[int, int]:
        return round((x - oeste) * estirar * escala), round((norte - y) * escala)

    caminos, centros = [], []
    for g in simples:
        partes = []
        for poligono in getattr(g, "geoms", [g]):
            for anillo in (poligono.exterior, *poligono.interiors):
                partes.append("M" + "L".join("{},{}".format(*xy(*p)) for p in anillo.coords[:-1]) + "Z")
        caminos.append("".join(partes))
        punto = g.representative_point()
        centros.append(list(xy(punto.x, punto.y)))
    return caminos, centros, round((norte - sur) * escala)


def momento(m: Matriz, elementos: list[dict], ano: int, semana: int, k: int) -> dict:
    """Arma un momento para la región que cubren `elementos`."""
    codigos = [e["properties"]["adm3_srcid"].removeprefix("PE") for e in elementos]
    fila = {u: i for i, u in enumerate(m.distritos)}
    sin_casos = np.zeros(m.casos.shape[1], dtype=np.int64)
    region = Matriz(
        np.array([m.casos[fila[u]] if u in fila else sin_casos for u in codigos]),
        tuple(codigos), m.columna,
    )
    real = resultado(region, ano, semana)
    w0 = region.columna[ano, semana]
    # De la más antigua visible con d=2 a la última conocida con d=1.
    historia = region.casos[:, w0 - 2 - SEMANAS_VISIBLES : w0 - 1]
    caminos, centros, alto = trazos([shape(e["geometry"]) for e in elementos])

    distritos = [
        {
            "id": u,
            "nombre": TILDES.get(e["properties"]["adm3_name"], e["properties"]["adm3_name"]),
            "provincia": TILDES.get(e["properties"]["adm2_name"], e["properties"]["adm2_name"]),
            "casos": historia[i].tolist(), "despues": int(real[i]),
            "trazo": caminos[i], "centro": centros[i],
        }
        for i, (u, e) in enumerate(zip(codigos, elementos))
    ]
    regla = {
        str(d): [codigos[i] for i in elegir(region, puntajes(region, ano, semana, d)["R1 inercia"], ano, semana, d, k)]
        for d in (1, 2)
    }
    inicio = inicio_semana(ano, semana)
    return {
        "k": k, "decision": str(inicio - timedelta(days=1)),
        "conocido": {str(d): str(inicio - timedelta(days=1 + 7 * d)) for d in (1, 2)},
        "inicio": str(inicio), "fin": str(inicio + timedelta(days=27)),
        "ancho": ANCHO, "alto": alto, "distritos": distritos, "regla": regla,
        "ideal": [codigos[i] for i in np.argsort(-real, kind="stable")[:k]],
    }


def estudio(m: Matriz) -> dict[str, float]:
    """Promedios nacionales del estudio (20 distritos, años de desarrollo)."""
    def media(regla: str, retraso: int) -> float:
        return round(100 * float(np.mean([captura_anual(m, a, retraso=retraso)[regla] for a in DESARROLLO])), 1)

    return {
        "regla": media("R1 inercia", 2), "modelo": MODELO_DESARROLLO,
        "regla_rapida": media("R1 inercia", 1), "ideal": media("Ideal", 2),
    }


def main() -> None:
    m = Matriz.desde_panel(cargar_panel())
    with zipfile.ZipFile(LIMITES) as z, z.open("per_admin3.geojson") as f:
        elementos = json.load(f)["features"]
    piura = [e for e in elementos if e["properties"]["adm3_srcid"].startswith("PE20")]
    datos = {"region": "Piura", **momento(m, piura, 2023, 13, k=10), "estudio": estudio(m)}
    SALIDA.mkdir(parents=True, exist_ok=True)
    destino = SALIDA / "piura-2023-03.json"
    destino.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total = sum(d["despues"] for d in datos["distritos"])
    por_id = {d["id"]: d for d in datos["distritos"]}
    print(destino, destino.stat().st_size, "bytes;", datos["decision"], datos["conocido"], datos["fin"], datos["estudio"])
    for nombre, ids in (("regla d=2", datos["regla"]["2"]), ("regla d=1", datos["regla"]["1"]), ("ideal", datos["ideal"])):
        suma = sum(por_id[i]["despues"] for i in ids)
        print(f"{nombre}: {suma}/{total} = {100 * suma / total:.1f} %", [por_id[i]["nombre"] for i in ids])


if __name__ == "__main__":
    main()
