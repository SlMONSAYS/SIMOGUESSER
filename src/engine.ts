import catalog from "./catalog.json" with { type: "json" };
import places from "./places.json" with { type: "json" };
export type Point = { lat: number; lng: number };
export type Scene = (typeof catalog)[number];
export type Place = Scene | (typeof places)[number];
export const modes = {
  expedition: ["Expedition", "Travel at your own pace."],
  daily: ["Daily Traverse", "Five places, one new route each day."],
  streak: ["Country Streak", "How many countries can you name?"],
  speed: ["Short Fuse", "Six rounds, 25 seconds each."],
  rings: ["Confidence Rings", "Balance precision against risk."],
  practice: ["Field Practice", "Explore freely, with unlimited reveals."],
  google: [
    "Google Street View",
    "Explore in Google Maps, then return to guess.",
  ],
} as const;
export type Mode = keyof typeof modes;
export type Config = {
  mode: Mode;
  count: number;
  seconds: number;
  rule: "Roam" | "Look around" | "Fixed view";
  pool: string;
};
export function defaults(mode: Mode): Config {
  return {
    mode,
    count: mode === "speed" || mode === "rings" ? 6 : mode === "streak" ? 0 : 5,
    seconds: mode === "speed" ? 25 : mode === "daily" ? 90 : 0,
    rule: mode === "speed" || mode === "daily" ? "Look around" : "Roam",
    pool: "World",
  };
}
export const sources = (mode: Mode): Place[] =>
  mode === "google" ? places : catalog;
export const areas = (mode: Mode) => [
  "World",
  ...Array.from(new Set(sources(mode).map((p) => p.region))).filter(
    (r) => sources(mode).filter((p) => p.region === r).length >= 3,
  ),
  ...(mode === "google" ? ["Big cities", "Small towns"] : []),
];
export const countries = Array.from(
  new Set(catalog.map((p) => p.country)),
).sort();
export const day = (time = Date.now()) =>
  new Date(time).toISOString().slice(0, 10);
export const rings = [25, 100, 400, 1600];
export const payouts = [8, 5, 3, 1];
export function distance(a: Point, b: Point) {
  if (
    [a, b].some(
      (p) =>
        !Number.isFinite(p.lat + p.lng) ||
        Math.abs(p.lat) > 90 ||
        Math.abs(p.lng) > 180,
    )
  )
    throw Error("Invalid coordinates");
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) *
      Math.cos(b.lat * r) *
      Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742.0176 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
export function bearing(a: Point, b: Point) {
  const km = distance(a, b);
  if (km < 0.02 || km > 20015) return "";
  const rad = Math.PI / 180,
    dl = (b.lng - a.lng) * rad,
    x = a.lat * rad,
    y = b.lat * rad;
  const angle =
    Math.atan2(
      Math.sin(dl) * Math.cos(y),
      Math.cos(x) * Math.sin(y) - Math.sin(x) * Math.cos(y) * Math.cos(dl),
    ) / rad;
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
    (Math.round(angle / 45) + 8) % 8
  ];
}
export function units(d: number, imperial = false) {
  if (imperial)
    return d < 0.16
      ? Math.round(d * 3280.84) + " ft"
      : (d / 1.609344).toLocaleString("en-US", { maximumFractionDigits: 1 }) +
          " mi";
  return d < 1
    ? Math.round(d * 1000) + " m"
    : d.toLocaleString("en-US", { maximumFractionDigits: 1 }) + " km";
}
export function score(d: number, radius?: number) {
  if (radius !== undefined)
    return d <= radius ? payouts[rings.indexOf(radius)] || 0 : 0;
  return Math.round(1000 / (1 + (d / 250) ** 1.25));
}
export function street(p: Point) {
  return (
    "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=" +
    p.lat +
    "%2C" +
    p.lng +
    "&pitch=0&fov=90"
  );
}
export function choices(
  cfg: Config,
  date: string,
  recent: string[] = [],
  avoid: string[] = [],
) {
  let seed =
    cfg.mode === "daily"
      ? Number(date.replaceAll("-", "")) + 241
      : Math.floor(Math.random() * 2e9);
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pool = sources(cfg.mode).filter(
    (p) =>
      cfg.pool === "World" ||
      p.region === cfg.pool ||
      ("large" in p && p.large === (cfg.pool === "Big cities")),
  );
  const eligible =
    cfg.mode === "daily" ? pool : pool.filter((p) => !avoid.includes(p.id));
  const left = [...(eligible.length ? eligible : pool)];
  const order: Place[] = [];
  const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)];
  while (
    left.length &&
    order.length <
      Math.max(cfg.mode === "streak" ? pool.length : 35, cfg.count + 6)
  ) {
    const fresh =
      cfg.mode === "daily" ? left : left.filter((p) => !recent.includes(p.id));
    const subset = fresh.length ? fresh : left;
    const other = subset.filter(
      (p) => !order.slice(-3).some((q) => q.country === p.country),
    );
    const options = other.length ? other : subset;
    const country = pick([...new Set(options.map((p) => p.country))]);
    const p = pick(options.filter((p) => p.country === country));
    order.push(p);
    left.splice(left.indexOf(p), 1);
  }
  return order;
}
export type Result = {
  id: string;
  camera?: Scene;
  pin?: Point;
  country?: string;
  d?: number;
  points: number;
  radius?: number;
  elapsed: number;
  timeout: boolean;
  note?: string;
};
export type Run = {
  live?: Scene | null;
  retry?: (Scene | null)[];
  banked?: number;
  earlier?: number;
  uid: string;
  date: string;
  cfg: Config;
  ids: string[];
  index: number;
  results: Result[];
  revealed: boolean;
  started?: number;
  pin?: Point;
  country?: string;
  radius: number;
  finished?: boolean;
  practice?: boolean;
};
export function create(
  cfg: Config,
  recent: string[] = [],
  avoid: string[] = [],
  retry?: Result[],
): Run {
  const date = day();
  const ids =
    retry?.map((x) => x.id) ||
    choices(cfg, date, recent, avoid).map((p) => p.id);
  return {
    live: retry?.[0].camera,
    retry: retry?.map((x) => x.camera || null),
    uid: crypto.randomUUID(),
    date,
    cfg: {
      ...cfg,
      count: retry ? ids.length : Math.min(cfg.count, ids.length),
    },
    ids,
    index: 0,
    results: [],
    revealed: false,
    radius: 400,
  };
}
export function place(id: string): Place {
  const p = catalog.find((p) => p.id === id) || places.find((p) => p.id === id);
  if (!p) throw Error("Unknown seed");
  return p;
}
export function expire(run: Run, now: number) {
  return !!(
    run.started &&
    run.cfg.seconds &&
    now >= run.started + run.cfg.seconds * 1000
  );
}
export function submit(run: Run, now: number): Run {
  if (run.revealed || !run.started || run.finished) return run;
  const { pin, country, radius, cfg } = run;
  const id = run.ids[run.index],
    target = run.live || place(id);
  const timeout = expire(run, now);
  if (
    !timeout &&
    cfg.mode !== "practice" &&
    !(cfg.mode === "streak" ? country : pin)
  )
    return run;
  const d = pin ? distance(pin, target) : undefined;
  const points =
    cfg.mode === "streak"
      ? Number(country === target.country)
      : d === undefined
        ? 0
        : score(d, cfg.mode === "rings" ? radius : undefined);
  const result = {
    id,
    camera: run.live || undefined,
    pin,
    country,
    d,
    radius: cfg.mode === "rings" ? radius : undefined,
    points,
    elapsed: timeout
      ? cfg.seconds
      : Math.max(0, Math.round((now - run.started) / 1000)),
    timeout,
  };
  const results = [...run.results, result];
  const oldest = results.length > 80 ? results.shift() : undefined;
  return {
    ...run,
    results,
    banked: (run.banked || 0) + (oldest?.points || 0),
    earlier: (run.earlier || 0) + Number(!!oldest),
    revealed: true,
  };
}
export function end(run: Run) {
  if (run.cfg.count === -1) return false;
  return run.cfg.mode === "streak"
    ? run.results.at(-1)?.points === 0
    : run.results.length >= run.cfg.count;
}
export function advance(run: Run, skip = false) {
  if (!skip && !run.revealed) return run;
  if (!skip && end(run)) return { ...run, finished: true };
  const index = (run.index + 1) % run.ids.length;
  if (run.cfg.count === -1 || run.cfg.mode === "streak") {
    const ids =
      index === 0
        ? choices(
            run.cfg,
            run.date,
            run.results.slice(-12).map((x) => x.id),
          ).map((x) => x.id)
        : run.ids;
    return {
      ...run,
      live: undefined,
      ids,
      index,
      started: undefined,
      pin: undefined,
      country: undefined,
      revealed: false,
    };
  }
  // Skipping a failed source cannot consume a scored round, or wrap to a scored location.
  if (skip && run.ids.length > 1) {
    const ids = run.ids.filter((_, i) => i !== run.index);
    const count = Math.min(run.cfg.count, ids.length);
    const cfg = { ...run.cfg, count };
    const retry = run.retry?.filter((_, i) => i !== run.index);
    if (count && run.results.length >= count)
      return { ...run, finished: true, cfg };
    return {
      ...run,
      retry,
      live: retry?.[run.index % ids.length],
      cfg,
      ids,
      index: run.index % ids.length,
      started: undefined,
      pin: undefined,
      country: undefined,
      revealed: false,
    };
  }
  return {
    ...run,
    live: run.retry?.[index],
    index,
    started: undefined,
    pin: undefined,
    country: undefined,
    revealed: false,
  };
}
export const total = (r: Run) =>
  r.results.reduce((n, x) => n + x.points, r.banked || 0);
export const recordKey = (r: Run) => JSON.stringify(r.cfg);
export const answered = (r: Result) => r.camera || place(r.id);
export function median(r: Run) {
  const ds = r.results
    .map((x) => x.d)
    .filter((x): x is number => x !== undefined)
    .sort((a, b) => a - b);
  return ds.length
    ? (ds[Math.floor(ds.length / 2)] + ds[Math.floor((ds.length - 1) / 2)]) / 2
    : undefined;
}
export type Book = {
  history: Run[];
  recent: string[];
  avoid: string[];
  imperial: boolean;
  still: boolean;
  custom: Config;
};
export const empty: Book = {
  history: [],
  recent: [],
  avoid: [],
  imperial: false,
  still: false,
  custom: defaults("expedition"),
};
const prefix = "simoguesser.v1.";
export function read<T>(key: string, init: T, valid: (v: T) => boolean): T {
  try {
    const value = JSON.parse(localStorage.getItem(prefix + key) || "null");
    if (value && valid(value)) return value;
  } catch {}
  return init;
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function validRun(r: Run | null): r is Run {
  return (
    !!r &&
    Object.hasOwn(modes, r.cfg.mode) &&
    !!place(r.ids[r.index]) &&
    Array.isArray(r.results) &&
    r.results.every((x) => !!place(x.id))
  );
}
export function loadBook() {
  return read(
    "book",
    empty,
    (b) =>
      Array.isArray(b.recent) &&
      Array.isArray(b.avoid) &&
      b.custom.mode === "expedition" &&
      b.history.every(validRun),
  );
}
