import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const site = process.env.URL || "http://127.0.0.1:4173";
  const mobile = !!process.env.MOBILE;
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  });
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => console.log("page error", e.message));
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type()))
      console.log(msg.text().slice(0, 220));
  });
  page.on("response", (r) => {
    if (r.url().includes("sd.jpg") || r.status() >= 400)
      console.log(r.status(), new URL(r.url()).hostname);
  });
  const pic = async (name) => {
    if (process.env.PICS)
      await page.screenshot({
        path: "test-results/" + (mobile ? "mobile" : "desk") + name + ".png",
      });
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = async (name) => {
    console.log(name);
    await button(name).click();
  };
  await page.goto(site);
  await page.waitForTimeout(2250);
  await pic("home");
  const endless = !!process.env.ENDLESS;
  await click(endless ? "Play Endless" : "Play Expedition");
  const found = new Set();
  for (let i = 0; i < Number(process.env.ROUNDS || 3); i++) {
    await page.waitForFunction(
      () => !!document.querySelector(".actions .primary:enabled"),
    );
    await page.waitForTimeout(650);
    console.log(
      "playing",
      await page.locator(".hud small").innerText(),
      await page.locator(".credits").innerText(),
    );
    if ((await page.locator(".hud small").innerText()).includes("Live"))
      found.add(await page.locator(".credits a").first().getAttribute("href"));
    if (!i) {
      await pic("road");
      if (process.env.HD) {
        await click("High resolution");
        await page.waitForSelector(
          'button[aria-label="High resolution"][aria-pressed=true]',
        );
        console.log("HD ready");
      }
      await click("Zoom in");
      await click("Zoom out");
      const move = (await button("Move forward").isEnabled())
        ? "Move forward"
        : "Move backward";
      const first = await page
        .locator(".credits a")
        .first()
        .getAttribute("href");
      await click(move);
      await page.waitForFunction(
        (h) =>
          document.querySelector(".credits a")?.getAttribute("href") !== h &&
          document.querySelector(".travel"),
        first,
        { timeout: 19000 },
      );
      console.log(
        "moved",
        await page.locator(".credits a").first().getAttribute("href"),
      );
      await click("Return to start");
      await page.waitForFunction(
        (h) =>
          document.querySelector(".credits a")?.getAttribute("href") === h &&
          document.querySelector(".travel"),
        first,
      );
    }
    await click("Open Map");
    await page.locator("img.leaflet-tile-loaded").first().waitFor();
    const map = page.locator(".map");
    const box = await map.boundingBox();
    await map.click({
      position: { x: box.width * 0.42, y: box.height * 0.48 },
    });
    await click("Clear pin");
    await map.click({
      position: { x: box.width * 0.61, y: box.height * 0.53 },
    });
    if (!i) {
      await click("Street");
      await click("Open Map");
      assert.equal(await page.locator(".flag").count(), 1);
    }
    await page.waitForTimeout(500);
    if (!i) await pic("map");
    await click("Lock Guess");
    await page.locator(".result h2").waitFor();
    console.log(await page.locator(".result").innerText());
    await page.waitForTimeout(650);
    if (!i) await pic("result");
    if (endless && i === Number(process.env.ROUNDS || 3) - 1) {
      await click("Finish Trip");
      await page.locator(".review").waitFor();
      console.log(found.size, "unique live shots");
      assert.ok(found.size > 0);
      break;
    }
    if (!endless && i === 4) {
      await click("See Results");
      await page.locator(".review").waitFor();
      await pic("review");
      await click("Play Again");
      await page.waitForFunction(
        () => !!document.querySelector(".actions .primary:enabled"),
      );
      console.log("replayed");
      break;
    }
    await click("Next Location");
  }
  assert.equal(
    await page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
    true,
  );
} finally {
  await browser.close();
}
