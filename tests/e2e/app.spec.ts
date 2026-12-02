import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

const MODULES = ['overview', 'dataset', 'scenario', 'assumptions', 'calculation', 'sensitivity', 'charts', 'brief', 'evidence', 'changelog'];

async function goto(page: Page, id: string) {
  await page.goto(`./#/${id}`);
  await expect(page.getByTestId(`module-${id}`)).toBeVisible();
}

// Each Playwright test runs in a fresh browser context, so IndexedDB starts empty.

test('all nine modules plus overview render without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const m of MODULES) {
    await goto(page, m);
    await expect(page.locator('h1').first()).not.toBeEmpty();
  }
  expect(errors).toEqual([]);
});

test('language switch toggles Thai ↔ English and persists after reload', async ({ page, isMobile }) => {
  await goto(page, 'overview');
  await expect(page.locator('h1')).toHaveText('แดชบอร์ดข่าวกรองโรคไม่ติดต่อเรื้อรังของประเทศไทย');
  if (isMobile) await page.getByTestId('menu-toggle').click();
  await page.getByTestId('lang-en').click();
  await expect(page.locator('h1')).toHaveText('Thailand NCDs Intelligence Dashboard');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Thailand NCDs Intelligence Dashboard');
});

test('theme switch applies light / dark / lab', async ({ page, isMobile }) => {
  await goto(page, 'overview');
  for (const th of ['dark', 'lab', 'light']) {
    if (isMobile && !(await page.getByTestId(`theme-${th}`).isVisible())) await page.getByTestId('menu-toggle').click();
    await page.getByTestId(`theme-${th}`).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', th);
  }
});

test('scenario edit recalculates results, persists, and is logged', async ({ page }) => {
  await goto(page, 'scenario');
  await expect(page.getByTestId('cpd-primarycare')).toHaveText('106,250 บาท');
  const input = page.getByTestId('primarycare-dalyPerAchiever');
  await input.fill('0.1');
  await input.press('Enter');
  await expect(page.getByTestId('cpd-primarycare')).toHaveText('53,125 บาท');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByTestId('cpd-primarycare')).toHaveText('53,125 บาท');
  await goto(page, 'changelog');
  await expect(page.getByTestId('audit-table')).toContainText('Intervention primarycare: dalyPerAchiever changed');
});

test('snapshot + before/after comparison', async ({ page }) => {
  await goto(page, 'scenario');
  await page.getByTestId('snapshot-label').fill('baseline');
  await page.getByTestId('save-snapshot').click();
  const budget = page.getByTestId('budget-input');
  await budget.fill('20000000');
  await budget.press('Enter');
  await goto(page, 'changelog');
  await expect(page.getByTestId('snapshot-item')).toHaveCount(1);
  await expect(page.getByTestId('param-diff')).toContainText('scenario.budget');
});

test('CSV import validates rows and reports rejections', async ({ page }) => {
  await goto(page, 'dataset');
  await page.getByTestId('import-file').setInputFiles(path.resolve('tests/e2e/fixtures/sample-import.csv'));
  await expect(page.getByTestId('import-count')).toHaveText('2');
  await expect(page.getByTestId('import-result')).toContainText('countryIso3');
  await goto(page, 'changelog');
  await expect(page.getByTestId('audit-table')).toContainText('Appended 2 records from sample-import.csv');
});

test('sensitivity analysis renders tornado, heatmap and threshold', async ({ page }) => {
  await goto(page, 'sensitivity');
  await expect(page.getByTestId('tornado-chart').locator('canvas').first()).toBeVisible();
  await expect(page.getByTestId('tornado-table').locator('tbody tr')).not.toHaveCount(0);
  await expect(page.getByTestId('heatmap-chart').locator('canvas').first()).toBeVisible();
  await expect(page.getByTestId('threshold-result')).toBeVisible();
});

test('charts carry the synthetic watermark flag and interpretation', async ({ page }) => {
  await goto(page, 'charts');
  await expect(page.getByTestId('synthetic-banner')).toBeVisible();
  await expect(page.getByTestId('asean-chart')).toHaveAttribute('data-synthetic', 'true');
  await expect(page.getByTestId('insights').first()).toContainText('ไทย');
});

test('policy brief is Thai, discloses synthetic status, and fits print layout', async ({ page }) => {
  await goto(page, 'brief');
  const brief = page.getByTestId('policy-brief');
  await expect(brief).toContainText('สรุปเชิงนโยบาย');
  await expect(brief).toContainText('ข้อมูลสังเคราะห์');
  await expect(brief).toContainText('ผู้ช่วยศาสตราจารย์ ดร.เกษม ชูรัตน์');
  // page.pdf() applies print media itself; must run before any emulateMedia override.
  const pdf = await page.pdf({ format: 'A4', printBackground: true });
  // One A4 page: count PDF page objects (excluding the /Pages tree node).
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(pages).toBe(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('aside')).toBeHidden();
  await expect(page.getByTestId('print-brief')).toBeHidden();
});

test('evidence register shows APA references and evidence gaps', async ({ page }) => {
  await goto(page, 'evidence');
  await expect(page.getByTestId('evidence-ev-drummond2015')).toContainText('(4th ed.). Oxford University Press.');
  await expect(page.getByTestId('gap-list')).toContainText('Thailand-specific DALYs');
});

test('no horizontal page scroll at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const m of MODULES) {
    await goto(page, m);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, m).toBeLessThanOrEqual(1);
  }
});
