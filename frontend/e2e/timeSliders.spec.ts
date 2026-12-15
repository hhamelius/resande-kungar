import { expect, test, type Page } from "@playwright/test";

// A small, made-up data set: one ruler with charters from 1250 to 1259, so the whole period is
// 1250–1259 and the slider handles go from 1250 to 1260 (the end of the last year).
const ruler = {
  id: "test_ruler",
  name: "Testkung",
  role: "kung",
  isFormalRuler: true,
  dynasty: null,
  reignStart: 1250,
  reignEnd: 1259,
  note: null,
};
const place = {
  id: 1,
  name: "Testby",
  location: { latitude: 59.3, longitude: 18.0 },
  placeType: "place",
  locationPrecision: "place",
  identification: "certain",
  uncertaintyRadiusKm: 1,
  comment: null,
  reviewReason: null,
};
const charters = Array.from({ length: 10 }, (_, index) => ({
  id: index + 1,
  sdhkId: 1000 + index,
  date: { from: `${1250 + index}-06-01`, to: `${1250 + index}-06-01`, precision: "day" },
  issuers: [ruler.id],
  placeId: place.id,
  placeEvidence: "in_charter",
  placeSourceText: null,
  placeCertainty: "high",
  coordinateCertainty: "high",
  inStromberg: "yes",
  recipientAndContent: null,
  note: null,
  sources: [],
}));

async function openWithMockedApi(page: Page) {
  await page.route("**/api/v1/rulers", (route) => route.fulfill({ json: [ruler] }));
  await page.route("**/api/v1/charters?*", (route) =>
    route.fulfill({ json: { items: charters, places: [place], total: charters.length, limit: 1000, offset: 0 } }),
  );
  await page.goto("/");
  await expect(page.locator(".controls output")).toHaveText("1250–1259");
}

test("the handles move with the arrow keys and the period follows", async ({ page }) => {
  await openWithMockedApi(page);
  const from = page.getByRole("slider", { name: "Från år" });
  const to = page.getByRole("slider", { name: "Till år" });
  const period = page.locator(".controls output");

  await from.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(from).toHaveValue("1252");
  await expect(period).toHaveText("1252–1259");
  // The selection, and with it the map and the list of charters, follows the period.
  await expect(page.getByText("8 brev i urvalet")).toBeVisible();

  await to.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(to).toHaveValue("1259");
  await expect(period).toHaveText("1252–1258");
});

test("a handle can be dragged with the mouse and the period follows while dragging", async ({ page }) => {
  await openWithMockedApi(page);
  const from = page.getByRole("slider", { name: "Från år" });
  const period = page.locator(".controls output");

  // The track runs from 1250 to 1260; the thumb is 18 px wide, so its centre runs from 9 px in.
  const box = (await from.boundingBox())!;
  const xForHandle = (value: number) => box.x + 9 + ((value - 1250) / 10) * (box.width - 18);
  const y = box.y + box.height / 2;

  await page.mouse.move(xForHandle(1250), y);
  await page.mouse.down();
  await page.mouse.move(xForHandle(1253), y, { steps: 5 });
  await expect(period).toHaveText("1253–1259");
  await page.mouse.move(xForHandle(1255), y, { steps: 5 });
  await expect(period).toHaveText("1255–1259");
  await page.mouse.up();
  await expect(from).toHaveValue("1255");
});

test("the handles cannot make an empty period", async ({ page }) => {
  await openWithMockedApi(page);
  const from = page.getByRole("slider", { name: "Från år" });
  const to = page.getByRole("slider", { name: "Till år" });
  const period = page.locator(".controls output");

  await to.focus();
  await page.keyboard.press("Home");
  await expect(period).toHaveText("1250");
  await from.focus();
  await page.keyboard.press("End");
  await expect(period).toHaveText("1250–1259");
});

test("'Hela perioden' moves the handles back", async ({ page }) => {
  await openWithMockedApi(page);
  const from = page.getByRole("slider", { name: "Från år" });
  const period = page.locator(".controls output");

  await from.focus();
  await page.keyboard.press("ArrowRight");
  await expect(period).toHaveText("1251–1259");
  await page.getByRole("button", { name: "Hela perioden" }).click();
  await expect(period).toHaveText("1250–1259");
  await expect(from).toHaveValue("1250");
});
