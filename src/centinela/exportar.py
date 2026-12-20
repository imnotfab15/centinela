"""Exporta los datos de la web: solo totales por distrito, nunca casos individuales.

Uso: python -m centinela.exportar
"""

import json
import zipfile
from datetime import timedelta
from pathlib import Path

import numpy as np
import polars as pl
import shapely
from shapely.geometry import shape

from centinela.calendario import inicio_semana
from centinela.evaluacion import (
    DESARROLLO, ESTRES, Matriz, captura_anual, elegir, puntajes, resultado,
)
from centinela.externos import Clima, Vecinos
from centinela.geografia import EQUIVALENCIAS, LIMITES
from centinela.modelos import evaluar
from centinela.nombres import con_tildes
from centinela.panel import cargar_panel

SALIDA = Path("web/datos")
SEMANAS_VISIBLES = 8
ANCHO = 1000

# Partidas: mismo momento cada año (fines de marzo), para no elegir a conveniencia.
DEPARTAMENTOS = ("20", "15", "16", "13", "11", "22")  # los de más casos con más de 40 distritos
ANOS_PARTIDA = range(2016, 2026)
SEMANA_PARTIDA = 13
MINIMO_CASOS = 500
K = 10

MODELO = "M1 regresión"
# La prueba final se ejecutó una sola vez; aquí se copia de docs/prueba_final.md.
MODELO_PRUEBA_FINAL = {2024: 40.6, 2025: 54.9}


def codigo(elemento: dict) -> str:
    return elemento["properties"]["adm3_srcid"].removeprefix("PE")


def trazar(geometrias: list, tolerancia: float, grupos: list[str] | None = None) -> dict:
    """Trazos SVG sin huecos entre vecinos. Con `grupos`, añade sus bordes."""
    simples = shapely.coverage_simplify(geometrias, tolerancia)
    oeste, sur, este, norte = shapely.total_bounds(simples)
    estirar = np.cos(np.radians((sur + norte) / 2))
    escala = ANCHO / ((este - oeste) * estirar)

    def camino(g) -> str:
        partes = []
        for poligono in getattr(g, "geoms", [g]):
            for anillo in (poligono.exterior, *poligono.interiors):
                puntos = [
                    f"{round((x - oeste) * estirar * escala)},{round((norte - y) * escala)}"
                    for x, y in anillo.coords[:-1]
                ]
                partes.append("M" + "L".join(puntos) + "Z")
        return "".join(partes)

    salida = {
        "ancho": ANCHO, "alto": round((norte - sur) * escala),
        "trazos": [camino(g) for g in simples],
    }
    if grupos:
        salida["bordes"] = "".join(
            camino(shapely.union_all([g for g, x in zip(simples, grupos) if x == grupo]))
            for grupo in sorted(set(grupos))
        )
    return salida


def panorama(panel: pl.DataFrame, elementos: list[dict]) -> dict:
    """Casos por distrito y año en todo el país."""
    anos = sorted(panel["ano"].unique())
    anual = panel.group_by("ubigeo", "ano").agg(pl.col("casos").sum())
    casos: dict[str, dict[int, int]] = {}
    for ubigeo, ano, n in anual.rows():
        destino = casos.setdefault(EQUIVALENCIAS.get(ubigeo, ubigeo), {})
        destino[ano] = destino.get(ano, 0) + n
    codigos = [codigo(e) for e in elementos]
    sin_limite = {u: sum(v.values()) for u, v in casos.items() if u not in set(codigos)}

    por_departamento: dict[str, list[int]] = {}
    for u, v in casos.items():
        fila = por_departamento.setdefault(u[:2], [0] * len(anos))
        for i, a in enumerate(anos):
            fila[i] += v.get(a, 0)
    nombres = {codigo(e)[:2]: con_tildes(e["properties"]["adm1_name"]) for e in elementos}
    dibujo = trazar([shape(e["geometry"]) for e in elementos], 0.02, [c[:2] for c in codigos])
    trazos = dibujo.pop("trazos")
    return {
        **dibujo, "anos": anos,
        "nacional": [sum(v[i] for v in por_departamento.values()) for i in range(len(anos))],
        "departamentos": [
            {"id": d, "nombre": nombres[d], "casos": v} for d, v in sorted(por_departamento.items())
        ],
        "distritos_con_casos": panel.filter(pl.col("casos") > 0)["ubigeo"].n_unique(),
        "sin_limite": {"distritos": len(sin_limite), "casos": sum(sin_limite.values())},
        "distritos": [
            {
                "nombre": con_tildes(e["properties"]["adm3_name"]), "dep": c[:2], "trazo": t,
                # Solo se guardan los distritos con casos, para aligerar el archivo.
                **({"casos": [casos[c].get(a, 0) for a in anos]} if sum(casos.get(c, {}).values()) else {}),
            }
            for e, c, t in zip(elementos, codigos, trazos)
        ],
    }


def momento(m: Matriz, codigos: list[str], ano: int, semana: int, k: int) -> dict:
    """Lo que se veía al decidir, lo que pasó y lo que eligen la regla y la lista ideal."""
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
    inicio = inicio_semana(ano, semana)
    return {
        "ano": ano, "k": k, "decision": str(inicio - timedelta(days=1)),
        "conocido": {str(d): str(inicio - timedelta(days=1 + 7 * d)) for d in (1, 2)},
        "inicio": str(inicio), "fin": str(inicio + timedelta(days=27)),
        "casos": historia.tolist(), "despues": real.tolist(),
        "regla": {
            str(d): elegir(
                region, puntajes(region, ano, semana, d)["R1 inercia"], ano, semana, d, k
            ).tolist()
            for d in (1, 2)
        },
        "ideal": np.argsort(-real, kind="stable")[:k].tolist(),
    }


def departamento(m: Matriz, elementos: list[dict], dep: str) -> dict:
    propios = [e for e in elementos if codigo(e)[:2] == dep]
    codigos = [codigo(e) for e in propios]
    dibujo = trazar([shape(e["geometry"]) for e in propios], 0.003 if dep != "16" else 0.01)
    trazos = dibujo.pop("trazos")
    fuera = [i for i, u in enumerate(m.distritos) if u[:2] == dep and u not in set(codigos)]
    momentos = []
    for ano in ANOS_PARTIDA:
        r = momento(m, codigos, ano, SEMANA_PARTIDA, K)
        if sum(r["despues"]) >= MINIMO_CASOS:
            r["sin_limite"] = int(resultado(m, ano, SEMANA_PARTIDA)[fuera].sum())
            momentos.append(r)
    return {
        "id": dep, "nombre": con_tildes(propios[0]["properties"]["adm1_name"]), **dibujo,
        "distritos": [
            {
                "nombre": con_tildes(e["properties"]["adm3_name"]),
                "provincia": con_tildes(e["properties"]["adm2_name"]), "trazo": t,
            }
            for e, t in zip(propios, trazos)
        ],
        "momentos": momentos,
    }


def hallazgos(m: Matriz) -> dict:
    """Captura@20 nacional por año, con todas las estrategias."""
    bloques = (Vecinos.desde_archivo(m), Clima.desde_archivo(m))
    filas = []
    for ano in sorted((*DESARROLLO, *ESTRES, *MODELO_PRUEBA_FINAL)):
        base = captura_anual(m, ano)
        if ano in MODELO_PRUEBA_FINAL:
            grupo, modelo = "prueba", MODELO_PRUEBA_FINAL[ano]
        else:
            grupo = "desarrollo" if ano in DESARROLLO else "estres"
            r = evaluar(m, ano, bloques=bloques, candidatos=(MODELO,))
            modelo = 100 * r[MODELO].sum() / r["Total"].sum()
        filas.append({
            "ano": ano, "grupo": grupo, "regla": round(100 * base["R1 inercia"], 2),
            "modelo": round(float(modelo), 2),
            "rapida": round(100 * captura_anual(m, ano, retraso=1)["R1 inercia"], 2),
            "ideal": round(100 * base["Ideal"], 2),
        })
    return {"anos": filas}


def guardar(nombre: str, datos: dict) -> None:
    ruta = SALIDA / nombre
    ruta.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{ruta}: {ruta.stat().st_size // 1024} KB")


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    panel = cargar_panel(incluir_prueba=True)  # la prueba final ya se abrió
    m = Matriz.desde_panel(panel)
    with zipfile.ZipFile(LIMITES) as z, z.open("per_admin3.geojson") as f:
        elementos = json.load(f)["features"]
    guardar("panorama.json", panorama(panel, elementos))
    indice = []
    for dep in DEPARTAMENTOS:
        d = departamento(m, elementos, dep)
        guardar(f"partida-{dep}.json", d)
        indice.append({"id": dep, "nombre": d["nombre"], "anos": [x["ano"] for x in d["momentos"]]})
    guardar("partidas.json", {"departamentos": indice})
    guardar("hallazgos.json", hallazgos(m))


if __name__ == "__main__":
    main()
