import fs from "node:fs";
import { feature } from "topojson-client";
import inside from "@turf/boolean-point-in-polygon";
const atlas = JSON.parse(
  fs.readFileSync("node_modules/world-atlas/countries-10m.json"),
);
const shapes = feature(atlas, atlas.objects.countries).features;
const geo = fs
  .readFileSync(process.argv[2] || "cities5000.txt", "utf8")
  .split("\n")
  .map((l) => l.split("\t"));
const regions = {
  "North America": "US CA MX GT",
  "South America": "AR BR CL UY PE CO EC BO",
  Europe:
    "GB IE FR ES PT IT DE AT CH DK FI SE NO NL BE CZ PL HU RO BG HR GR EE LV LT SK SI",
  Africa: "ZA KE GH SN NG BW",
  Asia: "JP KR TH IN MY ID PH LK BD KH TR",
  Oceania: "AU NZ",
};
let rand = 847;
function random() {
  rand = (rand * 16807) % 2147483647;
  return rand / 2147483647;
}
const names = new Intl.DisplayNames("en", { type: "region" });
let result = [];
for (const [region, codes] of Object.entries(regions))
  for (const code of codes.split(" ")) {
    const country = names.of(code);
    const shape = shapes.find(
      (s) =>
        s.properties.name ===
        ({ US: "United States of America", TR: "Turkey" }[code] || country),
    );
    if (!shape) throw Error(country);
    const candidates = geo
      .filter(
        (x) =>
          x[8] === code &&
          +x[14] >= 5000 &&
          ["PPL", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLC"].includes(x[7]),
      )
      .map((x) => ({ x, r: random() }))
      .sort((a, b) => a.r - b.r);
    const chosen = [];
    for (const large of [true, false])
      for (const { x } of candidates) {
        if (chosen.filter((y) => y.large === large).length >= 14) break;
        if (+x[14] >= 80000 !== large) continue;
        const lat = +x[4],
          lng = +x[5],
          cos = Math.cos((lat * Math.PI) / 180);
        if (
          Math.abs(lat) > 72 ||
          chosen.some(
            (y) => Math.hypot(lat - y.lat, (lng - y.lng) * cos) < 0.22,
          )
        )
          continue;
        if (code === "IN" && lat > 31) continue;
        if (
          !inside([lng, lat], shape) ||
          Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).some(
            (t) =>
              !inside(
                [lng + (0.045 * Math.cos(t)) / cos, lat + 0.045 * Math.sin(t)],
                shape,
              ),
          )
        )
          continue;
        chosen.push({ id: x[0], town: x[1], country, region, lat, lng, large });
      }
    result.push(...chosen);
  }
if (
  new Set(result.map((x) => x.id)).size !== result.length ||
  result.some((x) => !isFinite(x.lat + x.lng) || Math.abs(x.lng) > 180)
)
  throw Error("invalid catalog");
console.log(result.length, new Set(result.map((x) => x.country)).size);
console.log(
  Object.fromEntries(
    Object.keys(regions).map((r) => [
      r,
      result.filter((x) => x.region === r).length,
    ]),
  ),
);
fs.writeFileSync(
  "src/places.json",
  "[\n" + result.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n",
);
