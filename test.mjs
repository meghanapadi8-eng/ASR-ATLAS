import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (let width of [1440, 390]) {
    let p = await b.newPage({
      viewport: { width, height: 950 },
      deviceScaleFactor: width === 390 ? 1 : 0.7,
    });
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:4173/");
    await p.waitForSelector(".pin", { timeout: 5000 });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "check" + width + ".png" });
    await p.locator(".cards button").last().click();
    await p.locator("tbody button").first().click();
    await p.waitForSelector(".modal");
    console.log(width, await p.locator(".modal h2").allTextContents());
    await p.keyboard.press("Escape");
    await p.getByText("Export report", { exact: true }).click();
    let download = p.waitForEvent("download", { timeout: 8000 });
    await p.getByText("Excel (.xlsx)").click();
    console.log((await download).suggestedFilename());
    await p.close();
  }
} finally {
  await b.close();
}
