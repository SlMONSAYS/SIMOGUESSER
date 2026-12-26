import { it, expect } from "vitest";
import {
  bearing,
  advance,
  choices,
  create,
  day,
  defaults,
  distance,
  end,
  expire,
  place,
  recordKey,
  score,
  sources,
  street,
  submit,
  total,
  validRun,
  type Run,
} from "../src/engine";
const a = { lat: 0, lng: 0 };
it("measures shortest spherical distances and rejects invalid inputs", () => {
  expect(distance(a, a)).toBe(0);
  expect(distance(a, { lat: 0, lng: 1 })).toBeCloseTo(111.195, 2);
  expect(distance({ lat: 0, lng: 179.9 }, { lat: 0, lng: -179.9 })).toBeCloseTo(
    22.24,
    2,
  );
  expect(distance({ lat: 90, lng: 0 }, { lat: 90, lng: 170 })).toBeCloseTo(
    0,
    6,
  );
  expect(distance({ lat: -90, lng: 0 }, { lat: 90, lng: 0 })).toBeCloseTo(
    20015.11,
    2,
  );
  expect(() => distance(a, { lat: 91, lng: 0 })).toThrow();
});
it("checks thresholds, monotonic scores and ring edges", () => {
  expect(score(0)).toBe(1000);
  expect(score(250)).toBe(500);
  for (let i = 0; i < 20000; i += 31)
    expect(score(i)).toBeGreaterThanOrEqual(score(i + 31));
  expect(score(25, 25)).toBe(8);
  expect(score(25.01, 25)).toBe(0);
  expect(score(99, 100)).toBe(5);
});
it("starts a new daily on UTC boundaries and ignores history", () => {
  const cfg = defaults("daily"),
    first = choices(cfg, "2028-02-29");
  expect(day(Date.parse("2028-02-29T23:59:59Z") + 1000)).toBe("2028-03-01");
  expect(choices(cfg, "2028-02-29", [first[0].id], [first[2].id])).toEqual(
    first,
  );
  expect(choices(cfg, "2028-03-01")).not.toEqual(first);
  expect(new Set(first.map((p) => p.id)).size).toBe(first.length);
});
it("avoids past scenes and respects regions", () => {
  const recent = sources("expedition")
    .slice(0, 4)
    .map((p) => p.id);
  const deck = choices(
    { ...defaults("expedition"), pool: "Europe" },
    day(),
    recent,
  );
  expect(deck.every((p) => p.region === "Europe")).toBeTruthy();
  expect(deck.slice(0, 4).some((x) => recent.includes(x.id))).toBeFalsy();
});
it("locks only once, even at expiry, and keeps the target independent from viewer movement", () => {
  const r = create(defaults("speed"));
  r.started = 100;
  expect(submit(r, 500)).toBe(r);
  expect(expire(r, 25099)).toBe(false);
  expect(expire(r, 25100)).toBe(true);
  const no = submit(r, 25100);
  expect(no.results[0].points).toBe(0);
  expect(no.results[0].pin).toBeUndefined();
  const origin = place(r.ids[0]);
  r.pin = { lat: origin.lat, lng: origin.lng };
  const win = submit(r, 25100);
  expect(total(win)).toBe(1000);
  expect(submit(win, 25101)).toBe(win);
  expect(advance(win).pin).toBeUndefined();
  expect(advance(win).ids[0]).toBe(origin.id);
});
it("ends country streaks on first miss", () => {
  const r = create(defaults("streak"));
  let b = submit({ ...r, started: 2, country: place(r.ids[0]).country }, 5);
  expect(end(b)).toBe(false);
  b = submit({ ...advance(b), country: "wrong", started: 7 }, 10);
  expect(end(b)).toBe(true);
  expect(total(b)).toBe(1);
});
it("completes a run and keeps configurations separate", () => {
  let r: Run = create(defaults("practice"));
  for (let j = 0; j < 5; j++) r = advance(submit({ ...r, started: 100 }, 500));
  expect(r.finished).toBe(true);
  expect(validRun(r)).toBe(true);
  expect(recordKey(r)).not.toEqual(recordKey(create(defaults("expedition"))));
});
it("requires a spherical photo, terms and usable neighbors", () => {
  for (const p of sources("expedition")) {
    if (!("photo" in p)) throw Error();
    expect(p.photo).toMatch(/^https:/);
    expect(p.terms).toMatch(/^https:/);
    expect(p.next || p.prev).toContain("panoramax.xyz");
  }
});
it("generates documented no-key Maps URLs", () => {
  const url = new URL(street({ lat: 35, lng: -30 }));
  expect(url.searchParams.get("viewpoint")).toBe("35,-30");
  expect(url.searchParams.get("map_action")).toBe("pano");
  expect(url.searchParams.has("key")).toBe(false);
});

it("reports directions across the date line and avoids undefined bearings", () => {
  expect(bearing(a, a)).toBe("");
  expect(bearing(a, { lat: 10, lng: 0 })).toBe("N");
  expect(bearing({ lat: 5, lng: 179 }, { lat: 5, lng: -179 })).toBe("E");
});
it("replaces unavailable locations without awarding a point", () => {
  const r = create(defaults("expedition"));
  const next = advance(r, true);
  expect(next.ids.includes(r.ids[0])).toBe(false);
  expect(next.results.length).toBe(0);
  expect(next.cfg.count).toBe(5);
});
it("keeps an unlimited trip running through 1000 rounds with bounded detail storage", () => {
  let r = create({ ...defaults("expedition"), count: -1 });
  for (let i = 0; i < 1000; i++) {
    const { lat, lng } = place(r.ids[r.index]);
    r = advance(submit({ ...r, pin: { lat, lng }, started: 1 }, 1001));
  }
  expect(r.finished).toBeFalsy();
  expect(r.earlier).toBe(920);
  expect(r.results).toHaveLength(80);
  expect(total(r)).toBe(1000000);
});
it("scores a live camera and keeps it when practicing misses", () => {
  const r = create(defaults("expedition"));
  const s = sources("expedition").find((x) => x.id !== r.ids[0])!;
  if (!("photo" in s)) throw Error();
  const live = { ...s, lat: 15.85, lng: 20.11 };
  const result = submit(
    { ...r, live, pin: { lat: 15.85, lng: 20.11 }, started: 1 },
    5,
  );
  expect(total(result)).toBe(1000);
  expect(create(defaults("practice"), [], [], result.results).live).toEqual(
    live,
  );
});
