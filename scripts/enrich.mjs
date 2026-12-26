import fs from "node:fs";
import scenes from "../src/scenes.json" with { type: "json" };
const path = "src/catalog.json";
const out = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path)) : [];
for (const s of scenes) {
  if (out.some((x) => x.id === s.id)) continue;
  const url =
    "https://api.panoramax.xyz/api/collections/" +
    s.collection +
    "/items/" +
    s.id;
  try {
    const res = await fetch(url, {
      headers: { Origin: "https://slmonsays.github.io" },
      signal: AbortSignal.timeout(12000),
    });
    if (res.status === 429) break;
    if (!res.ok) throw Error(res.status);
    const f = await res.json();
    const props = f.properties;
    if (props["pers:interior_orientation"]?.field_of_view !== 360)
      throw Error("not spherical");
    const photo = f.assets.sd.href;
    const status = await fetch(photo, {
      method: "HEAD",
      headers: { Origin: "https://slmonsays.github.io" },
      signal: AbortSignal.timeout(12000),
    });
    if (!status.ok || !status.headers.has("access-control-allow-origin"))
      throw Error("image " + status.status + " " + photo);
    console.log(
      s.town,
      res.headers.get("access-control-allow-origin"),
      status.status,
    );
    out.push({
      ...s,
      photo,
      author: f.providers.map((p) => p.name).join(", "),
      license: props.license,
      terms: f.links.find((l) => l.rel === "license").href,
      date: props.datetime.slice(0, 10),
      heading: props["view:azimuth"] || 0,
      next: f.links.find((l) => l.rel === "next")?.href || "",
      prev: f.links.find((l) => l.rel === "prev")?.href || "",
    });
    fs.writeFileSync(
      path,
      "[\n" + out.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n",
    );
  } catch (e) {
    console.log(s.town, e.message);
  }
  await new Promise((r) => setTimeout(r, 1850));
}
