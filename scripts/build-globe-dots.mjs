// Samples data/countries.geojson (India point-of-view boundaries) into an
// evenly spaced grid of land points for the 3D globe:
// public/data/globe-dots.json, a flat [lat, lng, lat, lng, …] array.
// Done once at build time so the browser never parses country shapes; the
// globe just draws a few thousand dots on a canvas.
//
//   node scripts/build-globe-dots.mjs
import { readFileSync, writeFileSync } from "node:fs";

const STEP = 1.6; // degrees between dots, north-south
const geo = JSON.parse(readFileSync(new URL("../data/countries.geojson", import.meta.url), "utf8"));

const polys = [];
for (const f of geo.features) {
  if (!f.geometry || f.properties.name === "Antarctica") continue;
  const list = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const rings of list) {
    let [minX, minY, maxX, maxY] = [180, 90, -180, -90];
    for (const [x, y] of rings[0]) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    polys.push({ rings, minX, minY, maxX, maxY });
  }
}

function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const isLand = (lng, lat) =>
  polys.some(
    (p) =>
      lng >= p.minX && lng <= p.maxX && lat >= p.minY && lat <= p.maxY &&
      inRing(p.rings[0], lng, lat) && !p.rings.slice(1).some((h) => inRing(h, lng, lat)),
  );

const out = [];
for (let lat = -58; lat <= 82; lat += STEP) {
  // Same spacing east-west at every latitude, so the poles aren't crowded.
  const lngStep = STEP / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  for (let lng = -180; lng < 180; lng += lngStep) {
    if (isLand(lng, lat)) out.push(Math.round(lat * 10) / 10, Math.round(lng * 10) / 10);
  }
}
writeFileSync(new URL("../public/data/globe-dots.json", import.meta.url), JSON.stringify(out));
console.log(`${out.length / 2} land dots`);
