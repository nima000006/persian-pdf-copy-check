import { expect, test, type Page } from '@playwright/test';

async function run(page: Page, name: string | Parameters<ReturnType<Page['locator']>['setInputFiles']>[0], value: string, mode = 'phrase') {
  await page.getByLabel('PDF file').setInputFiles(name);
  await page.getByLabel('Match mode').selectOption(mode);
  await page.getByLabel('Expected value').fill(value);
  await page.getByRole('button', { name: 'Check text layer' }).click();
}

test.beforeEach(async ({ page }) => { await page.goto('/'); });

test('extracts an exact Persian phrase from a real text layer', async ({ page }) => {
  await run(page, 'tests/fixtures/persian-text.pdf', 'پیگیری');
  await expect(page.getByRole('heading', { name: 'Exact match' })).toBeVisible();
  await expect(page.getByText('Pages: 1')).toBeVisible();
  await page.getByText('Extracted preview').click();
  await expect(page.locator('pre')).toContainText('پیگیری');
});

test('labels Arabic kaf/yeh normalization rather than an exact match', async ({ page }) => {
  await run(page, 'tests/fixtures/arabic-variants.pdf', 'کد');
  await expect(page.getByRole('heading', { name: 'Match after normalization' })).toBeVisible();
});

test('whole tracking IDs normalize digits but preserve leading zeroes', async ({ page }) => {
  await run(page, 'tests/fixtures/arabic-variants.pdf', '۰۱۲۱۸', 'id');
  await expect(page.getByRole('heading', { name: 'Match after normalization' })).toBeVisible();
  await page.getByLabel('Expected value').fill('1218');
  await page.getByRole('button', { name: 'Check text layer' }).click();
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});

test('image-only input reports no extractable text', async ({ page }) => {
  await run(page, 'tests/fixtures/image-only.pdf', '00218', 'id');
  await expect(page.getByRole('heading', { name: 'No extractable text' })).toBeVisible();
  await expect(page.getByText('This tool does not run OCR.', { exact: false })).toBeVisible();
});

test('rejects a mislabeled input and clears the old result', async ({ page }) => {
  await run(page, 'tests/fixtures/persian-text.pdf', 'پیگیری');
  await expect(page.getByRole('heading', { name: 'Exact match' })).toBeVisible();
  await run(page, { name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not pdf') }, '123');
  await expect(page.getByText('This file does not have a PDF header.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Exact match' })).toHaveCount(0);
});

test('no file leaves the browser and the page reflows at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const external: string[] = [];
  const posts: string[] = [];
  await page.context().route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).origin !== 'http://127.0.0.1:4189') {
      external.push(req.url());
      return route.abort();
    }
    if (req.method() !== 'GET' || req.postData()) posts.push(req.url());
    return route.continue();
  });
  await run(page, 'tests/fixtures/persian-text.pdf', 'پیگیری');
  await expect(page.getByRole('heading', { name: 'Exact match' })).toBeVisible();
  expect(external).toEqual([]);
  expect(posts).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('does not silently repair visual-order glyphs in a Chromium PDF export', async ({ page }) => {
  await run(page, 'tests/fixtures/browser-export.pdf', 'پیگیری درخواست');
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
  await page.getByText('Extracted preview').click();
  await expect(page.locator('pre')).toContainText('[Page 1]');
});

test('rejects a file that exceeds the size limit before parsing', async ({ page }) => {
  await run(page, { name: 'large.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) }, '00218');
  await expect(page.getByText('Choose a non-empty PDF no larger than 10 MB.')).toBeVisible();
});
