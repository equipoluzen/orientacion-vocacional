/**
 * Paletas que cada persona puede elegir. Los colores viven en globals.css
 * (`:root[data-theme=…]`); acá solo el nombre, la muestra y el color de la barra del navegador.
 */
export const THEMES = [
  { id: "atardecer", label: "Atardecer", swatch: "linear-gradient(135deg, #ff9a6b, #ffc98a 55%, #ff7aa8)", bar: "#1c1733" },
  { id: "aurora", label: "Aurora", swatch: "linear-gradient(135deg, #4dd8ee, #5ef0c8 55%, #8fa8ff)", bar: "#0e2230" },
  { id: "electrica", label: "Eléctrica", swatch: "linear-gradient(135deg, #ff5fb0, #c8f542 55%, #5fd4ff)", bar: "#140f2b" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "atardecer";
export const THEME_KEY = "luzen-tema";

export function isTheme(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v);
}

/**
 * Se ejecuta en <head> antes de pintar, para que no parpadee la paleta por defecto.
 * Solo acepta los valores conocidos; cualquier otra cosa se ignora.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});var ok=${JSON.stringify(
  Object.fromEntries(THEMES.map((t) => [t.id, t.bar])),
)};if(t&&ok[t]){document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",ok[t]);}}catch(e){}})();`;
