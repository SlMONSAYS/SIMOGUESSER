import { test, expect, type Page } from "@playwright/test";
import { place, type Run } from "../src/engine";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const click = async (p: Page, name: string) => button(p, name).click();
const active = (p: Page): Promise<Run> =>
  p.evaluate(() => JSON.parse(localStorage.getItem("simoguesser.v1.active")!));
async function mode(p: Page, name: string) {
  await p
    .getByRole("button", { name: new RegExp("^" + name) })
    .first()
    .click();
  await click(p, "Start " + name);
}
async function guess(p: Page) {
  await click(p, "Open Map");
  await click(p, "Pin Center");
  await click(p, "Lock Guess");
  await expect(p.locator(".result")).toBeVisible();
}
test.beforeEach(async ({ page: p }) => {
  await p.goto("/");
  const png = await p.evaluate(() => {
    const el = document.createElement("canvas");
    el.width = 1024;
    el.height = 512;
    const g = el.getContext("2d")!;
    g.fillStyle = "#4a6735";
    g.fillRect(0, 0, 1024, 512);
    return el.toDataURL().split(",")[1];
  });
  await p.route("https://**/*", (r) =>
    r.fulfill({
      status: 200,
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: Buffer.from(png, "base64"),
    }),
  );
});
test("mobile map, fixed camera, resume, settings, summary and replay", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await click(p, "Customize");
  await p.getByLabel("Observation").selectOption("Fixed view");
  await p.getByLabel("Rounds").selectOption("3");
  await click(p, "Start Expedition");
  await expect(button(p, "Open Map")).toBeEnabled();
  await expect(button(p, "Move forward")).toHaveCount(0);
  await expect(button(p, "Zoom in")).toHaveCount(0);
  await p.keyboard.press("m");
  await expect(button(p, "Lock Guess")).toBeDisabled();
  await click(p, "Pin Center");
  await click(p, "Street");
  await click(p, "Open Map");
  await click(p, "Clear pin");
  await p.locator(".map").click({ position: { x: 150, y: 125 } });
  await click(p, "Exit game");
  await click(p, "Save & Exit");
  await p.reload();
  await click(p, "Resume Game");
  await click(p, "Open Map");
  await click(p, "Lock Guess");
  await click(p, "Revisit");
  await click(p, "Back to Result");
  await click(p, "Next Location");
  await guess(p);
  await click(p, "Next Location");
  await guess(p);
  await click(p, "See Results");
  await click(p, "Play Again");
  await expect(button(p, "Open Map")).toBeEnabled();
  await click(p, "Exit game");
  await click(p, "Save & Exit");
  await expect(p.locator("#Fieldbook summary")).toContainText("Expedition");
  await click(p, "Settings");
  await p.getByLabel("Distance").selectOption("Miles");
  await click(p, "Close");
  expect(
    await p.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
  ).toBe(true);
});
test("daily route completes, records first attempt and treats replay as practice", async ({
  page: p,
}) => {
  await mode(p, "Daily Traverse");
  await expect(button(p, "Move forward")).toHaveCount(0);
  for (let i = 0; i < 5; i++) {
    await guess(p);
    await click(p, i === 4 ? "See Results" : "Next Location");
  }
  await click(p, "Play Again");
  await expect(p.locator(".hud")).toContainText("Practice");
});
test("clock expires with and without a pin, exactly once", async ({
  page: p,
}) => {
  await p.clock.install();
  await mode(p, "Short Fuse");
  await expect(button(p, "Open Map")).toBeEnabled();
  await p.clock.fastForward(26000);
  await expect(p.locator(".result")).toContainText("Time’s up");
  await click(p, "Next Location");
  await click(p, "Open Map");
  await click(p, "Pin Center");
  await p.clock.fastForward(26000);
  await expect(p.locator(".result")).toContainText("Time expired");
  const { results } = await active(p);
  expect(results.length).toEqual(2);
  expect(results[0].pin).toBeUndefined();
  expect(results[1].pin).toBeDefined();
});
test("streak search and end", async ({ page: p }) => {
  await mode(p, "Country Streak");
  await click(p, "Choose Country");
  const r = await active(p),
    c = place(r.ids[0]).country;
  await p.locator("input").fill(c);
  await click(p, c);
  await click(p, "Lock Guess · " + c);
  await expect(p.locator(".result")).toContainText("Correct");
  await click(p, "Next Location");
  await click(p, "Choose Country");
  await click(p, c);
  await click(p, "Lock Guess · " + c);
  await click(p, "See Results");
  await expect(p.locator(".review h1")).toHaveText("1 Correct");
});
test("confidence payouts, practice reveal and notes", async ({ page: p }) => {
  await mode(p, "Confidence Rings");
  await click(p, "Open Map");
  await p.locator(".radii button").first().click();
  await click(p, "Pin Center");
  await click(p, "Lock Guess");
  await expect(p.locator(".result")).toContainText("25 km");
  await click(p, "Exit game");
  await click(p, "Save & Exit");
  await mode(p, "Field Practice");
  await click(p, "Reveal");
  await p.getByLabel("Private clue note").fill("Road markings");
  await expect
    .poll(async () => (await active(p)).results[0].note)
    .toBe("Road markings");
});
test("Google uses the official link and returns to the guess map", async ({
  page: p,
}) => {
  await mode(p, "Google Street View");
  const link = p.getByRole("link", { name: "Open Google Street View" });
  await expect(link).toHaveAttribute(
    "href",
    /www.google.com\/maps\/@\?api=1&map_action=pano/,
  );
  const [tab] = await Promise.all([p.waitForEvent("popup"), link.click()]);
  await tab.close();
  await guess(p);
  await expect(p.locator(".result")).toContainText("Near ");
});
test("imagery failure does not start clock, retry recovers", async ({
  page: p,
}) => {
  await p.route("**/sd.jpg", (r) => r.abort(), { times: 1 });
  await mode(p, "Short Fuse");
  await expect(button(p, "Retry Start")).toBeVisible();
  expect((await active(p)).started).toBeUndefined();
  await click(p, "Retry Start");
  await expect(button(p, "Open Map")).toBeEnabled();
});
test("endless works during search outages, allows finishing and practicing misses", async ({
  page: p,
}) => {
  await click(p, "Play Endless");
  for (let i = 0; i < 3; i++) {
    await guess(p);
    await click(p, i === 2 ? "Finish Trip" : "Next Location");
  }
  await expect(p.locator(".review .line")).toHaveCount(3);
  await click(p, "Practice Misses");
  await expect(button(p, "Reveal")).toBeEnabled();
});
test("a failed revisit preserves the scored starting camera", async ({
  page: p,
}) => {
  const feature = {
    id: "sample-camera",
    collection: "sample-route",
    geometry: { coordinates: [2.349, 48.867] },
    properties: {
      "pers:interior_orientation": { field_of_view: 360 },
      "view:azimuth": 75,
      license: "CC-BY-SA-4.0",
      datetime: "2025-01-01",
    },
    assets: { sd: { href: "https://photos.example.org/sd.jpg" } },
    providers: [{ name: "Fixture" }],
    links: [
      {
        rel: "next",
        href: "https://api.panoramax.xyz/api/collections/example",
      },
      {
        rel: "license",
        href: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
    ],
  };
  await p.route("https://api.panoramax.xyz/api/search**", (r) =>
    r.fulfill({
      json: { features: [feature] },
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await click(p, "Play Endless");
  await guess(p);
  const before = await active(p);
  expect(before.live?.id).toBe("sample-camera");
  await p.route("https://photos.example.org/**", (r) => r.abort());
  await click(p, "Revisit");
  await expect(button(p, "Retry Start")).toBeVisible();
  await expect(button(p, "Change Location")).toHaveCount(0);
  await click(p, "Back to Result");
  expect((await active(p)).live).toEqual(before.live);
  await expect(p.locator(".result h2")).toContainText("Paris");
});
