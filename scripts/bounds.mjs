import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
const data = JSON.parse(
  readFileSync("node_modules/world-atlas/countries-50m.json"),
);
const supported = new Set(
  JSON.parse(readFileSync("src/places.json")).map((p) => p.country),
);
const bounds = {};
for (const f of feature(data, data.objects.countries).features) {
  const name =
    { "United States of America": "United States", Turkey: "Türkiye" }[
      f.properties.name
    ] || f.properties.name;
  if (supported.has(name)) bounds[name] = f.geometry;
}
writeFileSync(
  "public/boundaries.json",
  JSON.stringify(bounds, (_, v) =>
    typeof v === "number" ? Number(v.toFixed(4)) : v,
  ),
);
