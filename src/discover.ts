import inside from "@turf/boolean-point-in-polygon";
import type { Polygon, MultiPolygon } from "geojson";
import {
  distance,
  place,
  sources,
  type Run,
  type Scene,
  type Place,
} from "./engine";
type Item = {
  id: string;
  collection: string;
  geometry: { coordinates: number[] };
  properties: {
    "pers:interior_orientation"?: { field_of_view: number };
    "view:azimuth"?: number;
    datetime: string;
    license: string;
  };
  assets: { sd: { href: string } };
  providers: { name: string }[];
  links: { rel: string; href: string }[];
};
type Borders = Record<string, Polygon | MultiPolygon>;
let borderCache: Borders | undefined;
let cooldown = 0;
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const areas = sources("google");
const available = sources("expedition");
const regions = new Map(areas.map((x) => [x.country, x.region]));
const isHttps = (v: string) => v.startsWith("https://");
export function asScene(
  f: Item,
  borders: Borders,
  anchor: Place,
  region: string,
): Scene | null {
  const [lng, lat] = f.geometry.coordinates;
  const point = { lat, lng };
  if (!Number.isFinite(lng + lat) || Math.abs(lat) > 82 || Math.abs(lng) > 180)
    return null;
  if (
    f.properties["pers:interior_orientation"]?.field_of_view !== 360 ||
    !f.providers?.length
  )
    return null;
  const link = (rel: string) => f.links.find((x) => x.rel === rel)?.href || "";
  const terms = link("license"),
    photo = f.assets.sd?.href;
  if (
    !terms ||
    !photo ||
    !isHttps(photo) ||
    !isHttps(terms) ||
    new URL(photo).hostname === "images.panoramax.basi.re"
  )
    return null;
  if (
    (!link("next") && !link("prev")) ||
    !["cc-by-sa-4.0", "cc-by-4.0", "cc0-1.0", "etalab-2.0"].includes(
      f.properties.license.toLowerCase(),
    )
  )
    return null;
  const name = [anchor.country, ...Object.keys(borders)].find(
    (name) => borders[name] && inside([lng, lat], borders[name]),
  );
  if (
    !name ||
    !regions.has(name) ||
    (region !== "World" && region !== regions.get(name))
  )
    return null;
  const closest = [...areas, ...available]
    .filter((p) => p.country === name)
    .sort((a, b) => distance(point, a) - distance(point, b))[0];
  const town =
    distance(closest, point) < 28
      ? "Near " + closest.town
      : Math.abs(lat).toFixed(2) +
        "°" +
        (lat >= 0 ? "N" : "S") +
        " " +
        Math.abs(lng).toFixed(2) +
        "°" +
        (lng >= 0 ? "E" : "W");
  return {
    lat,
    lng,
    country: name,
    region: regions.get(name)!,
    town,
    id: f.id,
    collection: f.collection,
    photo,
    terms,
    author: f.providers.map((p) => p.name).join(", "),
    license: f.properties.license,
    date: f.properties.datetime.slice(0, 10),
    heading: f.properties["view:azimuth"] || 0,
    next: link("next"),
    prev: link("prev"),
  };
}
export function shouldDiscover(run: Run) {
  return (
    !run.finished &&
    !run.revealed &&
    !run.started &&
    run.live === undefined &&
    !run.retry &&
    ["expedition", "practice", "rings", "speed"].includes(run.cfg.mode)
  );
}
export async function discover(
  run: Run,
  signal: AbortSignal,
  recent: string[],
): Promise<Scene | null> {
  if (Date.now() < cooldown || !shouldDiscover(run)) return null;
  const fallback = place(run.ids[run.index]);
  const candidates = areas.filter(
    (p) => run.cfg.pool === "World" || p.region === run.cfg.pool,
  );
  const blocked = new Set([
    ...recent,
    ...run.results.map((x) => x.camera?.id || x.id),
    fallback.id,
  ]);
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(6500)]);
  const borders = borderCache
    ? Promise.resolve(borderCache)
    : fetch(import.meta.env.BASE_URL + "boundaries.json", { signal: deadline })
        .then((r) => r.json() as Promise<Borders>)
        .then((data) => (borderCache = data))
        .catch(() => null);
  for (let i = 0; i < 2; i++) {
    const wide = i === 0 && Math.random() < 0.6;
    const anchor = wide ? pick(candidates) : fallback;
    const spread = wide
      ? 0.28 + Math.random() * 0.62
      : i === 0
        ? 0.014 + Math.random() * 0.035
        : 0.06 + Math.random() * 0.12;
    const w = spread / Math.cos((anchor.lat * Math.PI) / 180);
    const x = anchor.lng + w * (Math.random() * 2 - 1) * (i === 0 ? 1.2 : 0.94);
    const y =
      anchor.lat + spread * (Math.random() * 2 - 1) * (i === 0 ? 1.2 : 0.94);
    const bbox = [x - w, y - spread, x + w, y + spread].map((v) =>
      v.toFixed(5),
    );
    const url =
      "https://api.panoramax.xyz/api/search?bbox=" +
      bbox +
      "&limit=10&filter=field_of_view%3D360";
    const r = await fetch(url, { signal: deadline });
    if (r.status === 429) {
      cooldown =
        Date.now() +
        Math.max(Number(r.headers.get("Retry-After")) || 90, 90) * 1000;
      return null;
    }
    if (!r.ok) return null;
    const { features } = (await r.json()) as { features: Item[] };
    const shapes = await borders;
    if (!shapes) return null;
    const options = features.filter((f) => !blocked.has(f.id));
    while (options.length) {
      const f = options.splice(
        Math.floor(Math.random() * options.length),
        1,
      )[0];
      try {
        const candidate = asScene(f, shapes, anchor, run.cfg.pool);
        if (
          !candidate ||
          run.results
            .slice(-10)
            .some((x) => distance(x.camera || place(x.id), candidate) < 0.25)
        )
          continue;
        if (run.cfg.rule === "Roam" && !candidate.next && !candidate.prev)
          continue;
        return candidate;
      } catch {
        continue;
      }
    }
  }
  return null;
}
