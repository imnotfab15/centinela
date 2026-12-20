"""Tildes para los nombres del IGN, que vienen sin ellas."""

import re

PALABRAS = {
    "Ancash": "Áncash", "Ancon": "Ancón", "Andres": "Andrés", "Apurimac": "Apurímac",
    "Bartolome": "Bartolomé", "Belen": "Belén", "Bolivar": "Bolívar", "Caceres": "Cáceres",
    "Carrion": "Carrión", "Cesar": "César", "Chavin": "Chavín", "Chepen": "Chepén",
    "Chimu": "Chimú", "Colan": "Colán", "Cristobal": "Cristóbal", "Damian": "Damián",
    "Elias": "Elías", "Frias": "Frías", "Hilarion": "Hilarión", "Huanuco": "Huánuco",
    "Huarochiri": "Huarochirí", "Jesus": "Jesús", "Jilili": "Jililí", "Joaquin": "Joaquín",
    "Jose": "José", "Juanjui": "Juanjuí", "Julcan": "Julcán", "Junin": "Junín",
    "Lopez": "López", "Lunahuana": "Lunahuaná", "Lurin": "Lurín", "Mancora": "Máncora",
    "Marañon": "Marañón", "Maria": "María", "Marquez": "Márquez", "Martin": "Martín",
    "Morropon": "Morropón", "Organos": "Órganos", "Oyon": "Oyón", "Paijan": "Paiján",
    "Quilmana": "Quilmaná", "Ramon": "Ramón", "Rimac": "Rímac", "Rio": "Río",
    "Sanchez": "Sánchez", "Sayan": "Sayán", "Tallan": "Tallán", "Tomas": "Tomás",
    "Tupac": "Túpac", "Union": "Unión", "Veintiseis": "Veintiséis", "Victor": "Víctor",
    "Viru": "Virú",
}


def con_tildes(nombre: str) -> str:
    nombre = re.sub(r"\w+", lambda m: PALABRAS.get(m[0], m[0]), nombre)
    return nombre.replace(" de el ", " de El ")
