import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const OLD = ['noted/', 'digit-lab/', 'engineering/burrow/', 'engineering/tandem/', 'bulletly-audit/', 'catalog-check/', 'court-atlas/', 'diamond-scout/', 'replay-review/', 'road-game/', 'road-review/', 'shot-signal/', 'trace-diff/', 'style.css', 'engineering/media/burrow.png'];

test('every address from the old site still answers', async ({ request }) => {
  for (const u of OLD) expect((await request.get(u)).status(), u).toBe(200);
});

test('old pages load without broken files', async ({ page }) => {
  const bad: string[] = [];
  page.on('response', (r) => r.status() >= 400 && bad.push(r.url()));
  page.on('pageerror', (e) => bad.push(e.message));
  for (const u of OLD.filter((x) => x.endsWith('/'))) await page.goto(u, { waitUntil: 'networkidle' }); // leaving mid-request is an error in Firefox
  expect(bad).toEqual([]);
});

test('old links into the one-page site land somewhere sensible', async ({ page }) => {
  await page.goto('./#projects'); await expect(page).toHaveURL(/archive\/$/);
  await page.goto('about:blank'); await page.goto('./#shot-signal'); await expect(page).toHaveURL(/archive\/#shot-signal$/);
  await page.goto('about:blank'); await page.goto('./#engineering'); await expect(page).toHaveURL(/engineering\/burrow\/$/);
  await page.goto('about:blank'); await page.goto('./#backpacker'); await expect(page).toHaveURL(/#termtrail$|from=no-webgl$/); // no 3D on some test machines
});

for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]])
  for (const u of ['quick/', 'archive/', 'attention/'])
    test(`${u} at ${w}px fits and is accessible`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(u);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    });

test('links on the quick page and archive all go to real local pages', async ({ page, request }) => {
  for (const u of ['quick/', 'archive/']) {
    await page.goto(u);
    const hrefs = await page.$$eval('a[href]', (a) => (a as HTMLAnchorElement[]).map((x) => x.href).filter((x) => x.startsWith(location.origin)));
    for (const x of new Set(hrefs.map((x) => x.split('#')[0]))) expect((await request.get(x)).status(), x).toBe(200);
  }
});

test('the transformer can be broken and put back', async ({ page }) => {
  await page.goto('attention/');
  const score = page.locator('[data-score]');
  await expect(score).toHaveText(/^(99(\.\d)?|100)%$/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'in the first copy' }).click();
  await expect(score).toHaveText(/^\d{1,2}%$/, { timeout: 15_000 });
  expect(parseInt((await score.textContent())!)).toBeLessThan(20);
  await page.getByRole('button', { name: 'Put it all back' }).click();
  await expect(score).toHaveText(/^(99(\.\d)?|100)%$/, { timeout: 15_000 });
  await expect(page.locator('[data-answer]')).toContainText('Right');
});

test('without WebGL, visitors get the quick page', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('./');
  await expect(page).toHaveURL(/quick\/\?from=no-webgl/);
});
