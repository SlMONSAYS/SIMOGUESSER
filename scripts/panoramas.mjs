// Sample the public STAC catalog at population centres, one result per area.
import fs from "node:fs";
import { feature } from "topojson-client";
import inside from "@turf/boolean-point-in-polygon";
const atlas = JSON.parse(
  fs.readFileSync("node_modules/world-atlas/countries-10m.json"),
);
const shapes = feature(atlas, atlas.objects.countries).features;
const names = new Intl.DisplayNames("en", { type: "region" });
const file = "src/scenes.json";
const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [];
const places = JSON.parse(fs.readFileSync("src/places.json"));
const geo = fs
  .readFileSync(process.argv[2] || "cities5000.txt", "utf8")
  .split("\n")
  .map((l) => l.split("\t"))
  .filter(
    (x) =>
      +x[14] > 12000 &&
      ["PPL", "PPLA", "PPLA2", "PPLA3", "PPLC"].includes(x[7]),
  )
  .sort((a, b) => +b[14] - a[14]);
const groups = {};
for (const x of geo) {
  const country = names.of(x[8]),
    region = places.find((y) => y.country === country)?.region;
  if (!region) continue;
  const group = (groups[country] ??= []);
  const lat = +x[4],
    lng = +x[5];
  if (
    group.length >= 12 ||
    group.some((y) => Math.hypot(lat - y.lat, lng - y.lng) < 0.45)
  )
    continue;
  group.push({ country, region, lat, lng, town: x[1], code: x[8] });
}
const jobs =
  process.argv[3] === "expand"
    ? places
        .filter(
          (p) =>
            [
              "Germany",
              "France",
              "Poland",
              "Netherlands",
              "Belgium",
              "Austria",
              "Czechia",
              "United Kingdom",
              "Italy",
              "Switzerland",
              "Spain",
              "Denmark",
              "Croatia",
              "Brazil",
              "Japan",
              "United States",
              "Canada",
              "Australia",
              "South Africa",
              "Argentina",
              "Portugal",
              "New Zealand",
              "India",
              "Greece",
              "Slovenia",
              "Finland",
              "South Korea",
            ].includes(p.country) &&
            [0, 2, 16].includes(
              places.filter((x) => x.country === p.country).indexOf(p),
            ),
        )
        .map((p) => ({ ...p, code: groups[p.country][0].code }))
    : Array.from({ length: +(process.argv[3] || 3) }, (_, i) =>
        Object.values(groups)
          .map((g) => g[i])
          .filter(Boolean),
      ).flat();
async function work() {
  while (jobs.length) {
    const { country, region, lat, lng, town, code } = jobs.shift();
    if (out.some((x) => x.town === town && x.country === country)) continue;
    const shape = shapes.find(
      (s) =>
        s.properties.name ===
        ({ US: "United States of America", TR: "Turkey" }[code] || country),
    );
    if (!shape) continue;
    const bbox = [lng - 0.145, lat - 0.095, lng + 0.145, lat + 0.095].map((x) =>
      x.toFixed(5),
    );
    const url =
      "https://api.panoramax.xyz/api/search?bbox=" +
      bbox +
      "&limit=3&filter=field_of_view%3D360";
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(14000) });
      if (res.status === 429) {
        jobs.length = 0;
        console.log("rate limited");
        return;
      }
      if (!res.ok) throw Error(res.status);
      const { features } = await res.json();
      for (const f of features) {
        const [a, b] = f.geometry.coordinates;
        if (
          out.some((y) => Math.hypot(y.lng - a, y.lat - b) < 0.19) ||
          !inside([a, b], shape) ||
          !f.assets.sd ||
          !f.links.some((x) => x.rel === "next" || x.rel === "prev")
        )
          continue;
        if (
          !["cc-by-sa-4.0", "etalab-2.0", "cc-by-4.0", "cc0-1.0"].includes(
            f.properties.license.toLowerCase(),
          )
        )
          continue;
        if (
          !f.providers?.length ||
          f.properties["pers:interior_orientation"]?.field_of_view !== 360
        )
          continue;
        const photo = f.assets.sd.href;
        if (new URL(photo).host === "images.panoramax.basi.re") continue;
        const check = await fetch(photo, {
          method: "HEAD",
          headers: { Origin: "https://slmonsays.github.io" },
          signal: AbortSignal.timeout(8500),
        });
        if (!check.ok || !check.headers.has("access-control-allow-origin"))
          continue;
        const seed = {
          id: f.id,
          town,
          country,
          region,
          lat: b,
          lng: a,
          collection: f.collection,
        };
        const cat = JSON.parse(fs.readFileSync("src/catalog.json"));
        cat.push({
          ...seed,
          photo,
          author: f.providers.map((p) => p.name).join(", "),
          license: f.properties.license,
          terms: f.links.find((l) => l.rel === "license").href,
          date: f.properties.datetime.slice(0, 10),
          heading: f.properties["view:azimuth"] || 0,
          next: f.links.find((l) => l.rel === "next")?.href || "",
          prev: f.links.find((l) => l.rel === "prev")?.href || "",
        });
        fs.writeFileSync(
          "src/catalog.json",
          "[\n" + cat.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n",
        );
        out.push(seed);
        console.log(
          out.length,
          town,
          country,
          f.properties["pers:fov"],
          f.properties.license,
          f.assets.sd.href.split("/")[2],
        );
        fs.writeFileSync(
          file,
          "[\n" + out.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n",
        );
        break;
      }
    } catch (e) {
      console.log(town, e.message);
    }
    await new Promise((r) => setTimeout(r, 3200));
  }
}
await work();
