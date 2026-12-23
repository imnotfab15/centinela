import { $, cargar, enReposo, sinGlobo } from "./comun.js";
import * as hallazgos from "./hallazgos.js";
import * as panorama from "./panorama.js";
import * as simulador from "./simulador.js";

document.documentElement.dataset.arranco = "si";   // los módulos cargaron: el aviso de arranque ya no hace falta

// Cada sección descarga sus datos la primera vez que se abre.
const SECCIONES = { panorama, simulador, hallazgos, metodo: { iniciar: async () => {} } };
const listas = new Map();
const NOMBRES = { panorama: "Panorama", simulador: "Simulador", hallazgos: "Hallazgos", metodo: "Método" };

function mostrar(conFoco) {
  const actual = Object.hasOwn(SECCIONES, location.hash.slice(1)) ? location.hash.slice(1) : "panorama";
  for (const id of Object.keys(SECCIONES)) $(id).hidden = id !== actual;
  document.querySelectorAll(".pestanas a").forEach((a) => {
    if (a.hash === `#${actual}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("miga-actual").textContent = NOMBRES[actual];
  // La acción de la barra lleva a la otra cara del proyecto.
  const enJuego = actual === "simulador";
  $("cta").href = enJuego ? "maqueta/" : "#simulador";
  $("cta").querySelector("span").textContent = enJuego ? "Ver el barrio en 3D" : "Jugar el simulador";
  $("cta").querySelector("use").setAttribute("href", `img/iconos.svg#${enJuego ? "i-cubo" : "i-mira"}`);
  sinGlobo();
  $("error").hidden = true;
  if (!listas.has(actual)) {
    $(actual).setAttribute("aria-busy", "true");
    listas.set(actual, SECCIONES[actual].iniciar()
      .then(() => {
        $(actual).removeAttribute("aria-busy");
        // Con la sección lista, se adelantan los datos de las otras: cambiar de pestaña será inmediato.
        enReposo(() => { for (const n of ["partidas", "partida-20", "hallazgos"]) cargar(n).catch(() => {}); });
      })
      .catch((error) => {
        console.error(error);
        listas.delete(actual);
        $(actual).removeAttribute("aria-busy");
        $(actual).hidden = true;
        $("error").hidden = false;
      }));
  }
  if (conFoco) {
    scrollTo({ top: 0 });
    $(actual).querySelector("h1").focus({ preventScroll: true });
  }
}

addEventListener("hashchange", () => mostrar(true));
mostrar(false);
