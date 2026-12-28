import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const problems: string[] = [];
test.beforeEach(({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
});
test.afterEach(() => expect(problems).toEqual([]));

async function open(page: Page, hash = '') {
  await page.goto(`./?debug${hash}`);
  await page.waitForSelector('body.loaded', { timeout: 25_000 });
}
const axe = async (page: Page) => (await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`);

test('sign, pull the plug mid-save, recover', async ({ page }) => {
  await open(page, '#burrow');
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your note').fill("it's <b>mine</b>");
  await page.getByRole('button', { name: 'Save my note' }).click();
  await page.getByRole('button', { name: 'Pull the plug' }).click();
  await expect(page.locator('#bench')).toBeHidden();
  await expect(page.locator('#replug')).toBeFocused({ timeout: 15_000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('.facts')).toBeVisible({ timeout: 25_000 });
  const title = await page.locator('#card h2').textContent();
  const list = await page.locator('.guests').textContent();
  expect(list).toContain('please leave the plug alone');
  // the headline has to agree with what the database actually holds
  expect(list!.includes('Sam')).toBe(title!.includes('made it.') && !title!.includes('didn’t'));
  await expect(page.locator('.facts')).toContainText('passed');
  await expect(page.locator('#bench')).toBeVisible();
});

test('a confirmed note survives a cut and a reload', async ({ page }) => {
  await open(page, '#burrow');
  await page.getByLabel('Your name').fill('Ada');
  await page.getByLabel('Your note').fill('kept');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Let it finish' }).click();
  await expect(page.locator('#card h2')).toContainText('Saved');
  await page.getByRole('button', { name: 'Pull the plug' }).click();
  await page.locator('#replug').click({ timeout: 15_000 });
  await expect(page.locator('#card h2')).toContainText('still here', { timeout: 25_000 });
  await expect(page.locator('.guests')).toContainText('kept');
  await page.reload();
  await page.waitForSelector('body.loaded');
  expect(await page.evaluate(() => localStorage.getItem('bench-guestbook'))).toContain('kept');
});

test('typing, cutting cables and reconnecting merges for real', async ({ page }) => {
  await open(page, '#tandem');
  await page.waitForTimeout(1500);
  const seg = (n: string) => page.locator('.segs').getByRole('button', { name: n, exact: true });
  for (const c of ['left–middle', 'middle–right', 'left–right']) await seg(c).click();
  await seg('Left').click(); await page.keyboard.type(' now');
  await seg('Right').click(); await page.keyboard.type(' ok');
  await expect(page.locator('[data-out]')).toContainText('disagree');
  await page.getByRole('button', { name: 'Reconnect' }).click();
  const merged = page.locator('.compare p').first();
  await expect(merged).toBeVisible({ timeout: 20_000 });
  await expect(merged).toContainText('now'); await expect(merged).toContainText('ok');
});

test('schedule board, lecture and rink respond', async ({ page }) => {
  await open(page, '#termtrail');
  await expect(page.locator('[data-count]')).toContainText('79,278', { timeout: 10_000 });
  await page.getByRole('button', { name: 'No Fridays' }).click();
  await expect(page.locator('[data-count]')).not.toContainText('79,278');
  await page.locator('#bench').getByRole('button', { name: /Rink/ }).click();
  await page.getByRole('button', { name: 'Shoot for me' }).click();
  await expect(page.locator('[data-out]')).toContainText('for 1', { timeout: 20_000 });
  await page.locator('#bench').getByRole('button', { name: /Noted/ }).click();
  await page.getByLabel('Search the lecture').fill('ink', { timeout: 10_000 });
  await expect(page.locator('#lecture ol li')).toHaveCount(3);
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#lecture')).toBeHidden();
});

test('keyboard, back button and accessibility on the bench', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect(await axe(page)).toEqual([]);
  await page.locator('#bench').getByRole('button', { name: /Burrow/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#card h2')).toBeFocused();
  await expect(page).toHaveURL(/#burrow$/);
  expect(await axe(page)).toEqual([]);
  await page.goBack();
  await expect(page.locator('#card')).toBeHidden();
  await expect(page.locator('#bench')).toBeVisible();
});

test('the site starts unplugged, and plugging it in turns it on', async ({ page }) => {
  await open(page);
  await expect(page.locator('#bench')).toBeHidden();
  expect(await axe(page)).toEqual([]);
  await page.getByRole('button', { name: 'Plug it in' }).click();
  await expect(page.locator('#bench')).toBeVisible({ timeout: 15_000 });
  await page.reload(); // once per visit is enough
  await page.waitForSelector('body.loaded');
  await expect(page.locator('#bench')).toBeVisible();
});

test('nobody has to plug it in: the robot gets there', async ({ page }) => {
  await open(page);
  await expect(page.locator('#bench')).toBeVisible({ timeout: 30_000 });
});
