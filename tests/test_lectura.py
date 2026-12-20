import pytest

from centinela.lectura import COLUMNAS, FormatoInesperado, leer_lineas

ENCABEZADO = ",".join(COLUMNAS)


def leer(linea):
    return dict(zip(COLUMNAS, next(leer_lineas([ENCABEZADO, linea]))))


def test_comilla_sin_escapar_en_localidad():
    caso = leer(
        'LORETO,MAYNAS,PUNCHANA,"PSJE. VICTORIA N"51","DENGUE SIN SIGNOS DE ALARMA",'
        "2004,39,A97.0,P,16,160108,,21,A,M\n"
    )
    assert caso["localidad"] == 'PSJE. VICTORIA N"51'
    assert (caso["ano"], caso["semana"], caso["ubigeo"]) == ("2004", "39", "160108")


def test_coma_en_localidad_no_descoloca_columnas():
    caso = leer('PIURA,PIURA,CASTILLA,"MZ A, LOTE 3",DENGUE,2023,10,A97.0,C,32,200104,1,40,A,F\n')
    assert caso["localidad"] == "MZ A, LOTE 3"
    assert caso["ubigeo"] == "200104"


def test_null_y_vacio_son_ausentes():
    caso = leer("LIMA,LIMA,LIMA,NULL,DENGUE,2025,41,A97.1,C,50,150101,,8,A,M\n")
    assert caso["localidad"] is None
    assert caso["localcod"] is None


@pytest.mark.parametrize("linea", ["a,b,c\n", "\n"])
def test_linea_rota_falla_en_vez_de_omitirse(linea):
    with pytest.raises(FormatoInesperado):
        leer(linea)


def test_encabezado_distinto_falla():
    with pytest.raises(FormatoInesperado):
        list(leer_lineas(["otra,cosa\n"]))
