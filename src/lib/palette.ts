// Colour schemes for the dashboard chrome. Each one only swaps the surface
// and accent tokens in globals.css (`html[data-palette=…]`); category colours
// never change, so a red dot means conflict in every scheme.
export const PALETTES = [
  { id: "ops", label: "Ops Blue", canvas: "#0a1022", accent: "#38bdf8" },
  { id: "emerald", label: "Emerald Night", canvas: "#06140f", accent: "#2dd4bf" },
  { id: "imperial", label: "Imperial Gold", canvas: "#120b1c", accent: "#facc15" },
  { id: "saffron", label: "Graphite Saffron", canvas: "#0f1013", accent: "#ff9933" },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];

export const PALETTE_STORAGE_KEY = "sitrep-palette";

/** Runs in <head> before first paint, so a saved scheme never flashes the default. */
export const PALETTE_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem("${PALETTE_STORAGE_KEY}");if(p&&p!=="ops")document.documentElement.setAttribute("data-palette",p)}catch(e){}})()`;

export function applyPalette(id: PaletteId) {
  if (id === "ops") document.documentElement.removeAttribute("data-palette");
  else document.documentElement.setAttribute("data-palette", id);
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, id);
  } catch {
    // storage blocked (private mode): the scheme still applies for this visit
  }
}

export function currentPalette(): PaletteId {
  const p = document.documentElement.getAttribute("data-palette");
  return (PALETTES.find((x) => x.id === p)?.id ?? "ops") as PaletteId;
}
