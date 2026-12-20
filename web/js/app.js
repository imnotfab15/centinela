import { $, sinGlobo } from "./comun.js";
import * as hallazgos from "./hallazgos.js";
import * as panorama from "./panorama.js";
import * as simulador from "./simulador.js";

// Cada sección descarga sus datos la primera vez que se abre.
const SECCIONES = { panorama, simulador, hallazgos, metodo: { iniciar: async () => {} } };
const listas = new Map();

function mostrar(conFoco) {
  const actual = Object.hasOwn(SECCIONES, location.hash.slice(1)) ? location.hash.slice(1) : "panorama";
  for (const id of Object.keys(SECCIONES)) $(id).hidden = id !== actual;
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === `#${actual}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  sinGlobo();
  $("error").hidden = true;
  if (!listas.has(actual)) {
    listas.set(actual, SECCIONES[actual].iniciar().catch((error) => {
      console.error(error);
      listas.delete(actual);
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
